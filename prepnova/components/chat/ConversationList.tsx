"use client";

import { deleteConversation } from "@/lib/ai/actions";
import Link from "next/link";
import { MessageSquare, Plus, Sparkles, Trash2 } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { DeleteConfirmPopover } from "./DeleteConfirmPopover";
import { generateId } from "@/lib/utils";
import { motion } from "framer-motion";

interface Conversation {
  id: string;
  title: string;
  summary: string | null;
  createdAt: Date;
}

interface ConversationListProps {
  conversations: Conversation[];
  onSelect?: () => void;
}

export function ConversationList({ conversations: initialConversations, onSelect }: ConversationListProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [conversations, setConversations] = useState(initialConversations);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletePopoverOpen, setDeletePopoverOpen] = useState<string | null>(null);

  useEffect(() => {
    const refresh = async () => {
      try {
        const r = await fetch('/api/conversations');
        if (r.ok) setConversations(await r.json());
      } catch (e) { console.error(e); }
    };
    refresh();
  }, [pathname]);

  useEffect(() => {
    if (!pathname.includes('/dashboard/chat') || deletingId || deletePopoverOpen) return;
    const id = setInterval(async () => {
      try {
        const r = await fetch('/api/conversations');
        if (r.ok) setConversations(await r.json());
      } catch (e) { console.error(e); }
    }, 10000);
    return () => clearInterval(id);
  }, [pathname, deletingId, deletePopoverOpen]);

  const handleDelete = async (conversationId: string) => {
    setDeletingId(conversationId);
    try {
      await deleteConversation(conversationId);
      setConversations(prev => prev.filter(c => c.id !== conversationId));
      router.refresh();
    } catch (e) { console.error(e); }
    finally { setDeletingId(null); }
  };

  return (
    <div className="flex flex-col h-full w-64 flex-shrink-0 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700">

      {/* New chat button */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <button
          onClick={() => router.push(`/dashboard/chat/${generateId()}`)}
          className="w-full h-[40px] flex items-center justify-center gap-2 rounded-xl text-white text-sm font-semibold transition-all shadow-sm hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--accent-rgb))]/40"
          style={{ background: "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))" }}
        >
          <Plus className="h-4 w-4" />
          New chat
        </button>
      </div>

      {/* Label */}
      <div className="px-4 pt-4 pb-1">
        <span className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Recent</span>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-0.5">
        {conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 gap-2 text-center">
            <MessageSquare className="h-8 w-8 text-gray-200 dark:text-gray-700" />
            <p className="text-xs text-gray-400 dark:text-gray-500">No conversations yet.</p>
          </div>
        ) : (
          conversations.map((conversation) => {
            const isActive = pathname.includes(conversation.id);
            const isDeleting = deletingId === conversation.id;

            return (
              <motion.div
                key={conversation.id}
                layout
                animate={{ opacity: isDeleting ? 0.4 : 1 }}
                className={`group relative rounded-lg transition-colors ${
                  isActive
                    ? "border"
                    : "hover:bg-gray-100 dark:hover:bg-gray-700/60"
                } ${isDeleting ? "pointer-events-none" : ""}`}
                style={
                  isActive
                    ? {
                        backgroundColor: "rgba(var(--accent-rgb), 0.1)",
                        borderColor: "rgba(var(--accent-rgb), 0.25)",
                      }
                    : undefined
                }
              >
                <DeleteConfirmPopover
                  open={deletePopoverOpen === conversation.id}
                  onOpenChange={(open) => setDeletePopoverOpen(open ? conversation.id : null)}
                  onConfirm={() => handleDelete(conversation.id)}
                  isDeleting={isDeleting}
                />

                <Link href={`/dashboard/chat/${conversation.id}`} onClick={() => onSelect?.()} className="block px-3 py-2.5 pr-9">
                  <div className="flex items-start gap-2">
                    <Sparkles
                      className={`h-3.5 w-3.5 mt-0.5 flex-shrink-0 transition-colors ${
                        isActive
                          ? ""
                          : "text-gray-300 dark:text-gray-600 group-hover:text-gray-400 dark:group-hover:text-gray-500"
                      }`}
                      style={isActive ? { color: "rgb(var(--accent-rgb))" } : undefined}
                    />
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm truncate font-medium transition-colors ${
                          isActive
                            ? ""
                            : "text-gray-600 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-gray-100"
                        }`}
                        style={isActive ? { color: "rgb(var(--accent-rgb))" } : undefined}
                      >
                        {conversation.summary || conversation.title || "New Chat"}
                      </p>
                      <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-0.5">
                        {new Date(conversation.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </p>
                    </div>
                  </div>
                </Link>

                <button
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); setDeletePopoverOpen(conversation.id); }}
                  className="absolute top-1/2 -translate-y-1/2 right-1.5 opacity-0 group-hover:opacity-100 transition-all duration-150 h-[28px] w-[28px] flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-500/20"
                  aria-label="Delete conversation"
                >
                  <Trash2 className="h-3.5 w-3.5 text-gray-400 dark:text-gray-500 group-hover:text-red-400 dark:group-hover:text-red-400 transition-colors" />
                </button>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
