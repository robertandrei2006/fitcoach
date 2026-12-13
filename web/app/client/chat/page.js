import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { getActiveSubscription } from "@/lib/access";
import { getOrCreateConversation, loadConversation, listMessages, markRead } from "@/lib/chat";
import { Icon } from "@/components/icons";
import ChatView from "@/components/chat/ChatView";

export const metadata = { title: "Chat" };

// The client has one conversation: with his current trainer
export default async function ClientChatPage() {
  const user = await requirePageUser(["client"]);
  const sub = await getActiveSubscription(user.id);
  if (!sub?.trainer_id) {
    return (
      <div className="grid gap-5">
        <h1 className="text-[32px] leading-tight tracking-[-0.5px]">Chat</h1>
        <section className="card card-main grid justify-items-center gap-3 py-8 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-surface-sunk text-muted"><Icon name="chat" size={22} /></span>
          <p className="max-w-xs text-sm text-muted">The chat connects you with your trainer. Subscribe to a trainer to start talking.</p>
          <Link href="/client/discover" className="btn-primary">Find a trainer</Link>
        </section>
      </div>
    );
  }
  const created = await getOrCreateConversation(user.id, sub.trainer_id);
  const cv = await loadConversation(user, created.id);
  const messages = await listMessages(cv.id);
  await markRead(cv);

  return (
    <ChatView conversationId={cv.id} meId={user.id} otherName={cv.trainer_name} subtitle="Your coach"
      avatarTone="cocoa" variant="page" heightClass="h-[calc(100dvh-4.25rem-var(--fc-bottom-bar,0px))]"
      initialMessages={JSON.parse(JSON.stringify(messages))} isActive={cv.is_active} />
  );
}
