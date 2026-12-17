"use server";

import { google } from "@ai-sdk/google";
import { generateText } from "ai";

export interface GenerateQuestionParams {
  examId: string;
  difficulty: "Easy" | "Medium" | "Hard";
  subject?: string;
  topic?: string;
  aiModel?: string;
}

export interface GeneratedQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
  subject: string;
  topic: string;
  difficulty: string;
  explanation: string;
}

// Exam contexts
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const EXAM_CONTEXTS: Record<string, any> = {
  "jee-mains": {
    name: "JEE Mains",
    subjects: ["Physics", "Chemistry", "Mathematics"],
    pattern: "Multiple choice questions testing conceptual understanding and problem-solving",
  },
  neet: {
    name: "NEET",
    subjects: ["Physics", "Chemistry", "Biology"],
    pattern: "Medical entrance exam focusing on NCERT-based concepts",
  },
  clat: {
    name: "CLAT",
    subjects: ["Legal Reasoning", "Logical Reasoning", "English", "General Knowledge", "Quantitative Techniques"],
    pattern: "Law entrance exam with comprehension and reasoning",
  },
  cat: {
    name: "CAT",
    subjects: ["Quantitative Ability", "Verbal Ability", "Data Interpretation", "Logical Reasoning"],
    pattern: "MBA entrance focusing on aptitude and reasoning",
  },
  gate: {
    name: "GATE",
    subjects: ["Engineering Mathematics", "General Aptitude", "Technical Subject"],
    pattern: "Engineering entrance with technical depth",
  },
  "upsc-cse": {
    name: "UPSC CSE",
    subjects: ["General Studies", "Current Affairs", "History", "Geography", "Polity"],
    pattern: "Civil services exam testing broad knowledge",
  },
};

function isOllamaModel(modelName: string): boolean {
  const lowerModel = modelName.toLowerCase();
  // Check for Ollama-specific patterns
  return lowerModel.includes('llama') ||
         lowerModel.includes('qwen') ||
         lowerModel.includes('mistral') ||
         lowerModel.includes('gemma') ||
         lowerModel.includes('llava') ||
         lowerModel.includes(':') || // Ollama models often have version tags
         !lowerModel.includes('gemini'); // If it's not Gemini, assume Ollama
}

/**
 * Super-Robust LaTeX fixer for LLM output
 */
function fixLatex(text: string): string {
  if (!text) return text;
  let fixed = text;

  // ---------------------------------------------------------
  // PHASE 1: Fix Screenshot 1 (Red \ext errors)
  // ---------------------------------------------------------
  // Remove invalid \ext command
  fixed = fixed.replace(/\\ext\s?/g, '');
  
  // Remove \text{...} wrappers but keep content (fixes "text mode" units)
  fixed = fixed.replace(/\\?text\{([^}]+)\}/g, '$1'); 
  fixed = fixed.replace(/\\?text\s/g, ' '); // Remove standalone \text

  // ---------------------------------------------------------
  // PHASE 2: Fix Screenshot 2 (Split lines "2 , $m/s$")
  // ---------------------------------------------------------
  // The Goal: "2 , $m/s$"  --->  "$2 m/s$"
  
  // Step A: Remove commas/periods between a number and a math block
  // Matches: Digit -> optional space -> comma/dot -> optional space -> $
  fixed = fixed.replace(/(\d)\s*[,.]\s*\$/g, '$1 $');

  // Step B: "The Gluer"
  // If we have a number followed immediately by a math block with units, 
  // try to merge them into one math block.
  // e.g. "5 $m/s$" -> "$5 m/s$"
  // Note: This is aggressive but necessary for mobile views.
  fixed = fixed.replace(/(\d+)\s+\$([a-zA-Z]+\/[a-zA-Z0-9^]+)\$/g, '$$$1 $2$$');


  // ---------------------------------------------------------
  // PHASE 3: Fix Screenshot 3 (Raw \frac code)
  // ---------------------------------------------------------
  // If text contains latex commands but NO $ wrappers, add them.
  const hasLatexCommand = /\\(frac|sqrt|pi|times|theta|Omega|alpha|beta|gamma)/.test(fixed);
  const hasDelimiters = fixed.includes('$');
  
  if (hasLatexCommand && !hasDelimiters) {
    // Wrap the whole string in $...$ if it looks like pure math
    fixed = `$${fixed}$`;
  }

  // ---------------------------------------------------------
  // PHASE 4: Standard Cleanups
  // ---------------------------------------------------------
  // Fix broken fractions: "frac52" -> "\frac{5}{2}"
  fixed = fixed.replace(/(?<!\\)frac\s*\{?(\d+)\}?\s*\{?(\d+)\}?/g, '$\\frac{$1}{$2}$');
  
  // Fix broken sqrt
  fixed = fixed.replace(/(?<!\\)sqrt\s*\{?([^}\s]+)\}?/g, '$\\sqrt{$1}$');

  // Fix "times"
  fixed = fixed.replace(/\s+times\s+/gi, ' $\\times$ ');

  // Fix standalone Greek letters
  const greekLetters = ['alpha', 'beta', 'gamma', 'delta', 'theta', 'pi', 'sigma', 'omega', 'Omega', 'mu', 'lambda', 'rho'];
  greekLetters.forEach(letter => {
    const regex = new RegExp(`(?<![\\\\$a-zA-Z])${letter}(?![a-zA-Z])`, 'g');
    fixed = fixed.replace(regex, `$\\${letter}$`);
  });

  // Clean up double $$ and empty $$
  fixed = fixed.replace(/\$\$/g, '$');
  fixed = fixed.replace(/\$\s+\$/g, ''); 
  
  return fixed.trim();
}
export async function generateQuestion({
  examId,
  difficulty,
  subject,
  topic,
  aiModel = "gemini-2.5-flash",
}: GenerateQuestionParams): Promise<GeneratedQuestion> {
  const examContext = EXAM_CONTEXTS[examId] || EXAM_CONTEXTS["jee-mains"];
  const examName = examContext.name;
  const selectedSubject = subject || examContext.subjects[0];

  // --- STRICT PROMPT ---
  const prompt = `You are a strict API endpoint generating ${difficulty} questions for ${examName} (${selectedSubject})${topic ? ` (Topic: ${topic})` : ""}.

STRICT JSON OUTPUT RULES:
1. Return ONLY valid JSON. 
2. Keys: "question", "options", "correctAnswer", "topic", "explanation".
3. "options": Array of exactly 4 strings.
4. "correctAnswer": "A", "B", "C", or "D".

LATEX & FORMATTING RULES (CRITICAL):
1. **NO SPLIT UNITS:** Never write "5" and "$m/s$" separately. 
   - WRONG: "Velocity is 5, $m/s$."
   - RIGHT: "Velocity is $5 m/s$." (Number and unit inside the SAME $ delimiters).
2. **NO TEXT COMMANDS:** Do not use \\text or \\ext inside math.
   - WRONG: "10 \\text{kg}"
   - RIGHT: "10 kg" (Plain text) OR "$10 kg$" (All math).
3. **WRAP MATH:** All math expressions MUST be wrapped in $. 
   - WRONG: "\\frac{1}{2}"
   - RIGHT: "$\\frac{1}{2}$"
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

  try {
    let text: string;
    
    // Log for debugging
    console.log("🤖 Model requested:", aiModel);
    console.log("🔍 Is Ollama?", isOllamaModel(aiModel));
    
    if (isOllamaModel(aiModel)) {
      console.log("✅ Using Ollama for generation");
      
      // Use Ollama for local models
      const { OllamaProvider } = await import("@/lib/ai/ollama");
      const ollama = new OllamaProvider();
      
      // Check availability
      const isAvailable = await ollama.isAvailable();
      if (!isAvailable) {
        throw new Error("Ollama is not running. Start it with: ollama serve");
      }
      
      console.log("📡 Generating with Ollama model:", aiModel);
      
      // Generate with streaming
      let fullResponse = '';
      const stream = ollama.generateStream(prompt, [], aiModel, undefined);
      
      for await (const chunk of stream) {
        fullResponse += chunk;
      }
      
      text = fullResponse;
      console.log("✅ Ollama generation complete, length:", text.length);
    } else {
      console.log("☁️ Using Gemini for generation");
      
      // Use Google Gemini
      const result = await generateText({
        model: google(aiModel),
        prompt,
        temperature: 0.8,
      });
      text = result.text;
    }

    // --- IMPROVED PARSING LOGIC ---
    
    // 1. Remove Markdown Code Blocks (Common LLM artifact)
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();

    // 2. Extract JSON object using Regex (Finds the first { and last })
    const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("❌ No JSON found in response. First 500 chars:", text.substring(0, 500));
      throw new Error("No JSON object found in response");
    }

    let jsonStr = jsonMatch[0];
    
    // 3. Sanitize Invalid Backslashes before parsing
    // This regex looks for backslashes that are NOT followed by valid JSON escape chars
    // It turns "\frac" (invalid JSON) into "\\frac" (valid JSON string content)
    jsonStr = jsonStr.replace(/\\([^"\\/bfnrtu])/g, '\\\\$1');
    jsonStr = jsonStr.replace(/[\x00-\x1F\x7F]/g, '');  // Remove control characters

    let parsed;
    try {
      parsed = JSON.parse(jsonStr);
    } catch (parseError) {
      console.error("❌ JSON parse error, attempting cleanup:", parseError);
      // Try more aggressive cleanup
      jsonStr = jsonStr
        .replace(/\\/g, '\\\\')  // Double-escape all backslashes
        .replace(/\\\\\"/g, '\\"')  // Fix over-escaped quotes
        .replace(/\\\\n/g, '\\n')   // Fix over-escaped newlines
        .replace(/\\\\t/g, '\\t');  // Fix over-escaped tabs
      
      try {
        parsed = JSON.parse(jsonStr);
      } catch {
        // Last resort: try to extract fields manually
        console.error("❌ Fallback to regex extraction");
        const questionMatch = text.match(/"question"\s*:\s*"([^"]+)"/);
        const optionsMatch = text.match(/"options"\s*:\s*\[([\s\S]*?)\]/);
        const correctMatch = text.match(/"correctAnswer"\s*:\s*"([A-D])"/);
        const topicMatch = text.match(/"topic"\s*:\s*"([^"]+)"/);
        const explanationMatch = text.match(/"explanation"\s*:\s*"([^"]+)"/);
        
        if (!questionMatch || !correctMatch) {
          throw new Error("Could not extract required fields from malformed JSON");
        }
        
        let options: string[] = ["Option A", "Option B", "Option C", "Option D"];
        if (optionsMatch) {
          const optionMatches = optionsMatch[1].match(/"([^"]*)"/g);
          if (optionMatches && optionMatches.length >= 4) {
            options = optionMatches.slice(0, 4).map(o => o.replace(/"/g, ''));
          }
        }
        
        parsed = {
          question: questionMatch[1],
          options,
          correctAnswer: correctMatch[1],
          topic: topicMatch ? topicMatch[1] : "General",
          explanation: explanationMatch ? explanationMatch[1] : "See the solution approach above.",
        };
      }
    }

    // Validate required fields
    if (!parsed.question || !parsed.options || !parsed.correctAnswer) {
      console.error("❌ Missing required fields:", parsed);
      throw new Error("Missing required fields in response");
    }

    // ENFORCE exactly 4 options - no more, no less
    let options = Array.isArray(parsed.options) ? parsed.options : [];
    
    // Check if options are valid (not placeholders or empty)
    const validOptions = options.filter((opt: string) => {
      if (!opt || typeof opt !== 'string') return false;
      const trimmed = opt.trim().toLowerCase();
      // Reject placeholder options
      if (trimmed.match(/^option\s*[a-d]$/i)) return false;
      if (trimmed.length < 2) return false;
      return true;
    });
    
    // If we don't have enough valid options, throw error to trigger retry
    if (validOptions.length < 4) {
      console.error("❌ Not enough valid options:", options);
      throw new Error("LLM generated placeholder or invalid options");
    }
    
    options = validOptions.slice(0, 4); // Take only first 4
    
    // LaTeX post-processing removed - prompt teaches LLM correct formatting
    // options are used directly

    // Validate correctAnswer is A, B, C, or D
    let correctAnswer = parsed.correctAnswer?.toUpperCase() || "A";
    if (!["A", "B", "C", "D"].includes(correctAnswer)) {
      correctAnswer = "A";
    }

    console.log("✅ Question generated successfully with", options.length, "options");

    // Apply LaTeX fixes to all text fields
    const fixedQuestion = fixLatex(parsed.question);
    const fixedOptions = options.map((opt: string) => fixLatex(opt));
    const fixedExplanation = fixLatex(parsed.explanation || "No explanation provided");

    return {
      question: fixedQuestion,
      options: fixedOptions,
      correctAnswer,
      subject: selectedSubject,
      topic: parsed.topic || topic || "General",
      difficulty,
      explanation: fixedExplanation,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error("❌ Error generating question:", errorMessage);
    
    // Provide helpful error messages
    if (errorMessage.includes("quota")) {
      throw new Error("Gemini API quota exceeded. Please use a local Ollama model instead.");
    } else if (errorMessage.includes("Ollama")) {
      throw new Error(errorMessage);
    } else {
      throw new Error(`Failed to generate question: ${errorMessage}`);
    }
  }
}

export async function generateExplanation(
  question: string,
  options: string[],
  correctAnswer: string,
  userAnswer: string,
  subject: string,
  aiModel: string = "gemini-2.5-flash"
): Promise<string> {
  const isCorrect = userAnswer === correctAnswer;
  
  const prompt = `Explain this ${subject} question BRIEFLY (5-7 lines MAX).

Q: ${question}
Options: ${options.map((opt, idx) => `${String.fromCharCode(65 + idx)}. ${opt}`).join(", ")}
Correct: ${correctAnswer} | User: ${userAnswer}

Provide:
1. Key formula/concept
2. Quick calculation
3. Why ${correctAnswer} is correct
${!isCorrect ? `4. Why ${userAnswer} is wrong` : ""}

IMPORTANT: Use proper LaTeX with $...$ for inline math (e.g., $\\frac{1}{2}$, $\\omega = \\sqrt{\\frac{k}{m}}$). NEVER use parentheses like (\\sqrt{}).

Be concise:`;

  try {
    let text: string;
    
    console.log("🤖 Explanation model requested:", aiModel);
    
    if (isOllamaModel(aiModel)) {
      console.log("✅ Using Ollama for explanation");
      
      // Use Ollama for local models
      const { OllamaProvider } = await import("@/lib/ai/ollama");
      const ollama = new OllamaProvider();
      
      // Check availability
      const isAvailable = await ollama.isAvailable();
      if (!isAvailable) {
        throw new Error("Ollama is not running. Start it with: ollama serve");
      }
      
      console.log("📡 Generating explanation with Ollama model:", aiModel);
      
      // Generate with streaming
      let fullResponse = '';
      const stream = ollama.generateStream(prompt, [], aiModel, undefined);
      
      for await (const chunk of stream) {
        fullResponse += chunk;
      }
      
      text = fullResponse;
      console.log("✅ Ollama explanation complete, length:", text.length);
    } else {
      console.log("☁️ Using Gemini for explanation");
      
      // Use Google Gemini
      const result = await generateText({
        model: google(aiModel),
        prompt,
        temperature: 0.6,
      });
      text = result.text;
    }

    return text.trim();
  } catch (error) {
    console.error("Error generating explanation:", error);
    return `**Correct Answer: ${correctAnswer}**\n\nThe correct answer is option ${correctAnswer}. ${isCorrect ? "Great job!" : "Review the concept and try again."}`;
  }
}
