"use client";

import { useRouter } from "next/navigation";
import { api, useAction } from "@/components/api";

// Trainer: opens (or creates) the conversation with a client
export default function OpenChatButton({ clientId, className = "btn-secondary", label = "Message" }) {
  const router = useRouter();
  const { run, busy } = useAction();
  return (
    <button type="button" className={className} disabled={busy}
      onClick={async () => {
        const res = await run(() => api("/api/conversations", { method: "POST", body: { client_id: clientId } }), { refresh: false });
        if (res) router.push(`/trainer/chat/${res.id}`);
      }}>
      {label}
    </button>
  );
}
