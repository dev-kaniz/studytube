"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, CheckCircle2, Clock3, ExternalLink, LoaderCircle, Youtube } from "lucide-react";
import { toast } from "sonner";

type Video = { youtube_id:string; title:string; channel_title:string; description:string; status:string; position_seconds:number };
export default function WatchPage() {
  const params = useParams<{id:string}>();
  const router = useRouter();
  const videoId = decodeURIComponent(params.id);
  const [video,setVideo] = useState<Video|null>(null);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  useEffect(()=>{
    let active = true;
    async function load() {
      const supabase = createClient();
      const {data:{user},error:userError} = await supabase.auth.getUser();
      if (userError || !user) { router.replace("/login"); return; }
      const {data,error} = await supabase.from("library_items").select("youtube_id,title,channel_title,description,status,position_seconds").eq("youtube_id",videoId).maybeSingle();
      if (!active) return;
      if (error) toast.error(error.message);
      if (!data) { toast.error("This video is not in your library yet."); router.replace("/dashboard"); return; }
      setVideo(data as Video); setLoading(false);
    }
    void load();
    return ()=>{active=false;};
  },[videoId,router]);
  async function markComplete() {
    if (!video) return;
    setSaving(true);
    const supabase = createClient();
    const {error} = await supabase.from("library_items").update({status:"completed"}).eq("youtube_id",video.youtube_id);
    if (error) toast.error(error.message);
    else { setVideo({...video,status:"completed"}); toast.success("Lesson marked complete."); }
    setSaving(false);
  }
  if (loading) return <main className="grid min-h-screen place-items-center bg-[#080b14]"><LoaderCircle className="animate-spin text-violet-300"/></main>;
  if (!video) return null;
  return <main className="min-h-screen grid-bg"><header className="border-b border-white/5"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4"><Link href="/library" className="flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={17}/> My library</Link><Link href="/" className="flex items-center gap-2 font-bold"><Youtube className="text-violet-300"/>StudyTube</Link></div></header><section className="mx-auto max-w-6xl px-5 py-8"><div className="overflow-hidden rounded-2xl border border-white/10 bg-black shadow-glow"><div className="aspect-video"><iframe className="h-full w-full" src={"https://www.youtube-nocookie.com/embed/"+encodeURIComponent(video.youtube_id)+"?rel=0&modestbranding=1"} title={video.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/></div></div><div className="mt-6 flex flex-wrap items-start justify-between gap-5"><div className="min-w-0 flex-1"><p className="text-xs font-semibold tracking-widest text-violet-300">FOCUS PLAYER</p><h1 className="mt-2 text-2xl font-bold sm:text-3xl">{video.title}</h1><p className="mt-2 text-sm text-slate-500">{video.channel_title}</p></div><div className="flex flex-wrap gap-2"><a href={"https://www.youtube.com/watch?v="+encodeURIComponent(video.youtube_id)} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm text-slate-300 hover:bg-white/5">Open on YouTube <ExternalLink size={15}/></a><button disabled={saving||video.status==="completed"} onClick={()=>void markComplete()} className="flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold hover:bg-violet-400 disabled:opacity-50">{saving?<LoaderCircle size={16} className="animate-spin"/>:<CheckCircle2 size={16}/>} {video.status==="completed"?"Completed":"Mark complete"}</button></div></div><div className="glass mt-6 rounded-2xl p-5"><div className="flex items-center gap-2 text-sm font-semibold"><Clock3 size={17} className="text-cyan-300"/> Study note</div><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-400">{video.description||"No description provided for this video."}</p><p className="mt-4 text-xs text-slate-600">Playback is provided by YouTube's official embedded player. YouTube may display its own player controls and recommendations.</p></div></section></main>;
}