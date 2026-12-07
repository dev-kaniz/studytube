"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, Timer } from "lucide-react";
import { toast } from "sonner";

type Mode = "focus" | "short" | "long";
type TimerState = { mode: Mode; remaining: number; endAt: number | null; running: boolean; cycles: number };
const DURATIONS: Record<Mode, number> = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
const LABELS: Record<Mode, string> = { focus: "Focus", short: "Short break", long: "Long break" };
const initial: TimerState = { mode: "focus", remaining: DURATIONS.focus, endAt: null, running: false, cycles: 0 };
const format = (value: number) => String(Math.floor(value / 60)).padStart(2,"0") + ":" + String(value % 60).padStart(2,"0");

export function GlobalFocusTimer() {
  const pathname = usePathname();
  const [timer,setTimer] = useState<TimerState>(initial);
  const [ready,setReady] = useState(false);
  const [expanded,setExpanded] = useState(true);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("studytube-global-focus-timer");
      if (raw) {
        const saved = JSON.parse(raw) as Partial<TimerState>;
        const mode: Mode = saved.mode === "short" || saved.mode === "long" ? saved.mode : "focus";
        let remaining = Number.isFinite(saved.remaining) ? Math.max(0, Math.floor(saved.remaining!)) : DURATIONS[mode];
        let running = Boolean(saved.running && saved.endAt);
        if (running) {
          remaining = Math.max(0, Math.ceil(((saved.endAt as number) - Date.now()) / 1000));
          if (remaining === 0) {
            running = false;
            toast.success(mode === "focus" ? "Focus session complete. Take a short break!" : "Break complete. Ready to focus?");
          }
        }
        setTimer({ mode, remaining, endAt: running ? Date.now() + remaining * 1000 : null, running, cycles: Math.max(0, Number(saved.cycles) || 0) });
      }
    } catch { /* Start with a clean timer if saved state is invalid. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem("studytube-global-focus-timer", JSON.stringify(timer)); } catch { /* Storage may be unavailable. */ }
  }, [timer,ready]);

  useEffect(() => {
    if (!timer.running || !timer.endAt) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((timer.endAt! - Date.now()) / 1000));
      if (remaining === 0) {
        setTimer(current => ({ ...current, remaining: 0, running: false, endAt: null, cycles: current.mode === "focus" ? current.cycles + 1 : current.cycles }));
        toast.success(timer.mode === "focus" ? "Focus session complete. Take a short break!" : "Break complete. Ready to focus?");
      } else {
        setTimer(current => current.running ? { ...current, remaining } : current);
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [timer.running,timer.endAt,timer.mode]);

  function toggle() {
    setTimer(current => current.running
      ? { ...current, running: false, remaining: Math.max(0, Math.ceil(((current.endAt ?? Date.now()) - Date.now()) / 1000)), endAt: null }
      : { ...current, running: true, endAt: Date.now() + current.remaining * 1000 });
  }
  function choose(mode: Mode) {
    setTimer(current => ({ ...current, mode, remaining: DURATIONS[mode], endAt: null, running: false }));
  }
  function reset() {
    setTimer(current => ({ ...current, remaining: DURATIONS[current.mode], endAt: null, running: false }));
  }

  if (pathname === "/login" || pathname === "/signup") return null;
  return <aside aria-label="Sticky study focus timer" className="fixed bottom-3 left-1/2 z-[70] w-[min(94vw,440px)] -translate-x-1/2">
    <div className="overflow-hidden rounded-2xl border border-violet-300/20 bg-[#10101b]/95 shadow-[0_18px_70px_rgba(0,0,0,.55)] backdrop-blur-2xl">
      <div className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-400/15 text-violet-200"><Timer size={18}/></div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2"><span className="text-[11px] font-bold uppercase tracking-widest text-violet-200">{LABELS[timer.mode]} timer</span>{timer.running && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400"/>}</div>
          <p className="font-mono text-xl font-bold tabular-nums leading-tight text-white">{format(timer.remaining)}</p>
        </div>
        <button onClick={toggle} disabled={timer.remaining === 0 && !timer.running} aria-label={timer.running ? "Pause focus timer" : "Start focus timer"} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-500 text-white transition hover:bg-violet-400 disabled:opacity-40">{timer.running ? <Pause size={17}/> : <Play size={17} fill="currentColor"/>}</button>
        <button onClick={reset} aria-label="Reset focus timer" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/10"><RotateCcw size={15}/></button>
        <button onClick={()=>setExpanded(value=>!value)} aria-label={expanded ? "Collapse timer" : "Expand timer"} className="grid h-9 w-8 shrink-0 place-items-center text-slate-400 hover:text-white">{expanded ? <ChevronDown size={17}/> : <ChevronUp size={17}/>}</button>
      </div>
      {expanded && <div className="flex items-center justify-between gap-2 border-t border-white/5 px-3 py-2.5 sm:px-4"><div className="flex gap-1.5">{(["focus","short","long"] as Mode[]).map(mode=><button key={mode} onClick={()=>choose(mode)} className={"rounded-lg px-3 py-1.5 text-[11px] font-semibold transition "+(timer.mode===mode?"bg-violet-500/25 text-violet-100":"text-slate-500 hover:bg-white/5 hover:text-slate-200")}>{LABELS[mode]}</button>)}</div><span className="text-[10px] text-slate-500">{timer.cycles} focus cycles</span><a href="/focus" className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200">Focus Lab ↗</a></div>}
    </div>
  </aside>;
}
