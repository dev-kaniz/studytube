"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, BookOpen, LoaderCircle, Play, Search, Trash2, Youtube,
  Clock3, CheckCircle2, Bookmark, RefreshCw, SlidersHorizontal,
  LayoutGrid, List, X, Filter, Sparkles, CirclePlay, History,
  CheckSquare, Square, ExternalLink, TrendingUp
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

type LibraryItem = {
  id: string;
  youtube_video_id: string;
  title: string;
  thumbnail_url: string;
  description: string;
  video_type: string;
  duration_seconds: number | null;
  created_at: string;
};
type WatchRow = {
  video_id: string;
  watched_seconds: number | null;
  position_seconds: number | null;
  duration_seconds: number | null;
  completed: boolean | null;
  last_watched_at: string | null;
};
type Progress = { watched: number; position: number; duration: number; completed: boolean; lastWatched: string | null };

function formatTime(seconds: number) {
  const value = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  if (hours) return hours + "h " + String(minutes).padStart(2, "0") + "m";
  return minutes + "m";
}
function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Saved lesson" : date.toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
}

export default function LibraryPage() {
  const router = useRouter();
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [progressFilter, setProgressFilter] = useState("all");
  const [sort, setSort] = useState("recent");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [selected, setSelected] = useState<string[]>([]);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) { router.replace("/login"); return; }
      const { data, error } = await supabase.from("videos")
        .select("id,youtube_video_id,title,thumbnail_url,description,video_type,duration_seconds,created_at")
        .eq("user_id", user.id).eq("is_saved", true).order("created_at", { ascending: false }).limit(1000);
      if (error) throw error;
      const saved = (data ?? []) as LibraryItem[];
      setItems(saved);
      setSelected([]);
      if (!saved.length) { setProgress({}); return; }
      const ids = saved.map(item => item.id);
      const { data: history, error: historyError } = await supabase.from("watch_history")
        .select("video_id,watched_seconds,position_seconds,duration_seconds,completed,last_watched_at")
        .eq("user_id", user.id).in("video_id", ids);
      if (historyError) throw historyError;
      const next: Record<string, Progress> = {};
      for (const row of (history ?? []) as WatchRow[]) {
        const duration = Math.max(0, Number(row.duration_seconds) || 0);
        next[row.video_id] = {
          watched: Math.max(0, Number(row.watched_seconds) || 0),
          position: Math.max(0, Number(row.position_seconds) || 0),
          duration: duration || Math.max(0, Number(saved.find(item => item.id === row.video_id)?.duration_seconds) || 0),
          completed: Boolean(row.completed),
          lastWatched: row.last_watched_at
        };
      }
      setProgress(next);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Library could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  async function remove(id: string) {
    setDeleting(id);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Please sign in again.");
      const { error } = await supabase.from("videos").update({ is_saved: false }).eq("id", id).eq("user_id", user.id);
      if (error) throw error;
      setItems(old => old.filter(item => item.id !== id));
      setSelected(old => old.filter(value => value !== id));
      toast.success("Removed from your library. Watch history and notes are kept.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove this lesson.");
    } finally {
      setDeleting(null);
    }
  }

  async function removeSelected() {
    if (!selected.length) return;
    if (!window.confirm("Remove " + selected.length + " selected lessons from your library? Watch history will be kept.")) return;
    setBulkBusy(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Please sign in again.");
      const { error } = await supabase.from("videos").update({ is_saved: false }).eq("user_id", user.id).in("id", selected);
      if (error) throw error;
      const removed = new Set(selected);
      setItems(old => old.filter(item => !removed.has(item.id)));
      setSelected([]);
      toast.success("Selected lessons removed. Your progress is preserved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Bulk remove failed.");
    } finally {
      setBulkBusy(false);
    }
  }

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    const filtered = items.filter(item => {
      const p = progress[item.id];
      const matchesText = !term || item.title.toLowerCase().includes(term) || (item.description || "").toLowerCase().includes(term);
      const matchesType = typeFilter === "all" || (item.video_type || "video") === typeFilter;
      const matchesProgress = progressFilter === "all" ||
        (progressFilter === "completed" && Boolean(p?.completed)) ||
        (progressFilter === "in-progress" && Boolean(p && !p.completed && (p.watched > 0 || p.position > 0))) ||
        (progressFilter === "not-started" && (!p || (!p.completed && p.watched <= 0 && p.position <= 0)));
      return matchesText && matchesType && matchesProgress;
    });
    return [...filtered].sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title);
      if (sort === "oldest") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      if (sort === "watched") return (progress[b.id]?.watched ?? 0) - (progress[a.id]?.watched ?? 0);
      if (sort === "progress") {
        const ap = progress[a.id]; const bp = progress[b.id];
        const av = ap?.completed ? 1 : ap?.duration ? ap.position / ap.duration : 0;
        const bv = bp?.completed ? 1 : bp?.duration ? bp.position / bp.duration : 0;
        return bv - av;
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [items, progress, query, typeFilter, progressFilter, sort]);

  const totalWatched = Object.values(progress).reduce((sum, item) => sum + item.watched, 0);
  const completedCount = items.filter(item => progress[item.id]?.completed).length;
  const inProgressCount = items.filter(item => {
    const p = progress[item.id];
    return p && !p.completed && (p.watched > 0 || p.position > 0);
  }).length;
  const types = Array.from(new Set(items.map(item => item.video_type || "video")));
  const allVisibleSelected = visible.length > 0 && visible.every(item => selected.includes(item.id));

  function toggleSelected(id: string) {
    setSelected(old => old.includes(id) ? old.filter(value => value !== id) : [...old, id]);
  }
  function toggleAllVisible() {
    if (allVisibleSelected) setSelected(old => old.filter(id => !visible.some(item => item.id === id)));
    else setSelected(old => Array.from(new Set([...old, ...visible.map(item => item.id)])));
  }

  return (
    <main className="min-h-screen grid-bg px-4 py-6 text-white sm:px-6">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex items-center justify-between border-b border-white/5 pb-4">
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"><ArrowLeft size={17}/> Back to Discover</Link>
          <Link href="/" className="flex items-center gap-2 font-bold"><span className="grid h-8 w-8 place-items-center rounded-xl bg-violet-500"><Youtube size={17}/></span>Study<span className="gradient-text">Tube</span></Link>
        </header>

        <section className="relative overflow-hidden rounded-3xl border border-violet-300/15 bg-gradient-to-br from-violet-500/15 via-[#111426] to-cyan-500/10 p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full bg-violet-400/15 blur-3xl"/>
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-52 w-52 rounded-full bg-cyan-400/10 blur-3xl"/>
          <div className="relative flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.22em] text-violet-200"><Sparkles size={14}/> Your personal learning space</p>
              <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">My <span className="gradient-text">Library</span></h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">সব সংরক্ষিত লেসন, শেখার অগ্রগতি ও ওয়াচ টাইম—একটি স্মার্ট ওয়ার্কস্পেসে।</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-400"><Search size={16}/> Discover lessons</Link>
              <button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-50"><RefreshCw size={15} className={loading ? "animate-spin" : ""}/> Refresh</button>
            </div>
          </div>
          <div className="relative mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-black/20 p-4 backdrop-blur"><div className="flex items-center justify-between text-violet-200"><span className="text-xs">Saved lessons</span><BookOpen size={18}/></div><p className="mt-3 text-3xl font-black tabular-nums">{loading ? "—" : items.length}</p><p className="mt-1 text-[11px] text-slate-400">Your personal collection</p></div>
            <div className="rounded-2xl border border-white/10 bg-black/20 p-4 backdrop-blur"><div className="flex items-center justify-between text-cyan-200"><span className="text-xs">Study time</span><Clock3 size={18}/></div><p className="mt-3 text-3xl font-black tabular-nums">{loading ? "—" : formatTime(totalWatched)}</p><p className="mt-1 text-[11px] text-slate-400">Tracked across saved lessons</p></div>
            <div className="rounded-2xl border border-white/10 bg-black/20 p-4 backdrop-blur"><div className="flex items-center justify-between text-emerald-200"><span className="text-xs">Completed</span><CheckCircle2 size={18}/></div><p className="mt-3 text-3xl font-black tabular-nums">{loading ? "—" : completedCount}</p><p className="mt-1 text-[11px] text-slate-400">Lessons finished</p></div>
            <div className="rounded-2xl border border-white/10 bg-black/20 p-4 backdrop-blur"><div className="flex items-center justify-between text-amber-200"><span className="text-xs">In progress</span><TrendingUp size={18}/></div><p className="mt-3 text-3xl font-black tabular-nums">{loading ? "—" : inProgressCount}</p><p className="mt-1 text-[11px] text-slate-400">Ready to continue</p></div>
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-white/10 bg-[#101323]/75 p-3 sm:p-4">
          <div className="flex flex-col gap-3 xl:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"/>
              <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search by lesson title or description..." className="w-full rounded-xl border border-white/10 bg-white/[.04] py-3.5 pl-11 pr-10 text-sm outline-none transition placeholder:text-slate-600 focus:border-violet-300/50 focus:bg-white/[.06]"/>
              {query && <button onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-500 hover:text-white"><X size={16}/></button>}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:flex">
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3 text-xs text-slate-400"><Filter size={14}/><select value={typeFilter} onChange={event => setTypeFilter(event.target.value)} className="min-w-0 flex-1 bg-transparent py-3 text-xs text-white outline-none"><option value="all" className="bg-[#101525]">All types</option>{types.map(type => <option key={type} value={type} className="bg-[#101525]">{type.replaceAll("_", " ")}</option>)}</select></label>
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3 text-xs text-slate-400"><SlidersHorizontal size={14}/><select value={progressFilter} onChange={event => setProgressFilter(event.target.value)} className="min-w-0 flex-1 bg-transparent py-3 text-xs text-white outline-none"><option value="all" className="bg-[#101525]">All progress</option><option value="not-started" className="bg-[#101525]">Not started</option><option value="in-progress" className="bg-[#101525]">In progress</option><option value="completed" className="bg-[#101525]">Completed</option></select></label>
              <select value={sort} onChange={event => setSort(event.target.value)} className="col-span-2 rounded-xl border border-white/10 bg-[#101525] px-3 py-3 text-xs text-white outline-none sm:col-span-1"><option value="recent">Recently saved</option><option value="oldest">Oldest saved</option><option value="title">Title A–Z</option><option value="watched">Most watched</option><option value="progress">Most progress</option></select>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500"><span>{visible.length} of {items.length} lessons</span>{selected.length > 0 && <span className="text-violet-200">{selected.length} selected</span>}</div>
            <div className="flex items-center gap-2">
              {visible.length > 0 && <button onClick={toggleAllVisible} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs text-slate-400 transition hover:bg-white/5 hover:text-white">{allVisibleSelected ? <CheckSquare size={14}/> : <Square size={14}/>} {allVisibleSelected ? "Deselect visible" : "Select visible"}</button>}
              {selected.length > 0 && <button onClick={() => void removeSelected()} disabled={bulkBusy} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300/20 bg-rose-400/10 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-400/20 disabled:opacity-50">{bulkBusy ? <LoaderCircle size={14} className="animate-spin"/> : <Trash2 size={14}/>} Remove selected</button>}
              <span className="mx-1 h-5 w-px bg-white/10"/>
              <button onClick={() => setView("grid")} aria-label="Grid view" title="Grid view" className={"rounded-lg p-2 transition " + (view === "grid" ? "bg-violet-500/20 text-violet-200" : "text-slate-500 hover:bg-white/5")}><LayoutGrid size={16}/></button>
              <button onClick={() => setView("list")} aria-label="List view" title="List view" className={"rounded-lg p-2 transition " + (view === "list" ? "bg-violet-500/20 text-violet-200" : "text-slate-500 hover:bg-white/5")}><List size={17}/></button>
            </div>
          </div>
        </section>

        {loading ? <div className="grid place-items-center py-28"><LoaderCircle className="animate-spin text-violet-300" size={30}/><p className="mt-3 text-xs text-slate-500">Loading your learning library…</p></div>
        : items.length === 0 ? <div className="mt-7 rounded-3xl border border-dashed border-violet-300/20 bg-violet-400/[.04] px-6 py-16 text-center"><div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-violet-400/10 text-violet-200"><BookOpen size={28}/></div><h2 className="text-xl font-bold">Your library is ready for its first lesson</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">Discover a topic you love, then save videos to build your own distraction-free learning collection.</p><Link href="/dashboard" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-violet-500 px-5 py-3 text-sm font-semibold hover:bg-violet-400"><Search size={16}/> Discover videos</Link></div>
        : visible.length === 0 ? <div className="mt-7 rounded-2xl border border-white/10 bg-white/[.03] px-6 py-14 text-center"><Search className="mx-auto mb-3 text-slate-500" size={25}/><h2 className="font-semibold">No lessons match these filters</h2><p className="mt-2 text-sm text-slate-500">Try a different keyword or clear your filters.</p><button onClick={() => { setQuery(""); setTypeFilter("all"); setProgressFilter("all"); setSort("recent"); }} className="mt-4 rounded-xl border border-white/10 px-4 py-2 text-xs text-slate-300 hover:bg-white/5">Clear all filters</button></div>
        : <div className={"mt-6 " + (view === "grid" ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" : "space-y-3")}>
          {visible.map(item => {
            const p = progress[item.id];
            const duration = p?.duration || Number(item.duration_seconds) || 0;
            const percent = p?.completed ? 100 : duration > 0 ? Math.min(100, Math.round(((p?.position || 0) / duration) * 100)) : 0;
            const isSelected = selected.includes(item.id);
            return view === "grid" ? (
              <article key={item.id} className={"group relative overflow-hidden rounded-2xl border bg-[#111525]/85 transition duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-violet-950/30 " + (isSelected ? "border-violet-300/60 ring-1 ring-violet-300/20" : "border-white/8 hover:border-violet-300/30")}>
                <div className="relative">
                  <Link href={"/watch/" + encodeURIComponent(item.youtube_video_id)} className="relative block aspect-video overflow-hidden bg-black">
                    {item.thumbnail_url ? <img loading="lazy" decoding="async" src={item.thumbnail_url} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105"/> : <div className="grid h-full place-items-center text-slate-600"><CirclePlay size={32}/></div>}
                    <span className="absolute inset-0 grid place-items-center bg-black/0 transition group-hover:bg-black/25"><span className="grid h-12 w-12 scale-90 place-items-center rounded-full bg-violet-500 text-white opacity-0 shadow-xl transition group-hover:scale-100 group-hover:opacity-100"><Play size={20} fill="currentColor"/></span></span>
                  </Link>
                  <button onClick={() => toggleSelected(item.id)} aria-label={isSelected ? "Deselect lesson" : "Select lesson"} className={"absolute left-3 top-3 grid h-8 w-8 place-items-center rounded-lg border backdrop-blur transition " + (isSelected ? "border-violet-300/60 bg-violet-500 text-white" : "border-white/20 bg-black/55 text-white/80 hover:bg-black/80")}>{isSelected ? <CheckSquare size={16}/> : <Square size={16}/>}</button>
                  {p?.completed && <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg border border-emerald-300/20 bg-emerald-950/80 px-2 py-1 text-[10px] font-semibold text-emerald-200"><CheckCircle2 size={12}/> Completed</span>}
                  {percent > 0 && !p?.completed && <span className="absolute bottom-0 left-0 h-1 w-full bg-white/20"><span className="block h-full bg-gradient-to-r from-violet-400 to-cyan-300" style={{width: percent + "%"}}/></span>}
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2"><span className="rounded-md border border-violet-300/15 bg-violet-300/[.07] px-2 py-1 text-[10px] capitalize text-violet-200">{(item.video_type || "video").replaceAll("_", " ")}</span><span className="text-[10px] text-slate-600">{formatDate(item.created_at)}</span></div>
                  <Link href={"/watch/" + encodeURIComponent(item.youtube_video_id)}><h2 className="mt-3 line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-slate-100 transition hover:text-violet-200">{item.title}</h2></Link>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500"><span>{p?.completed ? "Finished" : p && p.watched > 0 ? formatTime(p.watched) + " watched" : "Not started"}</span><span>{duration > 0 ? formatTime(duration) + " total" : "Duration n/a"}</span></div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/8"><div className={"h-full rounded-full transition-all " + (p?.completed ? "bg-emerald-400" : "bg-gradient-to-r from-violet-500 to-cyan-300")} style={{width: percent + "%"}}/></div>
                  <div className="mt-4 flex items-center justify-between">
                    <Link href={"/watch/" + encodeURIComponent(item.youtube_video_id)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-200 hover:text-white"><Play size={13} fill="currentColor"/>{p && p.position > 0 && !p.completed ? "Continue" : "Watch lesson"}</Link>
                    <button onClick={() => void remove(item.id)} disabled={deleting === item.id} aria-label="Remove from library" title="Remove from library" className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-400/10 hover:text-rose-300 disabled:opacity-50">{deleting === item.id ? <LoaderCircle size={15} className="animate-spin"/> : <Trash2 size={15}/>}</button>
                  </div>
                </div>
              </article>
            ) : (
              <article key={item.id} className={"flex flex-col gap-3 rounded-2xl border bg-[#111525]/85 p-3 transition sm:flex-row sm:items-center " + (isSelected ? "border-violet-300/60" : "border-white/8 hover:border-violet-300/25")}>
                <button onClick={() => toggleSelected(item.id)} aria-label={isSelected ? "Deselect lesson" : "Select lesson"} className={"grid h-9 w-9 shrink-0 place-items-center self-start rounded-lg border " + (isSelected ? "border-violet-300/50 bg-violet-500/20 text-violet-200" : "border-white/10 text-slate-500 hover:text-white")}>{isSelected ? <CheckSquare size={16}/> : <Square size={16}/>}</button>
                <Link href={"/watch/" + encodeURIComponent(item.youtube_video_id)} className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-black sm:w-40">{item.thumbnail_url && <img loading="lazy" decoding="async" src={item.thumbnail_url} alt="" className="h-full w-full object-cover"/>}<span className="absolute inset-0 grid place-items-center bg-black/20 text-white"><Play size={22} fill="currentColor"/></span></Link>
                <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-[10px] capitalize text-violet-200">{(item.video_type || "video").replaceAll("_", " ")}</span>{p?.completed && <span className="text-[10px] text-emerald-300">✓ Completed</span>}</div><Link href={"/watch/" + encodeURIComponent(item.youtube_video_id)}><h2 className="mt-1 line-clamp-2 text-sm font-semibold hover:text-violet-200">{item.title}</h2></Link><p className="mt-2 text-[11px] text-slate-500">{p?.watched ? formatTime(p.watched) + " watched" : "Not started"} · Saved {formatDate(item.created_at)}</p><div className="mt-2 h-1.5 max-w-lg overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-300" style={{width: percent + "%"}}/></div></div>
                <div className="flex shrink-0 items-center gap-2"><Link href={"/watch/" + encodeURIComponent(item.youtube_video_id)} className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"><Play size={13} fill="currentColor"/> {p && p.position > 0 && !p.completed ? "Continue" : "Watch"}</Link><button onClick={() => void remove(item.id)} disabled={deleting === item.id} aria-label="Remove from library" className="rounded-lg p-2 text-slate-500 hover:bg-rose-400/10 hover:text-rose-300 disabled:opacity-50">{deleting === item.id ? <LoaderCircle size={15} className="animate-spin"/> : <Trash2 size={15}/>}</button></div>
              </article>
            );
          })}
        </div>}

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/5 py-5 text-[11px] text-slate-600"><span className="inline-flex items-center gap-2"><Bookmark size={13}/> Your saved lessons stay private to your account.</span><Link href="/study-tools" className="inline-flex items-center gap-1.5 text-slate-400 transition hover:text-white"><History size={13}/> Open study history <ExternalLink size={12}/></Link></footer>
      </div>
    </main>
  );
}
