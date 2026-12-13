import { requirePageUser } from "@/lib/auth";
import { listConversations } from "@/lib/chat";
import { Icon } from "@/components/icons";
import ConversationList from "@/components/chat/ConversationList";

export const metadata = { title: "Messages" };

export default async function TrainerChatList() {
  const user = await requirePageUser(["trainer"]);
  const conversations = await listConversations(user);
  return (
    <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-[320px_minmax(0,1fr)]">
      <section className="md:rounded-[22px] md:bg-surface md:p-[18px] md:shadow-card" aria-labelledby="messages">
        <h1 id="messages" className="mb-1 text-[32px] leading-tight md:px-1 md:text-[28px]">Messages</h1>
        <p className="mb-3 text-sm text-muted md:px-1 md:text-[13px]">Check-ins from your clients arrive here automatically</p>
        <div className="card p-1.5 md:bg-transparent md:p-0"><ConversationList conversations={conversations} /></div>
      </section>
      <div className="hidden h-[calc(100dvh-11rem)] flex-col items-center justify-center gap-3 rounded-[28px] border-[1.5px] border-dashed border-border-strong text-center md:flex">
        <Icon name="chat" size={28} className="text-muted" />
        <p className="text-sm text-muted">Choose a conversation to read and reply.</p>
      </div>
    </div>
  );
}
