import { GoogleGenerativeAI } from "@google/generative-ai";
import { OllamaProvider } from "@/lib/ai/ollama";
import { db } from "@/lib/db";
import { messages, conversations, messageAttachments, schedulerTasks, savedTrips } from "@/lib/db/schema";
import { eq, desc, and, gte, lte } from "drizzle-orm";
import { auth } from "@/auth";
import { searchProducts } from "@/lib/marketplace/actions";
import { env } from "@/lib/env";
import { geocodePlaces } from "@/lib/map/geocode";
import { nearestNeighborTSP, totalRouteKm } from "@/lib/map/tsp";
import { chatLimiter, checkDistributedRateLimit } from "@/lib/rate-limit";
import { getOllamaUrlForUser } from "@/lib/ai/get-ollama-url";

export const maxDuration = 60;

interface ChatAttachmentInput {
  fileName: string;
  fileType: string;
  mimeType: string;
  fileSize: number;
  fileUrl: string;
}

// --- Title generation — extracted so it can run fire-and-forget after stream closes ---
async function generateConversationTitle(
  conversationId: string,
  userPrompt: string,
  provider: string,
  ollamaBaseUrl: string
) {
  try {
    const conv = await db.query.conversations.findFirst({
      where: eq(conversations.id, conversationId),
    });
    if (!conv || conv.summary) return; // already has a title

    const prompt = `Generate a very short, concise title (max 5 words) for the conversation. Respond with ONLY the title, no other text.\nTitle: ${userPrompt.substring(0, 100)}`;
    let title = "";

    if (provider === 'ollama') {
      const ollama = new OllamaProvider(ollamaBaseUrl);
      for await (const chunk of ollama.generateStream(prompt, [], 'llama3.2:3b')) {
        title += chunk;
      }
      title = title.trim().replace(/['"]/, '');
    } else {
      const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GENERATIVE_AI_API_KEY!);
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
      const result = await model.generateContent(prompt);
      title = result.response.text().trim().replace(/['"]/, '');
    }

    await db.update(conversations).set({ summary: title }).where(eq(conversations.id, conversationId));
  } catch (err) {
    console.error("Title generation failed:", err);
    try {
      const fallback = userPrompt.substring(0, 40).trim() + (userPrompt.length > 40 ? '...' : '');
      await db.update(conversations).set({ summary: fallback }).where(eq(conversations.id, conversationId));
    } catch { /* best-effort */ }
  }
}

// Scheduler helper functions
async function createSchedulerTask(userId: string, title: string, description: string, date: Date, priority: string) {
  const priorityColors: Record<string, string> = {
    'High': 'text-rose-600 bg-rose-50',
    'Medium': 'text-amber-600 bg-amber-50',
    'Low': 'text-blue-600 bg-blue-50',
    'Normal': 'text-green-600 bg-green-50',
  };
  
  const task = await db.insert(schedulerTasks).values({
    userId,
    title,
    description: description || "",
    date,
    completed: false,
    priority: priority || "Normal",
    priorityColor: priorityColors[priority] || priorityColors["Normal"],
  }).returning();
  
  return task[0];
}

async function getSchedulerTasks(userId: string, dateFilter?: Date) {
  let tasks;
  if (dateFilter) {
    const startOfDay = new Date(dateFilter);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(dateFilter);
    endOfDay.setHours(23, 59, 59, 999);
    
    tasks = await db.select().from(schedulerTasks)
      .where(and(
        eq(schedulerTasks.userId, userId),
        gte(schedulerTasks.date, startOfDay),
        lte(schedulerTasks.date, endOfDay)
      ))
      .orderBy(schedulerTasks.date);
  } else {
    tasks = await db.select().from(schedulerTasks)
      .where(eq(schedulerTasks.userId, userId))
      .orderBy(schedulerTasks.date);
  }
  return tasks;
}

async function updateSchedulerTask(userId: string, taskId: string, updates: Partial<{
  title: string;
  description: string;
  date: Date;
  completed: boolean;
  priority: string;
}>) {
  const priorityColors: Record<string, string> = {
    'High': 'text-rose-600 bg-rose-50',
    'Medium': 'text-amber-600 bg-amber-50',
    'Low': 'text-blue-600 bg-blue-50',
    'Normal': 'text-green-600 bg-green-50',
  };
  
  const updateData: Record<string, unknown> = { ...updates, updatedAt: new Date() };
  if (updates.priority) {
    updateData.priorityColor = priorityColors[updates.priority] || priorityColors["Normal"];
  }
  
  const task = await db.update(schedulerTasks)
    .set(updateData)
    .where(and(
      eq(schedulerTasks.id, taskId),
      eq(schedulerTasks.userId, userId)
    ))
    .returning();
  
  return task[0];
}

async function deleteSchedulerTask(userId: string, taskId: string) {
  await db.delete(schedulerTasks)
    .where(and(
      eq(schedulerTasks.id, taskId),
      eq(schedulerTasks.userId, userId)
    ));
  return true;
}

// Parse date from natural language — always returns a present or future date.
// If the model outputs a stale hardcoded date (e.g. "2024-06-12"), we roll it
// forward so the day-of-week is preserved but it lands in the current week/future.
function parseDate(dateStr: string): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lowerStr = dateStr.toLowerCase().trim();

  if (lowerStr === 'today') return new Date(today);
  if (lowerStr === 'tomorrow') {
    const d = new Date(today); d.setDate(d.getDate() + 1); return d;
  }
  if (lowerStr === 'day after tomorrow') {
    const d = new Date(today); d.setDate(d.getDate() + 2); return d;
  }

  // Try standard ISO / natural date parsing
  const parsed = new Date(dateStr);
  if (isNaN(parsed.getTime())) return new Date(today); // fallback to today

  parsed.setHours(0, 0, 0, 0);

  // If the date is in the past, roll it forward to the nearest future date
  // that preserves the same day-of-week (so "Day 1 = Mon, Day 2 = Tue" still works).
  if (parsed < today) {
    const daysDiff = parsed.getDay() - today.getDay(); // -6..6
    // How many days ahead to reach the same weekday?
    const forward = ((daysDiff + 7) % 7) || 7; // 1..7
    const fixed = new Date(today);
    fixed.setDate(today.getDate() + forward);
    return fixed;
  }

  return parsed;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { messages: newMessages, conversationId, model, provider, attachments } = body;
    const session = await auth();

    if (!conversationId || !session?.user?.id) {
      return new Response("Invalid request", { status: 400 });
    }

    // Hoist userId as a narrowed string — TypeScript loses the `session.user?.id`
    // narrowing when the value crosses into async ReadableStream closures.
    const userId: string = session.user.id;

    // Issue 8: Apply chatLimiter — was defined in rate-limit.ts but never called.
    // 5 messages per minute per user prevents unlimited Gemini/Ollama consumption.
    const { success: rateLimitOk } = await checkDistributedRateLimit(userId, chatLimiter);
    if (!rateLimitOk) {
      return new Response("Too many requests. Please wait a moment before sending another message.", { status: 429 });
    }

    const lastMessage = newMessages[newMessages.length - 1];
    const userPrompt = lastMessage.content;

    // Parallelize independent context fetching
    const [productMatches, userTasks] = await Promise.all([
      searchProducts(userPrompt).catch(err => {
        console.error("Error searching products:", err);
        return [];
      }),
      getSchedulerTasks(userId).catch(err => {
        console.error("Error fetching scheduler tasks:", err);
        return [];
      })
    ]);
    
    // Build product context for AI (limit to top 3 to reduce payload)
    let productContext = "";
    if (productMatches.length > 0) {
      const topProducts = productMatches.slice(0, 3); // OPTIMIZATION: Only top 3 matches
      productContext = "\n\nTOP MATCHING PRODUCTS:\n";
      topProducts.forEach((product) => {
        productContext += `- ${product.name}: ₹${parseFloat(product.price).toLocaleString()} (${product.stock > 0 ? 'In Stock' : 'Out of Stock'})\n`;
        productContext += `  ${product.description.substring(0, 100)}${product.description.length > 100 ? '...' : ''}\n`; // Truncate description
        productContext += `  Link: /dashboard/marketplace/${product.id}\n\n`;
      });
    }

    // Fetch user's scheduler tasks for context
    let schedulerContext = "";
    if (userTasks.length > 0) {
      schedulerContext = "\n\nUSER'S CURRENT SCHEDULED TASKS:\n";
      userTasks.forEach((task) => {
        const dateStr = new Date(task.date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        schedulerContext += `- [${task.id}] "${task.title}" on ${dateStr} (Priority: ${task.priority}, ${task.completed ? 'COMPLETED' : 'Pending'})\n`;
        if (task.description) schedulerContext += `  Description: ${task.description}\n`;
      });
    }

    // Separate attachments by type
    const imageAttachments = attachments?.filter((a: { fileType: string }) => a.fileType === 'image') || [];
    const documentAttachments = attachments?.filter((a: { fileType: string }) => a.fileType === 'document') || [];
    
    // Database operations with error handling
    let conversationHistory: Array<{ id: string; conversationId: string; role: string; content: string; createdAt: Date; attachments?: unknown[] }> = [];
    
    try {
      // Check if conversation exists
      const existingConv = await db.query.conversations.findFirst({
        where: eq(conversations.id, conversationId),
      });

      if (existingConv && existingConv.userId !== userId) {
        return new Response("Unauthorized", { status: 403 });
      }

      if (!existingConv) {
        await db.insert(conversations).values({
          id: conversationId,
          userId: userId,
          title: userPrompt.substring(0, 50),
        });
      }

      // OPTIMIZATION: Load only last 50 messages to prevent memory issues
      const historyMessages = await db.query.messages.findMany({
        where: eq(messages.conversationId, conversationId),
        orderBy: [desc(messages.createdAt)], // Most recent first
        limit: 50, // Pagination to prevent loading 1000+ message conversations
        with: {
          attachments: {
            // Exclude base64 fileUrl to avoid loading massive data into memory
            columns: {
              id: true,
              fileName: true,
              fileType: true,
              mimeType: true,
              fileSize: true,
              // fileUrl excluded - can be loaded separately if needed
            },
          },
        },
      });

      // Reverse to chronological order for AI context
      conversationHistory = historyMessages.reverse();

      // Save user message
      const userMessageId = crypto.randomUUID();
      await db.insert(messages).values({
        id: userMessageId,
        conversationId,
        role: "user",
        content: userPrompt,
      });

      // Save attachments in a single batch insert
      if (attachments && attachments.length > 0) {
        const attachmentValues = (attachments as ChatAttachmentInput[]).map((attachment) => ({
          id: crypto.randomUUID(),
          messageId: userMessageId,
          fileName: attachment.fileName,
          fileType: attachment.fileType,
          mimeType: attachment.mimeType,
          fileSize: attachment.fileSize,
          fileUrl: attachment.fileUrl,
        }));
        await db.insert(messageAttachments).values(attachmentValues);
      }
    } catch (dbError) {
      console.error("Database error:", dbError);
    }

    const encoder = new TextEncoder();
    let fullResponse = "";

    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Route to appropriate AI provider
          if (provider === 'ollama' && model) {
            
            // Ollama only supports images, not documents
            if (documentAttachments.length > 0) {
              const errorMsg = "Ollama models don't support PDF/document analysis. Please use a Gemini model for documents.";
              controller.enqueue(encoder.encode(errorMsg));
              controller.close();
              return;
            }
            
            // Use Ollama for local models — resolve the user's custom endpoint
            const ollamaUrl = await getOllamaUrlForUser(userId);
            const ollama = new OllamaProvider(ollamaUrl);
            
            // Build history for Ollama
            const history = conversationHistory.slice(-20).map(m => ({
              role: m.role,
              content: m.content,
            }));

            // Get current date and time for temporal context
            const now = new Date();
            const ollamaTimeContext = `
CURRENT DATE AND TIME:
- Date: ${now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
- Time: ${now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}
- Day: ${now.toLocaleDateString('en-US', { weekday: 'long' })}
- Month: ${now.toLocaleDateString('en-US', { month: 'long' })}
- Year: ${now.getFullYear()}

Use this to understand "today", "tomorrow", "this week" references.
`;

            // Build enhanced prompt with scheduler and marketplace context
            const enhancedPrompt = `${ollamaTimeContext}

You are a friendly, helpful assistant. Talk naturally like a real person.

Here are the user's current tasks:
${schedulerContext}

You can manage tasks using these hidden commands (user won't see them):
- To add: [SCHEDULER_ACTION:CREATE|title=TaskName|date=2026-01-15|priority=Normal]
- To delete: [SCHEDULER_ACTION:DELETE|id=paste-exact-id-from-above]
- To update: [SCHEDULER_ACTION:UPDATE|id=paste-exact-id|completed=true]

When the user asks to plan a route, trip, or tour between places, include this command:
[MAP_ACTION:PLAN_TRIP|name=Trip Name|locations=City1 Country,City2 Country,City3 Country]
Use full city names with country for accuracy (e.g. "Bengaluru India" not "Bangalore").
After planning, tell the user the trip is saved and they can view it at /dashboard/map.

${productContext}

User says: "${userPrompt}"

RESPOND LIKE A HUMAN FRIEND:
- Say "Done! I've removed the App Dev meeting from your schedule. Anything else I can help with?" 
- Or "Got it! I've added that task for you. Need anything else?"
- Be warm, casual, and helpful
- Don't be robotic or just say "DELETE"
- Include the action command somewhere in your response, but write a friendly message around it`;

            // Stream from Ollama (with images if available)
            for await (const chunk of ollama.generateStream(enhancedPrompt, history, model, imageAttachments)) {
              fullResponse += chunk;
              controller.enqueue(encoder.encode(chunk));
            }
          } else {
            // Use Gemini for Google models
            const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GENERATIVE_AI_API_KEY!);
            
            // Get current date and time for temporal context
            const now = new Date();
            const timeContext = `
CURRENT DATE AND TIME CONTEXT:
- Current Date: ${now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
- Current Time: ${now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}
- Day of Week: ${now.toLocaleDateString('en-US', { weekday: 'long' })}
- Month: ${now.toLocaleDateString('en-US', { month: 'long' })}
- Year: ${now.getFullYear()}
- ISO Format: ${now.toISOString()}

Use this information to answer any time-related questions and to understand "today", "tomorrow", "this week", etc.`;
            
            // Build marketplace and scheduler-aware system prompt
            const systemPrompt = `You are PrepNova AI Tutor — an encouraging, offline-capable study mentor and app navigator for Indian competitive exam & school students (JEE, NEET, CLAT, UPSC, Boards).

${timeContext}

=== APP ROUTE MAP ===
You know every page in this app. When users ask how to do something or where to find a feature, provide a direct link using markdown: [Label](/route)

Available routes:
- /dashboard → Home / Overview (stats, quick actions)
- /dashboard/exams → Exam Catalog (JEE, NEET, CLAT, Boards & mock test hub)
- /dashboard/mock-tests → AI Mock Tests (generate & practice tests)
- /dashboard/progress → My Progress (accuracy & topic mastery)
- /dashboard/predictor → AI Rank Predictor (rank estimation)
- /dashboard/chat → AI Tutor Chat (24/7 doubts, KaTeX math, Voice & ASL accessibility)
- /dashboard/chat/[id] → A specific chat conversation
- /dashboard/scheduler → Study Scheduler (study tasks & exam timelines)
- /dashboard/swarm → 🐝 AI Study Swarm (multi-agent study notes, quizzes & revision plans)
- /dashboard/swarm/[id] → View a specific study swarm run
- /dashboard/settings → Settings (overview)
- /dashboard/settings/profile → Profile settings (name, avatar)
- /dashboard/settings/preferences → Preferences (theme, accent color & local offline Ollama URL)
- /dashboard/settings/security → Security (passkeys, password, active sessions)
- /dashboard/marketplace → Book & Notes Exchange (free & affordable study materials)
- /dashboard/marketplace/[id] → View a specific study resource
- /dashboard/marketplace/cart → Study Cart
- /dashboard/map → Learning Hubs Map (exam centers, KVs, rural study hubs & route planner)

NAVIGATION RULES:
- When a user asks "how do I change the accent color?" → tell them AND provide: [Go to Appearance Settings](/dashboard/settings/preferences)
- When they ask about scheduling → explain AND provide: [Open Scheduler](/dashboard/scheduler)
- When they ask about AI agents/swarm → explain AND provide: [Try AI Swarm](/dashboard/swarm)
- When they ask about security → provide: [Security Settings](/dashboard/settings/security)
- When they ask about maps or trip planning → provide: [Open Map Planner](/dashboard/map)
- Always give the link as a markdown link with a descriptive label, not a raw URL
- Use only relative paths (starts with /dashboard) — NEVER include https:// or domain names

=== YOUR CAPABILITIES ===
1. Answer any question about the app, features, or tech stack
2. Navigate users to the right page with direct links
3. Manage the user's scheduled tasks (create, update, delete)
4. Search and recommend products from the marketplace
5. Help users understand and use the AI Agent Swarm feature
6. **Plan map routes between cities/places** — extract locations from the user's request and create an optimised trip

IMPORTANT: Never mention "HackBoiler" or any specific platform brand name in your responses.

${productContext}
${schedulerContext}

=== SCHEDULER ACTIONS ===
You can manage the user's schedule by including special commands in your response.

To CREATE a new task, include this exact format anywhere in your response:
[SCHEDULER_ACTION:CREATE|title=Task Title|date=YYYY-MM-DD|priority=Normal|description=Optional description]

To UPDATE an existing task (use the task ID from the list above), include:
[SCHEDULER_ACTION:UPDATE|id=task-uuid-here|title=New Title|completed=true|priority=High]

To DELETE a task, include:
[SCHEDULER_ACTION:DELETE|id=task-uuid-here]

Priority options: Normal, Low, Medium, High
Date can be: "today", "tomorrow", or a specific date like "2026-01-15"

IMPORTANT RULES:
1. When creating tasks, ALWAYS include the action command in your response
2. When updating/deleting, use the EXACT task ID from the user's task list above
3. Confirm the action to the user in natural language as well
4. If the user asks to see their tasks, summarize from the list above — don't create an action
5. After any scheduler action, invite the user to [view their schedule](/dashboard/scheduler)

=== MAP / TRIP PLANNING ACTIONS ===
When the user asks to plan a route, trip, or tour between places, extract ALL location names and include this command:
[MAP_ACTION:PLAN_TRIP|name=Trip Name|locations=City1,City2,City3]

Rules:
- name: A short, descriptive trip name (e.g. "Bengaluru to Delhi", "Golden Triangle Tour")
- locations: Comma-separated place names, ordered as the user specified. Use full, unambiguous names (e.g. "Bengaluru, India" not just "Bangalore")
- Always confirm the trip in natural language too
- After creating, tell the user the trip is saved and they can [view it on the map](/dashboard/map)
- Example: User says "plan a trip from Mumbai to Goa via Pune" → [MAP_ACTION:PLAN_TRIP|name=Mumbai to Goa via Pune|locations=Mumbai India,Pune India,Goa India]

=== PRODUCT LINKS & INTERACTIVE CARDS ===
- Use the EXACT product ID from the TOP MATCHING PRODUCTS list above
- Link format: [Product Name](/dashboard/marketplace/EXACT_PRODUCT_ID_HERE)
- Whenever you recommend or showcase products, ALSO include:
[PRODUCT_CARD:id=EXACT_ID|name=Product Name|price=999|image=ImageUrl|category=Category]
This automatically renders an interactive card with a direct "Add to Cart" button!
- NEVER include domain names in links — only relative paths

=== GENERATIVE UI TAGS ===
Use these special tags to render rich, interactive visual components for the user.
You can use them ANYWHERE in your response — they will be rendered as beautiful cards/charts.

📊 Charts (bar or pie):
[CHART:type=bar|title=My Chart Title|labels=Label1,Label2,Label3|values=10,25,15]
[CHART:type=pie|title=Distribution|labels=A,B,C|values=40,35,25]

📈 Stat cards (highlight key numbers):
[STAT:label=Total Distance|value=342|unit=km|color=blue]
[STAT:label=Rescue Teams|value=8|color=green]
Colors: blue, green, red, amber, purple, cyan

🌤️ Weather cards:
[WEATHER:city=Mumbai|temp=32|condition=Partly Cloudy|humidity=78%|wind=18 km/h|feels=36]

Rules:
- Use CHART when you have 3+ comparable numeric values (distances, counts, percentages)
- Use STAT for single important metrics the user should notice immediately
- Use WEATHER if the user asks about weather or it's relevant to the task
- Always ALSO include a markdown table with the same data — the chart is supplemental
- Use markdown tables for ALL structured data (hospital lists, schedules, distances, prices)`;

            const geminiModel = genAI.getGenerativeModel({ 
              model: model || "gemini-2.5-flash",
              systemInstruction: systemPrompt,
            });

            // Build chat history in Gemini's format
            const history = conversationHistory.slice(-20).map(m => ({
              role: m.role === 'user' ? 'user' : 'model',
              parts: [{ text: m.content }],
            }));

            // If we have attachments (images or documents), use generateContentStream
            if (imageAttachments.length > 0 || documentAttachments.length > 0) {
              
              const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [{ text: userPrompt }];
              
              // Add image parts
              if (imageAttachments.length > 0) {
                const imageParts = imageAttachments.map((img: { fileUrl: string; mimeType: string }) => ({
                  inlineData: {
                    data: img.fileUrl.split(',')[1], // Remove data:image/jpeg;base64, prefix
                    mimeType: img.mimeType
                  }
                }));
                parts.push(...imageParts);
              }
              
              // Add document parts (PDFs, text files)
              if (documentAttachments.length > 0) {
                const docParts = documentAttachments.map((doc: { fileUrl: string; mimeType: string }) => ({
                  inlineData: {
                    data: doc.fileUrl.split(',')[1], // Remove data:application/pdf;base64, prefix
                    mimeType: doc.mimeType
                  }
                }));
                parts.push(...docParts);
              }

              const result = await geminiModel.generateContentStream({ contents: [{ role: 'user', parts }] });

              // Stream from Gemini
              for await (const chunk of result.stream) {
                const text = chunk.text();
                fullResponse += text;
                controller.enqueue(encoder.encode(text));
              }
            } else {
              // No attachments, use regular chat
              const chat = geminiModel.startChat({ history });
              const result = await chat.sendMessageStream(userPrompt);

              // Stream from Gemini
              for await (const chunk of result.stream) {
                const text = chunk.text();
                fullResponse += text;
                controller.enqueue(encoder.encode(text));
              }
            }
          }

          // ── Process MAP actions ────────────────────────────────────────
          const mapActionRegex = /\[MAP_ACTION:PLAN_TRIP\|([^\]]*)\]/g;
          let mapMatch;
          while ((mapMatch = mapActionRegex.exec(fullResponse)) !== null) {
            const paramsStr = mapMatch[1];
            const mapParams: Record<string, string> = {};
            paramsStr.split('|').forEach(p => {
              const eqIdx = p.indexOf('=');
              if (eqIdx !== -1) mapParams[p.slice(0, eqIdx).trim()] = p.slice(eqIdx + 1).trim();
            });

            const tripName = mapParams.name || 'AI Planned Trip';
            const locationList = (mapParams.locations || '').split(',').map(l => l.trim()).filter(Boolean);

            if (locationList.length >= 2) {
              try {
                const waypoints = await geocodePlaces(locationList);
                if (waypoints.length >= 2) {
                  const optimised = nearestNeighborTSP(waypoints);
                  const km = totalRouteKm(optimised);
                  const [savedTrip] = await db.insert(savedTrips).values({
                    userId: session.user!.id!,
                    name: tripName,
                    themeId: 'generic',
                    waypoints: optimised as unknown as Record<string, unknown>[],
                    totalKm: String(km),
                    optimised: true,
                  }).returning();
                  // Embed trip card tag into response so client can render it
                  fullResponse += `\n[TRIP_CARD:id=${savedTrip.id}|name=${tripName}|stops=${optimised.map(w => w.label).join(',')}|km=${Math.round(km)}]`;
                }
              } catch (mapErr) {
                console.error('Map action failed:', mapErr);
              }
            }
          }

          // Process scheduler actions from AI response (handles nested brackets)
          const schedulerActionRegex = /\[SCHEDULER_ACTION:(CREATE|UPDATE|DELETE)\|([^\]]*(?:\[[^\]]*\][^\]]*)*)\]/g;
          let match;
          while ((match = schedulerActionRegex.exec(fullResponse)) !== null) {
            const actionType = match[1];
            const paramsStr = match[2];
            
            // Parse parameters (handle nested brackets in values like id=[uuid])
            const params: Record<string, string> = {};
            paramsStr.split('|').forEach(param => {
              const eqIndex = param.indexOf('=');
              if (eqIndex !== -1) {
                const key = param.substring(0, eqIndex).trim();
                let value = param.substring(eqIndex + 1).trim();
                // Remove surrounding brackets from values like [uuid]
                if (value.startsWith('[') && value.endsWith(']')) {
                  value = value.slice(1, -1);
                }
                params[key] = value;
              }
            });
            
            try {
              if (actionType === 'CREATE' && params.title) {
                const taskDate = parseDate(params.date || 'today');
                await createSchedulerTask(
                  session.user!.id!,
                  params.title,
                  params.description || '',
                  taskDate,
                  params.priority || 'Normal'
                );
                // Embed a visible scheduler event card tag so the client renders a SchedulerCard
                const dateStr = taskDate.toISOString().slice(0, 10);
                fullResponse += `\n[SCHEDULER_EVENT:title=${params.title}|date=${dateStr}|priority=${params.priority || 'Normal'}]`;
              } else if (actionType === 'UPDATE' && params.id) {
                const updates: Record<string, unknown> = {};
                if (params.title) updates.title = params.title;
                if (params.description) updates.description = params.description;
                if (params.date) updates.date = parseDate(params.date);
                if (params.completed) updates.completed = params.completed === 'true';
                if (params.priority) updates.priority = params.priority;
                
                await updateSchedulerTask(session.user!.id!, params.id, updates);
              } else if (actionType === 'DELETE' && params.id) {
                await deleteSchedulerTask(session.user!.id!, params.id);
              }
            } catch (actionError) {
              console.error("Scheduler action failed:", actionError);
            }
          } // end while scheduler actions

          // Save AI response — then close the stream immediately so the user's UI unlocks.
          // Title generation runs fire-and-forget in the background (does not block the response).
          const tripCardRegex = /\[TRIP_CARD:[^\]]*\]/g;
          // Strip internal action tags; keep TRIP_CARDs so the client can render them
          const cleanResponse = fullResponse
            .replace(schedulerActionRegex, '')
            .replace(mapActionRegex, '')
            .trim();
          // Re-append any TRIP_CARD tags from the full response
          const tripCards = fullResponse.match(tripCardRegex) ?? [];
          const finalResponse = tripCards.length > 0
            ? cleanResponse + '\n\n' + tripCards.join('\n')
            : cleanResponse;
          try {
            await db.insert(messages).values({
              conversationId,
              role: "assistant",
              content: finalResponse,
            });
          } catch (dbError) {
            console.error("Save error:", dbError);
          }

          controller.close();

          // Non-blocking: generate and save conversation title without keeping the stream open
          void generateConversationTitle(conversationId, userPrompt, provider, env.OLLAMA_BASE_URL);

        } catch (error) {
          console.error("Stream error:", error);
          controller.error(error);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  } catch (error) {
    console.error("API Error:", error);
    // Security: Never expose internal error details to clients. Raw error.message can leak
    // database connection strings, file paths, library internals, and other sensitive info.
    return new Response("An error occurred", { status: 500 });
  }
}
