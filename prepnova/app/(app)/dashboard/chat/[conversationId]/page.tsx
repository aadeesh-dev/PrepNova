import { Suspense } from "react";
import { connection } from "next/server";
import { ChatInterface } from "@/components/chat";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getMessages } from "@/lib/ai/actions";

interface ChatPageProps {
  params: Promise<{
    conversationId: string;
  }>;
}

async function ConversationContent({ params }: ChatPageProps) {
  await connection();
  const session = await auth();
  const { conversationId } = await params;

  if (!session?.user?.id) {
    redirect("/");
  }

  let formattedMessages: Array<{
    id: string;
    role: "user" | "assistant";
    content: string;
    attachments: Array<{
      id: string;
      fileName: string;
      fileType: string;
      mimeType: string;
      fileSize: number;
      fileUrl: string;
    }>;
  }> = [];

  try {
    const messages = await getMessages(conversationId);
    formattedMessages = messages.map((m: typeof messages[0]) => ({
      id: m.id,
      role: m.role as "user" | "assistant",
      content: m.content,
      attachments: m.attachments || [],
    }));
  } catch (error) {
    console.log("Conversation not found or error loading:", {
      conversationId,
      userId: session.user.id,
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    });
  }

  return (
    <ChatInterface
      key={conversationId}
      conversationId={conversationId}
      userId={session.user.id}
      userImage={session.user.image || undefined}
      initialMessages={formattedMessages}
    />
  );
}

export default function ConversationPage({ params }: ChatPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col h-full bg-transparent items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-gray-300 dark:border-white/20 border-t-[rgb(var(--accent-rgb))] animate-spin" />
        </div>
      }
    >
      <ConversationContent params={params} />
    </Suspense>
  );
}
