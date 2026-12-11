"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CommentForm({ causeId }: { causeId: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function post() {
    if (!text.trim() || busy) return;
    setBusy(true);
    await fetch(`/api/causes/${causeId}/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    setText("");
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && post()}
        placeholder="Add a comment"
        aria-label="Add a comment"
        maxLength={500}
        className="voice min-w-0 flex-1 rounded-[10px] border border-line-strong bg-paper px-3.5 py-2.5 text-[15px] outline-none placeholder:text-muted focus:border-indigo"
      />
      <button
        onClick={post}
        disabled={busy || !text.trim()}
        className="rounded-full bg-indigo px-4 py-2.5 text-[14px] font-semibold text-on-indigo disabled:opacity-40"
      >
        {busy ? "Posting" : "Post"}
      </button>
    </div>
  );
}
