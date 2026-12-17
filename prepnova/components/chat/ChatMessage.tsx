"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Bot, User } from "lucide-react";
import { FileAttachment } from "./FileAttachment";
import { TripCard, SchedulerCard, parseAllCards } from "./TripCard";
import { ProductCardGrid } from "./generative/ProductCardGrid";
import { RichMarkdown } from "@/components/shared/RichMarkdown";

interface MessageAttachment {
  id: string;
  fileName: string;
  fileType: string;
  mimeType: string;
  fileSize: number;
  fileUrl: string;
}

interface ChatMessageProps {
  role: "user" | "assistant";
  content: string;
  userImage?: string;
  attachments?: MessageAttachment[];
}

export function ChatMessage({ role, content, userImage, attachments }: ChatMessageProps) {
  const isUser = role === "user";
  const { text: displayContent, tripCards, schedulerCards, productCards } = useMemo(
    () =>
      !isUser
        ? parseAllCards(content)
        : { text: content, tripCards: [], schedulerCards: [], productCards: [] },
    [content, isUser]
  );

  return (
    <div className={cn("flex w-full gap-3 px-4 md:px-6 py-2", isUser ? "justify-end" : "justify-start")}>

      {/* AI avatar */}
      {!isUser && (
        <Avatar className="h-7 w-7 border border-gray-200 dark:border-gray-700 flex-shrink-0 mt-1 shadow-sm">
          <AvatarFallback className="bg-indigo-50 dark:bg-indigo-500/15 text-indigo-400">
            <Bot className="h-3.5 w-3.5" />
          </AvatarFallback>
        </Avatar>
      )}

      <div className={cn(
        "flex flex-col gap-1.5 min-w-0",
        isUser ? "items-end max-w-[78%] md:max-w-[65%]" : "items-start w-full max-w-[92%] md:max-w-[84%]"
      )}>
        {/* Bubble */}
        <div
          className={cn(
            "px-4 py-2.5 text-sm leading-relaxed",
            isUser
              ? "text-white rounded-2xl rounded-br-sm shadow-sm"
              : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 rounded-2xl rounded-bl-sm border border-gray-200 dark:border-gray-700 shadow-sm"
          )}
          style={isUser ? { background: "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))" } : undefined}
        >
          {attachments && attachments.length > 0 && (
            <div className="mb-2.5 space-y-2">
              {attachments.map((a) => <FileAttachment key={a.id} attachment={a} />)}
            </div>
          )}
          {isUser
            ? <p className="whitespace-pre-wrap">{displayContent}</p>
            : <RichMarkdown content={displayContent} />
          }
        </div>

        {/* Generative UI cards */}
        {productCards.length > 0 && (
          <ProductCardGrid products={productCards} />
        )}
        {tripCards.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tripCards.map((card) => <TripCard key={card.tripId} {...card} />)}
          </div>
        )}
        {schedulerCards.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {schedulerCards.map((card) => <SchedulerCard key={`${card.title}|${card.date}`} {...card} />)}
          </div>
        )}
      </div>

      {/* User avatar */}
      {isUser && (
        <Avatar className="h-7 w-7 border border-gray-200 flex-shrink-0 mt-1 shadow-sm">
          <AvatarImage src={userImage} />
          <AvatarFallback className="bg-gray-100 text-gray-400">
            <User className="h-3.5 w-3.5" />
          </AvatarFallback>
        </Avatar>
      )}
    </div>
  );
}
