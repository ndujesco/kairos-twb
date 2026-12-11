"use client";

import { useEffect, useState } from "react";

type Mode = "system" | "light" | "dark";

/**
 * Light, dark, or follow the system. A projector is rarely as dark as a laptop
 * screen, so the choice stays reachable on the day.
 */
export default function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [mode, setMode] = useState<Mode>("system");

  useEffect(() => {
    const saved = (localStorage.getItem("kairos-theme") as Mode) || "system";
    setMode(saved);
  }, []);

  const choose = (m: Mode) => {
    setMode(m);
    try {
      localStorage.setItem("kairos-theme", m);
    } catch {
      /* private window: the choice just will not stick */
    }
    const root = document.documentElement;
    if (m === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", m);
  };

  const next: Mode = mode === "dark" ? "light" : mode === "light" ? "system" : "dark";
  const label = mode === "system" ? "Match device" : mode === "light" ? "Light" : "Dark";

  return (
    <button
      onClick={() => choose(next)}
      title={`Appearance: ${label}. Switch to ${next === "system" ? "match device" : next}.`}
      aria-label={`Appearance: ${label}`}
      className={
        compact
          ? "rounded-full p-2 text-ink-2 transition-colors hover:bg-wash"
          : "flex items-center gap-4 rounded-full px-3 py-2.5 text-ink-2 transition-colors hover:bg-wash"
      }
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        {mode === "light" ? (
          <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4" />
        ) : mode === "dark" ? (
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="8" />
            <path d="M12 4v16" />
            <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none" />
          </>
        )}
      </svg>
      {!compact && <span className="hidden text-[15px] xl:block">{label}</span>}
    </button>
  );
}
