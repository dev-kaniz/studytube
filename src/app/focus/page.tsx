"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Brain, Calculator, Check, Circle, Maximize2, Minimize2, Pause, Play, Plus, RotateCcw, Sparkles, Sun, Timer, Trash2, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";

type Mode = "focus" | "short" | "long" | "custom";
type Task = { id: string; text: string; done: boolean };
type Card = { id: string; front: string; back: string };
type Theme = { name: string; accent: string; soft: string; ring: string; glow: string };
const presets: Record<Exclude<Mode, "custom">, number> = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
const modeNames: Record<Mode, string> = { focus: "Deep focus", short: "Short break", long: "Long break", custom: "Custom session" };
const themes: Theme[] = [
  { name: "Aurora", accent: "#a78bfa", soft: "rgba(167,139,250,.15)", ring: "#8b5cf6", glow: "rgba(139,92,246,.35)" },
  { name: "Ocean", accent: "#67e8f9", soft: "rgba(103,232,249,.13)", ring: "#06b6d4", glow: "rgba(6,182,212,.35)" },
  { name: "Sunset", accent: "#fb923c", soft: "rgba(251,146,60,.14)", ring: "#f97316", glow: "rgba(249,115,22,.32)" },
  { name: "Rose", accent: "#f9a8d4", soft: "rgba(249,168,212,.14)", ring: "#ec4899", glow: "rgba(236,72,153,.32)" },
  { name: "Mint", accent: "#6ee7b7", soft: "rgba(110,231,183,.13)", ring: "#10b981", glow: "rgba(16,185,129,.3)" },
];
const fmt = (n: number) => String(Math.floor(Math.max(0, n) / 60)).padStart(2, "0") + ":" + String(Math.max(0, n) % 60).padStart(2, "0");
const safeId = () => typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now() + Math.random());

export default function FocusStudioPage() {
  const [mode, setMode] = useState<Mode>("focus");
  const [remaining, setRemaining] = useState(presets.focus);
  const [duration, setDuration] = useState(presets.focus);
  const [running, setRunning] = useState(false);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [cycles, setCycles] = useState(0);
  const [taskText, setTaskText] = useState("");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [cards, setCards] = useState<Card[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [themeIndex, setThemeIndex] = useState(0);
  const [sound, setSound] = useState(true);
  const [full, setFull] = useState(false);
  const [calc, setCalc] = useState("0");
  const [calcMemory, setCalcMemory] = useState<number | null>(null);
  const [calcOp, setCalcOp] = useState<string | null>(null);
  const [fresh, setFresh] = useState(false);
  const completedRef = useRef(false);
  const timerPanelRef = useRef<HTMLDivElement>(null);
  const theme = themes[themeIndex] || themes[0];

  useEffect(() => {
    try {
      const raw = localStorage.getItem("studytube-focus-v2");
      if (raw) {
        const data = JSON.parse(raw);
        if (Array.isArray(data.tasks)) setTasks(data.tasks);
        if (Array.isArray(data.cards)) setCards(data.cards);
        if (Number.isFinite(data.cycles)) setCycles(data.cycles);
        if (Number.isInteger(data.themeIndex)) setThemeIndex(Math.max(0, Math.min(themes.length - 1, data.themeIndex)));
        if (typeof data.sound === "boolean") setSound(data.sound);
        if (["focus", "short", "long", "custom"].includes(data.mode)) setMode(data.mode);
        if (Number.isFinite(data.duration) && data.duration > 0) setDuration(data.duration);
        if (Number.isFinite(data.remaining) && data.remaining >= 0) setRemaining(data.remaining);
        if (data.running && Number.isFinite(data.deadline)) {
          const left = Math.max(0, Math.ceil((data.deadline - Date.now()) / 1000));
          setRemaining(left);
          if (left > 0) { setRunning(true); setDeadline(data.deadline); }
          else { setRunning(false); setDeadline(null); }
        }
      } else {
        const oldTasks = localStorage.getItem("studytube-focus-tasks");
        const oldCards = localStorage.getItem("studytube-flashcards");
        if (oldTasks) setTasks(JSON.parse(oldTasks));
        if (oldCards) setCards(JSON.parse(oldCards));
      }
    } catch { /* Ignore malformed local data without blocking the app. */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const data = { mode, duration, remaining, running, deadline, cycles, tasks, cards, themeIndex, sound };
    try { localStorage.setItem("studytube-focus-v2", JSON.stringify(data)); } catch { toast.error("This browser could not save your study data."); }
  }, [hydrated, mode, duration, remaining, running, deadline, cycles, tasks, cards, themeIndex, sound]);

  const playChime = useCallback(() => {
    if (!sound) return;
    try {
      const Ctx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      [523.25, 659.25, 783.99].forEach((frequency, i) => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.frequency.value = frequency;
        oscillator.type = "sine";
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18);
        gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + i * 0.18 + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.32);
        oscillator.connect(gain); gain.connect(ctx.destination);
        oscillator.start(ctx.currentTime + i * 0.18); oscillator.stop(ctx.currentTime + i * 0.18 + 0.34);
      });
      window.setTimeout(() => void ctx.close(), 1200);
    } catch { /* Audio is optional and may be blocked by the browser. */ }
  }, [sound]);

  useEffect(() => {
    if (!running || deadline === null) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0 && !completedRef.current) {
        completedRef.current = true;
        setRunning(false); setDeadline(null);
        if (mode === "focus") setCycles(v => v + 1);
        playChime();
        toast.success(mode === "focus" ? "Focus session complete. Time for a break!" : "Break complete. Ready for another session?");
      }
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [running, deadline, mode, playChime]);

  useEffect(() => {
    const onFullscreen = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => document.removeEventListener("fullscreenchange", onFullscreen);
  }, []);

  const progress = useMemo(() => duration > 0 ? Math.min(100, Math.max(0, ((duration - remaining) / duration) * 100)) : 0, [duration, remaining]);

  function chooseMode(next: Exclude<Mode, "custom">) {
    setRunning(false); setDeadline(null); completedRef.current = false;
    setMode(next); setDuration(presets[next]); setRemaining(presets[next]);
  }
  function setCustomMinutes(value: number) {
    const secs = Math.max(1, Math.min(180, value)) * 60;
    setRunning(false); setDeadline(null); completedRef.current = false;
    setMode("custom"); setDuration(secs); setRemaining(secs);
  }
  function toggleTimer() {
    if (running) { setRunning(false); setDeadline(null); }
    else if (remaining > 0) { completedRef.current = false; const end = Date.now() + remaining * 1000; setDeadline(end); setRunning(true); }
    else { toast.info("Reset the timer to start a new session."); }
  }
  function resetTimer() { setRunning(false); setDeadline(null); completedRef.current = false; setRemaining(duration); }
  function adjustTime(delta: number) {
    const next = Math.max(0, Math.min(180 * 60, remaining + delta));
    setRemaining(next); setDuration(Math.max(duration, next));
    if (running) { setDeadline(Date.now() + next * 1000); }
  }
  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        const panel = timerPanelRef.current;
        if (!panel?.requestFullscreen) {
          toast.error("এই ব্রাউজারে Focus Timer fullscreen সমর্থিত নয়।");
          return;
        }
        await panel.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      toast.error("Focus Timer fullscreen করা যায়নি।");
    }
  }

  function addTask(e: React.FormEvent) { e.preventDefault(); const text = taskText.trim(); if (!text) return; setTasks(v => [{ id: safeId(), text, done: false }, ...v]); setTaskText(""); }
  function addCard(e: React.FormEvent) { e.preventDefault(); if (!front.trim() || !back.trim()) return; setCards(v => [...v, { id: safeId(), front: front.trim(), back: back.trim() }]); setFront(""); setBack(""); toast.success("Flashcard saved."); }
  function calcInput(value: string) {
    if (value === "C") { setCalc("0"); setCalcMemory(null); setCalcOp(null); setFresh(false); return; }
    if (["+", "−", "×", "÷"].includes(value)) { setCalcMemory(Number(calc)); setCalcOp(value); setFresh(true); return; }
    if (value === "=") {
      if (calcMemory === null || !calcOp) return;
      const a = calcMemory, b = Number(calc);
      const result = calcOp === "+" ? a + b : calcOp === "−" ? a - b : calcOp === "×" ? a * b : b === 0 ? NaN : a / b;
      setCalc(Number.isFinite(result) ? String(Number(result.toPrecision(10))) : "Error"); setCalcMemory(null); setCalcOp(null); setFresh(true); return;
    }
    if (value === "±") { setCalc(v => String(-Number(v))); return; }
    if (value === "%") { setCalc(v => String(Number(v) / 100)); return; }
    if (value === ".") { setCalc(v => fresh ? "0." : v.includes(".") ? v : v + "."); setFresh(false); return; }
    setCalc(v => fresh || v === "0" || v === "Error" ? value : v.length < 14 ? v + value : v); setFresh(false);
  }

  return <main className="relative min-h-screen overflow-hidden bg-[#080914] px-4 py-5 text-white sm:px-6 sm:py-7" style={{ "--focus-accent": theme.accent, "--focus-glow": theme.glow } as React.CSSProperties}>
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full blur-[100px] opacity-20 animate-pulse" style={{ background: theme.ring }} />
      <div className="absolute -bottom-40 -right-20 h-[28rem] w-[28rem] rounded-full blur-[120px] opacity-15 animate-pulse" style={{ background: theme.accent, animationDelay: "1s" }} />
      <div className="absolute inset-0 opacity-[.045]" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.35) 1px, transparent 1px),linear-gradient(90deg,rgba(255,255,255,.35) 1px,transparent 1px)", backgroundSize: "42px 42px" }} />
    </div>
    <div className="relative mx-auto max-w-7xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link href="/study-tools" className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"><ArrowLeft size={16}/> Study Tools</Link>
        <div className="flex items-center gap-2">
          <button onClick={() => setSound(v => !v)} className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-slate-300 hover:bg-white/10" title={sound ? "Mute completion sound" : "Enable completion sound"}>{sound ? <Volume2 size={18}/> : <VolumeX size={18}/>}</button>
        </div>
      </div>

      <section className="grid gap-5 xl:grid-cols-[1.15fr_.85fr]">
        <div ref={timerPanelRef} className="timer-panel relative mx-auto w-full overflow-hidden rounded-[2rem] border border-white/10 bg-white/[.055] p-5 shadow-2xl backdrop-blur-2xl sm:p-8 [&:fullscreen]:fixed [&:fullscreen]:inset-0 [&:fullscreen]:z-[100] [&:fullscreen]:flex [&:fullscreen]:min-h-screen [&:fullscreen]:w-screen [&:fullscreen]:flex-col [&:fullscreen]:justify-center [&:fullscreen]:overflow-y-auto [&:fullscreen]:rounded-none [&:fullscreen]:border-0 [&:fullscreen]:bg-[#070814] [&:fullscreen]:p-4 sm:[&:fullscreen]:p-8">
          <div className="absolute right-0 top-0 h-56 w-56 rounded-full blur-[90px] opacity-25 animate-pulse" style={{ background: theme.ring }} /><div className="pointer-events-none absolute -left-24 bottom-0 h-64 w-64 rounded-full blur-[100px] opacity-15 animate-pulse" style={{ background: theme.accent, animationDuration: "5s" }}/><div className="pointer-events-none absolute inset-0 opacity-[.035]" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "22px 22px" }}/>
          <div className="focus-fullscreen-header relative flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.22em]" style={{ color: theme.accent }}>STUDYTUBE • DEEP WORK MODE</p><h2 className="mt-1 text-xl font-bold sm:text-2xl">One thing at a time.</h2><p className="mt-1 text-xs text-slate-500">Protect your attention. Make every minute count.</p></div><div className="flex flex-wrap items-center gap-2"><div className="rounded-full border border-white/10 bg-black/20 px-3 py-2 text-xs text-slate-300"><Sparkles size={13} className="mr-1 inline"/> {cycles} sessions</div><button onClick={toggleFullscreen} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.06] px-3 py-2.5 text-xs font-bold text-slate-200 transition hover:border-white/25 hover:bg-white/10" aria-label={full ? "Exit Focus Timer fullscreen" : "Focus Timer fullscreen"}>{full ? <Minimize2 size={16}/> : <Maximize2 size={16}/>}<span>{full ? "Exit fullscreen" : "Fullscreen"}</span></button></div></div>
          <div className="relative mt-6 flex flex-wrap gap-2">
            {(["focus","short","long"] as const).map(m => <button key={m} onClick={() => chooseMode(m)} className="rounded-xl px-4 py-2.5 text-sm font-semibold transition-all" style={mode === m ? { background: theme.ring, color: "#fff", boxShadow: "0 8px 28px " + theme.glow } : { background: "rgba(255,255,255,.055)", color: "#a1a1aa" }}>{modeNames[m]}</button>)}
            <button onClick={() => setCustomMinutes(Math.round(duration / 60))} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/10">Custom</button>
          </div>
          <div className="focus-timer-dial relative mx-auto my-7 grid w-full max-w-[350px] place-items-center">
            <div className="absolute inset-0 rounded-full blur-3xl opacity-25 animate-pulse" style={{ background: theme.ring }}/>
            <div className="relative grid aspect-square w-full place-items-center">
              <svg viewBox="0 0 300 300" className="focus-ring-svg absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
                <defs><linearGradient id="focusMinuteGradient"><stop offset="0%" stopColor={theme.ring}/><stop offset="100%" stopColor={theme.accent}/></linearGradient><linearGradient id="focusSecondGradient"><stop offset="0%" stopColor="#22d3ee"/><stop offset="100%" stopColor="#f0abfc"/></linearGradient></defs>
                <circle cx="150" cy="150" r="132" fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="11"/>
                <circle cx="150" cy="150" r="132" fill="none" stroke="url(#focusMinuteGradient)" strokeWidth="11" strokeLinecap="round" strokeDasharray={String(2*Math.PI*132)} strokeDashoffset={String(2*Math.PI*132*(1-Math.min(1,remaining/Math.max(1,duration))))} className="transition-all duration-500"/>
                <circle cx="150" cy="150" r="108" fill="none" stroke="rgba(255,255,255,.055)" strokeWidth="2" strokeDasharray="2 8"/>
                <circle cx="150" cy="150" r="91" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="9"/>
                <circle cx="150" cy="150" r="91" fill="none" stroke="url(#focusSecondGradient)" strokeWidth="9" strokeLinecap="round" strokeDasharray={String(2*Math.PI*91)} strokeDashoffset={String(2*Math.PI*91*(1-(remaining%60)/60))} className="transition-all duration-200"/>
              </svg>
              <div className="focus-timer-core relative z-10 w-[84%] text-center"><div className="mb-2 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[.22em]" style={{ color: theme.accent }}><span className={"h-2 w-2 rounded-full " + (running ? "animate-pulse" : "")} style={{ background: theme.accent }}/>{running ? "In the zone" : modeNames[mode]}</div><p className="focus-timer-digits block w-full whitespace-nowrap font-mono text-[clamp(2.7rem,12vw,4.5rem)] font-black tracking-[-.07em] tabular-nums sm:text-7xl">{fmt(remaining)}</p><p className="mt-2 text-xs text-slate-500">{Math.floor(progress)}% completed · {Math.ceil(remaining / 60)} min left</p><div className="mt-3 flex justify-center gap-4 text-[10px] font-bold uppercase tracking-widest"><span style={{color:theme.ring}}>● Minutes</span><span className="text-cyan-300">● Seconds</span></div></div>
            </div>
          </div>
          <div className="relative flex flex-wrap items-center justify-center gap-3"><button onClick={toggleTimer} className="inline-flex min-w-40 items-center justify-center gap-2 rounded-2xl px-7 py-4 text-sm font-extrabold text-white transition hover:scale-[1.03] active:scale-95" style={{ background: theme.ring, boxShadow: "0 10px 32px " + theme.glow }}>{running ? <Pause size={18} fill="currentColor"/> : <Play size={18} fill="currentColor"/>}{running ? "Pause session" : "Start session"}</button><button onClick={resetTimer} className="rounded-2xl border border-white/10 bg-white/[.06] p-4 text-slate-300 transition hover:bg-white/10" title="Reset timer"><RotateCcw size={19}/></button></div>
          <div className="relative mt-5 flex flex-wrap items-center justify-center gap-2"><span className="mr-1 text-xs text-slate-500">Adjust:</span><button onClick={() => adjustTime(-60)} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs hover:bg-white/10">− 1 min</button><button onClick={() => adjustTime(60)} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs hover:bg-white/10">+ 1 min</button><button onClick={() => adjustTime(10)} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs hover:bg-white/10">+ 10 sec</button></div>
          <div className="focus-fullscreen-footer relative mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-slate-500"><span className="inline-flex items-center gap-2"><Timer size={14}/> Timer auto-saves</span><span>Keep going, you're doing great ✦</span></div>
        </div>

        <div className="grid gap-5">
          <section className="rounded-[2rem] border border-white/10 bg-white/[.045] p-5 shadow-xl backdrop-blur-xl sm:p-6">
            <div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-slate-500">Personalize</p><h2 className="mt-1 text-lg font-bold">Choose your vibe</h2></div><Sun size={20} style={{ color: theme.accent }}/></div>
            <div className="mt-4 flex flex-wrap gap-3">{themes.map((t, i) => <button key={t.name} onClick={() => setThemeIndex(i)} title={t.name} aria-label={t.name + " theme"} className="grid h-10 w-10 place-items-center rounded-full border-2 transition hover:scale-110" style={{ background: t.ring, borderColor: themeIndex === i ? "#fff" : "transparent", boxShadow: themeIndex === i ? "0 0 0 3px " + t.glow : "none" }}>{themeIndex === i && <Check size={17}/>}</button>)}<span className="self-center text-xs text-slate-400">{theme.name} theme</span></div>
            <div className="mt-5 grid grid-cols-3 gap-2">{[25, 45, 60].map(n => <button key={n} onClick={() => setCustomMinutes(n)} className="rounded-xl border border-white/10 bg-white/[.035] px-2 py-3 text-center transition hover:border-white/25 hover:bg-white/10"><span className="block text-lg font-bold">{n}</span><span className="text-[10px] text-slate-500">minutes</span></button>)}</div>
            <p className="mt-3 text-[11px] text-slate-500">Choose a preset or tap Custom to set a session length.</p>
            <button onClick={() => setSound(v => !v)} className="mt-4 flex w-full items-center justify-between rounded-xl border border-white/10 bg-black/10 px-4 py-3 text-sm text-slate-300"><span className="flex items-center gap-2">{sound ? <Volume2 size={16}/> : <VolumeX size={16}/>} Completion chime</span><span className="text-xs" style={{ color: theme.accent }}>{sound ? "ON" : "OFF"}</span></button>
          </section>
          <section className="rounded-[2rem] border border-white/10 bg-white/[.045] p-5 shadow-xl backdrop-blur-xl sm:p-6">
            <div className="flex items-center gap-3"><div className="rounded-xl p-3" style={{ background: theme.soft, color: theme.accent }}><Check size={20}/></div><div><p className="text-xs font-bold uppercase tracking-[.18em] text-slate-500">Daily planner</p><h2 className="text-lg font-bold">Today's priorities</h2></div></div>
            <form onSubmit={addTask} className="mt-4 flex gap-2"><input value={taskText} onChange={e => setTaskText(e.target.value)} placeholder="Add a study task..." className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm outline-none focus:border-white/30"/><button className="rounded-xl px-4" style={{ background: theme.ring }} aria-label="Add task"><Plus size={19}/></button></form>
            <div className="mt-3 max-h-52 space-y-2 overflow-y-auto">{tasks.map(task => <div key={task.id} className="flex items-center gap-2 rounded-xl border border-white/5 bg-white/[.025] p-2.5"><button onClick={() => setTasks(v => v.map(t => t.id === task.id ? { ...t, done: !t.done } : t))} className={task.done ? "text-emerald-300" : "text-slate-500"}>{task.done ? <Check size={18}/> : <Circle size={18}/>}</button><span className={"min-w-0 flex-1 break-words text-sm " + (task.done ? "text-slate-500 line-through" : "text-slate-200")}>{task.text}</span><button onClick={() => setTasks(v => v.filter(t => t.id !== task.id))} className="text-slate-600 hover:text-rose-300"><Trash2 size={15}/></button></div>)}{tasks.length === 0 && <p className="rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-slate-500">Your checklist appears here.</p>}</div>
            <p className="mt-3 text-xs text-slate-500">{tasks.filter(t => t.done).length} / {tasks.length} completed · Auto-saved</p>
          </section>
        </div>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-[2rem] border border-white/10 bg-white/[.045] p-5 shadow-xl backdrop-blur-xl sm:p-6">
          <div className="flex items-center gap-3"><div className="rounded-xl p-3" style={{ background: "rgba(251,191,36,.12)", color: "#fcd34d" }}><Brain size={20}/></div><div><p className="text-xs font-bold uppercase tracking-[.18em] text-slate-500">Active recall</p><h2 className="text-xl font-bold">Flashcard studio</h2></div></div>
          <form onSubmit={addCard} className="mt-4 grid gap-2 sm:grid-cols-2"><input value={front} onChange={e => setFront(e.target.value)} placeholder="Question / term" className="rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm outline-none"/><input value={back} onChange={e => setBack(e.target.value)} placeholder="Answer / definition" className="rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm outline-none"/><button className="rounded-xl px-4 py-3 text-sm font-bold text-slate-950 sm:col-span-2" style={{ background: "#fbbf24" }}>Save flashcard</button></form>
          {cards.length > 0 ? <div className="mt-4"><button onClick={() => setFlipped(v => !v)} className="grid min-h-32 w-full place-items-center rounded-2xl border border-amber-300/20 bg-amber-300/[.06] p-5 text-center"><span className="text-[10px] font-bold uppercase tracking-widest text-amber-200">{flipped ? "Answer" : "Question"} · Tap to flip</span><span className="mt-2 text-lg font-semibold">{flipped ? cards[cardIndex]?.back : cards[cardIndex]?.front}</span></button><div className="mt-3 flex items-center justify-between"><button onClick={() => { setCardIndex(v => (v - 1 + cards.length) % cards.length); setFlipped(false); }} className="rounded-lg border border-white/10 px-3 py-2 text-xs">Previous</button><span className="text-xs text-slate-500">{cardIndex + 1} / {cards.length}</span><div className="flex gap-2"><button onClick={() => { setCardIndex(v => (v + 1) % cards.length); setFlipped(false); }} className="rounded-lg border border-white/10 px-3 py-2 text-xs">Next</button><button onClick={() => { setCards(v => v.filter((_, i) => i !== cardIndex)); setCardIndex(0); setFlipped(false); }} className="rounded-lg border border-rose-400/20 px-3 py-2 text-xs text-rose-300">Delete</button></div></div></div> : <p className="mt-4 rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-slate-500">Create cards to revise with active recall.</p>}
          <p className="mt-3 text-xs text-slate-500">{cards.length} cards · Auto-saved on this device</p>
        </section>
        <section className="rounded-[2rem] border border-white/10 bg-white/[.045] p-5 shadow-xl backdrop-blur-xl sm:p-6">
          <div className="flex items-center gap-3"><div className="rounded-xl bg-violet-400/10 p-3 text-violet-200"><Calculator size={20}/></div><div><p className="text-xs font-bold uppercase tracking-[.18em] text-slate-500">Quick utility</p><h2 className="text-xl font-bold">Study calculator</h2></div></div>
          <div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-[#090a14] p-4"><p className="min-h-12 break-all text-right font-mono text-3xl font-semibold tabular-nums">{calc}</p><div className="mt-3 grid grid-cols-4 gap-2">{["C","±","%","÷","7","8","9","×","4","5","6","−","1","2","3","+","0",".","="].map(key => <button key={key} onClick={() => calcInput(key)} className={"min-h-12 rounded-xl text-sm font-semibold transition hover:brightness-125 " + (key === "=" ? "bg-violet-500 text-white" : ["÷","×","−","+","C","%","±"].includes(key) ? "bg-white/10 text-violet-200" : "bg-white/[.04] text-slate-200") + (key === "0" ? " col-span-2" : "")}>{key}</button>)}</div></div>
          <p className="mt-3 text-xs text-slate-500">Basic arithmetic for quick study calculations.</p>
        </section>
      </div>
      <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 pb-4 text-xs text-slate-600"><span className="inline-flex items-center gap-2"><Sparkles size={13}/> Built for focused learning</span><span>Timer, theme, tasks and flashcards auto-save on this device.</span></footer>
    </div>

      <style jsx>{`
        .timer-panel:fullscreen {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: clamp(10px, 2vh, 24px);
          padding: clamp(12px, 3vw, 40px);
          overflow: auto;
          background:
            radial-gradient(ellipse at 50% 45%, color-mix(in srgb, var(--focus-accent) 22%, transparent), transparent 58%),
            #070814;
        }
        .timer-panel:fullscreen .focus-fullscreen-header,
        .timer-panel:fullscreen .focus-fullscreen-footer { display: none; }
        .timer-panel:fullscreen > .focus-timer-dial {
          width: min(88vw, 70vh, 620px);
          max-width: 620px;
          margin: 0 auto;
          flex: 0 0 auto;
          filter: drop-shadow(0 0 28px var(--focus-glow));
        }
        .focus-ring-svg { overflow: visible; }
        .focus-ring-svg circle:nth-of-type(2) {
          filter: drop-shadow(0 0 7px var(--focus-glow));
        }
        .focus-ring-svg circle:nth-of-type(5) {
          filter: drop-shadow(0 0 8px rgba(34,211,238,.65));
        }
        .focus-timer-core { max-width: 84%; }
        .focus-timer-digits {
          font-variant-numeric: tabular-nums;
          line-height: 1.08;
          text-shadow: 0 0 22px var(--focus-glow);
        }
        .timer-panel:fullscreen .focus-timer-digits {
          font-size: clamp(2.8rem, min(15vw, 17vh), 10rem);
          letter-spacing: -.075em;
          line-height: 1;
        }
        .timer-panel:fullscreen .focus-timer-dial .text-xs {
          font-size: clamp(12px, 1.35vw, 18px);
        }
        .timer-panel:fullscreen .focus-timer-dial .text-\\[10px\\] { font-size: clamp(10px, 1vw, 14px); }
        .timer-panel:fullscreen > .relative.mt-6 { justify-content: center; }
        .timer-panel:fullscreen > .relative.mt-6 button {
          padding: 14px 24px;
          font-size: clamp(14px, 1.2vw, 18px);
          border-radius: 16px;
        }
        .timer-panel:fullscreen > .relative.flex.items-center.justify-center button {
          min-height: 62px;
          font-size: clamp(15px, 1.4vw, 19px);
        }
        .timer-panel:fullscreen > .relative.mt-5 button { font-size: 15px; padding: 10px 18px; }
        @media (max-height: 650px) {
          .timer-panel:fullscreen { gap: 6px; padding: 8px; }
          .timer-panel:fullscreen > .focus-timer-dial { width: min(58vh, 440px, 88vw); }
          .timer-panel:fullscreen .focus-timer-digits { font-size: clamp(2.6rem, 12vh, 6.5rem); }
        }
        @media (max-width: 420px) {
          .focus-timer-dial { max-width: min(100%, 320px); }
          .focus-timer-digits { font-size: clamp(2.5rem, 12vw, 3.8rem); }
        }
      `}</style>
  </main>;
}
