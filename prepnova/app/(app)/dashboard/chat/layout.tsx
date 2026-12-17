import { Suspense } from "react";
import { connection } from "next/server";
import { getConversations } from "@/lib/ai/actions";
import { auth } from "@/auth";
import { ChatLayoutClient } from "@/components/chat/ChatLayoutClient";
import { ChatSidebarSkeleton } from "@/components/shared/skeletons/ChatSidebarSkeleton";

async function ChatLayoutContent({ children }: { children: React.ReactNode }) {
  await connection();
  const session = await auth();
  const conversations = session?.user?.id ? await getConversations(session.user.id) : [];

  return (
    <ChatLayoutClient conversations={conversations}>
      {children}
    </ChatLayoutClient>
  );
}

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100vh-5.5rem)] sm:h-[calc(100vh-7rem)] bg-white/95 dark:bg-[#0f101d]/95 rounded-2xl overflow-hidden border border-gray-200/80 dark:border-white/[0.08] shadow-sm">
          <div className="hidden md:block">
            <ChatSidebarSkeleton />
          </div>
          <div className="flex-1 bg-[#f8faff]/70 dark:bg-[#080910]/60" />
        </div>
      }
    >
      <ChatLayoutContent>{children}</ChatLayoutContent>
    </Suspense>
  );
}
