import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { loadConversation, listMessages, markRead, listConversations } from "@/lib/chat";
import { Icon } from "@/components/icons";
import ChatView from "@/components/chat/ChatView";
import ConversationList from "@/components/chat/ConversationList";

export const metadata = { title: "Chat" };

// Laptop: conversation list on the left, this chat on the right. Phone: only the chat, with a back button.
export default async function TrainerChatPage({ params }) {
  const user = await requirePageUser(["trainer"]);
  const id = Number((await params).id);
  let cv;
  try {
    cv = Number.isInteger(id) ? await loadConversation(user, id) : null;
  } catch {
    cv = null;
  }
  if (!cv) notFound();
  const messages = await listMessages(cv.id);
  await markRead(cv);
  // after markRead, so this conversation no longer shows as unread in the list
  const conversations = await listConversations(user);

  return (
    <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[320px_minmax(0,1fr)]">
      <section className="card card-main hidden p-[18px] md:block" aria-labelledby="messages">
        <h2 id="messages" className="mb-3 px-1 text-[28px] leading-tight">Messages</h2>
        <ConversationList conversations={conversations} activeId={cv.id} />
      </section>
      <div className="grid gap-2">
        <Link href="/trainer/chat" className="icon-btn bg-surface shadow-card md:hidden" aria-label="All messages"><Icon name="chevronLeft" size={20} /></Link>
        <ChatView conversationId={cv.id} meId={user.id} meIsTrainer otherName={cv.client_name}
          subtitle={cv.is_active ? "Your client" : "Subscription ended"}
          headerAction={cv.is_active && <Link href={`/trainer/clients/${cv.client_id}`} className="link inline-flex min-h-11 items-center text-sm underline">Open client</Link>}
          initialMessages={JSON.parse(JSON.stringify(messages))} isActive={cv.is_active}
          heightClass="h-[calc(100dvh-7.5rem)] md:h-[calc(100dvh-11rem)]" />
      </div>
    </div>
  );
}
