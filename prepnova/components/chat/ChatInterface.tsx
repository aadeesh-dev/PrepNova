"use client";

import { useRef, useEffect, useState } from "react";
import { Sparkles, MessageSquare, Image as ImageIcon, FileText, Map as MapIcon } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ChatMessage } from "./ChatMessage";
import { UniversalInput } from "./UniversalInput";
import { useRouter } from "next/navigation";
import { generateId } from "@/lib/utils";

interface FilePreview {
  id: string;
  fileName: string;
  fileType: string;
  mimeType: string;
  fileSize: number;
  fileUrl: string;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments?: Array<{
    id: string;
    fileName: string;
    fileType: string;
    mimeType: string;
    fileSize: number;
    fileUrl: string;
  }>;
}

interface ChatInterfaceProps {
  conversationId: string;
  initialMessages?: Message[];
  userId: string;
  userImage?: string;
}

function stripActionTags(text: string): string {
  let out = text
    .replace(/\[SCHEDULER_ACTION:[^\]]*\]/g, "")
    .replace(/\[MAP_ACTION:[^\]]*\]/g, "")
    .replace(/\[TRIP_CARD:[^\]]*\]/g, "");
  out = out.replace(/\[(SCHEDULER_ACTION|MAP_ACTION|TRIP_CARD|PRODUCT_CARD):[^\]]*$/, "");
  return out;
}

function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="flex items-center gap-3 px-6 py-3"
    >
      <div className="h-7 w-7 rounded-full bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-100 dark:border-indigo-500/20 flex items-center justify-center flex-shrink-0">
        <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
      </div>
      <div className="flex items-center gap-1 px-3 py-2 rounded-2xl rounded-bl-sm bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-sm">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-indigo-300 dark:bg-indigo-500"
            animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
            transition={{ duration: 1, repeat: Infinity, delay: i * 0.18, ease: "easeInOut" }}
          />
        ))}
      </div>
    </motion.div>
  );
}

export function ChatInterface({
  conversationId,
  initialMessages = [],
  userImage,
}: ChatInterfaceProps) {
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement>(null);

  const dedupeById = (arr: Message[]) => {
    const seen = new Set<string>();
    return arr.filter((m) => { if (seen.has(m.id)) return false; seen.add(m.id); return true; });
  };

  const [messages, setMessages] = useState<Message[]>(dedupeById(initialMessages));
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  const handleStop = () => {
    abortControllerRef.current?.abort();
    setIsLoading(false);
  };

  const handleSend = async (input: string, attachments: FilePreview[], model?: string, provider?: string) => {
    if ((!input.trim() && attachments.length === 0) || isLoading) return;

    const userMessage: Message = {
      id: generateId(),
      role: "user",
      content: input,
      attachments: attachments.map((a) => ({
        id: a.id, fileName: a.fileName, fileType: a.fileType,
        mimeType: a.mimeType, fileSize: a.fileSize, fileUrl: a.fileUrl,
      })),
    };

    setMessages((prev) => dedupeById([...prev, userMessage]));
    setIsLoading(true);
    setError(null);
    abortControllerRef.current = new AbortController();

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: input }],
          conversationId,
          attachments: attachments.length > 0 ? attachments : undefined,
          model, provider,
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        if (response.status === 429) throw new Error("Rate limit reached — please wait a moment.");
        throw new Error((await response.text()) || "Failed to get response");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let rawContent = "";
      const assistantMessageId = generateId();
      setMessages((prev) => [...prev, { id: assistantMessageId, role: "assistant", content: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        rawContent += decoder.decode(value, { stream: true });
        setMessages((prev) =>
          prev.map((m) => m.id === assistantMessageId ? { ...m, content: stripActionTags(rawContent) } : m)
        );
      }

      if (rawContent.includes("[MAP_ACTION:PLAN_TRIP")) window.dispatchEvent(new CustomEvent("trip-saved"));
      if (initialMessages.length === 0) router.push(`/dashboard/chat/${conversationId}`);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-50/70 dark:bg-gray-900">
      <div className="flex-1 min-h-0 overflow-y-auto" ref={scrollRef}>
        {messages.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="flex flex-col items-center justify-center h-full text-center px-8 gap-8"
          >
            <div className="w-14 h-14 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm flex items-center justify-center">
              <Sparkles className="w-7 h-7" style={{ color: "rgb(var(--accent-rgb))" }} strokeWidth={1.5} />
            </div>
            <div className="space-y-2 max-w-md">
              <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
                PrepNova AI Tutor — Online or Offline
              </h2>
              <p className="text-gray-500 dark:text-gray-400 text-sm leading-relaxed">
                Ask any JEE, NEET, CLAT, or Board doubt, upload a textbook photo, speak with Voice,
                use ASL sign input, or select a local Ollama model.
              </p>
            </div>
            <motion.div
              className="flex flex-wrap gap-2 justify-center max-w-md"
              initial="hidden"
              animate="visible"
              variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08, delayChildren: 0.15 } } }}
            >
              {[
                { icon: MessageSquare, label: "Context memory" },
                { icon: ImageIcon,     label: "Image analysis" },
                { icon: FileText,      label: "Documents" },
                { icon: MapIcon,       label: "Trip planning" },
              ].map(({ icon: Icon, label }) => (
                <motion.div
                  key={label}
                  variants={{ hidden: { opacity: 0, y: 6 }, visible: { opacity: 1, y: 0 } }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 text-sm shadow-sm"
                >
                  <Icon className="w-3.5 h-3.5" style={{ color: "rgb(var(--accent-rgb))" }} strokeWidth={1.5} />
                  {label}
                </motion.div>
              ))}
            </motion.div>
          </motion.div>
        ) : (
          <div className="flex flex-col py-4">
            <AnimatePresence initial={false}>
              {messages.map((m) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                >
                  <ChatMessage role={m.role} content={m.content} userImage={userImage} attachments={m.attachments} />
                </motion.div>
              ))}
            </AnimatePresence>

            <AnimatePresence>
              {isLoading && messages[messages.length - 1]?.role === "user" && <TypingIndicator />}
            </AnimatePresence>

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mx-6 my-3 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20 text-sm text-red-500 dark:text-red-400"
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
      <UniversalInput onSend={handleSend} onStop={handleStop} isLoading={isLoading} />
    </div>
  );
}
