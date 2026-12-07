"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Search, LogOut, Youtube, Library, Clock3, Compass, Play, LoaderCircle, Plus, Sparkles, Settings } from "lucide-react";
import { toast } from "sonner";

type SearchItem = { id: string; kind: string; title: string; description: string; channelTitle: string; publishedAt: string; thumbnail: string };
type ContinueItem = { youtube_video_id: string; title: string; thumbnail_url: string; position_seconds: number; duration_seconds: number | null };
export default function DashboardPage() {
  const router = useRouter();
  const [userName,setUserName] = useState("Learner");
  const [query,setQuery] = useState("");
  const [items,setItems] = useState<SearchItem[]>([]);
  const [busy,setBusy] = useState(false);
  const [saving,setSaving] = useState<string | null>(null);
  const [continueItems,setContinueItems] = useState<ContinueItem[]>([]);
  useEffect(() => {
    const supabase = createClient();
    void supabase.auth.getUser().then(({data,error}) => {
      if (error || !data.user) router.replace("/login");
      else setUserName(String(data.user.user_metadata.display_name ?? data.user.email?.split("@")[0] ?? "Learner"));
    });
  },[router]);
  useEffect(() => {
    let active = true;
    async function loadContinueWatching() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: history, error: historyError } = await supabase.from("watch_history")
        .select("video_id,position_seconds,duration_seconds,completed")
        .eq("user_id", user.id).eq("completed", false)
        .order("last_watched_at", { ascending: false }).limit(6);
      if (historyError || !history?.length) return;
      const ids = history.map(item => item.video_id);
      const { data: savedVideos, error: videosError } = await supabase.from("videos")
        .select("id,youtube_video_id,title,thumbnail_url")
        .eq("user_id", user.id).in("id", ids);
      if (videosError || !savedVideos || !active) return;
      const byId = new Map(savedVideos.map(video => [video.id, video]));
      const next = history.flatMap(item => {
        const video = byId.get(item.video_id);
        return video ? [{
          youtube_video_id: video.youtube_video_id,
          title: video.title,
          thumbnail_url: video.thumbnail_url,
          position_seconds: item.position_seconds,
          duration_seconds: item.duration_seconds
        }] : [];
      });
      if (active) setContinueItems(next);
    }
    void loadContinueWatching().catch(() => undefined);
    return () => { active = false; };
  }, []);
  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (query.trim().length < 2) return;
    setBusy(true);
    try {
      const response = await fetch("/api/youtube/search?q="+encodeURIComponent(query.trim()));
      const data = await response.json() as {items?:SearchItem[];error?:string};
      if (!response.ok) throw new Error(data.error ?? "Search failed.");
      setItems(data.items ?? []);
    } catch(error) { toast.error(error instanceof Error ? error.message : "Search failed."); }
    finally { setBusy(false); }
  }
  async function save(item: SearchItem) {
    setSaving(item.id);
    try {
      if (!/^[A-Za-z0-9_-]{11}$/.test(item.id)) throw new Error("This result is not a valid YouTube video.");
      const supabase = createClient();
      const {data:{user},error:userError} = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Please sign in again.");
      const {data:existing,error:lookupError} = await supabase.from("videos")
        .select("id").eq("user_id",user.id).eq("youtube_video_id",item.id).maybeSingle();
      if (lookupError) throw lookupError;
      if (existing) {
        const {error} = await supabase.from("videos").update({is_saved:true}).eq("id",existing.id).eq("user_id",user.id);
        if (error) throw error;
      } else {
        const {error} = await supabase.from("videos").insert({
          user_id:user.id, youtube_video_id:item.id, title:item.title,
          description:item.description ?? "", thumbnail_url:item.thumbnail ?? "",
          published_at:item.publishedAt || null, video_type:"video", is_saved:true
        });
        if (error) throw error;
      }
      toast.success("Added to your library.");
    } catch(error) { toast.error(error instanceof Error ? error.message : "Could not save video."); }
    finally { setSaving(null); }
  }
  async function signOut() {
    const supabase = createClient(); await supabase.auth.signOut(); router.replace("/"); router.refresh();
  }
  return <main className="min-h-screen grid-bg"><header className="sticky top-0 z-20 border-b border-white/5 bg-[#080b14]/85 backdrop-blur-xl"><div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4"><a href="/dashboard" className="flex items-center gap-2 font-bold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-500"><Youtube size={20}/></span>Study<span className="gradient-text">Tube</span></a><div className="flex items-center gap-3"><span className="hidden text-sm text-slate-400 sm:block">Hi, {userName}</span><a href="/settings/profile" aria-label="Profile settings" title="Profile settings" className="rounded-xl border border-white/10 p-2 text-slate-400 hover:bg-white/5 hover:text-white"><Settings size={18}/></a><button onClick={signOut} aria-label="Sign out" className="rounded-xl border border-white/10 p-2 text-slate-400 hover:bg-white/5 hover:text-white"><LogOut size={18}/></button></div></div></header>
    <div className="mx-auto grid max-w-7xl gap-8 px-5 py-8 lg:grid-cols-[220px_1fr]"><aside className="space-y-2"><div className="mb-5 px-3 text-xs font-semibold uppercase tracking-widest text-slate-600">Workspace</div>{[{label:"Discover",href:"/dashboard",icon:Compass,active:true},{label:"My library",href:"/library",icon:Library,active:false},{label:"Watch history",href:"/study-tools",icon:Clock3,active:false}].map(({label,href,icon:Icon,active})=><a key={label} href={href} className={"flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition "+(active?"bg-violet-500/15 text-violet-200":"text-slate-500 hover:bg-white/5 hover:text-white")}><Icon size={17}/>{label}</a>)}<a href="/dashboard/channels" className="mt-3 flex items-center gap-3 rounded-xl border border-white/10 px-3 py-3 text-sm text-slate-300 transition hover:border-violet-300/30 hover:bg-violet-400/10 hover:text-white"><Youtube size={17}/>Channel Explorer</a><a href="/study-tools" className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 px-3 py-3 text-sm text-slate-300 transition hover:border-violet-300/30 hover:bg-violet-400/10 hover:text-white"><Clock3 size={17}/>Study Tools</a><a href="/job-prep" className="mt-2 flex items-center gap-3 rounded-xl border border-amber-300/20 bg-amber-400/5 px-3 py-3 text-sm text-amber-100 transition hover:bg-amber-400/10"><Library size={17}/>BCS Job Prep</a><div className="mt-8 rounded-2xl border border-violet-400/10 bg-violet-400/5 p-4"><Sparkles size={18} className="mb-3 text-violet-300"/><p className="text-sm font-semibold">Study with intention</p><p className="mt-2 text-xs leading-5 text-slate-500">Search for a lesson, then save it to your personal library.</p></div></aside>
    <section><div className="mb-8"><p className="text-sm text-violet-300">YOUR LEARNING SPACE</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">What will you <span className="gradient-text">learn today?</span></h1><p className="mt-3 text-sm text-slate-500">Search YouTube directly. Your saved videos stay in your private library.</p></div>
    <form onSubmit={search} className="glass mb-8 flex items-center gap-3 rounded-2xl p-2"><Search className="ml-3 text-slate-500" size={20}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search lessons, topics, or tutorials..." className="min-w-0 flex-1 bg-transparent py-3 outline-none placeholder:text-slate-600"/><button disabled={busy} className="flex items-center gap-2 rounded-xl bg-violet-500 px-5 py-3 text-sm font-semibold hover:bg-violet-400 disabled:opacity-60">{busy?<LoaderCircle className="animate-spin" size={17}/>:<Search size={17}/>}<span className="hidden sm:inline">Search</span></button></form>
    {continueItems.length>0&&<section className="mb-8"><div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">PICK UP WHERE YOU LEFT OFF</p><h2 className="mt-1 text-xl font-bold">Continue watching</h2></div><a href="/study-tools" className="text-xs text-slate-400 hover:text-white">View progress →</a></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{continueItems.map(item=>{const progress=item.duration_seconds&&item.duration_seconds>0?Math.min(100,item.position_seconds/item.duration_seconds*100):0;return <a key={item.youtube_video_id} href={"/watch/"+encodeURIComponent(item.youtube_video_id)} className="glass group flex gap-3 overflow-hidden rounded-2xl p-3 transition hover:border-cyan-300/30"><div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-xl bg-black"><img loading="lazy" decoding="async" src={item.thumbnail_url} alt="" className="h-full w-full object-cover transition group-hover:scale-105"/><span className="absolute bottom-0 left-0 h-1 bg-cyan-400" style={{width:progress+"%"}}/></div><div className="min-w-0 flex-1 self-center"><p className="line-clamp-2 text-sm font-semibold">{item.title}</p><p className="mt-2 text-[11px] text-slate-500">{Math.floor(item.position_seconds/60)} min watched</p></div><Play size={16} className="mt-1 shrink-0 text-cyan-300"/></a>;})}</div></section>}
    <div className="mb-6 flex justify-end"><a href="/library" className="rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Open my library <Library className="ml-2 inline" size={15}/></a></div>
    {items.length===0?<div className="glass rounded-3xl px-6 py-16 text-center"><div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-violet-400/10 text-violet-300"><Search size={24}/></div><h2 className="text-lg font-semibold">Find your next lesson</h2><p className="mt-2 text-sm text-slate-500">Search for a subject, skill, or creator to get started.</p></div>:<><div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">Search results</h2><span className="text-xs text-slate-500">{items.length} videos</span></div><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{items.map(item=><article key={item.id} className="glass overflow-hidden rounded-2xl"><a href={"/watch/"+encodeURIComponent(item.id)} className="relative block aspect-video bg-black"><img loading="lazy" decoding="async" src={item.thumbnail} alt="" className="h-full w-full object-cover"/><span className="absolute bottom-3 right-3 rounded-lg bg-black/80 p-2"><Play size={16} fill="currentColor"/></span></a><div className="p-4"><h3 className="line-clamp-2 min-h-10 text-sm font-semibold">{item.title}</h3><p className="mt-2 text-xs text-slate-500">{item.channelTitle}</p><div className="mt-4 flex items-center justify-between"><span className="text-[11px] text-slate-600">{item.publishedAt?new Date(item.publishedAt).toLocaleDateString():""}</span><button disabled={saving===item.id} onClick={()=>void save(item)} className="flex items-center gap-1 rounded-lg border border-violet-400/20 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-400/10 disabled:opacity-50">{saving===item.id?<LoaderCircle size={14} className="animate-spin"/>:<Plus size={14}/>} Save</button></div></div></article>)}</div></>}
    </section></div></main>;
}