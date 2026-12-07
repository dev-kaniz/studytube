"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ChevronDown, Pause, Play, RotateCcw, Timer, X, Video } from "lucide-react";
import { toast } from "sonner";

type Mode = "focus" | "short" | "long";
type TimerState = { mode: Mode; remaining: number; endAt: number | null; running: boolean; cycles: number };
type LastVideo = { id: string; title: string; position: number; updatedAt?: number };
const DURATIONS: Record<Mode, number> = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
const LABELS: Record<Mode, string> = { focus: "Focus", short: "Short break", long: "Long break" };
const initial: TimerState = { mode: "focus", remaining: DURATIONS.focus, endAt: null, running: false, cycles: 0 };
const format = (value: number) => String(Math.floor(value / 60)).padStart(2,"0") + ":" + String(value % 60).padStart(2,"0");

export function GlobalFocusTimer() {
  const pathname = usePathname();
  const [timer,setTimer] = useState<TimerState>(initial);
  const [ready,setReady] = useState(false);
  const [expanded,setExpanded] = useState(false);
  const [lastVideo,setLastVideo] = useState<LastVideo | null>(null);
  const [floatingPosition,setFloatingPosition] = useState<{x:number;y:number}|null>(null);
  const dragRef = useRef<{pointerId:number; offsetX:number; offsetY:number}|null>(null);
  const floatingRef = useRef<HTMLElement|null>(null);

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
      const rawPosition = localStorage.getItem("studytube-focus-widget-position");
      if (rawPosition) {
        const savedPosition = JSON.parse(rawPosition) as {x:number;y:number};
        if (Number.isFinite(savedPosition.x) && Number.isFinite(savedPosition.y)) setFloatingPosition(savedPosition);
      }
      const rawLast = localStorage.getItem("studytube-last-video");
      if (rawLast) {
        const parsed = JSON.parse(rawLast) as LastVideo;
        if (/^[A-Za-z0-9_-]{11}$/.test(parsed.id)) setLastVideo(parsed);
      }
    } catch { /* Start with a clean timer if saved state is invalid. */ }
    setReady(true);
    const syncLastVideo = () => {
      try {
        const raw = localStorage.getItem("studytube-last-video");
        if (raw) {
          const parsed = JSON.parse(raw) as LastVideo;
          if (/^[A-Za-z0-9_-]{11}$/.test(parsed.id)) setLastVideo(parsed);
        }
      } catch { /* Ignore invalid local resume data. */ }
    };
    window.addEventListener("studytube-last-video-updated", syncLastVideo);
    window.addEventListener("storage", syncLastVideo);
    return () => {
      window.removeEventListener("studytube-last-video-updated", syncLastVideo);
      window.removeEventListener("storage", syncLastVideo);
    };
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

  function startDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!floatingRef.current) return;
    const rect = floatingRef.current.getBoundingClientRect();
    dragRef.current = { pointerId: event.pointerId, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function moveDrag(event: ReactPointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !floatingRef.current) return;
    const rect = floatingRef.current.getBoundingClientRect();
    const x = Math.max(8, Math.min(window.innerWidth - rect.width - 8, event.clientX - drag.offsetX));
    const y = Math.max(8, Math.min(window.innerHeight - rect.height - 8, event.clientY - drag.offsetY));
    setFloatingPosition({x,y});
  }

  function endDrag(event: ReactPointerEvent<HTMLElement>) {
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setFloatingPosition(current => {
      if (current) { try { localStorage.setItem("studytube-focus-widget-position", JSON.stringify(current)); } catch { /* Position persistence is optional. */ } }
      return current;
    });
  }

  if (pathname === "/login" || pathname === "/signup") return null;
  return <aside ref={floatingRef} aria-label="Sticky study controls" onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} style={floatingPosition ? {left:floatingPosition.x,top:floatingPosition.y,bottom:"auto",transform:"none"} : undefined} className={"fixed z-[70] w-fit max-w-[calc(100vw-20px)] "+(floatingPosition ? "" : "bottom-3 left-1/2 -translate-x-1/2")}>
    {expanded ? <div className="w-[min(92vw,360px)] overflow-hidden rounded-2xl border border-violet-300/20 bg-[#10101b]/95 shadow-[0_18px_70px_rgba(0,0,0,.55)] backdrop-blur-2xl">
      <div className="flex items-center gap-2 px-3 py-2.5">
        <button onPointerDown={startDrag} aria-label="Move focus widget" title="Drag to move" className="touch-none cursor-grab rounded-md p-1.5 text-slate-500 hover:bg-white/10 hover:text-white active:cursor-grabbing">⠿</button>
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-400/15 text-violet-200"><Timer size={16}/></div>
        <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><span className="text-[10px] font-bold uppercase tracking-widest text-violet-200">{LABELS[timer.mode]}</span>{timer.running && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400"/>}</div><p className="font-mono text-lg font-bold tabular-nums leading-tight text-white">{format(timer.remaining)}</p></div>
        <button onClick={toggle} disabled={timer.remaining === 0 && !timer.running} aria-label={timer.running ? "Pause focus timer" : "Start focus timer"} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-violet-500 text-white transition hover:bg-violet-400 disabled:opacity-40">{timer.running ? <Pause size={15}/> : <Play size={15} fill="currentColor"/>}</button>
        <button onClick={reset} aria-label="Reset focus timer" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 text-slate-300 hover:bg-white/10"><RotateCcw size={14}/></button>
        <button onClick={()=>setExpanded(false)} aria-label="Collapse timer" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"><X size={15}/></button>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-white/5 px-3 py-2"><div className="flex gap-1">{(["focus","short","long"] as Mode[]).map(mode=><button key={mode} onClick={()=>choose(mode)} className={"rounded-md px-2 py-1.5 text-[10px] font-semibold transition "+(timer.mode===mode?"bg-violet-500/25 text-violet-100":"text-slate-500 hover:bg-white/5 hover:text-slate-200")}>{LABELS[mode]}</button>)}</div><span className="text-[10px] text-slate-500">{timer.cycles} cycles</span><Link href="/focus" className="text-[10px] font-semibold text-cyan-300 hover:text-cyan-200">Focus Lab ↗</Link></div>
      {lastVideo && <Link href={"/watch/"+encodeURIComponent(lastVideo.id)} className="flex items-center gap-2 border-t border-white/5 px-3 py-2.5 text-left hover:bg-white/5"><Video size={15} className="shrink-0 text-cyan-300"/><span className="min-w-0 flex-1 truncate text-xs text-slate-200">Resume: {lastVideo.title || "Last video"}</span><Play size={13} className="shrink-0 text-cyan-300"/></Link>}
    </div> : <div className="flex items-center gap-1.5 rounded-full border border-violet-300/20 bg-[#10101b]/95 p-1.5 shadow-[0_12px_45px_rgba(0,0,0,.5)] backdrop-blur-2xl">
      <button onPointerDown={startDrag} aria-label="Move focus widget" title="Drag to move" className="touch-none cursor-grab rounded-full px-1.5 py-1.5 text-sm leading-none text-slate-500 hover:bg-white/10 hover:text-white active:cursor-grabbing">⠿</button>
      <button onClick={()=>setExpanded(true)} aria-label="Open focus timer" className="flex items-center gap-2 rounded-full px-2.5 py-1.5 text-white transition hover:bg-white/10"><span className="grid h-6 w-6 place-items-center rounded-full bg-violet-500/25 text-violet-200"><Timer size={13}/></span><span className="font-mono text-xs font-bold tabular-nums">{format(timer.remaining)}</span><span className={"h-1.5 w-1.5 rounded-full "+(timer.running?"animate-pulse bg-emerald-400":"bg-slate-500")}/><ChevronDown size={13} className="text-slate-400"/></button>
      {lastVideo && <Link href={"/watch/"+encodeURIComponent(lastVideo.id)} aria-label={"Resume last video: "+lastVideo.title} title={"Resume: "+lastVideo.title} className="grid h-8 w-8 place-items-center rounded-full bg-cyan-400/15 text-cyan-200 transition hover:bg-cyan-400/25"><Play size={14} fill="currentColor"/></Link>}
    </div>}
  </aside>;
}
