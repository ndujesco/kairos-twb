"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import EvidenceViewer from "./EvidenceViewer";
import NavIcon from "./NavIcon";

export type UploadedEvidence = {
  id: string;
  label: string;
  url: string;
  kind: "photo" | "document";
};
export default function EvidenceUpload({
  causeId,
  files = [],
  onUploaded,
  onBusy,
  existingCount = 0,
}: {
  causeId?: string;
  files?: UploadedEvidence[];
  onUploaded?: (file: UploadedEvidence) => void;
  onBusy?: (busy: boolean) => void;
  existingCount?: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null);
  async function upload(selected: FileList | null) {
    if (!selected?.length || busy) return;
    setBusy(true);
    onBusy?.(true);
    setError("");
    setNotice("");
    try {
      if (existingCount + files.length + selected.length > 10)
        throw new Error("You can attach up to 10 files to a cause.");
      let count = 0;
      for (const file of Array.from(selected)) {
        if (file.size > 3 * 1024 * 1024)
          throw new Error(`${file.name} is larger than 3 MB.`);
        const form = new FormData();
        form.set("file", file);
        if (causeId) form.set("causeId", causeId);
        const res = await fetch("/api/evidence", {
          method: "POST",
          body: form,
          signal: AbortSignal.timeout(15000),
        });
        const data = await res.json();
        if (!res.ok)
          throw new Error(data.error || "Could not upload this file.");
        onUploaded?.(data);
        count++;
        setNotice(`${count} ${count === 1 ? "document" : "documents"} added.`);
      }
    } catch (e) {
      setError(
        e instanceof Error && e.name !== "TimeoutError"
          ? e.message
          : "The upload took too long. Try again.",
      );
    } finally {
      setBusy(false);
      onBusy?.(false);
      if (input.current) input.current.value = "";
      if (causeId) router.refresh();
    }
  }
  return (
    <div className="rounded-[10px] border border-dashed border-line-strong px-3.5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <NavIcon name="Document" className="h-5 w-5 text-muted" />
          <p className="text-[15px] font-medium">Supporting documents</p>
          {files.length > 0 && <span className="figures text-meta text-muted">{files.length} attached</span>}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="rounded-full border border-line-strong px-3.5 py-1.5 text-[14px] font-medium hover:bg-wash disabled:opacity-50"
        >
          {busy ? "Uploading" : "Add documents"}
        </button>
      </div>
      <input
        ref={input}
        type="file"
        multiple
        accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.heic,.doc,.docx,.txt"
        aria-label="Upload supporting documents"
        className="sr-only"
        onChange={(e) => upload(e.target.files)}
        disabled={busy}
      />
      <p className="mt-1.5 text-meta text-ink-2">
        Bills, estimates, letters or photos. Up to 10 files of 3 MB each. They become public with the cause.
      </p>
      {files.length > 0 && (
        <ul className="mt-2 space-y-1 text-[14px]">
          {files.map((f) => (
            <li key={f.id} className="break-all">
              <EvidenceViewer url={f.url} label={f.label} />
            </li>
          ))}
        </ul>
      )}
      {notice && (
        <p role="status" className="mt-2 text-[14px] text-paid-ink">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 rounded-[8px] bg-alert-wash px-3 py-2 text-[14px] text-alert">
          {error}
        </p>
      )}
    </div>
  );
}
