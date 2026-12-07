"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, LoaderCircle, ListVideo, Play, Trash2, Clock3, Timer, Search, RefreshCw, Youtube, Plus, Link2, Sparkles, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

type SavedPlaylist = { id:string; youtube_playlist_id:string; title:string; description:string; thumbnail_url:string; item_count:number; created_at:string };
type PlaylistStats = { watched:number; remaining:number; total:number; synced:number; completed:number };
const emptyStats:PlaylistStats={watched:0,remaining:0,total:0,synced:0,completed:0};
function formatWatchTime(seconds:number){
  const h=Math.floor(seconds/3600),m=Math.floor((seconds%3600)/60);
  if(h>0)return h+"h "+String(m).padStart(2,"0")+"m";
  return m+"m";
}

export default function MyPlaylistsPage(){
  const router=useRouter();
  const [items,setItems]=useState<SavedPlaylist[]>([]);
  const [stats,setStats]=useState<Record<string,PlaylistStats>>({});
  const [loading,setLoading]=useState(true);
  const [deleting,setDeleting]=useState("");
  const [search,setSearch]=useState("");
  const [sort,setSort]=useState<"recent"|"progress"|"remaining">("recent");
  const [playlistUrl,setPlaylistUrl]=useState("");
  const [adding,setAdding]=useState(false);

  const load=useCallback(async()=>{
    setLoading(true);
    try{
      const supabase=createClient();
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError||!user){router.replace("/login");return;}
      const {data,error}=await supabase.from("playlists")
        .select("id,youtube_playlist_id,title,description,thumbnail_url,item_count,created_at")
        .eq("user_id",user.id).eq("is_saved",true).order("created_at",{ascending:false});
      if(error)throw error;
      const saved=(data??[]).filter(item=>Boolean(item.youtube_playlist_id)) as SavedPlaylist[];
      setItems(saved);
      if(!saved.length){setStats({});return;}
      const playlistIds=saved.map(item=>item.id);
      const {data:videos,error:videoError}=await supabase.from("videos")
        .select("id,playlist_id,duration_seconds").eq("user_id",user.id).in("playlist_id",playlistIds);
      if(videoError)throw videoError;
      const videoRows=videos??[];
      const videoIds=videoRows.map((video:any)=>video.id);
      let historyRows:any[]=[];
      if(videoIds.length){
        const {data:history,error:historyError}=await supabase.from("watch_history")
          .select("video_id,watched_seconds,completed").eq("user_id",user.id).in("video_id",videoIds);
        if(historyError)throw historyError;
        historyRows=history??[];
      }
      const historyMap=new Map(historyRows.map(row=>[row.video_id,row]));
      const next:Record<string,PlaylistStats>={};
      for(const item of saved){
        const ownVideos=videoRows.filter((video:any)=>video.playlist_id===item.id);
        let watched=0,total=0,completed=0;
        for(const video of ownVideos){
          const duration=Math.max(0,Number(video.duration_seconds)||0);
          const history=historyMap.get(video.id);
          const watchedForVideo=Math.min(duration||Number(history?.watched_seconds)||0,Math.max(0,Number(history?.watched_seconds)||0));
          watched+=watchedForVideo;
          total+=duration;
          if(history?.completed)completed++;
        }
        next[item.id]={watched,remaining:Math.max(0,total-watched),total,synced:ownVideos.length,completed};
      }
      setStats(next);
    }catch(error){toast.error(error instanceof Error?error.message:"প্লেলিস্ট লোড করা যায়নি");}
    finally{setLoading(false);}
  },[router]);

  useEffect(()=>{void load();},[load]);

  async function savePlaylist(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    const input=playlistUrl.trim();
    if(!input){toast.error("একটি YouTube playlist link দিন");return;}
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(input.startsWith("http") ? input : "https://" + input);
    } catch {
      toast.error("সঠিক YouTube playlist URL দিন");
      return;
    }
    const host = parsedUrl.hostname.toLowerCase().replace(/^www\\./, "").replace(/^m\\./, "");
    const playlistId = parsedUrl.searchParams.get("list");
    if (!["youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host) || !playlistId || !/^[A-Za-z0-9_-]{10,80}$/.test(playlistId)) {
      toast.error("একটি বৈধ YouTube playlist URL দিন (লিংকে list= থাকা প্রয়োজন)");
      return;
    }
    setAdding(true);
    try{
      const response=await fetch("/api/youtube/add-item",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({input})});
      const payload=await response.json() as {error?:string;type?:string;id?:string;title?:string;syncedVideos?:number};
      if(!response.ok||payload.type!=="playlist"||!payload.id)throw new Error(payload.error??"এই লিংকটি একটি বৈধ YouTube playlist নয়।");
      setPlaylistUrl("");
      toast.success("প্লেলিস্ট সেভ হয়েছে: "+(payload.title??"YouTube playlist")+" · "+(payload.syncedVideos??0)+"টি ভিডিও sync হয়েছে");
      await load();
    }catch(error){toast.error(error instanceof Error?error.message:"প্লেলিস্ট সেভ করা যায়নি");}
    finally{setAdding(false);}
  }

  async function deletePlaylist(item:SavedPlaylist){
    const confirmed=window.confirm('“'+item.title+'” প্লেলিস্টটি আপনার লাইব্রেরি থেকে মুছে ফেলবেন? এই কাজটি ফিরিয়ে আনা যাবে না। আলাদা ভিডিও ও তাদের Watch History সংরক্ষিত থাকবে।');
    if(!confirmed)return;
    setDeleting(item.id);
    try{
      const supabase=createClient();
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError||!user){router.replace("/login");return;}
      const {error}=await supabase.from("playlists").delete().eq("id",item.id).eq("user_id",user.id);
      if(error)throw error;
      setItems(old=>old.filter(x=>x.id!==item.id));
      setStats(old=>{const next={...old};delete next[item.id];return next;});
      toast.success("প্লেলিস্টটি মুছে ফেলা হয়েছে");
    }catch(error){toast.error(error instanceof Error?error.message:"প্লেলিস্ট মুছতে সমস্যা হয়েছে");}
    finally{setDeleting("");}
  }

  const visible=useMemo(()=>{
    const filtered=items.filter(item=>item.title.toLowerCase().includes(search.toLowerCase())||item.description.toLowerCase().includes(search.toLowerCase()));
    return [...filtered].sort((a,b)=>{
      if(sort==="progress"){
        const ap=stats[a.id]?.total?stats[a.id].watched/stats[a.id].total:0;
        const bp=stats[b.id]?.total?stats[b.id].watched/stats[b.id].total:0;
        return bp-ap;
      }
      if(sort==="remaining")return (stats[b.id]?.remaining??0)-(stats[a.id]?.remaining??0);
      return new Date(b.created_at).getTime()-new Date(a.created_at).getTime();
    });
  },[items,search,sort,stats]);
  const totalWatched=Object.values(stats).reduce((sum,item)=>sum+item.watched,0);
  const totalRemaining=Object.values(stats).reduce((sum,item)=>sum+item.remaining,0);

  return <main className="grid-bg min-h-screen px-4 py-7 text-white sm:px-6">
    <div className="mx-auto max-w-6xl">
      <Link href="/dashboard/channels" className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Channel Explorer</Link>
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-violet-300">YOUR COLLECTION</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">My playlists</h1><p className="mt-2 text-sm text-slate-400">প্লেলিস্ট, শেখার অগ্রগতি ও বাকি সময় এক জায়গায়।</p></div><button onClick={()=>void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-white/5 disabled:opacity-50"><RefreshCw size={14} className={loading?"animate-spin":""}/> Refresh</button></div>
      <section className="relative mt-6 overflow-hidden rounded-3xl border border-violet-300/20 bg-gradient-to-br from-violet-500/15 via-[#111426] to-cyan-500/10 p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-violet-400/15 blur-3xl"/>
        <div className="relative grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div><span className="inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-300/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-200"><Sparkles size={13}/> Save to your library</span><h2 className="mt-4 text-2xl font-black sm:text-3xl">Build your own <span className="gradient-text">study collection</span></h2><p className="mt-2 max-w-lg text-sm leading-6 text-slate-400">YouTube playlist-এর লিংক পেস্ট করুন। StudyTube playlist-এর তথ্য ও ভিডিও আপনার অ্যাকাউন্টে sync করে রাখবে, যাতে পরে সহজে পড়া চালিয়ে যেতে পারেন।</p><div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-400"><span className="inline-flex items-center gap-1.5"><CheckCircle2 size={14} className="text-emerald-300"/> ব্যক্তিগত collection</span><span className="inline-flex items-center gap-1.5"><Clock3 size={14} className="text-cyan-300"/> Study progress tracking</span></div></div>
          <form onSubmit={savePlaylist} className="rounded-2xl border border-white/10 bg-[#090d1b]/75 p-4 shadow-2xl shadow-black/20 backdrop-blur-xl sm:p-5">
            <label htmlFor="playlist-url" className="mb-2 block text-sm font-semibold text-slate-200">YouTube Playlist URL</label>
            <div className="relative"><Link2 size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"/><input id="playlist-url" type="url" inputMode="url" autoComplete="url" value={playlistUrl} onChange={event=>setPlaylistUrl(event.target.value)} placeholder="https://www.youtube.com/playlist?list=..." className="w-full rounded-xl border border-white/10 bg-white/[.05] py-3.5 pl-10 pr-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-violet-300/50 focus:bg-white/[.08]" required/></div>
            <button type="submit" disabled={adding||!playlistUrl.trim()} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-500 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-950/40 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">{adding?<><LoaderCircle size={17} className="animate-spin"/> Playlist sync হচ্ছে…</>:<><Plus size={17}/> Save Playlist</>}</button>
            <p className="mt-3 text-[11px] leading-5 text-slate-500"><Youtube size={12} className="mr-1 inline text-red-400"/> Public YouTube playlist URL ব্যবহার করুন। সর্বোচ্চ প্রথম ৫০টি ভিডিও প্রাথমিকভাবে sync হয়।</p>
          </form>
        </div>
      </section>
      {!loading&&items.length>0&&<div className="mt-6 grid gap-3 sm:grid-cols-3"><div className="glass rounded-2xl p-4"><ListVideo className="mb-2 text-violet-300" size={19}/><p className="text-2xl font-black">{items.length}</p><p className="text-xs text-slate-500">Saved playlists</p></div><div className="glass rounded-2xl p-4"><Clock3 className="mb-2 text-emerald-300" size={19}/><p className="text-2xl font-black">{formatWatchTime(totalWatched)}</p><p className="text-xs text-slate-500">Total watched</p></div><div className="glass rounded-2xl p-4"><Timer className="mb-2 text-cyan-300" size={19}/><p className="text-2xl font-black">{formatWatchTime(totalRemaining)}</p><p className="text-xs text-slate-500">Estimated time remaining</p></div></div>}
      {!loading&&items.length>0&&<div className="mt-6 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="প্লেলিস্ট খুঁজুন..." className="w-full rounded-xl border border-white/10 bg-white/[.04] py-3 pl-10 pr-4 text-sm text-white outline-none focus:border-violet-300/40"/></div><select value={sort} onChange={e=>setSort(e.target.value as typeof sort)} className="rounded-xl border border-white/10 bg-[#101525] px-4 py-3 text-sm text-white"><option value="recent">Recently added</option><option value="progress">Most progress</option><option value="remaining">Most time left</option></select></div>}
      {loading?<div className="grid place-items-center py-24"><LoaderCircle className="animate-spin text-violet-300"/></div>:items.length===0?<div className="glass mt-7 rounded-3xl p-12 text-center"><ListVideo className="mx-auto mb-3 text-violet-300" size={28}/><h2 className="font-semibold">No saved playlists yet</h2><p className="mt-2 text-sm text-slate-500">উপরের ফর্মে YouTube playlist URL পেস্ট করে Save Playlist চাপুন।</p><Link href="/dashboard/channels" className="mt-5 inline-flex rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold">Open Channel Explorer</Link></div>:visible.length===0?<div className="glass mt-7 rounded-2xl p-10 text-center text-sm text-slate-400">কোনো মিল পাওয়া যায়নি। অন্য নামে খুঁজুন।</div>:<div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{visible.map(item=>{
        const progress=stats[item.id]??emptyStats;
        const percent=progress.total?Math.min(100,Math.round(progress.watched/progress.total*100)):0;
        return <article key={item.id} className="glass overflow-hidden rounded-2xl transition hover:-translate-y-1 hover:border-violet-300/30">
          <Link href={"/playlist/"+encodeURIComponent(item.youtube_playlist_id)} className="group relative block">{item.thumbnail_url?<img loading="lazy" decoding="async" src={item.thumbnail_url} alt="" className="aspect-video w-full object-cover"/>:<div className="grid aspect-video place-items-center bg-white/[.03]"><ListVideo size={36} className="text-violet-300"/></div>}<span className="absolute bottom-2 right-2 rounded-lg bg-black/80 px-3 py-2 text-xs font-semibold"><Play size={13} className="mr-1 inline" fill="currentColor"/> Open playlist</span></Link>
          <div className="p-4"><div className="flex items-start justify-between gap-3"><Link href={"/playlist/"+encodeURIComponent(item.youtube_playlist_id)} className="min-w-0 flex-1"><h2 className="line-clamp-2 font-semibold hover:text-violet-200">{item.title}</h2></Link><button type="button" onClick={()=>void deletePlaylist(item)} disabled={deleting===item.id} aria-label="Delete playlist" title="Delete playlist" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-rose-300/20 bg-rose-400/[.06] text-rose-200 hover:bg-rose-400/15 disabled:opacity-50">{deleting===item.id?<LoaderCircle size={15} className="animate-spin"/>:<Trash2 size={15}/>}</button></div>
            <p className="mt-2 line-clamp-2 text-xs text-slate-500">{item.description}</p><div className="mt-3 flex items-center justify-between text-xs"><span className="text-violet-300">{item.item_count} videos</span><span className="text-slate-500">{progress.synced} synced · {progress.completed} completed</span></div>
            <div className="mt-4 rounded-xl border border-white/5 bg-black/15 p-3"><div className="flex items-center justify-between gap-2 text-xs"><span className="inline-flex items-center gap-1.5 text-emerald-200"><Clock3 size={13}/> Watched</span><strong>{formatWatchTime(progress.watched)}</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400" style={{width:percent+"%"}}/></div><div className="mt-2 flex items-center justify-between gap-2 text-xs"><span className="text-cyan-200">Time left</span><strong>{progress.total?formatWatchTime(progress.remaining):"Duration unavailable"}</strong></div><p className="mt-2 text-[10px] leading-4 text-slate-500">{progress.total?"Progress based on "+progress.synced+" synced videos.":"Watch a video to start tracking. Playlist duration is not available yet."}</p></div>
          </div>
        </article>;
      })}</div>}
    </div>
  </main>;
}
