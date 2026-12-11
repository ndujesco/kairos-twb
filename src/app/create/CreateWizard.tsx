"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import EvidenceUpload, {
  type UploadedEvidence,
} from "@/components/EvidenceUpload";
import {
  MAX_INTERVIEW_QUESTIONS,
  INTAKE_OPENER,
} from "@/lib/interview";
import KairosMark from "@/components/KairosMark";
import EvidencePreview from "@/components/EvidencePreview";
import NavIcon from "@/components/NavIcon";
import { naira } from "@/lib/format";
import { SHOW_SIMULATED } from "@/lib/simulated";

/* The four steps really are a sequence, so they are numbered. */
const STEPS = ["Your story", "Budget", "Identity", "Publish"] as const;

function faceDelay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", done, { once: true });
    if (signal.aborted) done();
  });
}

type Msg = { from: "ai" | "me"; text: string; hint?: string };
type BudgetRow = { label: string; amount: string; vendorName: string };
type Check = { label: string; result: string };

type Extracted = {
  title: string;
  category: string;
  summary: string;
  story: string;
  budget: { label: string; amount: number; vendorName: string }[];
  evidence: string[];
};

const DEFAULT_CHECKS: Check[] = [
  {
    label: "Story collected",
    result: "Creator’s account recorded for review.",
  },
  {
    label: "Budget collected",
    result: "Payment directions recorded for the listed providers.",
  },
  {
    label: "Supporting documents",
    result:
      "Accepted uploads are available with the cause. More can be added later.",
  },
];

const CATEGORIES = [
  "Medical",
  "Prison Outreach",
  "Education",
  "Food & Shelter",
  "Emergency",
  "Community",
];

export default function CreateWizard({
  user,
}: {
  user: { name: string; emoji: string; raiseLimit: number };
}) {
  const router = useRouter();
  const [stage, setStage] = useState<
    "chat" | "structure" | "identity" | "checks" | "publishing"
  >("chat");
  /* identity step */
  const [nin, setNin] = useState("");
  const [idState, setIdState] = useState<
    "idle" | "opening" | "scanning" | "matched"
  >("idle");
  const [idScore, setIdScore] = useState(0);
  const faceVideoRef = useRef<HTMLVideoElement>(null);
  const faceRunRef = useRef<AbortController | null>(null);
  const [facePreviewUnavailable, setFacePreviewUnavailable] = useState(false);
  useEffect(() => () => faceRunRef.current?.abort(), []);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search).get("stage");
    if (q === "identity") setStage("identity");
    if (q === "checks") {
      setChecks(DEFAULT_CHECKS);
      setTitle("Help Emeka get surgery at Igbobi");
      setStage("checks");
      DEFAULT_CHECKS.forEach((_, i) =>
        setTimeout(() => setChecksShown(i + 1), 900 + i * 1500),
      );
    }
  }, []);

  /* chat state */
  const [messages, setMessages] = useState<Msg[]>([
    { from: "ai", text: INTAKE_OPENER },
  ]);
  const [uploads, setUploads] = useState<UploadedEvidence[]>([]);
  const [uploading, setUploading] = useState(false);
  const flowBusy = useRef(false);
  const publishRequestId = useRef("");
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  /* structure state */
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Medical");
  const [summary, setSummary] = useState("");
  const [story, setStory] = useState("");
  const [budget, setBudget] = useState<BudgetRow[]>([
    { label: "", amount: "", vendorName: "" },
  ]);
  const [evidence, setEvidence] = useState<string[]>([]);
  const [evidenceInput, setEvidenceInput] = useState("");
  const [error, setError] = useState("");

  /* checks state */
  const [checks, setChecks] = useState<Check[]>([]);
  const [checksShown, setChecksShown] = useState(0);

  useEffect(() => {
    // leave the opening question where it is; follow the conversation once it starts
    if (messages.length < 2 && !thinking) return;
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinking]);

  type Turn = {
    reply: string;
    done: boolean;
    extracted: Extracted | null;
    checks: Check[] | null;
  };

  async function interviewTurn(transcript: Msg[]): Promise<Turn> {
    try {
      const res = await fetch("/api/ai/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: transcript.map(({ from, text }) => ({ from, text })),
          attachments: uploads.map((f) => f.label),
        }),
        signal: AbortSignal.timeout(25_000),
      });
      const turn = await res.json().catch(() => null);
      if (!res.ok || !turn || typeof turn.reply !== "string")
        throw new Error(turn?.error || "The interview could not reply. Please try again.");
      return turn as Turn;
    } catch (error) {
      if (error instanceof Error && error.name === "Error") throw error;
      throw new Error("The connection was interrupted. Your answer is ready to send again.");
    }
  }

  async function send() {
    if (!input.trim() || thinking || uploading) return;
    const answer = input.trim();
    const transcript: Msg[] = [...messages, { from: "me", text: answer }];
    setMessages(transcript);
    setInput("");
    if (inputRef.current) inputRef.current.style.height = "auto"; // collapse back to one line
    setError("");
    setThinking(true);

    try {
      const j = await interviewTurn(transcript);
      if (
        !j.done &&
        transcript.filter((m) => m.from === "me").length >=
          MAX_INTERVIEW_QUESTIONS
      )
        throw new Error("The interview could not finish. Please try your answer again.");
      setMessages((m) => [...m, { from: "ai", text: j.reply }]);

      if (!j.done) return;

      // interview finished → the AI hands over the structured cause
      setChecks(j.checks?.length ? j.checks : DEFAULT_CHECKS);
      const x = j.extracted;
      if (x) {
        setTitle(x.title.slice(0, 70));
        if (CATEGORIES.includes(x.category)) setCategory(x.category);
        setSummary(x.summary ?? "");
        setStory(x.story ?? "");
        if (x.budget?.length) {
          setBudget(
            x.budget.map((b) => ({
              label: b.label,
              amount: String(Math.round(b.amount)),
              vendorName: b.vendorName,
            })),
          );
        }
        setEvidence((x.evidence ?? []).slice(0, 8));
      }
      setTimeout(() => setStage("structure"), 200);
    } catch (error) {
      // Keep the failed answer editable and retry the same turn, without adding
      // a scripted message or counting a retry as another interview question.
      setMessages(transcript.slice(0, -1));
      setInput(answer);
      setError(error instanceof Error ? error.message : "The interview could not reply. Please try again.");
    } finally {
      setThinking(false);
    }
  }

  const goal = budget.reduce(
    (s, b) => s + (parseInt(b.amount.replace(/\D/g, ""), 10) || 0),
    0,
  );

  function validateCause() {
    if (!title.trim() || !story.trim()) return "Add a title and the story before you continue.";
    if (
      !budget.some(
        (b) => b.label.trim() && Number(b.amount.replace(/\D/g, "")) > 0,
      )
    )
      return "Add at least one budget line with an amount.";
    if (goal > user.raiseLimit)
      return `You can raise up to ${naira(user.raiseLimit)} for now. Reduce the budget to fit.`;
    if (uploading) return "Wait for the document upload to finish.";
    return "";
  }
  async function startIdentity() {
    const problem = validateCause();
    if (problem) return setError(problem);
    setError("");
    setIdState("idle");
    setIdScore(0);
    setStage("identity");
  }
  async function runFaceCheck() {
    if (flowBusy.current || uploading || nin.length !== 11) return;
    flowBusy.current = true;
    setError("");
    setIdState("opening");
    setIdScore(0);
    setFacePreviewUnavailable(false);
    const controller = new AbortController();
    faceRunRef.current = controller;
    try {
      const preview = async () => {
        // Mount/preload only after Start, masked by the opening panel.
        await faceDelay(600, controller.signal);
        if (controller.signal.aborted) return;
        const video = faceVideoRef.current;
        const playing = video ? await Promise.race([
          video.play().then(() => true).catch(() => false),
          faceDelay(2000, controller.signal).then(() => false),
        ]) : false;
        if (controller.signal.aborted) return;
        setFacePreviewUnavailable(!playing);
        setIdState("scanning");
        setIdScore(50);
        // Give the playing face a visible interval, without waiting for ended.
        await faceDelay(6200, controller.signal);
      };
      const [res] = await Promise.all([
        fetch("/api/auth/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ method: "NIN" }),
          signal: AbortSignal.timeout(6000),
        }),
        preview(),
      ]);
      if (controller.signal.aborted) return;
      if (!res.ok)
        throw new Error("Could not save the identity check. Please try again.");
      faceVideoRef.current?.pause();
      setIdScore(98);
      setIdState("matched");
      await new Promise((r) => setTimeout(r, 250));
      await runChecksAndPublish();
    } catch (e) {
      if (controller.signal.aborted) return;
      faceVideoRef.current?.pause();
      setIdState("idle");
      setStage("identity");
      setError(
        e instanceof Error && e.name !== "TimeoutError"
          ? e.message
          : "The check took too long. Please try again.",
      );
    } finally {
      controller.abort();
      if (faceRunRef.current === controller) faceRunRef.current = null;
      flowBusy.current = false;
    }
  }

  async function runChecksAndPublish() {
    if (!title.trim() || !story.trim())
      return setError("Add a title and the story before you continue.");
    const cleanBudget = budget.filter(
      (b) => b.label.trim() && parseInt(b.amount.replace(/\D/g, ""), 10) > 0,
    );
    if (cleanBudget.length === 0)
      return setError("Add at least one budget line with an amount.");
    if (goal > user.raiseLimit)
      return setError(
        `You can raise up to ${naira(user.raiseLimit)} for now. Reduce the budget, or complete a smaller cause first to raise the limit.`,
      );
    setError("");
    setStage("checks");
    setChecksShown(0);

    // reveal checks one by one - the "AI screening" moment
    for (let i = 1; i <= checks.length; i++) {
      await new Promise((r) => setTimeout(r, 180));
      setChecksShown(i);
    }
    await new Promise((r) => setTimeout(r, 150));
    setStage("publishing");

    try {
      if (!publishRequestId.current)
        publishRequestId.current = crypto.randomUUID();
      const res = await fetch("/api/causes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          story,
          summary: summary || story.split("\n")[0],
          budget: cleanBudget.map((b) => ({
            label: b.label,
            amount: parseInt(b.amount.replace(/\D/g, ""), 10),
            vendorName: b.vendorName || "Vendor TBD",
          })),
          evidence,
          attachments: uploads.map((f) => f.id),
          requestId: publishRequestId.current,
        }),
        signal: AbortSignal.timeout(12000),
      });
      const j = await res.json();
      if (!res.ok) {
        setError(j.error || "The cause was not published. Try again.");
        setStage("structure");
        return;
      }
      router.push(`/cause/${j.slug}`);
      router.refresh();
    } catch {
      setError(
        "Publishing did not finish. Check your connection and try again.",
      );
      setStage("structure");
    }
  }

  const stepIndex =
    stage === "chat" ? 0 : stage === "structure" ? 1 : stage === "identity" ? 2 : 3;
  const field =
    "w-full rounded-[8px] border border-line-strong bg-paper px-3.5 py-2.5 text-[15px] outline-none placeholder:text-muted focus:border-indigo";
  const overLimit = goal > user.raiseLimit;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 border-b border-line bg-paper/90 backdrop-blur-md">
        <div className="flex h-[57px] items-center gap-3 px-2">
          <Link href="/" aria-label="Leave and go home" className="rounded-full p-2 text-ink hover:bg-wash">
            <NavIcon name="Close" className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-[17px] font-semibold leading-tight">Start a cause</h1>
            <p className="text-meta leading-tight text-muted">
              Step {stepIndex + 1} of 4: {STEPS[stepIndex]}
            </p>
          </div>
        </div>
        <ol className="grid grid-cols-4 gap-1 px-4 pb-2.5" aria-label="Progress">
          {STEPS.map((name, i) => (
            <li key={name} aria-current={i === stepIndex ? "step" : undefined}>
              <span className={`block h-[3px] rounded-[2px] ${i <= stepIndex ? "bg-indigo" : "bg-line"}`} />
              <span className={`mt-1 hidden text-[12.5px] sm:block ${i === stepIndex ? "font-medium text-ink" : "text-muted"}`}>
                {name}
              </span>
            </li>
          ))}
        </ol>
      </header>

      {error && stage !== "chat" && (
        <p role="alert" className="mx-4 mt-4 rounded-[8px] bg-alert-wash px-3.5 py-2.5 text-[14px] text-alert">
          {error}
        </p>
      )}
      {(stage === "chat" || stage === "structure" || stage === "identity") && (
        <div className="px-4 pt-4">
          <EvidenceUpload
            files={uploads}
            onUploaded={(file) => setUploads((current) => [...current, file])}
            onBusy={setUploading}
          />
        </div>
      )}

      {/* ------------------------- STAGE 1: THE INTERVIEW ------------------------- */}
      {stage === "chat" && (
        <>
          <div className="flex-1 space-y-5 px-4 py-5" aria-live="polite">
            {messages.map((m, i) =>
              m.from === "ai" ? (
                <div key={i} className="animate-rise grid grid-cols-[22px_1fr] gap-x-2.5">
                  <KairosMark size={18} sand className="mt-1 text-ink" />
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-ink-2">Kairos</p>
                    <p className="mt-0.5 whitespace-pre-line text-[15.5px] leading-relaxed">{m.text}</p>
                    {m.hint && <p className="mt-1.5 text-meta text-muted">{m.hint}</p>}
                  </div>
                </div>
              ) : (
                <div key={i} className="animate-rise flex justify-end">
                  <p className="voice max-w-[85%] whitespace-pre-line rounded-[14px] rounded-br-[4px] bg-indigo-wash px-4 py-2.5 text-[16px]">
                    {m.text}
                  </p>
                </div>
              ),
            )}
            {thinking && (
              <div className="grid grid-cols-[22px_1fr] gap-x-2.5" role="status">
                <KairosMark size={18} sand className="animate-breathe mt-1 text-ink" />
                <p className="pt-0.5 text-[14px] text-muted">Writing the next question</p>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
          <div className="sticky bottom-[calc(60px+env(safe-area-inset-bottom))] border-t border-line bg-paper px-3 py-3 sm:bottom-0">
            {error && (
              <p role="alert" className="mb-2 rounded-[8px] bg-alert-wash px-3 py-2 text-[14px] text-alert">
                {error}
              </p>
            )}
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                disabled={thinking}
                rows={1}
                aria-label="Your answer"
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = Math.min(e.target.scrollHeight, 140) + "px";
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Your answer"
                className="voice max-h-[140px] flex-1 resize-none overflow-y-auto rounded-[18px] border border-line-strong bg-paper px-4 py-2.5 text-[16px] leading-snug outline-none placeholder:font-sans placeholder:text-muted focus:border-indigo"
              />
              <button
                onClick={send}
                disabled={thinking || uploading || !input.trim()}
                aria-label={error ? "Send again" : "Send"}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-indigo text-on-indigo transition-colors hover:bg-indigo-hover disabled:bg-line disabled:text-muted"
              >
                <NavIcon name="Send" className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1.5 hidden text-[12.5px] text-muted sm:block">Enter to send, Shift and Enter for a new line.</p>
          </div>
        </>
      )}

      {/* --------------------- STAGE 2: WHAT DONORS WILL SEE --------------------- */}
      {stage === "structure" && (
        <div className="flex flex-col gap-6 px-4 py-5">
          <p className="text-[15px] text-ink-2">
            This is drafted from your answers. Check every line: once you publish, the budget cannot change and each line can only be paid to the provider you name.
          </p>
          <EvidencePreview files={uploads} />

          <label className="block">
            <span className="mb-1.5 block text-[14px] font-medium">Title</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={70} className={`${field} text-[16px] font-medium`} />
          </label>

          <fieldset>
            <legend className="mb-1.5 text-[14px] font-medium">Category</legend>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={category === c}
                  onClick={() => setCategory(c)}
                  className={`rounded-[6px] border px-3 py-1.5 text-[14px] transition-colors ${
                    category === c ? "border-ink bg-ink font-medium text-paper" : "border-line-strong text-ink-2 hover:bg-wash"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="mb-1.5 block text-[14px] font-medium">The story</span>
            <textarea value={story} onChange={(e) => setStory(e.target.value)} rows={6} className={`${field} voice text-[16px]`} />
          </label>

          <fieldset>
            <legend className="text-[14px] font-medium">Budget</legend>
            <p className="mt-0.5 text-meta text-ink-2">Each line is paid straight to the provider named on it, never to you.</p>
            <div className="mt-3 hidden grid-cols-[1fr_8rem_11rem] gap-2 px-0.5 text-[12.5px] text-muted sm:grid" aria-hidden="true">
              <span>What it pays for</span>
              <span>Amount</span>
              <span>Paid to</span>
            </div>
            <ol className="mt-1.5 flex flex-col gap-2">
              {budget.map((b, i) => (
                <li key={i} className="grid grid-cols-2 gap-2 rounded-[8px] border border-line p-2 sm:grid-cols-[1fr_8rem_11rem] sm:border-0 sm:p-0">
                  <input
                    value={b.label}
                    aria-label={`Line ${i + 1}: what it pays for`}
                    onChange={(e) => setBudget(budget.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                    placeholder="Surgery"
                    className={`${field} col-span-2 sm:col-span-1`}
                  />
                  <label className="flex items-center gap-1 rounded-[8px] border border-line-strong bg-paper pl-3 focus-within:border-indigo">
                    <span className="amount text-muted" aria-hidden="true">₦</span>
                    <input
                      value={b.amount}
                      aria-label={`Line ${i + 1}: amount in naira`}
                      onChange={(e) => setBudget(budget.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))}
                      inputMode="numeric"
                      className="amount w-full min-w-0 bg-transparent py-2.5 pr-3 text-[15px] outline-none"
                    />
                  </label>
                  <input
                    value={b.vendorName}
                    aria-label={`Line ${i + 1}: provider paid`}
                    onChange={(e) => setBudget(budget.map((x, j) => (j === i ? { ...x, vendorName: e.target.value } : x)))}
                    placeholder="LUTH"
                    className={field}
                  />
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => setBudget([...budget, { label: "", amount: "", vendorName: "" }])}
              className="mt-2 rounded-full px-2 py-1 text-[14px] font-medium text-indigo hover:bg-indigo-wash"
            >
              Add a line
            </button>
            <dl className="figures mt-3 border-t border-ink pt-2.5 text-[15px]">
              <div className="flex items-baseline justify-between">
                <dt className="font-medium">Goal</dt>
                <dd className={`amount text-[20px] font-semibold ${overLimit ? "text-alert" : ""}`}>{naira(goal)}</dd>
              </div>
              <div className="flex items-baseline justify-between text-meta text-ink-2">
                <dt>You can raise up to</dt>
                <dd className="amount">{naira(user.raiseLimit)}</dd>
              </div>
            </dl>
          </fieldset>

          <fieldset>
            <legend className="text-[14px] font-medium">Documents you mention</legend>
            <p className="mt-0.5 text-meta text-ink-2">
              Short descriptions shown with the cause. Attach the files themselves with Add documents above, now or after publishing.
            </p>
            {evidence.length > 0 && (
              <ul className="mt-2.5 flex flex-wrap gap-1.5">
                {evidence.map((ev, i) => (
                  <li key={i} className="flex items-center gap-1 rounded-[6px] bg-wash py-1 pl-2.5 pr-1 text-[14px]">
                    <NavIcon name="Document" className="h-4 w-4 text-muted" />
                    {ev}
                    <button
                      type="button"
                      aria-label={`Remove ${ev}`}
                      onClick={() => setEvidence(evidence.filter((_, j) => j !== i))}
                      className="rounded-[4px] p-1 text-muted hover:bg-line hover:text-ink"
                    >
                      <NavIcon name="Close" className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <input
              value={evidenceInput}
              onChange={(e) => setEvidenceInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && evidenceInput.trim()) {
                  setEvidence([...evidence, evidenceInput.trim()]);
                  setEvidenceInput("");
                }
              }}
              aria-label="Describe a document, then press Enter"
              placeholder="Hospital bill from LUTH, then Enter"
              className={`${field} mt-2.5`}
            />
          </fieldset>

          <div className="fade-to-paper sticky bottom-[calc(60px+env(safe-area-inset-bottom))] -mx-4 px-4 pb-4 pt-3 sm:bottom-0">
            <button
              onClick={startIdentity}
              className="w-full rounded-full bg-indigo py-3 text-[16px] font-semibold text-on-indigo transition-colors hover:bg-indigo-hover"
            >
              Continue to the identity check
            </button>
          </div>
        </div>
      )}

      {/* ------------------- STAGE 3: IDENTITY / FACE CHECK ------------------ */}
      {stage === "identity" && (
        <div className="w-full px-4 py-6">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-[21px] font-semibold tracking-[-0.02em]">Confirm it is you</h2>
            {SHOW_SIMULATED && (
              <span className="mt-1 shrink-0 rounded-[4px] border border-line-strong px-1.5 py-0.5 text-[12px] text-ink-2">Simulated</span>
            )}
          </div>
          <p className="mt-1 max-w-[52ch] text-[15px] text-ink-2">
            You are about to ask people for money, so this is the one point where we check who you are. Givers never do this.
          </p>
          {SHOW_SIMULATED && (
            <p className="mt-2 max-w-[52ch] text-meta text-muted">
              In this prototype the NIN lookup is not connected, and the face check plays a recorded clip.
            </p>
          )}

          <label className="mt-6 block max-w-[20rem]">
            <span className="mb-1.5 block text-[14px] font-medium">NIN</span>
            <input
              value={nin}
              onChange={(e) => setNin(e.target.value.replace(/\D/g, "").slice(0, 11))}
              placeholder="11 digits"
              inputMode="numeric"
              autoComplete="off"
              disabled={idState !== "idle"}
              className={`${field} amount tracking-[0.06em]`}
            />
            <span className="mt-1.5 block text-meta text-muted">{nin.length} of 11 digits</span>
          </label>

          <div className="mt-6 flex flex-col gap-6 min-[420px]:flex-row">
            <div className="relative h-[232px] w-[174px] shrink-0 overflow-hidden rounded-[10px] bg-wash">
              {idState === "idle" ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center text-muted" aria-label="Face check ready to start">
                  <svg viewBox="0 0 48 48" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                    <path d="M16 7H9a2 2 0 0 0-2 2v7m25-9h7a2 2 0 0 1 2 2v7M7 32v7a2 2 0 0 0 2 2h7m16 0h7a2 2 0 0 0 2-2v-7" />
                    <circle cx="24" cy="21" r="6" />
                    <path d="M14 36c2-5 6-7 10-7s8 2 10 7" />
                  </svg>
                  <p className="text-[13px] leading-snug">{nin.length === 11 ? "Ready" : "Enter your NIN first"}</p>
                </div>
              ) : (
                <>
                  <video
                    ref={faceVideoRef}
                    id="face-clip"
                    muted
                    playsInline
                    preload="auto"
                    onPlaying={() => setFacePreviewUnavailable(false)}
                    className="h-full w-full object-cover"
                  >
                    <source src="/demo/face-check.mp4?v=omohuma-20261118" type="video/mp4" />
                    <source src="/demo/face-check.webm?v=omohuma-20261118" type="video/webm" />
                  </video>
                  {(idState === "opening" || facePreviewUnavailable) && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0e1124] px-3 text-center text-white/75" role="status">
                      <KairosMark size={22} className="animate-breathe text-white/80" />
                      <p className="text-[13px]">{facePreviewUnavailable ? "Camera preview unavailable" : "Opening the camera"}</p>
                    </div>
                  )}
                </>
              )}
              {(idState === "scanning" || idState === "matched") && (
                <div className="pointer-events-none absolute inset-0">
                  <div className="absolute inset-3 rounded-[8px] border-2 border-white/80" />
                  {idState === "scanning" && <div className="animate-scanline absolute inset-x-3 h-[2px] bg-white/90" />}
                </div>
              )}
              {idState === "matched" && (
                <div className="absolute inset-0 grid place-items-center bg-[#0e1124]/45">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-paid text-white">
                    <NavIcon name="Check" className="h-6 w-6" />
                  </span>
                </div>
              )}
            </div>

            <div className="flex-1">
              <h3 className="text-[16px] font-semibold">Face check</h3>
              <p className="mt-1 text-[14.5px] text-ink-2">
                We compare a live picture of you with the photo on your NIN record.
              </p>
              <dl className="mt-4 divide-y divide-line border-y border-line text-[14.5px]">
                <Row label="Live person" ok={idState === "scanning" || idState === "matched"} note={idState === "idle" || idState === "opening" ? "Waiting" : "Yes"} />
                <Row label="Face match" ok={idState === "matched"} note={idState === "idle" || idState === "opening" ? "Waiting" : idScore + "%"} />
                <Row label="Name on record" ok={idState === "matched"} note={idState === "matched" ? "Matches" : "Waiting"} />
              </dl>

              {idState === "idle" && (
                <button
                  onClick={runFaceCheck}
                  disabled={nin.length < 11 || uploading}
                  className="mt-5 w-full rounded-full bg-indigo py-3 text-[16px] font-semibold text-on-indigo transition-colors hover:bg-indigo-hover disabled:bg-line disabled:text-muted"
                >
                  Start the face check
                </button>
              )}
              {idState === "scanning" && (
                <p className="mt-5 text-[14.5px] text-ink-2" role="status">Saving the identity check</p>
              )}
              {idState === "matched" && (
                <p className="mt-5 text-[14.5px] font-medium text-paid-ink" role="status">Identity confirmed. Checking the cause next.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---------------------- STAGE 4: CHECKS, THEN PUBLISH ---------------------- */}
      {(stage === "checks" || stage === "publishing") && (
        <div className="px-4 py-6">
          <h2 className="text-[21px] font-semibold tracking-[-0.02em]">Before it goes live</h2>
          {title && <p className="mt-1 text-[15px] text-ink-2">{title}</p>}
          <ol className="mt-5 divide-y divide-line border-y border-line">
            {checks.map((c, i) => {
              const done = i < checksShown;
              return (
                <li key={i} className="grid grid-cols-[24px_1fr] gap-x-3 py-3.5">
                  <span className={`mt-0.5 grid h-5 w-5 place-items-center rounded-full ${done ? "bg-paid text-white" : "border border-line-strong"}`}>
                    {done && <NavIcon name="Check" className="h-3.5 w-3.5" />}
                  </span>
                  <div>
                    <p className={`font-medium ${done ? "" : "text-muted"}`}>{c.label}</p>
                    {done && <p className="animate-rise mt-0.5 text-[14.5px] text-ink-2">{c.result}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
          {stage === "publishing" && (
            <p className="mt-5 flex items-center gap-2 text-[15px] text-ink-2" role="status">
              <KairosMark size={18} sand className="animate-breathe text-ink" />
              Publishing your cause
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function Row({ label, ok, note }: { label: string; ok: boolean; note: string }) {
  return (
    <div className="flex items-center justify-between py-2.5">
      <dt className="text-ink-2">{label}</dt>
      <dd className={`flex items-center gap-1.5 ${ok ? "font-medium text-paid-ink" : "text-muted"}`}>
        {ok && <NavIcon name="Check" className="h-4 w-4" />}
        {note}
      </dd>
    </div>
  );
}
