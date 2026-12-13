import Link from "next/link";
import { fmtDateTime } from "@/lib/format";
import { Avatar, Empty } from "@/components/ui";

// Trainer's conversations (left pane on a laptop, the whole Messages screen on a phone).
// activeId: the open conversation, highlighted and marked aria-current.
export default function ConversationList({ conversations, activeId = null }) {
  if (conversations.length === 0) return <Empty>No conversations yet.</Empty>;
  return (
    <ul className="grid grid-cols-1 gap-1">
      {conversations.map((c) => {
        const active = c.id === activeId;
        return (
          <li key={c.id}>
            <Link href={`/trainer/chat/${c.id}`} aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-[18px] px-3 py-3 transition ${active ? "bg-surface-sunk" : "hover:bg-surface-sunk/60"}`}>
              <Avatar name={c.other_name} size={44} shape="tile" />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className={`min-w-0 truncate text-[15px] ${c.unread > 0 ? "font-extrabold" : "font-bold"}`}>{c.other_name}</span>
                  <span className="shrink-0 text-[11px] text-muted tabular-nums">{c.last_at ? fmtDateTime(c.last_at) : ""}</span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className={`min-w-0 truncate text-[13px] ${c.unread > 0 ? "font-semibold text-text" : "text-muted"}`}>
                    {c.last_checkin ? "Sent a check-in" : c.last_body ?? "No messages yet"}
                    {!c.is_active && " · ended"}
                  </span>
                  {c.unread > 0 && (
                    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-alert px-1.5 text-[11px] font-bold text-on-alert">
                      {c.unread}<span className="sr-only"> unread</span>
                    </span>
                  )}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
