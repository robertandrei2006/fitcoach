"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ErrorText } from "@/components/api";
import ReportButton from "@/components/moderation/ReportButton";
import { Avatar } from "@/components/ui";
import { Icon } from "@/components/icons";
import { TIME_ZONE } from "@/lib/format";
import { useEnterOnAdd } from "@/components/EnterOnAdd";

const POLL_MS = 4000;

// Same time zone on the server and in the browser, so both render the same text
// (no hydration mismatch) and the hours are right even on a UTC server.
const dayKey = (d) => d.toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
const hour = (value) => new Date(value).toLocaleTimeString("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" });
function dayLabel(value) {
  const d = new Date(value);
  if (dayKey(d) === dayKey(new Date())) return "Today";
  return d.toLocaleDateString("en-GB", { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "short" });
}

// A check-in posted in the chat (created by the database trigger)
function CheckinCard({ checkin, note }) {
  return (
    <div className="grid gap-2.5">
      <p className="flex items-center gap-2 text-sm font-bold">
        <span className="flex size-6 items-center justify-center rounded-lg bg-mauve-soft text-mauve-dark"><Icon name="check" size={14} /></span>
        <span className="flex-1">Weekly check-in</span>
        {checkin.weight_kg && <span className="font-bold text-mauve tabular-nums">{checkin.weight_kg} kg</span>}
      </p>
      <div className="grid grid-cols-3 gap-1.5">
        {checkin.photos.map((p) => (
          <a key={p.id} href={`/api/files/checkins/${p.id}`} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl bg-track">
            <img src={`/api/files/checkins/${p.id}`} alt={`${p.pose} photo`} loading="lazy" width={300} height={400} className="aspect-[3/4] w-full object-cover" />
          </a>
        ))}
      </div>
      {note && <p className="whitespace-pre-line wrap-anywhere">{note}</p>}
    </div>
  );
}

// Conversation between a client and his trainer. New messages are fetched
// every few seconds ("polling": simpler than websockets, enough for a chat).
//  variant "page": the client's full-screen chat (no frame, round send button)
//  variant "panel": a card, used by the trainer next to the conversation list
// Bubbles: the trainer's messages are cocoa, the client's mauve-soft, check-ins a surface card.
export default function ChatView({
  conversationId, meId, meIsTrainer = false, otherName, subtitle, avatarTone, headerAction,
  initialMessages, isActive, variant = "panel", heightClass = "h-[calc(100dvh-13rem)]",
}) {
  const router = useRouter();
  const [messages, setMessages] = useState(initialMessages);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const log = useRef(null);
  const lastId = useRef(initialMessages.at(-1)?.id ?? 0);
  const page = variant === "page";
  useEnterOnAdd(log); // a sent or received message slides in

  // The page marked the conversation as read: refresh the unread badge once
  useEffect(() => {
    router.refresh();
  }, [router]);

  // Poll for new messages
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const data = await api(`/api/conversations/${conversationId}/messages?after=${lastId.current}`);
        if (data.messages.length) {
          lastId.current = data.messages.at(-1).id;
          setMessages((m) => [...m, ...data.messages.filter((x) => !m.some((y) => y.id === x.id))]);
        }
      } catch {
        /* offline for a moment: try again at the next tick */
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [conversationId]);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Scroll only the message list. scrollIntoView() would also scroll the window (and push the chat
    // under the header) whenever the page is taller than the screen.
    const el = log.current;
    el?.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [messages.length]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError("");
    try {
      const { message } = await api(`/api/conversations/${conversationId}/messages`, { method: "POST", body: { body: text } });
      lastId.current = Math.max(lastId.current, message.id);
      setMessages((m) => [...m, message]);
      setText("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`flex min-h-0 flex-col ${page ? "" : "overflow-hidden rounded-[28px] bg-surface shadow-card"} ${heightClass}`}>
      <div className={`flex items-center gap-3 border-b border-border ${page ? "pb-4" : "px-[22px] py-4"}`}>
        <Avatar name={otherName} size={44} tone={avatarTone} />
        <div className="min-w-0 flex-1">
          <h1 className={page ? "text-[22px] leading-tight" : "font-sans text-base font-bold"}>{otherName}</h1>
          {subtitle && <p className="truncate text-[13px] text-muted">{subtitle}</p>}
        </div>
        {headerAction}
      </div>

      {/* relative: absolutely positioned children (the sr-only status of each Report button) are placed and
          clipped inside the list; otherwise they sit at their place in the long content and stretch the page */}
      <div ref={log} className={`relative flex-1 space-y-3 overflow-y-auto overscroll-contain py-4 ${page ? "-mx-1 px-1" : "bg-bg-header/60 px-[22px]"}`}
        role="log" aria-live="polite" aria-label={`Messages with ${otherName}`}>
        {messages.length === 0 && <p className="py-6 text-center text-sm text-muted">No messages yet. Say hi!</p>}
        {messages.map((m, i) => {
          const mine = Number(m.sender_id) === meId;
          const fromTrainer = mine === meIsTrainer;
          const showDay = i === 0 || dayKey(new Date(m.created_at)) !== dayKey(new Date(messages[i - 1].created_at));
          const tone = m.checkin && !m.hidden
            ? "border border-border-strong bg-surface text-text"
            : fromTrainer ? "bg-cocoa text-on-cocoa" : "bg-mauve-soft text-text";
          const meta = fromTrainer && !m.checkin ? "text-on-cocoa-muted" : "text-muted";
          return (
            <div key={m.id} data-enter="">
              {showDay && <p className="kicker pb-1 pt-2 text-center tracking-[1px]">{dayLabel(m.created_at)}</p>}
              <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-[22px] px-4 py-3 text-[15px] leading-relaxed ${mine ? "rounded-br-md" : "rounded-bl-md"} ${tone} ${m.checkin ? "w-80" : ""}`}>
                  {m.hidden ? (
                    <p className="italic opacity-80">Message removed by a moderator</p>
                  ) : m.checkin ? <CheckinCard checkin={m.checkin} note={m.body} /> : <p className="whitespace-pre-line wrap-anywhere">{m.body}</p>}
                  <div className={`mt-1 flex items-center justify-end gap-2 text-[11px] ${meta}`}>
                    {!mine && !m.hidden && <ReportButton targetType="message" targetId={m.id} className="text-current" />}
                    <span className="tabular-nums">{hour(m.created_at)}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {isActive ? (
        <form onSubmit={send} className={page
          ? "flex items-end gap-2 rounded-[22px] border border-border bg-surface p-1.5 pl-2 shadow-float"
          : "flex items-end gap-2.5 border-t border-border px-4 py-3.5"}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={2000} placeholder="Write a message…"
            className={page ? "input min-h-11 resize-none border-transparent bg-transparent focus:border-transparent focus:ring-0" : "input resize-none"}
            aria-label="Message"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form.requestSubmit();
              }
            }} />
          {page ? (
            <button className="press flex size-11 shrink-0 items-center justify-center rounded-2xl bg-mauve text-on-mauve transition disabled:opacity-50"
              disabled={busy || !text.trim()} aria-label="Send">
              <Icon name="send" size={20} />
            </button>
          ) : (
            <button className="btn-dark shrink-0" disabled={busy || !text.trim()}>Send</button>
          )}
        </form>
      ) : (
        <p className="border-t border-border p-3 text-center text-[13px] text-muted">The subscription has ended: this chat is read-only.</p>
      )}
      <div className={page ? "" : "px-4"}><ErrorText error={error} /></div>
    </div>
  );
}
