"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, LoaderCircle, ListVideo, Play } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

type SavedPlaylist = { id: string; youtube_playlist_id: string; title: string; description: string; thumbnail_url: string; item_count: number; created_at: string };
export default function MyPlaylistsPage() {
  const router = useRouter();
  const [items,setItems] = useState<SavedPlaylist[]>([]);
  const [loading,setLoading] = useState(true);
  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { router.replace("/login"); return; }
    const { data,error } = await supabase.from("playlists")
      .select("id,youtube_playlist_id,title,description,thumbnail_url,item_count,created_at")
      .eq("user_id",user.id).eq("is_saved",true).order("created_at",{ascending:false});
    if (error) toast.error(error.message);
    setItems((data ?? []).filter(item=>Boolean(item.youtube_playlist_id)) as SavedPlaylist[]);
    setLoading(false);
  },[router]);
  useEffect(()=>{ void load(); },[load]);
  return <main className="grid-bg min-h-screen px-4 py-7 text-white sm:px-6"><div className="mx-auto max-w-6xl"><Link href="/dashboard/channels" className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Channel Explorer</Link><p className="text-xs font-bold uppercase tracking-widest text-violet-300">YOUR COLLECTION</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">My playlists</h1><p className="mt-2 text-sm text-slate-400">All your saved YouTube playlists in one place.</p>{loading?<div className="grid place-items-center py-24"><LoaderCircle className="animate-spin text-violet-300"/></div>:items.length===0?<div className="glass mt-7 rounded-3xl p-12 text-center"><ListVideo className="mx-auto mb-3 text-violet-300" size={28}/><h2 className="font-semibold">No saved playlists yet</h2><p className="mt-2 text-sm text-slate-500">Paste a YouTube playlist URL in Channel Explorer to add it here.</p><Link href="/dashboard/channels" className="mt-5 inline-flex rounded-xl bg-violet-500 px-5 py-3 text-sm font-semibold">Add a playlist</Link></div>:<div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map(item=><Link key={item.id} href={"/playlist/"+encodeURIComponent(item.youtube_playlist_id)} className="glass group overflow-hidden rounded-2xl transition hover:-translate-y-1 hover:border-violet-300/30">{item.thumbnail_url&&<div className="relative"><img loading="lazy" decoding="async" src={item.thumbnail_url} alt="" className="aspect-video w-full object-cover"/><span className="absolute bottom-2 right-2 rounded-lg bg-black/80 px-3 py-2 text-xs font-semibold"><Play size={13} className="mr-1 inline" fill="currentColor"/> Open playlist</span></div>}<div className="p-4"><h2 className="font-semibold group-hover:text-violet-200">{item.title}</h2><p className="mt-2 line-clamp-2 text-xs text-slate-500">{item.description}</p><p className="mt-3 text-xs text-violet-300">{item.item_count} videos</p></div></Link>)}</div>}</div></main>;
}
