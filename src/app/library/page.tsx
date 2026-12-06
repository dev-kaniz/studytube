"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, BookOpen, LoaderCircle, Play, Search, Trash2, Youtube } from "lucide-react";
import { toast } from "sonner";

type LibraryItem = { id:string; youtube_id:string; title:string; channel_title:string; thumbnail_url:string; description:string; status:string; created_at:string };
export default function LibraryPage() {
  const router = useRouter();
  const [items,setItems] = useState<LibraryItem[]>([]);
  const [loading,setLoading] = useState(true);
  const [query,setQuery] = useState("");
  const [deleting,setDeleting] = useState<string|null>(null);
  const load = useCallback(async () => {
    const supabase = createClient();
    const {data:{user},error:userError} = await supabase.auth.getUser();
    if (userError || !user) { router.replace("/login"); return; }
    const {data,error} = await supabase.from("library_items").select("id,youtube_id,title,channel_title,thumbnail_url,description,status,created_at").order("created_at",{ascending:false});
    if (error) toast.error(error.message);
    setItems((data ?? []) as LibraryItem[]);
    setLoading(false);
  },[router]);
  useEffect(()=>{ void load(); },[load]);
  async function remove(id:string) {
    setDeleting(id);
    const supabase = createClient();
    const {error} = await supabase.from("library_items").delete().eq("id",id);
    if (error) toast.error(error.message);
    else { setItems(old=>old.filter(item=>item.id!==id)); toast.success("Removed from your library."); }
    setDeleting(null);
  }
  const visible = items.filter(item => (item.title+" "+item.channel_title).toLowerCase().includes(query.toLowerCase()));
  return <main className="min-h-screen grid-bg"><header className="border-b border-white/5"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4"><Link href="/dashboard" className="flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={17}/> Back to discover</Link><Link href="/" className="flex items-center gap-2 font-bold"><Youtube className="text-violet-300"/>StudyTube</Link></div></header><section className="mx-auto max-w-6xl px-5 py-10"><p className="text-xs font-semibold tracking-widest text-violet-300">YOUR COLLECTION</p><h1 className="mt-2 text-4xl font-black">My library</h1><p className="mt-3 text-sm text-slate-500">The lessons you chose to keep, all in one place.</p><div className="glass mt-8 flex items-center gap-3 rounded-xl px-4"><Search size={18} className="text-slate-500"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Filter your saved videos..." className="w-full bg-transparent py-3 outline-none"/></div>{loading?<div className="grid place-items-center py-24"><LoaderCircle className="animate-spin text-violet-300"/></div>:visible.length===0?<div className="glass mt-6 rounded-2xl px-6 py-16 text-center"><BookOpen className="mx-auto mb-4 text-violet-300" size={28}/><h2 className="font-semibold">{items.length===0?"Your library is waiting":"No matching lessons"}</h2><p className="mt-2 text-sm text-slate-500">{items.length===0?"Discover a video and save it here to build your learning list.":"Try another search term."}</p><Link href="/dashboard" className="mt-5 inline-block rounded-xl bg-violet-500 px-5 py-3 text-sm font-semibold">Find videos</Link></div>:<div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{visible.map(item=><article key={item.id} className="glass overflow-hidden rounded-2xl"><Link href={"/watch/"+encodeURIComponent(item.youtube_id)} className="relative block aspect-video bg-black"><img src={item.thumbnail_url} alt="" className="h-full w-full object-cover"/><span className="absolute bottom-3 right-3 rounded-lg bg-black/80 p-2"><Play size={15} fill="currentColor"/></span></Link><div className="p-4"><h2 className="line-clamp-2 min-h-10 text-sm font-semibold">{item.title}</h2><p className="mt-2 text-xs text-slate-500">{item.channel_title}</p><div className="mt-4 flex items-center justify-between"><span className="rounded-full bg-white/5 px-2 py-1 text-[10px] capitalize text-slate-400">{item.status.replace("_"," ")}</span><button disabled={deleting===item.id} onClick={()=>void remove(item.id)} aria-label="Remove video" className="rounded-lg p-2 text-slate-500 hover:bg-red-400/10 hover:text-red-300 disabled:opacity-50">{deleting===item.id?<LoaderCircle size={15} className="animate-spin"/>:<Trash2 size={15}/>}</button></div></div></article>)}</div>}</section></main>;
}