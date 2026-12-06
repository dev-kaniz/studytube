"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Brain, Calculator, Check, Circle, Clock3, Pause, Play, Plus, RotateCcw, Sparkles, TimerReset, Trash2, X } from "lucide-react";
import { toast } from "sonner";

type Mode = "focus" | "short" | "long";
type Task = { id: string; text: string; done: boolean };
type Card = { id: string; front: string; back: string };

const durations: Record<Mode, number> = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
const modeNames: Record<Mode, string> = { focus: "Focus", short: "Short break", long: "Long break" };
const fmt = (n: number) => String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");

export default function FocusStudioPage() {
  const [mode, setMode] = useState<Mode>("focus");
  const [remaining, setRemaining] = useState(durations.focus);
  const [running, setRunning] = useState(false);
  const [cycles, setCycles] = useState(0);
  const [taskText, setTaskText] = useState("");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [cards, setCards] = useState<Card[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [calc, setCalc] = useState("0");
  const [calcMemory, setCalcMemory] = useState<number | null>(null);
  const [calcOp, setCalcOp] = useState<string | null>(null);
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    try {
      const t = localStorage.getItem("studytube-focus-tasks");
      const c = localStorage.getItem("studytube-flashcards");
      if (t) setTasks(JSON.parse(t) as Task[]);
      if (c) setCards(JSON.parse(c) as Card[]);
    } catch { /* Ignore invalid local study data and start clean. */ }
    finally { setHydrated(true); }
  }, []);
  useEffect(() => { if (!hydrated) return; try { localStorage.setItem("studytube-focus-tasks", JSON.stringify(tasks)); } catch { /* Storage may be unavailable. */ } }, [tasks, hydrated]);
  useEffect(() => { if (!hydrated) return; try { localStorage.setItem("studytube-flashcards", JSON.stringify(cards)); } catch { /* Storage may be unavailable. */ } }, [cards, hydrated]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setRemaining(value => {
        if (value <= 1) {
          window.clearInterval(timer);
          setRunning(false);
          if (mode === "focus") setCycles(count => count + 1);
          toast.success(mode === "focus" ? "Focus session complete. Take a short break!" : "Break complete. Ready to focus?");
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, mode]);

  const progress = useMemo(() => ((durations[mode] - remaining) / durations[mode]) * 100, [mode, remaining]);
  function chooseMode(next: Mode) { setRunning(false); setMode(next); setRemaining(durations[next]); }
  function resetTimer() { setRunning(false); setRemaining(durations[mode]); }
  function addTask(e: React.FormEvent) { e.preventDefault(); const text = taskText.trim(); if (!text) return; setTasks(v => [{ id: crypto.randomUUID(), text, done: false }, ...v]); setTaskText(""); }
  function addCard(e: React.FormEvent) { e.preventDefault(); if (!front.trim() || !back.trim()) return; setCards(v => [...v, { id: crypto.randomUUID(), front: front.trim(), back: back.trim() }]); setFront(""); setBack(""); toast.success("Flashcard added."); }
  function calcInput(value: string) {
    if (value === "C") { setCalc("0"); setCalcMemory(null); setCalcOp(null); setFresh(false); return; }
    if (["+", "−", "×", "÷"].includes(value)) { setCalcMemory(Number(calc)); setCalcOp(value); setFresh(true); return; }
    if (value === "=") {
      if (calcMemory === null || !calcOp) return;
      const a = calcMemory, b = Number(calc);
      const result = calcOp === "+" ? a + b : calcOp === "−" ? a - b : calcOp === "×" ? a * b : b === 0 ? NaN : a / b;
      setCalc(Number.isFinite(result) ? String(Number(result.toPrecision(10))) : "Error");
      setCalcMemory(null); setCalcOp(null); setFresh(true); return;
    }
    if (value === "±") { setCalc(v => String(-Number(v))); return; }
    if (value === "%") { setCalc(v => String(Number(v) / 100)); return; }
    if (value === ".") { setCalc(v => fresh ? "0." : v.includes(".") ? v : v + "."); setFresh(false); return; }
    setCalc(v => fresh || v === "0" || v === "Error" ? value : v.length < 14 ? v + value : v);
    setFresh(false);
  }

  return <main className="grid-bg min-h-screen px-4 py-6 text-white sm:px-6">
    <div className="mx-auto max-w-7xl">
      <Link href="/study-tools" className="mb-5 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Study Tools</Link>
      <header className="mb-7 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.22em] text-cyan-300">STUDYTUBE • FOCUS LAB</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">Your study <span className="gradient-text">command center</span></h1><p className="mt-2 max-w-2xl text-sm text-slate-400">Focus deeply, organize your next steps, and revise what you learn.</p></div><div className="glass rounded-2xl px-4 py-3 text-right"><p className="text-xs text-slate-500">Completed focus cycles</p><p className="text-2xl font-bold text-cyan-200">{cycles}</p></div></header>

      <div className="grid gap-5 xl:grid-cols-[1.05fr_.95fr]">
        <section className="glass rounded-3xl p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-violet-300">Pomodoro timer</p><h2 className="mt-1 text-xl font-bold">Protect your attention</h2></div><span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-400">Auto-saves nothing • Runs in this tab</span></div>
          <div className="mt-6 flex flex-wrap gap-2">{(["focus","short","long"] as Mode[]).map(m=><button key={m} onClick={()=>chooseMode(m)} className={"rounded-xl px-4 py-2.5 text-sm font-semibold transition "+(mode===m?"bg-violet-500 text-white shadow-glow":"border border-white/10 bg-white/[.03] text-slate-400 hover:text-white")}>{modeNames[m]}</button>)}</div>
          <div className="mx-auto my-8 grid max-w-[290px] place-items-center">
            <div className="relative grid aspect-square w-full place-items-center rounded-full" style={{background:"conic-gradient(from -90deg, #8b5cf6 "+progress+"%, rgba(255,255,255,.08) 0)"}}>
              <div className="grid h-[88%] w-[88%] place-items-center rounded-full bg-[#10101a] shadow-inner"><div className="text-center"><p className="font-mono text-6xl font-bold tracking-tight tabular-nums">{fmt(remaining)}</p><p className="mt-2 text-sm font-semibold text-violet-200">{modeNames[mode]} session</p><p className="mt-1 text-xs text-slate-500">{Math.round(progress)}% completed</p></div></div>
            </div>
          </div>
          <div className="flex justify-center gap-3"><button onClick={()=>setRunning(v=>!v)} className="inline-flex min-w-36 items-center justify-center gap-2 rounded-xl bg-violet-500 px-6 py-3.5 text-sm font-bold hover:bg-violet-400">{running?<Pause size={17}/>:<Play size={17} fill="currentColor"/>}{running?"Pause":"Start focus"}</button><button onClick={resetTimer} className="rounded-xl border border-white/10 p-3.5 text-slate-300 hover:bg-white/5" aria-label="Reset timer"><RotateCcw size={18}/></button></div>
          <p className="mt-4 text-center text-xs text-slate-500">Tip: 25 minutes focused study + 5 minutes rest. After four cycles, take a longer break.</p>
        </section>

        <section className="glass rounded-3xl p-5 sm:p-7">
          <div className="flex items-center gap-3"><div className="rounded-xl bg-cyan-400/10 p-3 text-cyan-200"><Check size={20}/></div><div><p className="text-xs font-bold uppercase tracking-widest text-cyan-300">Study planner</p><h2 className="text-xl font-bold">Today's priorities</h2></div></div>
          <form onSubmit={addTask} className="mt-5 flex gap-2"><input value={taskText} onChange={e=>setTaskText(e.target.value)} placeholder="Add a task (e.g. revise chapter 3)" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none focus:border-cyan-300"/><button className="rounded-xl bg-cyan-500 px-4 text-slate-950" aria-label="Add task"><Plus size={19}/></button></form>
          <div className="mt-4 space-y-2">{tasks.map(task=><div key={task.id} className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[.025] p-3"><button onClick={()=>setTasks(v=>v.map(t=>t.id===task.id?{...t,done:!t.done}:t))} aria-label={task.done?"Mark incomplete":"Mark complete"} className={task.done?"text-emerald-300":"text-slate-500"}>{task.done?<Check size={19}/>:<Circle size={19}/>}</button><span className={"min-w-0 flex-1 break-words text-sm "+(task.done?"text-slate-500 line-through":"text-slate-200")}>{task.text}</span><button onClick={()=>setTasks(v=>v.filter(t=>t.id!==task.id))} aria-label="Delete task" className="text-slate-600 hover:text-rose-300"><Trash2 size={16}/></button></div>)}{tasks.length===0&&<p className="rounded-xl border border-dashed border-white/10 p-7 text-center text-sm text-slate-500">Your study checklist will appear here.</p>}</div>
          <p className="mt-4 text-xs text-slate-500">{tasks.filter(t=>t.done).length} of {tasks.length} tasks completed · Saved on this device</p>
        </section>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="glass rounded-3xl p-5 sm:p-6">
          <div className="flex items-center gap-3"><div className="rounded-xl bg-amber-400/10 p-3 text-amber-200"><Brain size={20}/></div><div><p className="text-xs font-bold uppercase tracking-widest text-amber-200">Active recall</p><h2 className="text-xl font-bold">Flashcard studio</h2></div></div>
          <form onSubmit={addCard} className="mt-5 grid gap-2 sm:grid-cols-2"><input value={front} onChange={e=>setFront(e.target.value)} placeholder="Question / term" className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm outline-none focus:border-amber-300"/><input value={back} onChange={e=>setBack(e.target.value)} placeholder="Answer / definition" className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm outline-none focus:border-amber-300"/><button className="rounded-xl bg-amber-400 px-4 py-3 text-sm font-bold text-slate-950 sm:col-span-2">Add flashcard</button></form>
          {cards.length>0?<div className="mt-4"><button onClick={()=>setFlipped(v=>!v)} className="grid min-h-36 w-full place-items-center rounded-2xl border border-amber-300/20 bg-amber-300/[.06] p-6 text-center hover:bg-amber-300/10"><span className="text-xs font-bold uppercase tracking-widest text-amber-200">{flipped?"Answer":"Question"} · Tap to flip</span><span className="mt-3 text-lg font-semibold">{flipped?cards[cardIndex]?.back:cards[cardIndex]?.front}</span></button><div className="mt-3 flex items-center justify-between"><button onClick={()=>{setCardIndex(v=>(v-1+cards.length)%cards.length);setFlipped(false)}} className="rounded-lg border border-white/10 px-3 py-2 text-xs">Previous</button><span className="text-xs text-slate-500">{cardIndex+1} / {cards.length}</span><div className="flex gap-2"><button onClick={()=>{setCardIndex(v=>(v+1)%cards.length);setFlipped(false)}} className="rounded-lg border border-white/10 px-3 py-2 text-xs">Next</button><button onClick={()=>{setCards(v=>v.filter((_,i)=>i!==cardIndex));setCardIndex(0);setFlipped(false)}} className="rounded-lg border border-rose-400/20 px-3 py-2 text-xs text-rose-300">Delete</button></div></div></div>:<p className="mt-4 rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">Create cards to practice active recall.</p>}
          <p className="mt-3 text-xs text-slate-500">{cards.length} cards · Saved on this device</p>
        </section>

        <section className="glass rounded-3xl p-5 sm:p-6">
          <div className="flex items-center gap-3"><div className="rounded-xl bg-violet-400/10 p-3 text-violet-200"><Calculator size={20}/></div><div><p className="text-xs font-bold uppercase tracking-widest text-violet-300">Quick utility</p><h2 className="text-xl font-bold">Study calculator</h2></div></div>
          <div className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-[#0a0a12] p-4"><p className="min-h-12 break-all text-right font-mono text-3xl font-semibold tabular-nums">{calc}</p><div className="mt-3 grid grid-cols-4 gap-2">{["C","±","%","÷","7","8","9","×","4","5","6","−","1","2","3","+","0",".","="].map((key,i)=><button key={key} onClick={()=>calcInput(key)} className={"min-h-12 rounded-xl text-sm font-semibold transition hover:brightness-125 "+(key==="="?"bg-violet-500 text-white": ["÷","×","−","+","C","%","±"].includes(key)?"bg-white/10 text-violet-200":"bg-white/[.04] text-slate-200")+(key==="0"?" col-span-2":"")}>{key}</button>)}</div></div>
          <p className="mt-3 text-xs text-slate-500">Basic arithmetic for quick study calculations. Division by zero is handled safely.</p>
        </section>
      </div>
      <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600"><span className="inline-flex items-center gap-2"><Sparkles size={13}/> Built for focused learning</span><span>Tasks and flashcards stay on this device; timer resets when this page is closed.</span></footer>
    </div>
  </main>;
}
