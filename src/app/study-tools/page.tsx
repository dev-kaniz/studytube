"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BookOpen, Bookmark, Clock3, Target, ChartNoAxesColumnIncreasing, Plus, Trash2, Play, LoaderCircle, CheckCircle2, Flame, StickyNote, Video } from "lucide-react";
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
function dayKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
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

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { router.replace("/login"); return; }
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 6);
    const [v, n, b, h, g, ss] = await Promise.all([
      supabase.from("videos").select("id,youtube_video_id,title,thumbnail_url,duration_seconds").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
      supabase.from("notes").select("id,video_id,content,timestamp_seconds,is_pinned,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
      supabase.from("bookmarks").select("id,video_id,timestamp_seconds,label,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200),
      supabase.from("watch_history").select("id,video_id,position_seconds,duration_seconds,watched_seconds,completed,last_watched_at").eq("user_id", user.id).order("last_watched_at", { ascending: false }).limit(1000),
      supabase.from("study_goals").select("id,goal_date,target_minutes,completed_minutes").eq("user_id", user.id).order("goal_date", { ascending: false }).limit(30),
      supabase.from("study_sessions").select("session_date,watched_seconds").eq("user_id", user.id).gte("session_date", dayKey(weekStart)).order("session_date", { ascending: false }).limit(1000)
    ]);
    for (const result of [v, n, b, h, g, ss]) if (result.error) throw result.error;
    setVideos(v.data ?? []);
    setNotes(n.data ?? []);
    setBookmarks(b.data ?? []);
    setHistory(h.data ?? []);
    setGoals(g.data ?? []);
    setStudySessions(ss.data ?? []);
    const todayGoal = (g.data ?? []).find(item => item.goal_date === dayKey());
    if (todayGoal) setGoalMinutes(String(todayGoal.target_minutes));
    setSelectedVideo(current => current || v.data?.[0]?.id || "");
  }, [router]);

  useEffect(() => {
    void load().catch(error => toast.error(error instanceof Error ? error.message : "Could not load study tools.")).finally(() => setLoading(false));
  }, [load]);

  const videoMap = useMemo(() => new Map(videos.map(video => [video.id, video])), [videos]);
  const totalWatchedMinutes = Math.round(history.reduce((sum, item) => sum + item.watched_seconds, 0) / 60);
  const completedCount = history.filter(item => item.completed).length;
  const todayGoal = goals.find(goal => goal.goal_date === dayKey());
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

  const selected = videoMap.get(selectedVideo);
  const todayProgress = Math.min(100, todayGoal ? (todayGoal.completed_minutes / todayGoal.target_minutes) * 100 : 0);

  return <main className="grid-bg min-h-screen px-4 py-7 text-white sm:px-6"><div className="mx-auto max-w-7xl">
    <a href="/dashboard" className="mb-6 inline-flex text-sm text-slate-400 hover:text-white">← Back to dashboard</a>
    <a href="/focus" className="mb-6 ml-4 inline-flex items-center gap-2 rounded-xl border border-violet-400/20 bg-violet-500/10 px-4 py-2 text-sm font-semibold text-violet-200 hover:bg-violet-500/20"><span aria-hidden="true">✦</span> Open Focus Lab</a>
    <div className="mb-7"><p className="text-xs font-semibold uppercase tracking-[.2em] text-violet-300">YOUR STUDY WORKSPACE</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">Study <span className="gradient-text">Tools</span></h1><p className="mt-2 text-sm text-slate-400">Keep your learning organized and track your progress.</p></div>
    <div className="mb-6 flex gap-2 overflow-x-auto pb-2">{tabs.map(item => {const Icon=item.icon;return <button key={item.id} onClick={()=>setTab(item.id)} className={"inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold "+(tab===item.id?"bg-violet-500 text-white":"border border-white/10 bg-white/[.03] text-slate-400 hover:text-white")}><Icon size={15}/>{item.label}</button>;})}</div>
    {loading ? <div className="glass rounded-2xl p-16 text-center text-slate-400"><LoaderCircle className="mx-auto animate-spin" size={22}/></div> :
    tab === "overview" ? <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[{label:"Total study time",value:totalWatchedMinutes+" min",icon:Clock3},{label:"Last 7 days",value:Math.round(weeklyMinutes)+" min",icon:ChartNoAxesColumnIncreasing},{label:"Completed videos",value:String(completedCount),icon:CheckCircle2},{label:"Saved notes",value:String(notes.length),icon:StickyNote}].map(item=>{const Icon=item.icon;return <div key={item.label} className="glass rounded-2xl p-5"><Icon className="mb-4 text-violet-300" size={20}/><p className="text-xs text-slate-500">{item.label}</p><p className="mt-1 text-2xl font-bold">{item.value}</p></div>;})}</div><div className="glass mt-5 rounded-2xl p-6"><div className="flex items-center justify-between"><div><p className="text-sm font-semibold">Today's study goal</p><p className="mt-1 text-xs text-slate-500">{todayGoal?.completed_minutes ?? 0} of {todayGoal?.target_minutes ?? Number(goalMinutes)} minutes</p></div><Target className="text-violet-300"/></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-violet-400" style={{width:todayProgress+"%"}}/></div><p className="mt-2 text-right text-xs text-slate-500">{Math.round(todayProgress)}%</p></div><div className="mt-5 grid gap-5 lg:grid-cols-2"><section className="glass rounded-2xl p-5"><h2 className="mb-4 font-semibold">Recent notes</h2>{notes.slice(0,4).map(note=><div key={note.id} className="border-b border-white/5 py-3 last:border-0"><p className="text-sm">{note.content}</p><p className="mt-1 text-xs text-slate-500">{videoMap.get(note.video_id)?.title ?? "Saved video"} · {clock(note.timestamp_seconds)}</p></div>)}{notes.length===0&&<p className="text-sm text-slate-500">Your saved notes will appear here.</p>}</section><section className="glass rounded-2xl p-5"><h2 className="mb-4 font-semibold">Recent watch history</h2>{history.slice(0,4).map(item=><a key={item.id} href={"/watch/"+videoMap.get(item.video_id)?.youtube_video_id} className="flex items-center gap-3 border-b border-white/5 py-3 last:border-0"><Play size={15} className="text-violet-300"/><span className="min-w-0 flex-1 truncate text-sm">{videoMap.get(item.video_id)?.title ?? "YouTube video"}</span><span className="text-xs text-slate-500">{clock(item.position_seconds)}</span></a>)}{history.length===0&&<p className="text-sm text-slate-500">Start watching to build your history.</p>}</section></div></>
    : tab === "notes" ? <div className="grid gap-5 lg:grid-cols-[360px_1fr]"><form onSubmit={addNote} className="glass h-fit space-y-4 rounded-2xl p-5"><h2 className="font-semibold">Create a study note</h2><label className="block text-xs text-slate-400">Video<select value={selectedVideo} onChange={e=>setSelectedVideo(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#151520] p-3 text-sm">{videos.map(video=><option key={video.id} value={video.id}>{video.title}</option>)}</select></label><label className="block text-xs text-slate-400">Timestamp in minutes (optional)<input type="number" min="0" step="0.01" value={noteTime} onChange={e=>setNoteTime(e.target.value)} placeholder="e.g. 2.5" className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm"/></label><textarea required value={noteText} onChange={e=>setNoteText(e.target.value)} placeholder="Write what you learned…" rows={5} className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm outline-none focus:border-violet-400"/><button disabled={saving||!videos.length} className="w-full rounded-xl bg-violet-500 p-3 text-sm font-semibold disabled:opacity-50">{saving?"Saving…":"Save note"}</button></form><div className="space-y-3">{notes.map(note=><article key={note.id} className="glass rounded-2xl p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-medium">{videoMap.get(note.video_id)?.title ?? "Saved video"}</p><p className="mt-1 text-xs text-violet-300">{clock(note.timestamp_seconds)} · {new Date(note.created_at).toLocaleString()}</p></div><button onClick={()=>void remove("notes",note.id)} aria-label="Delete note" className="text-slate-500 hover:text-rose-300"><Trash2 size={16}/></button></div><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">{note.content}</p></article>)}{notes.length===0&&<div className="glass rounded-2xl p-10 text-center text-sm text-slate-500">No notes yet. Create your first study note.</div>}</div></div>
    : tab === "bookmarks" ? <div className="grid gap-5 lg:grid-cols-[360px_1fr]"><form onSubmit={addBookmark} className="glass h-fit space-y-4 rounded-2xl p-5"><h2 className="font-semibold">Bookmark a moment</h2><label className="block text-xs text-slate-400">Video<select value={selectedVideo} onChange={e=>setSelectedVideo(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#151520] p-3 text-sm">{videos.map(video=><option key={video.id} value={video.id}>{video.title}</option>)}</select></label><label className="block text-xs text-slate-400">Timestamp in minutes (optional)<input type="number" min="0" step="0.01" value={bookmarkTime} onChange={e=>setBookmarkTime(e.target.value)} placeholder="e.g. 5.25" className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm"/></label><input value={bookmarkLabel} onChange={e=>setBookmarkLabel(e.target.value)} placeholder="Label this moment…" className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm"/><button disabled={saving||!videos.length} className="w-full rounded-xl bg-violet-500 p-3 text-sm font-semibold disabled:opacity-50">{saving?"Saving…":"Save bookmark"}</button></form><div className="space-y-3">{bookmarks.map(item=><article key={item.id} className="glass flex items-center gap-4 rounded-2xl p-4"><Bookmark className="shrink-0 text-violet-300"/><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{videoMap.get(item.video_id)?.title ?? "Saved video"}</p><p className="mt-1 text-xs text-slate-500">{item.label||"Bookmarked moment"} · {clock(item.timestamp_seconds)}</p></div><a href={"/watch/"+videoMap.get(item.video_id)?.youtube_video_id} className="rounded-lg border border-white/10 p-2 text-slate-300"><Play size={15}/></a><button onClick={()=>void remove("bookmarks",item.id)} aria-label="Delete bookmark" className="text-slate-500 hover:text-rose-300"><Trash2 size={16}/></button></article>)}{bookmarks.length===0&&<div className="glass rounded-2xl p-10 text-center text-sm text-slate-500">No bookmarks saved yet.</div>}</div></div>
    : tab === "history" ? <div className="space-y-3">{history.map(item=>{const video=videoMap.get(item.video_id);return <article key={item.id} className="glass flex items-center gap-4 rounded-2xl p-4"><img loading="lazy" decoding="async" src={video?.thumbnail_url||""} alt="" className="h-16 w-28 rounded-lg bg-black object-cover"/><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{video?.title??"YouTube video"}</p><p className="mt-1 text-xs text-slate-500">{item.completed?"Completed":"In progress"} · {clock(item.position_seconds)} / {clock(item.duration_seconds)} · {new Date(item.last_watched_at).toLocaleString()}</p></div>{video&&<a href={"/watch/"+video.youtube_video_id} className="rounded-xl bg-violet-500/15 p-3 text-violet-200"><Play size={16}/></a>}</article>;})}{history.length===0&&<div className="glass rounded-2xl p-10 text-center text-sm text-slate-500">Your watch history will appear after you watch a video.</div>}</div>
    : <div className="grid gap-5 lg:grid-cols-[360px_1fr]"><form onSubmit={saveGoal} className="glass h-fit space-y-4 rounded-2xl p-5"><Target className="text-violet-300"/><h2 className="font-semibold">Daily study target</h2><label className="block text-xs text-slate-400">Minutes per day<input type="number" min="1" max="1440" value={goalMinutes} onChange={e=>setGoalMinutes(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm"/></label><button disabled={saving} className="w-full rounded-xl bg-violet-500 p-3 text-sm font-semibold">{saving?"Saving…":"Save today's goal"}</button><p className="text-xs text-slate-500">Daily target is stored using your local calendar date.</p></form><div className="glass rounded-2xl p-5"><h2 className="mb-4 font-semibold">Goal history</h2>{goals.map(goal=><div key={goal.id} className="border-b border-white/5 py-3 last:border-0"><div className="flex justify-between text-sm"><span>{new Date(goal.goal_date+"T12:00:00").toLocaleDateString()}</span><span className="text-slate-400">{goal.completed_minutes} / {goal.target_minutes} min</span></div><div className="mt-2 h-1.5 rounded-full bg-white/10"><div className="h-full rounded-full bg-violet-400" style={{width:Math.min(100,goal.completed_minutes/goal.target_minutes*100)+"%"}}/></div></div>)}{goals.length===0&&<p className="text-sm text-slate-500">Your saved daily goals will appear here.</p>}</div></div>}
  </div></main>;
}
