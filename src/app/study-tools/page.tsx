"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BookOpen, Bookmark, Clock3, Target, ChartNoAxesColumnIncreasing, Trash2, Play, LoaderCircle, CheckCircle2, StickyNote, Search, RefreshCw, Pin, PinOff, Sparkles, ArrowUpRight, CalendarDays, Timer, FileText, Trophy } from "lucide-react";
import { toast } from "sonner";

type VideoItem = { id: string; youtube_video_id: string; title: string; thumbnail_url: string; duration_seconds: number | null };
type NoteItem = { id: string; video_id: string; content: string; timestamp_seconds: number | null; is_pinned: boolean; created_at: string };
type BookmarkItem = { id: string; video_id: string; timestamp_seconds: number | null; label: string; created_at: string };
type HistoryItem = { id: string; video_id: string; position_seconds: number; duration_seconds: number | null; watched_seconds: number; completed: boolean; last_watched_at: string };
type GoalItem = { id: string; goal_date: string; target_minutes: number; completed_minutes: number };
type StudySessionItem = { session_date: string; watched_seconds: number };
type Tab = "overview" | "notes" | "bookmarks" | "history" | "goals";

const tabs: { id: Tab; label: string; icon: typeof BookOpen }[] = [
  { id: "overview", label: "Overview", icon: ChartNoAxesColumnIncreasing },
  { id: "notes", label: "Notes", icon: StickyNote },
  { id: "bookmarks", label: "Bookmarks", icon: Bookmark },
  { id: "history", label: "Watch history", icon: Clock3 },
  { id: "goals", label: "Study goals", icon: Target }
];

function clock(seconds: number | null): string {
  if (seconds === null) return "—";
  const n = Math.max(0, Math.floor(seconds));
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}
const STUDY_TIME_ZONE = "Asia/Dhaka";

function dayKey(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: STUDY_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit"
  }).format(date);
}

function shiftDayKey(key: string, offset: number): string {
  const date = new Date(key + "T12:00:00.000Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export default function StudyToolsPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("overview");
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [studySessions, setStudySessions] = useState<StudySessionItem[]>([]);
  const [selectedVideo, setSelectedVideo] = useState("");
  const [noteText, setNoteText] = useState("");
  const [noteTime, setNoteTime] = useState("");
  const [bookmarkLabel, setBookmarkLabel] = useState("");
  const [bookmarkTime, setBookmarkTime] = useState("");
  const [goalMinutes, setGoalMinutes] = useState("60");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [historyFilter, setHistoryFilter] = useState<"all" | "completed" | "progress">("all");

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { router.replace("/login"); return; }
    const weekStart = shiftDayKey(dayKey(), -6);
    const [v, n, b, h, g, ss, profile] = await Promise.all([
      supabase.from("videos").select("id,youtube_video_id,title,thumbnail_url,duration_seconds").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
      supabase.from("notes").select("id,video_id,content,timestamp_seconds,is_pinned,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
      supabase.from("bookmarks").select("id,video_id,timestamp_seconds,label,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
      supabase.from("watch_history").select("id,video_id,position_seconds,duration_seconds,watched_seconds,completed,last_watched_at").eq("user_id", user.id).order("last_watched_at", { ascending: false }).limit(1000),
      supabase.from("study_goals").select("id,goal_date,target_minutes,completed_minutes").eq("user_id", user.id).order("goal_date", { ascending: false }).limit(30),
      supabase.from("study_sessions").select("session_date,watched_seconds").eq("user_id", user.id).gte("session_date", weekStart).order("session_date", { ascending: false }).limit(1000),
      supabase.from("profiles").select("daily_goal_minutes,timezone").eq("id", user.id).maybeSingle()
    ]);
    for (const result of [v, n, b, h, g, ss, profile]) if (result.error) throw result.error;
    setVideos(v.data ?? []);
    setNotes(n.data ?? []);
    setBookmarks(b.data ?? []);
    setHistory(h.data ?? []);
    setGoals(g.data ?? []);
    setStudySessions(ss.data ?? []);
    const todayGoal = (g.data ?? []).find(item => item.goal_date === dayKey());
    setGoalMinutes(String(todayGoal?.target_minutes ?? profile.data?.daily_goal_minutes ?? 60));
    setSelectedVideo(current => current || v.data?.[0]?.id || "");
  }, [router]);

  useEffect(() => {
    void load().catch(error => toast.error(error instanceof Error ? error.message : "Could not load study tools.")).finally(() => setLoading(false));
  }, [load]);

  const videoMap = useMemo(() => new Map(videos.map(video => [video.id, video])), [videos]);
  const totalWatchedMinutes = Math.round(history.reduce((sum, item) => sum + item.watched_seconds, 0) / 60);
  const completedCount = history.filter(item => item.completed).length;
  const todayGoal = goals.find(goal => goal.goal_date === dayKey());
  const todayWatchedSeconds = useMemo(() => studySessions.filter(item => item.session_date === dayKey()).reduce((sum, item) => sum + item.watched_seconds, 0), [studySessions]);
  const todayTargetMinutes = todayGoal?.target_minutes ?? Math.max(1, Number(goalMinutes) || 60);
  const todayCompletedMinutes = Math.floor(todayWatchedSeconds / 60);
  const weeklyMinutes = useMemo(() => studySessions.reduce((sum, item) => sum + item.watched_seconds, 0) / 60, [studySessions]);

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedVideo || !noteText.trim()) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Please sign in again.");
      const { error } = await supabase.from("notes").insert({
        user_id: user.id, video_id: selectedVideo, content: noteText.trim(),
        timestamp_seconds: noteTime.trim() ? Math.max(0, Math.floor(Number(noteTime) * 60)) : null
      });
      if (error) throw error;
      setNoteText(""); setNoteTime("");
      await load(); toast.success("Study note saved.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save note."); }
    finally { setSaving(false); }
  }

  async function addBookmark(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedVideo) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Please sign in again.");
      const { error } = await supabase.from("bookmarks").insert({
        user_id: user.id, video_id: selectedVideo,
        timestamp_seconds: bookmarkTime.trim() ? Math.max(0, Math.floor(Number(bookmarkTime) * 60)) : null,
        label: bookmarkLabel.trim()
      });
      if (error) throw error;
      setBookmarkLabel(""); setBookmarkTime("");
      await load(); toast.success("Bookmark saved.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save bookmark."); }
    finally { setSaving(false); }
  }

  async function saveGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = Number(goalMinutes);
    if (!Number.isInteger(target) || target < 1 || target > 1440) { toast.error("Set a goal between 1 and 1440 minutes."); return; }
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Please sign in again.");
      const { data: todaySessions, error: sessionsError } = await supabase.from("study_sessions")
        .select("watched_seconds").eq("user_id", user.id).eq("session_date", dayKey());
      if (sessionsError) throw sessionsError;
      const completedMinutes = Math.floor((todaySessions ?? []).reduce((sum, item) => sum + item.watched_seconds, 0) / 60);
      const { error } = await supabase.from("study_goals").upsert({
        user_id: user.id, goal_date: dayKey(), target_minutes: target,
        completed_minutes: completedMinutes
      }, { onConflict: "user_id,goal_date" });
      if (error) throw error;
      await load(); toast.success("Today's study goal saved.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save goal."); }
    finally { setSaving(false); }
  }

  async function remove(kind: "notes" | "bookmarks", id: string) {
    const supabase = createClient();
    const { error } = await supabase.from(kind).delete().eq("id", id);
    if (error) toast.error(error.message); else { await load(); toast.success("Deleted."); }
  }

  const todayProgress = Math.min(100, (todayWatchedSeconds / (todayTargetMinutes * 60)) * 100);
  const filteredNotes = notes.filter(note => (note.content + " " + (videoMap.get(note.video_id)?.title ?? "")).toLowerCase().includes(search.toLowerCase()));
  const filteredBookmarks = bookmarks.filter(item => (item.label + " " + (videoMap.get(item.video_id)?.title ?? "")).toLowerCase().includes(search.toLowerCase()));
  const filteredHistory = history.filter(item => {
    const title = videoMap.get(item.video_id)?.title ?? "";
    const matchesSearch = title.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (historyFilter === "all" || (historyFilter === "completed" ? item.completed : !item.completed));
  });
  const weekly = Array.from({ length: 7 }, (_, index) => {
    const key = shiftDayKey(dayKey(), index - 6);
    const date = new Date(key + "T12:00:00.000Z");
    const seconds = studySessions.filter(item => item.session_date === key).reduce((sum, item) => sum + item.watched_seconds, 0);
    return { key, label: date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }), minutes: Math.round(seconds / 60) };
  });
  const maxWeekly = Math.max(30, ...weekly.map(item => item.minutes));

  async function togglePin(note: NoteItem) {
    const supabase = createClient();
    const { error } = await supabase.from("notes").update({ is_pinned: !note.is_pinned }).eq("id", note.id);
    if (error) toast.error(error.message);
    else { await load(); toast.success(note.is_pinned ? "Note unpinned." : "Note pinned."); }
  }

  const panel = "rounded-3xl border border-white/[.09] bg-slate-950/55 shadow-[0_18px_60px_rgba(0,0,0,.22)] backdrop-blur-xl";
  const field = "w-full rounded-2xl border border-white/10 bg-white/[.045] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-violet-400/60 focus:bg-white/[.07]";

  return <main className="relative min-h-screen overflow-hidden bg-[#080914] px-4 py-7 text-white sm:px-6 lg:py-10">
    <div className="pointer-events-none absolute inset-0 overflow-hidden"><div className="absolute -left-40 top-20 h-96 w-96 rounded-full bg-violet-600/15 blur-[120px]"/><div className="absolute -right-40 top-80 h-96 w-96 rounded-full bg-cyan-500/10 blur-[130px]"/><div className="absolute left-1/3 top-[55rem] h-80 w-80 rounded-full bg-fuchsia-500/10 blur-[120px]"/></div>
    <div className="relative mx-auto max-w-7xl">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <a href="/dashboard" className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white">← Dashboard</a>
        <div className="flex items-center gap-2">
          <button onClick={() => void load().then(() => toast.success("Workspace refreshed.")).catch(error => toast.error(error instanceof Error ? error.message : "Refresh failed."))} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-white/20 hover:bg-white/10"><RefreshCw size={14}/> Refresh</button>
          <a href="/focus" className="inline-flex items-center gap-2 rounded-xl border border-violet-300/25 bg-violet-500/15 px-4 py-2.5 text-xs font-bold text-violet-100 shadow-lg shadow-violet-950/30 transition hover:-translate-y-0.5 hover:bg-violet-500/25"><Sparkles size={15}/> Focus Lab <ArrowUpRight size={14}/></a>
        </div>
      </div>

      <section className="relative mb-7 overflow-hidden rounded-[2rem] border border-violet-300/15 bg-gradient-to-br from-violet-950/80 via-[#17142c] to-cyan-950/50 p-6 shadow-2xl shadow-violet-950/20 sm:p-9">
        <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-white/10"/><div className="pointer-events-none absolute -right-1 top-5 h-44 w-44 rounded-full border border-white/[.07]"/>
        <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl"><div className="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-200/20 bg-white/[.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.22em] text-violet-200"><Sparkles size={13}/> Your personal learning space</div><h1 className="text-4xl font-black tracking-tight sm:text-5xl">Study <span className="bg-gradient-to-r from-violet-300 via-fuchsia-200 to-cyan-200 bg-clip-text text-transparent">Studio</span></h1><p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">এক জায়গায় আপনার শেখা, গুরুত্বপূর্ণ মুহূর্ত, নোট এবং প্রতিদিনের অগ্রগতি গুছিয়ে রাখুন।</p></div>
          <div className="flex flex-wrap gap-2"><button onClick={()=>setTab("notes")} className="rounded-xl bg-white px-4 py-3 text-xs font-bold text-slate-900 transition hover:-translate-y-0.5"><FileText className="mr-2 inline" size={15}/> New note</button><button onClick={()=>setTab("goals")} className="rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-xs font-bold text-white transition hover:bg-white/15"><Target className="mr-2 inline" size={15}/> Set daily goal</button></div>
        </div>
      </section>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[{label:"Total watch time",value:totalWatchedMinutes+" min",sub:"Tracked video sessions",icon:Clock3,paint:"from-violet-400 to-fuchsia-400"},{label:"This week",value:Math.round(weeklyMinutes)+" min",sub:"Last 7 days activity",icon:ChartNoAxesColumnIncreasing,paint:"from-cyan-300 to-blue-400"},{label:"Completed videos",value:String(completedCount),sub:"Finished learning sessions",icon:CheckCircle2,paint:"from-emerald-300 to-teal-400"},{label:"Your notes",value:String(notes.length),sub:bookmarks.length+" saved bookmarks",icon:StickyNote,paint:"from-amber-300 to-orange-400"}].map(item=>{const Icon=item.icon;return <div key={item.label} className={panel+" group relative overflow-hidden p-5 transition duration-300 hover:-translate-y-1 hover:border-white/20"}><div className={"absolute -right-7 -top-7 h-24 w-24 rounded-full bg-gradient-to-br "+item.paint+" opacity-[.12] blur-2xl transition group-hover:opacity-25"}/><div className="relative flex items-start justify-between"><div><p className="text-xs font-medium text-slate-400">{item.label}</p><p className="mt-2 text-3xl font-black tracking-tight">{item.value}</p><p className="mt-1 text-[11px] text-slate-500">{item.sub}</p></div><div className={"rounded-2xl bg-gradient-to-br "+item.paint+" p-3 text-slate-950 shadow-lg"}><Icon size={19}/></div></div></div>;})}
      </div>

      <div className="mb-6 grid gap-5 lg:grid-cols-[1.35fr_.9fr]">
        <section className={panel+" p-5 sm:p-6"}>
          <div className="mb-5 flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-cyan-300">Consistency tracker</p><h2 className="mt-1 text-lg font-bold">Your study rhythm</h2></div><div className="rounded-xl bg-cyan-400/10 p-2.5 text-cyan-200"><CalendarDays size={19}/></div></div>
          <div className="flex h-32 items-end justify-between gap-2 sm:gap-4">{weekly.map(day=><div key={day.key} className="flex h-full flex-1 flex-col items-center justify-end gap-2"><div className="flex h-full w-full items-end justify-center"><div title={day.minutes+" minutes"} className="w-full max-w-10 rounded-t-xl bg-gradient-to-t from-violet-600 via-fuchsia-400 to-cyan-300 shadow-[0_0_22px_rgba(139,92,246,.22)] transition-all duration-700 hover:brightness-125" style={{height:Math.max(day.minutes?8:3,(day.minutes/maxWeekly)*100)+"%"}}/></div><span className="text-[10px] text-slate-500">{day.label}</span></div>)}</div>
          <p className="mt-3 text-[11px] text-slate-500">Daily tracked study minutes · আপনার শেষ ৭ দিনের কার্যক্রম</p>
        </section>
        <section className={panel+" relative overflow-hidden p-5 sm:p-6"}><div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-violet-500/10 blur-3xl"/><div className="relative flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-violet-300">Daily mission</p><h2 className="mt-1 text-lg font-bold">Today's goal</h2></div><Trophy className="text-amber-300" size={22}/></div><div className="relative mt-5 flex items-end justify-between"><div><p className="text-4xl font-black">{Math.round(todayProgress)}<span className="text-xl text-violet-300">%</span></p><p className="mt-1 text-xs text-slate-400">{todayCompletedMinutes} / {todayTargetMinutes} minutes</p></div><button onClick={()=>setTab("goals")} className="rounded-xl border border-violet-300/20 bg-violet-400/10 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-400/20">Manage goal <ArrowUpRight className="ml-1 inline" size={13}/></button></div><div className="relative mt-5 h-3 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-400 to-cyan-300 shadow-[0_0_16px_rgba(192,132,252,.45)] transition-all duration-700" style={{width:todayProgress+"%"}}/></div><p className="relative mt-3 text-[11px] text-slate-500">{todayProgress>=100?"Goal completed — excellent work!":"একটু একটু করে এগিয়ে যান, ধারাবাহিকতাই সাফল্য।"}</p></section>
      </div>

      <div className="mb-5 flex gap-2 overflow-x-auto rounded-2xl border border-white/[.07] bg-white/[.025] p-2">{tabs.map(item=>{const Icon=item.icon;return <button key={item.id} onClick={()=>{setTab(item.id);setSearch("");}} className={"inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-3 text-xs font-bold transition "+(tab===item.id?"bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-lg shadow-violet-950/30":"text-slate-400 hover:bg-white/[.06] hover:text-white")}><Icon size={15}/>{item.label}{item.id==="notes"&&notes.length>0?<span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[9px]">{notes.length}</span>:null}{item.id==="bookmarks"&&bookmarks.length>0?<span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[9px]">{bookmarks.length}</span>:null}</button>;})}</div>

      {loading ? <div className={panel+" p-16 text-center text-slate-400"}><LoaderCircle className="mx-auto animate-spin text-violet-300" size={26}/><p className="mt-3 text-sm">Loading your study space…</p></div> :
      tab==="overview" ? <div className="grid gap-5 lg:grid-cols-2">
        <section className={panel+" p-5"}><div className="mb-4 flex items-center justify-between"><h2 className="font-bold">Pinned & recent notes</h2><button onClick={()=>setTab("notes")} className="text-xs font-semibold text-violet-300 hover:text-white">View all →</button></div>{notes.slice().sort((a,b)=>Number(b.is_pinned)-Number(a.is_pinned)).slice(0,5).map(note=><article key={note.id} className="mb-2 rounded-2xl border border-white/[.06] bg-white/[.025] p-3.5 last:mb-0"><div className="flex items-start gap-3"><div className="mt-0.5 rounded-xl bg-violet-400/10 p-2 text-violet-200"><StickyNote size={15}/></div><div className="min-w-0 flex-1"><p className="line-clamp-2 whitespace-pre-wrap text-sm leading-5 text-slate-200">{note.content}</p><p className="mt-2 truncate text-[10px] text-slate-500">{videoMap.get(note.video_id)?.title??"Saved video"} · {clock(note.timestamp_seconds)}</p></div>{note.is_pinned&&<Pin size={13} className="shrink-0 text-amber-300"/>}</div></article>)}{notes.length===0&&<div className="rounded-2xl border border-dashed border-white/10 p-8 text-center"><StickyNote className="mx-auto text-slate-600" size={25}/><p className="mt-3 text-sm text-slate-400">Your learning notes will live here.</p><button onClick={()=>setTab("notes")} className="mt-3 text-xs font-bold text-violet-300">Create your first note →</button></div>}</section>
        <section className={panel+" p-5"}><div className="mb-4 flex items-center justify-between"><h2 className="font-bold">Continue learning</h2><button onClick={()=>setTab("history")} className="text-xs font-semibold text-violet-300 hover:text-white">Full history →</button></div>{history.slice(0,5).map(item=>{const video=videoMap.get(item.video_id);return <a key={item.id} href={video?"/watch/"+video.youtube_video_id:"#"} className="mb-2 flex items-center gap-3 rounded-2xl border border-white/[.06] bg-white/[.025] p-3 transition hover:border-violet-300/20 hover:bg-white/[.05]"><div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-900"><img loading="lazy" src={video?.thumbnail_url||""} alt="" className="h-full w-full object-cover"/><span className="absolute inset-0 grid place-items-center bg-black/25"><Play size={16} fill="white"/></span></div><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{video?.title??"YouTube video"}</p><p className="mt-1 text-[10px] text-slate-500">{item.completed?"Completed":"In progress"} · {clock(item.position_seconds)}</p></div><ArrowUpRight size={15} className="text-slate-500"/></a>;})}{history.length===0&&<div className="rounded-2xl border border-dashed border-white/10 p-8 text-center"><Play className="mx-auto text-slate-600" size={25}/><p className="mt-3 text-sm text-slate-400">Watch a lesson to build your learning history.</p><a href="/discover" className="mt-3 inline-block text-xs font-bold text-violet-300">Discover videos →</a></div>}</section>
      </div> :
      tab==="notes" ? <div className="grid gap-5 lg:grid-cols-[350px_1fr]">
        <form onSubmit={addNote} className={panel+" h-fit space-y-4 p-5"}><div className="flex items-center gap-3"><div className="rounded-xl bg-violet-400/15 p-2.5 text-violet-200"><FileText size={19}/></div><div><h2 className="font-bold">Create a note</h2><p className="text-[11px] text-slate-500">Capture an important idea</p></div></div><label className="block text-xs font-medium text-slate-400">Select video<select required value={selectedVideo} onChange={e=>setSelectedVideo(e.target.value)} className={field+" mt-2"}><option value="">Choose a saved video</option>{videos.map(video=><option key={video.id} value={video.id}>{video.title}</option>)}</select></label><label className="block text-xs font-medium text-slate-400">Timestamp · minutes (optional)<input type="number" min="0" step="0.01" value={noteTime} onChange={e=>setNoteTime(e.target.value)} placeholder="e.g. 2.5" className={field+" mt-2"}/></label><textarea required value={noteText} onChange={e=>setNoteText(e.target.value)} placeholder="What did you learn? Write your key insight…" rows={6} className={field+" resize-y leading-6"}/><button disabled={saving||!videos.length||!noteText.trim()} className="w-full rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 p-3.5 text-sm font-bold shadow-lg shadow-violet-950/30 transition hover:brightness-110 disabled:opacity-40">{saving?"Saving…":"Save study note"}</button>{!videos.length&&<p className="text-center text-[11px] text-amber-300">Save or import a video first to attach notes.</p>}</form>
        <section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">Your notes <span className="ml-1 text-xs text-slate-500">({filteredNotes.length})</span></h2><p className="mt-1 text-[11px] text-slate-500">Pin important notes and search your learning archive.</p></div><div className="relative w-full sm:w-64"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search notes…" className={field+" pl-9"}/></div></div>{filteredNotes.map(note=><article key={note.id} className={panel+" p-5"}><div className="flex items-start gap-3"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-xs font-bold text-violet-200">{videoMap.get(note.video_id)?.title??"Saved video"}</p>{note.is_pinned&&<span className="rounded-full bg-amber-300/10 px-2 py-1 text-[9px] font-bold text-amber-200">PINNED</span>}</div><p className="mt-1 text-[10px] text-slate-500">{clock(note.timestamp_seconds)} · {new Date(note.created_at).toLocaleString()}</p></div><button onClick={()=>void togglePin(note)} title={note.is_pinned?"Unpin note":"Pin note"} className="rounded-xl border border-white/10 p-2 text-amber-200 hover:bg-white/10">{note.is_pinned?<PinOff size={15}/>:<Pin size={15}/>}</button><button onClick={()=>void remove("notes",note.id)} aria-label="Delete note" className="rounded-xl border border-white/10 p-2 text-slate-500 hover:border-rose-400/30 hover:text-rose-300"><Trash2 size={15}/></button></div><p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-300">{note.content}</p></article>)}{filteredNotes.length===0&&<div className={panel+" p-12 text-center text-sm text-slate-500"}>{search?"No notes match your search.":"No notes saved yet. Create your first study note."}</div>}</section>
      </div> :
      tab==="bookmarks" ? <div className="grid gap-5 lg:grid-cols-[350px_1fr]">
        <form onSubmit={addBookmark} className={panel+" h-fit space-y-4 p-5"}><div className="flex items-center gap-3"><div className="rounded-xl bg-cyan-400/15 p-2.5 text-cyan-200"><Bookmark size={19}/></div><div><h2 className="font-bold">Save a key moment</h2><p className="text-[11px] text-slate-500">Jump back to a lesson instantly</p></div></div><label className="block text-xs font-medium text-slate-400">Select video<select required value={selectedVideo} onChange={e=>setSelectedVideo(e.target.value)} className={field+" mt-2"}><option value="">Choose a saved video</option>{videos.map(video=><option key={video.id} value={video.id}>{video.title}</option>)}</select></label><label className="block text-xs font-medium text-slate-400">Timestamp · minutes<input type="number" min="0" step="0.01" value={bookmarkTime} onChange={e=>setBookmarkTime(e.target.value)} placeholder="e.g. 5.25" className={field+" mt-2"}/></label><input value={bookmarkLabel} onChange={e=>setBookmarkLabel(e.target.value)} placeholder="Name this moment…" className={field}/><button disabled={saving||!videos.length} className="w-full rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 p-3.5 text-sm font-bold disabled:opacity-40">{saving?"Saving…":"Save bookmark"}</button></form>
        <section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">Saved moments <span className="text-xs text-slate-500">({filteredBookmarks.length})</span></h2><p className="mt-1 text-[11px] text-slate-500">Your personal index of important lesson moments.</p></div><div className="relative w-full sm:w-64"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search bookmarks…" className={field+" pl-9"}/></div></div>{filteredBookmarks.map(item=>{const video=videoMap.get(item.video_id);return <article key={item.id} className={panel+" flex items-center gap-3 p-4 sm:gap-4"}><div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-cyan-400/10 text-cyan-200"><Bookmark size={19}/></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{item.label||"Bookmarked moment"}</p><p className="mt-1 truncate text-[11px] text-slate-400">{video?.title??"Saved video"} · {clock(item.timestamp_seconds)}</p></div>{video&&<a href={"/watch/"+video.youtube_video_id} title="Open video" className="rounded-xl bg-violet-500/15 p-3 text-violet-200 hover:bg-violet-500/25"><Play size={15}/></a>}<button onClick={()=>void remove("bookmarks",item.id)} aria-label="Delete bookmark" className="rounded-xl border border-white/10 p-3 text-slate-500 hover:text-rose-300"><Trash2 size={15}/></button></article>;})}{filteredBookmarks.length===0&&<div className={panel+" p-12 text-center text-sm text-slate-500"}>{search?"No bookmarks match your search.":"No bookmarks saved yet."}</div>}</section>
      </div> :
      tab==="history" ? <section className="space-y-4"><div className={panel+" flex flex-wrap items-center justify-between gap-3 p-4"}><div><h2 className="font-bold">Learning history</h2><p className="mt-1 text-[11px] text-slate-500">{filteredHistory.length} recorded sessions</p></div><div className="flex flex-wrap items-center gap-2"><div className="relative min-w-40 flex-1 sm:w-56"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={14}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search videos…" className={field+" py-2.5 pl-9"}/></div><select value={historyFilter} onChange={e=>setHistoryFilter(e.target.value as typeof historyFilter)} className="rounded-xl border border-white/10 bg-[#151520] px-3 py-2.5 text-xs text-white"><option value="all">All videos</option><option value="completed">Completed</option><option value="progress">In progress</option></select></div></div>{filteredHistory.map(item=>{const video=videoMap.get(item.video_id);return <article key={item.id} className={panel+" flex items-center gap-3 p-3 sm:gap-4 sm:p-4"}><div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-xl bg-slate-900 sm:h-[76px] sm:w-32"><img loading="lazy" decoding="async" src={video?.thumbnail_url||""} alt="" className="h-full w-full object-cover"/><span className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 text-[9px]">{clock(item.position_seconds)}</span></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{video?.title??"YouTube video"}</p><div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-slate-500"><span>{item.completed?"Completed":"In progress"}</span><span>·</span><span>{clock(item.position_seconds)} / {clock(item.duration_seconds)}</span><span>·</span><span>{new Date(item.last_watched_at).toLocaleDateString()}</span></div><div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-300" style={{width:(item.completed?100:item.duration_seconds?Math.min(100,item.position_seconds/item.duration_seconds*100):0)+"%"}}/></div></div>{video&&<a href={"/watch/"+video.youtube_video_id} className="rounded-xl bg-violet-500/15 p-3 text-violet-200 hover:bg-violet-500/25"><Play size={15}/></a>}</article>;})}{filteredHistory.length===0&&<div className={panel+" p-12 text-center text-sm text-slate-500"}>No watch sessions found.</div>}</section> :
      <div className="grid gap-5 lg:grid-cols-[350px_1fr]">
        <form onSubmit={saveGoal} className={panel+" h-fit space-y-4 p-5"}><div className="flex items-center gap-3"><div className="rounded-xl bg-amber-300/15 p-2.5 text-amber-200"><Target size={20}/></div><div><h2 className="font-bold">Daily study target</h2><p className="text-[11px] text-slate-500">Build a consistent learning habit</p></div></div><label className="block text-xs font-medium text-slate-400">Minutes per day<input type="number" min="1" max="1440" value={goalMinutes} onChange={e=>setGoalMinutes(e.target.value)} className={field+" mt-2"}/></label><div className="grid grid-cols-3 gap-2">{[30,60,120].map(value=><button type="button" key={value} onClick={()=>setGoalMinutes(String(value))} className={"rounded-xl border py-2 text-xs font-bold transition "+(goalMinutes===String(value)?"border-violet-400/50 bg-violet-500/20 text-violet-100":"border-white/10 bg-white/[.03] text-slate-400 hover:bg-white/10")}>{value} min</button>)}</div><button disabled={saving} className="w-full rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 p-3.5 text-sm font-bold text-slate-950 disabled:opacity-40">{saving?"Saving…":"Save today's goal"}</button><p className="text-[11px] leading-5 text-slate-500">দিন গণনা বাংলাদেশ সময় (Asia/Dhaka) অনুযায়ী—প্রতিদিন রাত ১২টায় নতুন লক্ষ্য-দিন শুরু হবে। ভিডিও দেখার সময় স্বয়ংক্রিয়ভাবে যোগ হবে।</p></form>
        <section className={panel+" p-5 sm:p-6"}><div className="mb-5 flex items-center justify-between"><div><h2 className="font-bold">Goal history</h2><p className="mt-1 text-[11px] text-slate-500">Your saved daily targets and progress</p></div><Timer className="text-amber-200" size={22}/></div>{goals.map(goal=><div key={goal.id} className="border-b border-white/[.06] py-4 last:border-0"><div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-semibold">{new Date(goal.goal_date+"T12:00:00").toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric",year:"numeric"})}</span><span className="text-xs tabular-nums text-slate-400">{goal.completed_minutes} / {goal.target_minutes} min</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-400 to-cyan-300" style={{width:Math.min(100,goal.completed_minutes/goal.target_minutes*100)+"%"}}/></div><p className="mt-2 text-right text-[10px] text-slate-500">{Math.round(Math.min(100,goal.completed_minutes/goal.target_minutes*100))}% completed</p></div>)}{goals.length===0&&<div className="rounded-2xl border border-dashed border-white/10 p-10 text-center"><Target className="mx-auto text-slate-600" size={25}/><p className="mt-3 text-sm text-slate-400">Set your first daily study goal to start tracking consistency.</p></div>}</section>
      </div>}
      <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-white/[.07] pt-5 text-[10px] text-slate-600"><span>STUDY STUDIO · Your learning, beautifully organized</span><span>Notes · Bookmarks · Progress · Goals</span></footer>
    </div>
  </main>;
}
