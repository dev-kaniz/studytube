"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, LoaderCircle, Play, ListVideo, ExternalLink } from "lucide-react";
import { toast } from "sonner";

type Video = { id: string; youtube_video_id: string; title: string; description: string; thumbnail_url: string; published_at: string | null; duration_seconds: number | null; video_type: string; view_count: number | null; playlist_position: number | null };
type Playlist = { id: string; youtube_playlist_id: string; title: string; description: string; thumbnail_url: string; item_count: number; is_saved: boolean };

function duration(seconds: number | null) {
  if (seconds === null) return "";
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60), s = seconds % 60;
  return h ? h + ":" + String(m).padStart(2,"0") + ":" + String(s).padStart(2,"0") : m + ":" + String(s).padStart(2,"0");
}

export default function PlaylistPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const playlistId = typeof params.id === "string" ? params.id : "";
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      const response = await fetch("/api/youtube/add-item?id=" + encodeURIComponent(playlistId));
      const payload = await response.json() as { error?: string; playlist?: Playlist; videos?: Video[] };
      if (!response.ok) {
        if (response.status === 401) { router.replace("/login?next=" + encodeURIComponent("/playlist/" + playlistId)); return; }
        throw new Error(payload.error ?? "Could not load playlist.");
      }
      if (active) { setPlaylist(payload.playlist ?? null); setVideos(payload.videos ?? []); }
    }
    if (playlistId) void load().catch(error => toast.error(error instanceof Error ? error.message : "Could not load playlist.")).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [playlistId, router]);

  return <main className="grid-bg min-h-screen px-4 py-7 text-white sm:px-6">
    <div className="mx-auto max-w-6xl">
      <Link href="/dashboard/channels" className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Channel Explorer</Link>
      {loading ? <div className="glass flex items-center justify-center gap-3 rounded-3xl p-16 text-slate-300"><LoaderCircle className="animate-spin"/> Loading playlist videos…</div> : !playlist ? <div className="glass rounded-3xl p-10 text-center">Playlist unavailable.</div> : <>
        <header className="glass mb-7 flex flex-col gap-5 rounded-3xl p-5 sm:flex-row sm:items-center">
          {playlist.thumbnail_url && <img loading="lazy" decoding="async" src={playlist.thumbnail_url} alt="" className="aspect-video w-full rounded-2xl object-cover sm:w-64"/>}
          <div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase tracking-widest text-violet-300">STUDYTUBE PLAYLIST</p><h1 className="mt-2 text-2xl font-black sm:text-3xl">{playlist.title}</h1><p className="mt-2 text-sm text-slate-400">{playlist.description || "Your saved YouTube learning playlist."}</p><p className="mt-3 text-xs text-slate-500">{videos.length} videos loaded · {playlist.item_count} on YouTube</p><a href={"https://www.youtube.com/playlist?list="+encodeURIComponent(playlist.youtube_playlist_id)} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5">Open on YouTube <ExternalLink size={13}/></a></div>
        </header>
        <div className="mb-4 flex items-center gap-2"><ListVideo className="text-violet-300" size={19}/><h2 className="font-semibold">Playlist videos</h2></div>
        {videos.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{videos.map((video,index)=><article key={video.youtube_video_id} className="glass overflow-hidden rounded-2xl"><Link href={"/watch/"+encodeURIComponent(video.youtube_video_id)} className="relative block aspect-video bg-black"><img loading="lazy" decoding="async" src={video.thumbnail_url} alt="" className="h-full w-full object-cover"/><span className="absolute left-2 top-2 rounded-lg bg-black/75 px-2 py-1 text-xs">{index+1}</span><span className="absolute bottom-2 right-2 rounded-lg bg-black/80 p-2"><Play size={15} fill="currentColor"/></span>{video.duration_seconds !== null && <span className="absolute bottom-2 left-2 rounded bg-black/80 px-2 py-1 text-[11px]">{duration(video.duration_seconds)}</span>}</Link><div className="p-4"><Link href={"/watch/"+encodeURIComponent(video.youtube_video_id)} className="line-clamp-2 text-sm font-semibold hover:text-violet-200">{video.title}</Link><p className="mt-2 text-xs text-slate-500">{video.published_at ? new Date(video.published_at).toLocaleDateString() : "YouTube video"}</p></div></article>)}</div> : <div className="glass rounded-2xl p-10 text-center text-sm text-slate-400">No public videos are available in this playlist.</div>}
      </>}
    </div>
  </main>;
}
