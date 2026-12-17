import { auth } from "@/auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ChatPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  // Generate a new ID and redirect to it immediately
  const newConversationId = crypto.randomUUID();
  redirect(`/dashboard/chat/${newConversationId}`);
}
