"use client";

import { use, useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, Brain, Trophy, Loader2, CheckCircle, XCircle, Sparkles } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

import type { MockTestSession } from "@/lib/types/mock-test";

interface ExamData {
  name: string;
}

const EXAM_DATA: Record<string, ExamData> = {
  "jee-mains": { name: "JEE Mains" },
  "neet": { name: "NEET" },
  "clat": { name: "CLAT" },
  "cat": { name: "CAT" },
  "gate": { name: "GATE" },
  "upsc-cse": { name: "UPSC CSE" },
};

interface Question {
  id: string;
  question: string;
  options: string[];
  subject: string;
  topic: string;
  difficulty: string;
}

interface StreamedContent {
  question: string;
  options: string[];
  subject: string;
  topic: string;
}

function computeElapsedSeconds(startMs: number): number {
  return startMs > 0 ? Math.floor((Date.now() - startMs) / 1000) : 0;
}

export default function MockTestInterfacePage({
  params,
}: {
  params: Promise<{ examId: string; sessionId: string }>;
}) {
  const { examId, sessionId } = use(params);
  const exam = EXAM_DATA[examId];

  // Core state
  const [session, setSession] = useState<MockTestSession | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [nextQuestion, setNextQuestion] = useState<Question | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    correctAnswer: string;
    explanation: string;
  } | null>(null);
  const questionStartTimeRef = useRef<number>(0);
  const [autoAdvanceTimer, setAutoAdvanceTimer] = useState<number>(15);

  // Streaming state
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamedContent, setStreamedContent] = useState<StreamedContent>({
    question: "",
    options: [],
    subject: "",
    topic: "",
  });
  
  // Question number tracking - independent of session state
  const [questionNumber, setQuestionNumber] = useState(1);

  // Refs to prevent duplicate calls
  const hasGeneratedFirstQuestion = useRef(false);
  const isBackgroundGenerationInProgress = useRef(false);
  const isGeneratingRef = useRef(false);

  const loadSession = useCallback(async () => {
    try {
      const response = await fetch(`/api/mock-tests/sessions?sessionId=${sessionId}`);
      const data = await response.json();
      if (data.success) {
        setSession(data.session);
        // Initialize question number from session's total questions + 1 (for the next question)
        if (data.session.totalQuestions > 0) {
          setQuestionNumber(data.session.totalQuestions + 1);
        }
      }
    } catch (error) {
      console.error("Error loading session:", error);
    }
  }, [sessionId]);

  // Streaming question generation with skeleton UI
  const generateQuestionWithStreaming = useCallback(async () => {
    // Guard against duplicate calls
    if (isGeneratingRef.current) {
      console.log("⚠️ Generation already in progress, skipping duplicate call");
      return;
    }
    
    isGeneratingRef.current = true;
    setIsStreaming(true);
    setSelectedAnswer(null);
    setFeedback(null);
    setShowExplanation(false);
    questionStartTimeRef.current = Date.now();
    
    // Reset streamed content
    setStreamedContent({
      question: "",
      options: [],
      subject: "",
      topic: "",
    });

    let questionReceived = false;

    try {
      const response = await fetch("/api/mock-tests/generate-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examId,
          examName: exam.name,
          difficulty: session?.difficulty || "Medium",
          sessionId,
        }),
      });

      if (!response.ok) {
        console.log("⚠️ Streaming API returned error, will use fallback");
        throw new Error("Streaming API failed");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader available");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        buffer += chunk;

        // Process complete lines from buffer
        const lines = buffer.split("\n");
        buffer = lines.pop() || ""; // Keep incomplete line in buffer

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const jsonStr = line.slice(6).trim();
            if (jsonStr === "[DONE]") continue;
            
            try {
              const data = JSON.parse(jsonStr);
              
              // DISABLED: Partial updates show unfixed LaTeX which then overwrites the fixed LaTeX
              // The skeleton is better than showing broken math notation
              // if (data.type === "partial") {
              //   console.log("📦 [PARTIAL] Received:", data);
              //   setStreamedContent(prev => ({
              //     ...prev,
              //     question: data.question || prev.question,
              //     subject: data.subject || prev.subject,
              //     topic: data.topic || prev.topic,
              //     options: data.options?.length ? data.options : prev.options,
              //   }));
              // } else 
              
              if (data.type === "complete" && data.id) {
                console.log("✅ [STREAMING] Setting question with:", data);
                setCurrentQuestion({
                  id: data.id,
                  question: data.question,
                  options: data.options,
                  subject: data.subject,
                  topic: data.topic,
                  difficulty: data.difficulty,
                });
                questionReceived = true;
                setIsStreaming(false);
              }
            } catch (parseError) {
              console.warn("Failed to parse SSE data:", parseError);
            }
          }
        }
      }

      // If streaming finished but we didn't get a complete question, fallback
      if (!questionReceived) {
        console.log("⚠️ Streaming completed but no question received, using fallback");
        throw new Error("No complete question received from stream");
      }

    } catch (error) {
      // Silently try fallback - don't log error yet since fallback might succeed
      console.log("🔄 Attempting fallback to non-streaming API...");
      
      // Fallback to non-streaming API
      try {
        const response = await fetch("/api/mock-tests/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            examId,
            examName: exam?.name,
            difficulty: session?.difficulty || "Medium",
            sessionId,
          }),
        });

        const data = await response.json();
        if (data.success) {
          console.log("✅ [FALLBACK] Setting question with:", data.question);
          setCurrentQuestion(data.question);
          setIsStreaming(false); // Important: reset streaming state
          questionReceived = true;
        } else {
          // Only show error if fallback also failed
          console.error("❌ Fallback failed:", data);
          alert("Failed to generate question");
        }
      } catch (fallbackError) {
        // Only show error if fallback also failed
        console.error("❌ Fallback error:", fallbackError);
        alert("Failed to generate question");
      }
    } finally {
      isGeneratingRef.current = false;
      setIsStreaming(false); // Always reset streaming state
    }
  }, [examId, exam, session, sessionId]);

  const advanceToNextQuestion = useCallback(() => {
    if (nextQuestion) {
      setCurrentQuestion(nextQuestion);
      setNextQuestion(null);
      setSelectedAnswer(null);
      setFeedback(null);
      setShowExplanation(false);
      questionStartTimeRef.current = Date.now();
      setAutoAdvanceTimer(15);
      setQuestionNumber(prev => prev + 1);
    }
  }, [nextQuestion]);

  // Load session on mount
  useEffect(() => {
    questionStartTimeRef.current = Date.now();
    const id = setTimeout(() => {
      void loadSession();
    }, 0);
    return () => clearTimeout(id);
  }, [loadSession]);

  // Generate first question - with duplicate prevention
  useEffect(() => {
    if (session && !currentQuestion && !isStreaming && !hasGeneratedFirstQuestion.current) {
      hasGeneratedFirstQuestion.current = true;
      console.log("🚀 Generating first question");
      generateQuestionWithStreaming();
    }
  }, [session, currentQuestion, isStreaming, generateQuestionWithStreaming]);

  // Auto-advance timer
  useEffect(() => {
    if (showExplanation && autoAdvanceTimer > 0) {
      const timer = setTimeout(() => {
        setAutoAdvanceTimer(autoAdvanceTimer - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (showExplanation && autoAdvanceTimer === 0 && nextQuestion) {
      const id = setTimeout(() => advanceToNextQuestion(), 0);
      return () => clearTimeout(id);
    }
  }, [showExplanation, autoAdvanceTimer, nextQuestion, advanceToNextQuestion]);

  const handleSubmitAnswer = async () => {
    if (!selectedAnswer || !currentQuestion) return;

    setIsSubmitting(true);
    const timeSpent = computeElapsedSeconds(questionStartTimeRef.current);

    try {
      const response = await fetch("/api/mock-tests/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          questionId: currentQuestion.id,
          userAnswer: selectedAnswer,
          timeSpent,
        }),
      });

      const data = await response.json();
      if (data.success) {
        setFeedback({
          isCorrect: data.isCorrect,
          correctAnswer: data.correctAnswer,
          explanation: data.explanation,
        });
        setShowExplanation(true);
        setSession((prev) => prev ? ({
          ...prev,
          totalQuestions: data.stats.totalQuestions,
          correctAnswers: data.stats.correctAnswers,
          score: data.stats.score,
        }) : null);
        
        // Start generating next question in background
        generateNextQuestionInBackground();
      }
    } catch (error) {
      console.error("Error submitting answer:", error);
      alert("Failed to submit answer");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Background generation with duplicate prevention
  const generateNextQuestionInBackground = async () => {
    if (nextQuestion || isBackgroundGenerationInProgress.current) {
      console.log("⚠️ Background generation skipped - already have next question or in progress");
      return;
    }
    
    isBackgroundGenerationInProgress.current = true;
    console.log("🔄 Starting background generation...");
    
    try {
      const response = await fetch("/api/mock-tests/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examId,
          examName: exam.name,
          difficulty: session?.difficulty || "Medium",
          sessionId,
        }),
      });

      const data = await response.json();
      if (data.success) {
        setNextQuestion(data.question);
        console.log("✅ Next question pre-loaded in background");
      }
    } catch (error) {
      console.error("Error pre-loading next question:", error);
    } finally {
      isBackgroundGenerationInProgress.current = false;
    }
  };

  if (!session) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
      </div>
    );
  }

  // Skeleton question card while streaming
  const renderSkeletonQuestion = () => (
    <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-8 shadow-sm">
      {/* Question Header */}
      <div className="flex items-start justify-between mb-6">
        <div className="flex-1">
          {/* Subject and Topic Badges - streaming */}
          <div className="flex items-center gap-2 mb-3">
            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold transition-all duration-300 ${
              streamedContent.subject 
                ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300" 
                : "bg-gray-200 dark:bg-gray-700 animate-pulse w-24 h-6"
            }`}>
              {streamedContent.subject ? `📚 ${streamedContent.subject}` : ""}
            </span>
            <span className="text-gray-400">→</span>
            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium transition-all duration-300 ${
              streamedContent.topic 
                ? "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300" 
                : "bg-gray-200 dark:bg-gray-700 animate-pulse w-32 h-6"
            }`}>
              {streamedContent.topic ? `📖 ${streamedContent.topic}` : ""}
            </span>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Question #{questionNumber}
          </h2>
        </div>
        <Sparkles className="h-8 w-8 text-purple-600 animate-pulse" />
      </div>

      {/* Question Text - streaming with typewriter effect */}
      <div className="mb-8 p-6 rounded-lg bg-gray-50 dark:bg-gray-700/50 min-h-[100px]">
        {streamedContent.question ? (
          <div className="prose prose-sm dark:prose-invert max-w-none text-lg">
            <ReactMarkdown
              remarkPlugins={[remarkMath]}
              rehypePlugins={[rehypeKatex]}
            >
              {streamedContent.question}
            </ReactMarkdown>
            <span className="inline-block w-2 h-5 ml-1 bg-purple-600 animate-pulse" />
          </div>
        ) : (
          <div className="space-y-3 animate-pulse">
            <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-full" />
            <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-5/6" />
            <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-4/6" />
          </div>
        )}
      </div>

      {/* Options - streaming */}
      <div className="space-y-3 mb-8">
        {[0, 1, 2, 3].map((index) => {
          const option = streamedContent.options[index];
          const optionLetter = String.fromCharCode(65 + index);
          
          return (
            <div
              key={index}
              className={`w-full text-left p-4 rounded-lg border-2 transition-all duration-300 ${
                option 
                  ? "border-gray-200 dark:border-gray-700" 
                  : "border-gray-200 dark:border-gray-700 animate-pulse"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center font-semibold bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                  {optionLetter}
                </div>
                {option ? (
                  <div className="flex-1 prose prose-sm dark:prose-invert">
                    <ReactMarkdown
                      remarkPlugins={[remarkMath]}
                      rehypePlugins={[rehypeKatex]}
                    >
                      {option}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <div className="flex-1 h-4 bg-gray-300 dark:bg-gray-600 rounded" />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Loading indicator */}
      <div className="flex items-center justify-center gap-2 text-purple-600">
        <Sparkles className="h-5 w-5 animate-pulse" />
        <span className="text-sm font-medium">AI is crafting your question...</span>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link
          href={`/dashboard/mock-tests`}
          className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Exit Test
        </Link>

        {/* Stats */}
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 text-sm">
            <Trophy className="h-5 w-5 text-yellow-600" />
            <span className="font-semibold text-gray-900 dark:text-gray-100">
              Score: {session.score}%
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <CheckCircle className="h-5 w-5 text-green-600" />
            <span className="text-gray-600 dark:text-gray-400">
              {session.correctAnswers}/{session.totalQuestions}
            </span>
          </div>
          <div className="rounded-full bg-purple-100 dark:bg-purple-900/30 px-3 py-1 text-sm font-medium text-purple-700 dark:text-purple-400">
            {session.difficulty}
          </div>
        </div>
      </div>

      {/* Question Card */}
      {isStreaming ? (
        renderSkeletonQuestion()
      ) : currentQuestion ? (
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-8 shadow-sm">
          {/* Question Header */}
          <div className="flex items-start justify-between mb-6">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-3">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                  📚 {currentQuestion.subject}
                </span>
                <span className="text-gray-400">→</span>
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300">
                  📖 {currentQuestion.topic}
                </span>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                Question #{questionNumber}
              </h2>
            </div>
            <Brain className="h-8 w-8 text-purple-600" />
          </div>

          {/* Question Text */}
          <div className="mb-8 p-6 rounded-lg bg-gray-50 dark:bg-gray-700/50">
            <div className="prose prose-sm dark:prose-invert max-w-none text-lg">
              <ReactMarkdown
                remarkPlugins={[remarkMath]}
                rehypePlugins={[rehypeKatex]}
              >
                {currentQuestion.question}
              </ReactMarkdown>
            </div>
          </div>

          {/* Options */}
          <div className="space-y-3 mb-8">
            {currentQuestion.options.map((option, index) => {
              const optionLetter = String.fromCharCode(65 + index);
              const isSelected = selectedAnswer === optionLetter;
              const isCorrect = feedback?.correctAnswer === optionLetter;
              const isWrong = showExplanation && isSelected && !feedback?.isCorrect;

              return (
                <button
                  key={index}
                  onClick={() => !showExplanation && setSelectedAnswer(optionLetter)}
                  disabled={showExplanation}
                  className={`w-full text-left p-4 rounded-lg border-2 transition-all ${
                    showExplanation
                      ? isCorrect
                        ? "border-green-500 bg-green-50 dark:bg-green-900/20"
                        : isWrong
                        ? "border-red-500 bg-red-50 dark:bg-red-900/20"
                        : "border-gray-200 dark:border-gray-700"
                      : isSelected
                      ? "border-purple-600 bg-purple-50 dark:bg-purple-900/20"
                      : "border-gray-200 dark:border-gray-700 hover:border-purple-300 dark:hover:border-purple-700"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center font-semibold ${
                        showExplanation
                          ? isCorrect
                            ? "bg-green-500 text-white"
                            : isWrong
                            ? "bg-red-500 text-white"
                            : "bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300"
                          : isSelected
                          ? "bg-purple-600 text-white"
                          : "bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300"
                      }`}
                    >
                      {showExplanation && isCorrect ? (
                        <CheckCircle className="h-5 w-5" />
                      ) : showExplanation && isWrong ? (
                        <XCircle className="h-5 w-5" />
                      ) : (
                        optionLetter
                      )}
                    </div>
                    <div className="flex-1 prose prose-sm dark:prose-invert">
                      <ReactMarkdown
                        remarkPlugins={[remarkMath]}
                        rehypePlugins={[rehypeKatex]}
                      >
                        {option}
                      </ReactMarkdown>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Action Buttons */}
          {!showExplanation ? (
            <button
              onClick={handleSubmitAnswer}
              disabled={!selectedAnswer || isSubmitting}
              className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-6 py-3 text-lg font-semibold text-white hover:opacity-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? "Submitting..." : "Submit Answer"}
            </button>
          ) : (
            <div className="space-y-4">
              {/* Feedback */}
              <div
                className={`p-4 rounded-lg ${
                  feedback?.isCorrect
                    ? "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800"
                    : "bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800"
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  {feedback?.isCorrect ? (
                    <>
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      <span className="font-semibold text-green-900 dark:text-green-100">
                        Correct! Well done! 🎉
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-5 w-5 text-red-600" />
                      <span className="font-semibold text-red-900 dark:text-red-100">
                        Incorrect. The correct answer is {feedback?.correctAnswer}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Explanation */}
              <div className="p-6 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
                <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-3 flex items-center gap-2">
                  <Brain className="h-5 w-5" />
                  Detailed Explanation
                </h3>
                <div className="prose prose-sm dark:prose-invert max-w-none">
                  <ReactMarkdown
                    remarkPlugins={[remarkMath]}
                    rehypePlugins={[rehypeKatex]}
                  >
                    {feedback?.explanation || ""}
                  </ReactMarkdown>
                </div>
              </div>

              {/* Next Question Button - always enabled, triggers streaming */}
              <div className="space-y-3">
                <button
                  onClick={() => {
                    // Reset states and trigger streaming for next question
                    setCurrentQuestion(null);
                    setSelectedAnswer(null);
                    setFeedback(null);
                    setShowExplanation(false);
                    setQuestionNumber(prev => prev + 1);
                    generateQuestionWithStreaming();
                  }}
                  className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-6 py-3 text-lg font-semibold text-white hover:opacity-95 transition-all cursor-pointer"
                >
                  Next Question →
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
