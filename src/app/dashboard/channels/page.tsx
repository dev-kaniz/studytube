"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, RefreshCw, Search, Youtube, Video, Radio, CalendarClock, Clapperboard, ListVideo, Eye, Clock3, LoaderCircle, Plus, ExternalLink, Info, Play } from "lucide-react";
import { toast } from "sonner";

type Channel = {
  id: string;
  youtube_channel_id: string;
  title: string;
  description: string;
  custom_url: string | null;
  thumbnail_url: string;
  subscriber_count: number | null;
  video_count: number | null;
  view_count: number | null;
  last_synced_at: string | null;
};
type VideoRow = {
  id: string;
  youtube_video_id: string;
  title: string;
  description: string;
  thumbnail_url: string;
  published_at: string | null;
  duration_seconds: number | null;
  video_type: "video" | "short" | "live" | "upcoming" | "past_live";
  view_count: number | null;
};
type PlaylistRow = { id: string; youtube_playlist_id: string; title: string; description: string; thumbnail_url: string; item_count: number };

const tabs = [
  { id: "all", label: "All", icon: Youtube },
  { id: "video", label: "Videos", icon: Video },
  { id: "short", label: "Shorts", icon: Clapperboard },
  { id: "live", label: "Live", icon: Radio },
  { id: "upcoming", label: "Upcoming", icon: CalendarClock },
  { id: "past_live", label: "Past live", icon: Clock3 },
  { id: "popular", label: "Popular", icon: Eye },
  { id: "recent", label: "Recent", icon: Clock3 },
  { id: "playlists", label: "Playlists", icon: ListVideo },
  { id: "channels", label: "Channels", icon: Youtube },
  { id: "about", label: "About", icon: Info }
] as const;

type TabId = typeof tabs[number]["id"];

function formatCount(value: number | null): string {
  if (value === null) return "—";
  return new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function formatDuration(seconds: number | null): string {
  if (seconds === null) return "";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return hours > 0 ? hours + ":" + String(minutes).padStart(2, "0") + ":" + String(secs).padStart(2, "0") : minutes + ":" + String(secs).padStart(2, "0");
}

export default function ChannelExplorerPage() {
  const router = useRouter();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistRow[]>([]);
  const [activeTab, setActiveTab] = useState<TabId>("all");
  const [input, setInput] = useState("");
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const loadChannels = useCallback(async () => {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      router.replace("/login");
      return;
    }
    const { data, error } = await supabase.from("channels").select("id,youtube_channel_id,title,description,custom_url,thumbnail_url,subscriber_count,video_count,view_count,last_synced_at").eq("user_id", user.id).order("created_at", { ascending: false });
    if (error) throw error;
    setChannels(data ?? []);
    setSelectedId(current => current && data?.some(channel => channel.id === current) ? current : data?.[0]?.id ?? "");
  }, [router]);

  const loadContent = useCallback(async (channelId: string, primePagination = true) => {
    if (!channelId) {
      setVideos([]);
      setPlaylists([]);
      setNextPageToken(null);
      return;
    }
    const supabase = createClient();
    const [videoResult, playlistResult] = await Promise.all([
      supabase.from("videos").select("id,youtube_video_id,title,description,thumbnail_url,published_at,duration_seconds,video_type,view_count").eq("channel_id", channelId).order("published_at", { ascending: false }),
      supabase.from("playlists").select("id,youtube_playlist_id,title,description,thumbnail_url,item_count").eq("channel_id", channelId).order("title")
    ]);
    if (videoResult.error) throw videoResult.error;
    if (playlistResult.error) throw playlistResult.error;
    setVideos(videoResult.data ?? []);
    setPlaylists((playlistResult.data ?? []).filter(playlist => Boolean(playlist.youtube_playlist_id)) as PlaylistRow[]);
    if (primePagination) {
      const storageKey = "studytube-channel-page-" + channelId;
      try {
        const savedToken = localStorage.getItem(storageKey);
        if (savedToken) {
          setNextPageToken(savedToken);
        } else {
          const pageResponse = await fetch("/api/youtube/channel-videos", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ channelId, pageToken: "" })
          });
          const pagePayload = await pageResponse.json() as { error?: string; nextPageToken?: string | null };
          const token = pageResponse.ok ? pagePayload.nextPageToken ?? null : null;
          setNextPageToken(token);
          if (token) localStorage.setItem(storageKey, token);
        }
      } catch {
        setNextPageToken(null);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    void loadChannels().catch(error => toast.error(error instanceof Error ? error.message : "Could not load channels.")).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadChannels]);

  useEffect(() => {
    void loadContent(selectedId).catch(error => toast.error(error instanceof Error ? error.message : "Could not load channel content."));
  }, [selectedId, loadContent]);

  async function addChannel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!input.trim()) return;
    setAdding(true);
    try {
      const value = input.trim();
      const isVideoOrPlaylist = /youtu\.be|youtube\.com\/(watch|playlist|shorts)|youtube\.com\/.*[?&](v|list)=|^[A-Za-z0-9_-]{11}$/.test(value);
      if (isVideoOrPlaylist) {
        const response = await fetch("/api/youtube/add-item", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: value })
        });
        const payload = await response.json() as { error?: string; type?: string; id?: string; title?: string; syncedVideos?: number };
        if (!response.ok || !payload.id) throw new Error(payload.error ?? "Could not add YouTube source.");
        toast.success(payload.type === "playlist" ? "Added playlist " + payload.title + " · " + (payload.syncedVideos ?? 0) + " videos synced" : "Added video " + payload.title);
        setInput("");
        if (payload.type === "playlist") router.push("/playlist/" + encodeURIComponent(payload.id));
        else router.push("/watch/" + encodeURIComponent(payload.id));
      } else {
        const response = await fetch("/api/youtube/fetch-channel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: value })
        });
        const payload = await response.json() as { error?: string; channel?: { id: string; title: string }; syncedVideos?: number; syncedPlaylists?: number; nextPageToken?: string | null };
        if (!response.ok || !payload.channel) throw new Error(payload.error ?? "Could not add channel.");
        toast.success("Added " + payload.channel.title + " · " + (payload.syncedVideos ?? 0) + " videos · " + (payload.syncedPlaylists ?? 0) + " playlists synced");
        if (payload.nextPageToken) localStorage.setItem("studytube-channel-page-" + payload.channel.id, payload.nextPageToken);
        else localStorage.removeItem("studytube-channel-page-" + payload.channel.id);
        setInput("");
        await loadChannels();
        setSelectedId(payload.channel.id);
        await loadContent(payload.channel.id);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add channel.");
    } finally {
      setAdding(false);
    }
  }

  async function refreshChannel() {
    if (!selectedId) return;
    setRefreshing(true);
    try {
      const response = await fetch("/api/youtube/refresh-channel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId: selectedId })
      });
      const payload = await response.json() as { error?: string; syncedVideos?: number; syncedPlaylists?: number; nextPageToken?: string | null };
      if (!response.ok) throw new Error(payload.error ?? "Refresh failed.");
      if (payload.nextPageToken) localStorage.setItem("studytube-channel-page-" + selectedId, payload.nextPageToken);
      else localStorage.removeItem("studytube-channel-page-" + selectedId);
      toast.success("Channel refreshed · " + (payload.syncedVideos ?? 0) + " videos · " + (payload.syncedPlaylists ?? 0) + " playlists synced");
      await loadChannels();
      await loadContent(selectedId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Refresh failed.");
    } finally {
      setRefreshing(false);
    }
  }

  async function loadMoreVideos() {
    if (!selectedId || !nextPageToken || loadingMore) return;
    setLoadingMore(true);
    try {
      const response = await fetch("/api/youtube/channel-videos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId: selectedId, pageToken: nextPageToken })
      });
      const payload = await response.json() as { error?: string; syncedVideos?: number; nextPageToken?: string | null };
      if (!response.ok) throw new Error(payload.error ?? "Could not load more videos.");
      const nextToken = payload.nextPageToken ?? null;
      setNextPageToken(nextToken);
      const storageKey = "studytube-channel-page-" + selectedId;
      if (nextToken) localStorage.setItem(storageKey, nextToken);
      else localStorage.removeItem(storageKey);
      await loadContent(selectedId, false);
      toast.success((payload.syncedVideos ?? 0) + " more videos loaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load more videos.");
    } finally {
      setLoadingMore(false);
    }
  }

  const selectedChannel = channels.find(channel => channel.id === selectedId) ?? null;
  const visibleVideos = useMemo(() => {
    let result = [...videos];
    if (activeTab === "video" || activeTab === "short" || activeTab === "live" || activeTab === "upcoming" || activeTab === "past_live") {
      result = result.filter(video => video.video_type === activeTab);
    } else if (activeTab === "popular") {
      result.sort((a, b) => (b.view_count ?? 0) - (a.view_count ?? 0));
    } else if (activeTab === "recent") {
      result.sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""));
    }
    const term = filter.trim().toLowerCase();
    return term ? result.filter(video => video.title.toLowerCase().includes(term) || video.description.toLowerCase().includes(term)) : result;
  }, [videos, activeTab, filter]);

  return (
    <main className="grid-bg min-h-screen px-4 py-7 text-white sm:px-6">
      <div className="mx-auto max-w-7xl">
        <a href="/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Dashboard</a>
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div><p className="text-xs font-semibold uppercase tracking-[.22em] text-violet-300">Your subscriptions</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">Channel <span className="gradient-text">Explorer</span></h1><p className="mt-2 text-sm text-slate-400">Add channels, playlists, and individual videos to your focused learning space.</p></div>
          <form onSubmit={addChannel} className="glass flex w-full max-w-xl items-center gap-2 rounded-2xl p-2">
            <Youtube className="ml-2 shrink-0 text-red-400" size={20}/>
            <input value={input} onChange={event => setInput(event.target.value)} placeholder="Channel URL, playlist URL, or video URL…" className="min-w-0 flex-1 bg-transparent px-1 py-3 text-sm outline-none placeholder:text-slate-600"/>
            <button disabled={adding || !input.trim()} className="flex shrink-0 items-center gap-2 rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold hover:bg-violet-400 disabled:opacity-50">{adding ? <LoaderCircle size={16} className="animate-spin"/> : <Plus size={16}/>}<span className="hidden sm:inline">Add source</span></button>
          </form>
          <a href="/playlists" className="inline-flex w-fit items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:border-violet-300/30 hover:bg-violet-400/10"><ListVideo size={15}/> My saved playlists</a>
        </div>

        {loading ? <div className="glass flex items-center justify-center gap-3 rounded-3xl p-16 text-slate-300"><LoaderCircle className="animate-spin" size={20}/> Loading your channels…</div> : channels.length === 0 ? (
          <div className="glass rounded-3xl px-6 py-16 text-center"><div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-violet-400/10 text-violet-200"><Youtube size={26}/></div><h2 className="text-xl font-semibold">Add your first YouTube source</h2><p className="mx-auto mt-2 max-w-md text-sm text-slate-400">Paste a channel URL, playlist URL, or single video URL above. StudyTube will add it to your learning workspace.</p></div>
        ) : (
          <>
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <label className="sr-only" htmlFor="channel-select">Choose channel</label>
              <select id="channel-select" value={selectedId} onChange={event => setSelectedId(event.target.value)} className="min-w-0 max-w-full rounded-xl border border-white/10 bg-[#12121a] px-4 py-3 text-sm font-semibold sm:min-w-64">{channels.map(channel => <option key={channel.id} value={channel.id}>{channel.title}</option>)}</select>
              <button onClick={() => void refreshChannel()} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm text-slate-300 hover:bg-white/5 disabled:opacity-50">{refreshing ? <LoaderCircle size={16} className="animate-spin"/> : <RefreshCw size={16}/>}Refresh</button>
              {selectedChannel && <a href={"https://www.youtube.com/channel/" + selectedChannel.youtube_channel_id} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm text-slate-400 hover:text-white">Open on YouTube <ExternalLink size={14}/></a>}
            </div>

            {selectedChannel && <section className="glass mb-6 flex flex-col gap-5 rounded-3xl p-5 sm:flex-row sm:items-center">
              {selectedChannel.thumbnail_url ? <img loading="lazy" decoding="async" src={selectedChannel.thumbnail_url} alt="" className="h-20 w-20 rounded-2xl object-cover"/> : <div className="grid h-20 w-20 place-items-center rounded-2xl bg-violet-400/10"><Youtube size={28}/></div>}
              <div className="min-w-0 flex-1"><h2 className="text-xl font-bold">{selectedChannel.title}</h2><p className="mt-1 line-clamp-2 text-sm text-slate-400">{selectedChannel.description || "No channel description."}</p><div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500"><span>{formatCount(selectedChannel.subscriber_count)} subscribers</span><span>{formatCount(selectedChannel.video_count)} videos</span><span>{formatCount(selectedChannel.view_count)} views</span></div></div>
            </section>}

            <div className="mb-5 flex gap-2 overflow-x-auto pb-2">{tabs.map(tab => {const Icon = tab.icon; return <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={"inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition " + (activeTab === tab.id ? "bg-violet-500 text-white" : "border border-white/10 bg-white/[.03] text-slate-400 hover:text-white")}><Icon size={14}/>{tab.label}</button>;})}</div>

            {activeTab === "channels" ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{channels.map(channel => <button key={channel.id} onClick={() => { setSelectedId(channel.id); setActiveTab("all"); }} className="glass flex items-center gap-3 rounded-2xl p-4 text-left hover:border-violet-300/30">{channel.thumbnail_url ? <img loading="lazy" decoding="async" src={channel.thumbnail_url} alt="" className="h-12 w-12 rounded-xl object-cover"/> : <Youtube/>}<span className="min-w-0"><span className="block truncate text-sm font-semibold">{channel.title}</span><span className="mt-1 block text-xs text-slate-500">{formatCount(channel.subscriber_count)} subscribers</span></span></button>)}</div>
            : activeTab === "about" ? <div className="glass rounded-2xl p-6"><h3 className="font-semibold">About this channel</h3><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-400">{selectedChannel?.description || "No description available."}</p><p className="mt-4 text-xs text-slate-500">Last synced: {selectedChannel?.last_synced_at ? new Date(selectedChannel.last_synced_at).toLocaleString() : "Not yet synced"}</p></div>
            : activeTab === "playlists" ? playlists.length === 0 ? <div className="glass rounded-2xl p-10 text-center text-sm text-slate-500">No playlists have been synced for this channel yet.</div> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{playlists.map(playlist => <a key={playlist.id} href={"/playlist/" + encodeURIComponent(playlist.youtube_playlist_id)} className="glass group block overflow-hidden rounded-2xl transition hover:-translate-y-1 hover:border-violet-300/30 hover:bg-white/[.07]">{playlist.thumbnail_url && <div className="relative"><img loading="lazy" decoding="async" src={playlist.thumbnail_url} alt="" className="aspect-video w-full object-cover"/><span className="absolute bottom-2 right-2 rounded-lg bg-black/80 px-3 py-2 text-xs font-semibold"><Play size={13} className="mr-1 inline" fill="currentColor"/> Play playlist</span></div>}<div className="p-4"><h3 className="font-semibold group-hover:text-violet-200">{playlist.title}</h3><p className="mt-2 line-clamp-2 text-xs text-slate-500">{playlist.description}</p><p className="mt-3 text-xs text-violet-300">{playlist.item_count} videos · Open playlist</p></div></a>)}</div>
            : <><div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><h3 className="text-sm font-semibold text-slate-200">{activeTab === "popular" ? "Most viewed" : activeTab === "recent" ? "Recently published" : tabs.find(tab => tab.id === activeTab)?.label} <span className="ml-2 text-xs font-normal text-slate-500">{visibleVideos.length} items</span></h3><div className="relative w-full sm:max-w-xs"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/><input value={filter} onChange={event => setFilter(event.target.value)} placeholder="Filter channel videos…" className="w-full rounded-xl border border-white/10 bg-white/[.03] py-2.5 pl-9 pr-3 text-xs outline-none focus:border-violet-400"/></div></div>
            {visibleVideos.length === 0 ? <div className="glass rounded-2xl p-12 text-center"><Video className="mx-auto mb-3 text-slate-600" size={25}/><p className="text-sm text-slate-400">No matching content in this tab yet.</p><p className="mt-1 text-xs text-slate-600">Try refreshing the channel or choosing another tab.</p></div> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{visibleVideos.map(video => <article key={video.id} className="glass overflow-hidden rounded-2xl"><a href={"/watch/" + encodeURIComponent(video.youtube_video_id)} className="relative block aspect-video bg-black"><img loading="lazy" decoding="async" src={video.thumbnail_url} alt="" className="h-full w-full object-cover"/>{video.duration_seconds !== null && <span className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-1 text-[11px] font-semibold">{formatDuration(video.duration_seconds)}</span>}<span className="absolute left-2 top-2 rounded bg-black/75 px-2 py-1 text-[10px] uppercase tracking-wider text-white">{video.video_type.replace("_", " ")}</span></a><div className="p-4"><h4 className="line-clamp-2 min-h-10 text-sm font-semibold">{video.title}</h4><div className="mt-3 flex items-center justify-between text-xs text-slate-500"><span>{video.published_at ? new Date(video.published_at).toLocaleDateString() : "Date unavailable"}</span><span>{formatCount(video.view_count)} views</span></div></div></article>)}</div>}{nextPageToken && <div className="mt-7 flex justify-center"><button onClick={() => void loadMoreVideos()} disabled={loadingMore} className="inline-flex items-center gap-2 rounded-xl border border-violet-300/20 bg-violet-500/10 px-6 py-3 text-sm font-semibold text-violet-100 transition hover:bg-violet-500/20 disabled:opacity-50">{loadingMore ? <LoaderCircle size={16} className="animate-spin"/> : <Plus size={16}/>}Load more videos</button></div>}</>}
          </>
        )}
      </div>
    </main>
  );
}
