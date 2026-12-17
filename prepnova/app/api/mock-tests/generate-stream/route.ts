import { NextRequest } from "next/server";
import { auth } from "@/auth";
import { google } from "@ai-sdk/google";
import { streamText } from "ai";
import { saveGeneratedQuestion, getSessionDetails } from "@/lib/db/mock-tests";

// Exam contexts
const EXAM_CONTEXTS: Record<string, { name: string; subjects: string[]; pattern: string }> = {
  "jee-mains": {
    name: "JEE Mains",
    subjects: ["Physics", "Chemistry", "Mathematics"],
    pattern: "Multiple choice questions testing conceptual understanding",
  },
  neet: {
    name: "NEET",
    subjects: ["Physics", "Chemistry", "Biology"],
    pattern: "Medical entrance exam focusing on NCERT-based concepts",
  },
  clat: {
    name: "CLAT",
    subjects: ["Legal Reasoning", "Logical Reasoning", "English", "General Knowledge"],
    pattern: "Law entrance exam with comprehension and reasoning",
  },
  cat: {
    name: "CAT",
    subjects: ["Quantitative Ability", "Verbal Ability", "Data Interpretation"],
    pattern: "MBA entrance focusing on aptitude and reasoning",
  },
  gate: {
    name: "GATE",
    subjects: ["Engineering Mathematics", "General Aptitude", "Technical Subject"],
    pattern: "Engineering entrance with technical depth",
  },
  "upsc-cse": {
    name: "UPSC CSE",
    subjects: ["General Studies", "Current Affairs", "History", "Geography"],
    pattern: "Civil services exam testing broad knowledge",
  },
};

function isOllamaModel(modelName: string): boolean {
  const lowerModel = modelName.toLowerCase();
  return lowerModel.includes('llama') ||
         lowerModel.includes('qwen') ||
         lowerModel.includes('mistral') ||
         lowerModel.includes('gemma') ||
         lowerModel.includes('llava') ||
         lowerModel.includes(':') ||
         !lowerModel.includes('gemini');
}

/**
 * Super-Robust LaTeX fixer for LLM output
 */
function fixLatex(text: string): string {
  if (!text) return text;
  let fixed = text;

  // PHASE 1: Fix \ext errors
  fixed = fixed.replace(/\\ext\s?/g, '');
  fixed = fixed.replace(/\\?text\{([^}]+)\}/g, '$1'); 
  fixed = fixed.replace(/\\?text\s/g, ' ');

  // PHASE 2: Fix split lines - "The Gluer"
  fixed = fixed.replace(/(\d)\s*[,.]\s*\$/g, '$1 $');
  fixed = fixed.replace(/(\d+)\s+\$([a-zA-Z]+\/[a-zA-Z0-9^]+)\$/g, '$$$1 $2$$');

  // PHASE 3: Auto-wrap raw LaTeX
  const hasLatexCommand = /\\(frac|sqrt|pi|times|theta|Omega|alpha|beta|gamma)/.test(fixed);
  const hasDelimiters = fixed.includes('$');
  if (hasLatexCommand && !hasDelimiters) {
    fixed = `$${fixed}$`;
  }

  // PHASE 4: Standard cleanups
  fixed = fixed.replace(/(?<!\\)frac\s*\{?(\d+)\}?\s*\{?(\d+)\}?/g, '$\\frac{$1}{$2}$');
  fixed = fixed.replace(/(?<!\\)sqrt\s*\{?([^}\s]+)\}?/g, '$\\sqrt{$1}$');
  fixed = fixed.replace(/\s+times\s+/gi, ' $\\times$ ');

  const greekLetters = ['alpha', 'beta', 'gamma', 'delta', 'theta', 'pi', 'sigma', 'omega', 'Omega', 'mu', 'lambda', 'rho'];
  greekLetters.forEach(letter => {
    const regex = new RegExp(`(?<![\\\\$a-zA-Z])${letter}(?![a-zA-Z])`, 'g');
    fixed = fixed.replace(regex, `$\\${letter}$`);
  });

  fixed = fixed.replace(/\$\$/g, '$');
  fixed = fixed.replace(/\$\s+\$/g, ''); 
  
  return fixed.trim();
}
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { 
        status: 401,
        headers: { "Content-Type": "application/json" }
      });
    }

    const body = await request.json();
    const { examId, difficulty, sessionId } = body;

    if (!examId || !difficulty) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), { 
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    // Get AI model from session
    let aiModel = "gemini-2.5-flash";
    if (sessionId) {
      try {
        const sessionDetails = await getSessionDetails(sessionId);
        if (sessionDetails?.aiModel) {
          aiModel = sessionDetails.aiModel;
        }
      } catch {
        console.warn("Could not fetch session details, using default model");
      }
    }

    const useOllama = isOllamaModel(aiModel);
    console.log(`🔍 Streaming: Model=${aiModel}, IsOllama=${useOllama}`);

    const examContext = EXAM_CONTEXTS[examId] || EXAM_CONTEXTS["jee-mains"];
    const selectedSubject = examContext.subjects[Math.floor(Math.random() * examContext.subjects.length)];

    // --- STRICT PROMPT ---
    const prompt = `You are a strict API endpoint generating ${difficulty} questions for ${examContext.name} (${selectedSubject}).

STRICT JSON OUTPUT RULES:
1. Return ONLY valid JSON. 
2. Keys: "question", "options", "correctAnswer", "topic", "explanation".
3. "options": Array of exactly 4 strings.
4. "correctAnswer": "A", "B", "C", or "D".

LATEX & FORMATTING RULES (CRITICAL):
1. **NO SPLIT UNITS:** Never write "5" and "$m/s$" separately. 
   - WRONG: "Velocity is 5, $m/s$."
   - RIGHT: "Velocity is $5 m/s$."
2. **NO TEXT COMMANDS:** Do not use \\text or \\ext inside math.
3. **WRAP MATH:** All math expressions MUST be wrapped in $. 
4. **JSON ESCAPING:** You must double-escape backslashes. "\\\\frac".

EXAMPLE JSON:
{
  "question": "A particle moves with velocity $v = 10 m/s$. Find distance in $5 s$.",
  "options": ["$50 m$", "$2 m$", "$15 m$", "$100 m$"],
  "correctAnswer": "A",
  "topic": "Kinematics",
  "explanation": "Distance $d = v \\\\times t = 10 \\\\times 5 = 50 m$."
}

Generate the JSON now:`;

    const encoder = new TextEncoder();
    let accumulatedText = "";
    let sentComplete = false;

    const stream = new ReadableStream({
      async start(controller) {
        try {
          if (useOllama) {
            // Use Ollama provider for local models
            console.log("📡 Using Ollama streaming for:", aiModel);
            const { OllamaProvider } = await import("@/lib/ai/ollama");
            const ollama = new OllamaProvider();
            
            const isAvailable = await ollama.isAvailable();
            if (!isAvailable) {
              throw new Error("Ollama is not running");
            }

            // Stream from Ollama
            const ollamaStream = ollama.generateStream(prompt, [], aiModel, undefined);
            
            for await (const chunk of ollamaStream) {
              accumulatedText += chunk;
              
              // Send partial updates
              const partialData = {
                type: "partial",
                question: extractField(accumulatedText, "question"),
                subject: selectedSubject,
                topic: extractField(accumulatedText, "topic"),
                options: extractOptions(accumulatedText),
              };
              
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(partialData)}\n\n`));
            }
          } else {
            // Use Gemini for cloud models
            console.log("☁️ Using Gemini streaming for:", aiModel);
            const result = streamText({
              model: google(aiModel),
              prompt,
              temperature: 0.7,
            });

            for await (const chunk of (await result).textStream) {
              accumulatedText += chunk;
              
              const partialData = {
                type: "partial",
                question: extractField(accumulatedText, "question"),
                subject: selectedSubject,
                topic: extractField(accumulatedText, "topic"),
                options: extractOptions(accumulatedText),
              };
              
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(partialData)}\n\n`));
            }
          }

          // Parse and save complete question
          const jsonMatch = accumulatedText.match(/\{[\s\S]*\}/);
          if (jsonMatch && !sentComplete) {
            let parsed;
            try {
              // Clean up JSON
              const jsonStr = jsonMatch[0]
                .replace(/\\([^"\\\/bfnrtu])/g, '\\\\$1')
                .replace(/[\x00-\x1F\x7F]/g, '');
              parsed = JSON.parse(jsonStr);
            } catch {
              // Fallback extraction
              parsed = {
                question: extractField(accumulatedText, "question") || "Question parsing failed",
                options: extractOptions(accumulatedText).slice(0, 4),
                correctAnswer: extractField(accumulatedText, "correctAnswer") || "A",
                topic: extractField(accumulatedText, "topic") || "General",
                explanation: extractField(accumulatedText, "explanation") || "No explanation",
              };
            }
            
            // Validate options - filter out placeholders5
            const validOptions = (parsed.options || []).filter((opt: string) => {
              if (!opt || typeof opt !== 'string') return false;
              const trimmed = opt.trim().toLowerCase();
              if (trimmed.match(/^option\s*[a-d]$/i)) return false;
              if (trimmed.length < 2) return false;
              return true;
            });
            
            // If not enough valid options, use fallback
            if (validOptions.length < 4) {
              throw new Error("LLM generated placeholder options");
            }
            
            parsed.options = validOptions.slice(0, 4);
            
            // Apply LaTeX fixes to all text fields
            const fixedQuestion = fixLatex(parsed.question);
            const fixedOptions = parsed.options.map((opt: string) => fixLatex(opt));
            const fixedExplanation = fixLatex(parsed.explanation || "No explanation provided");
            
            // Save to database
            const savedQuestion = await saveGeneratedQuestion(examId, {
              subject: selectedSubject,
              topic: parsed.topic || "General",
              question: fixedQuestion,
              options: fixedOptions,
              correctAnswer: parsed.correctAnswer,
              explanation: fixedExplanation,
              baseExplanation: parsed.explanation,
              difficulty,
            });
            
            // Send complete message
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({
              type: "complete",
              id: savedQuestion.id,
              question: fixedQuestion,
              options: fixedOptions,
              subject: selectedSubject,
              topic: parsed.topic || "General",
              difficulty,
            })}\n\n`));
            sentComplete = true;
          }
          
          controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
          controller.close();
        } catch (error) {
          console.error("Streaming error:", error);
          controller.error(error);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  } catch (error) {
    console.error("Error in streaming generate:", error);
    return new Response(JSON.stringify({ error: "Failed to generate question" }), { 
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}

// Helper functions to extract fields from partial JSON
function extractField(text: string, field: string): string {
  const regex = new RegExp(`"${field}"\\s*:\\s*"([^"]*)`);
  const match = text.match(regex);
  return match ? match[1] : "";
}

function extractOptions(text: string): string[] {
  const match = text.match(/"options"\s*:\s*\[([\s\S]*?)\]/);
  if (!match) return [];
  
  try {
    return JSON.parse(`[${match[1]}]`);
  } catch {
    const optionMatches = match[1].match(/"([^"]*)"/g);
    if (optionMatches) {
      return optionMatches.map(o => o.replace(/"/g, '')).slice(0, 4);
    }
    return [];
  }
}
