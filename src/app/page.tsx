"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowRight, BookOpen, Brain, Clock3, Compass, Search, ShieldCheck, Sparkles, Youtube } from "lucide-react";

export default function HomePage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const supabase = createClient();
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) router.replace("/dashboard");
      else setReady(true);
    }).catch(() => setReady(true));
  }, [router]);

  return <main className="min-h-screen overflow-hidden grid-bg">
    <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
      <a href="/" className="flex items-center gap-3 text-lg font-bold"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-500 shadow-glow"><Youtube size={22}/></span>Study<span className="gradient-text">Tube</span></a>
      <div className="flex items-center gap-3"><a href="/login" className="rounded-xl px-4 py-2 text-sm text-slate-300 hover:text-white">Sign in</a><a href="/signup" className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-semibold hover:bg-violet-400">Get started <ArrowRight className="ml-1 inline" size={15}/></a></div>
    </nav>
    <section className="mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-16 lg:grid-cols-[1.05fr_.95fr] lg:pt-24">
      <div><div className="mb-7 inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/10 px-4 py-2 text-xs font-medium text-violet-200"><Sparkles size={14}/> YOUR FOCUS-FIRST VIDEO SPACE</div>
        <h1 className="max-w-3xl text-5xl font-black leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl">Learn more.<br/><span className="gradient-text">Scroll less.</span></h1>
        <p className="mt-7 max-w-xl text-lg leading-8 text-slate-400">Bring the videos you want to learn from into one calm workspace. No algorithmic rabbit holes — just your sources, your pace, and your progress.</p>
        <div className="mt-9 flex flex-wrap gap-3"><button disabled={!ready} onClick={() => router.push("/signup")} className="rounded-2xl bg-violet-500 px-6 py-4 font-semibold shadow-glow transition hover:-translate-y-0.5 hover:bg-violet-400 disabled:opacity-60">Create your study space <ArrowRight className="ml-2 inline" size={17}/></button><button onClick={() => router.push("/login")} className="rounded-2xl border border-white/10 px-6 py-4 font-semibold text-slate-200 hover:bg-white/5">I already have an account</button></div>
        <div className="mt-10 flex items-center gap-3 text-xs text-slate-500"><ShieldCheck size={16} className="text-emerald-400"/> Your library stays private to your account.</div>
      </div>
      <div className="relative"><div className="absolute -inset-10 rounded-full bg-violet-600/10 blur-3xl"/><div className="glass relative rounded-[2rem] p-5 shadow-glow">
        <div className="mb-5 flex items-center justify-between"><div><p className="text-xs text-slate-500">YOUR STUDY DASHBOARD</p><p className="mt-1 font-semibold">Good evening, learner ✨</p></div><div className="rounded-xl bg-violet-400/10 p-3 text-violet-200"><Brain/></div></div>
        <div className="rounded-2xl border border-white/5 bg-black/30 p-4"><div className="mb-3 flex items-center justify-between text-xs text-slate-400"><span>THIS WEEK</span><span>FOCUS OVER FEED</span></div><div className="flex h-28 items-end gap-2">{[35,58,42,78,52,92,66].map((h,i)=><div key={i} className="flex-1 rounded-t-lg bg-gradient-to-t from-violet-600 to-cyan-300 opacity-80" style={{height:h+"%"}}/>)}</div><div className="mt-2 flex justify-between text-[10px] text-slate-600"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span><span>SUN</span></div></div>
        <div className="mt-4 grid grid-cols-3 gap-3">{[{icon:BookOpen,label:"My library",value:"Your picks"},{icon:Clock3,label:"Focus time",value:"Track it"},{icon:Compass,label:"Explore",value:"By source"}].map(({icon:Icon,label,value})=><div key={label} className="rounded-2xl border border-white/5 bg-white/[.03] p-3"><Icon size={18} className="mb-3 text-cyan-300"/><p className="text-xs font-semibold">{label}</p><p className="mt-1 text-[10px] text-slate-500">{value}</p></div>)}</div>
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/5 bg-white/[.03] p-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-400/10 text-cyan-300"><Search size={18}/></div><div className="flex-1"><p className="text-xs font-semibold">Find what you want to learn</p><p className="mt-1 text-[10px] text-slate-500">Search within your chosen sources</p></div><ArrowRight size={16} className="text-slate-500"/></div>
      </div></div>
    </section>
    <section className="mx-auto grid max-w-7xl gap-4 px-6 pb-20 sm:grid-cols-3">{[{title:"Your sources, your rules",body:"Organize learning around channels and playlists you choose.",icon:Compass},{title:"A calmer player",body:"Keep attention on the lesson with a dedicated study space.",icon:Youtube},{title:"Progress that matters",body:"Build a learning habit and see your focused time add up.",icon:Clock3}].map(({title,body,icon:Icon})=><article key={title} className="glass rounded-2xl p-6"><Icon className="mb-4 text-violet-300"/><h2 className="font-semibold">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-400">{body}</p></article>)}</section>
    <footer className="border-t border-white/5 py-7 text-center text-xs text-slate-600">StudyTube · Learn without the noise</footer>
  </main>;
}