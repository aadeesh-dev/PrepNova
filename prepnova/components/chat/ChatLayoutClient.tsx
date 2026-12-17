"use client";

import { useState } from "react";
import { Menu, X, MessageSquare } from "lucide-react";
import { ConversationList } from "./ConversationList";
import { motion, AnimatePresence } from "framer-motion";

interface Conversation {
  id: string;
  title: string;
  summary: string | null;
  createdAt: Date;
}

interface ChatLayoutClientProps {
  conversations: Conversation[];
  children: React.ReactNode;
}

export function ChatLayoutClient({ conversations, children }: ChatLayoutClientProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="flex h-[calc(100vh-5.5rem)] sm:h-[calc(100vh-7rem)] bg-white dark:bg-gray-800 rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-700 shadow-sm relative">

      {/* Mobile header */}
      <div className="md:hidden absolute top-0 left-0 right-0 z-20 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-2 flex items-center gap-3">
        <button
          onClick={() => setIsSidebarOpen(true)}
          className="h-[44px] w-[44px] flex items-center justify-center rounded-xl text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          aria-label="Open conversations"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex-1 flex items-center justify-center gap-2">
          <MessageSquare className="h-4 w-4 text-indigo-400" />
          <span className="text-sm font-medium text-gray-700 dark:text-gray-200">AI Chat</span>
        </div>
        <div className="w-[44px]" />
      </div>

      {/* Mobile overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="md:hidden fixed inset-0 bg-black/20 z-40 backdrop-blur-sm"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <div className={`
        fixed md:relative inset-y-0 left-0 z-50 md:z-auto
        transform transition-transform duration-300 ease-in-out
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <button
          onClick={() => setIsSidebarOpen(false)}
          className="md:hidden absolute top-3 right-3 z-10 h-[44px] w-[44px] flex items-center justify-center rounded-xl text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
        <ConversationList conversations={conversations} onSelect={() => setIsSidebarOpen(false)} />
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 bg-gray-50 dark:bg-gray-900 pt-14 md:pt-0">
        {children}
      </div>
    </div>
  );
}
