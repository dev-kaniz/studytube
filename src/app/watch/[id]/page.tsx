"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, ExternalLink, Maximize, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX, Gauge, LoaderCircle, Pin } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

declare global {
  interface Window {
    YT?: {
      Player: new (element: string | HTMLElement, options: {
        videoId: string;
        playerVars?: Record<string, number | string>;
        events?: {
          onReady?: (event: { target: YTPlayer }) => void;
          onStateChange?: (event: { data: number; target: YTPlayer }) => void;
          onError?: (event: { data: number }) => void;
          onPlaybackQualityChange?: (event: { data: string }) => void;
        };
      }) => YTPlayer;
      PlayerState: { PLAYING: number; PAUSED: number; ENDED: number; BUFFERING: number; CUED: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  setPlaybackRate(rate: number): void;
  setPlaybackQuality?(quality: string): void;
  getPlaybackQuality?(): string;
  getAvailableQualityLevels?(): string[];
  getPlaybackRate(): number;
  setVolume(volume: number): void;
  getVolume(): number;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  getIframe(): HTMLIFrameElement;
  destroy(): void;
};

type Progress = { position_seconds: number; duration_seconds: number | null; watched_seconds: number; completed: boolean };
type VideoInfo = { title: string; description: string; thumbnail_url: string; channelTitle: string };

const rates = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 3.5, 4];
const qualityLabels: Record<string, string> = { default: "Auto", highres: "4320p+", hd2880: "2880p", hd2160: "2160p", hd1440: "1440p", hd1080: "1080p", hd720: "720p", large: "480p", medium: "360p", small: "240p", tiny: "144p" };

export default function WatchPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const videoId = typeof params.id === "string" ? params.id : "";
  const playerRef = useRef<YTPlayer | null>(null);
  const playerSurfaceRef = useRef<HTMLDivElement | null>(null);
  const gestureStartRef = useRef<{ x: number; y: number; position: number; volume: number; brightness: number } | null>(null);
  const lastTapRef = useRef<number | null>(null);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gestureTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const watchedRef = useRef(0);
  const lastPositionRef = useRef(0);
  const saveRef = useRef<() => Promise<void>>(async () => undefined);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(85);
  const [brightness, setBrightness] = useState(100);
  const [gestureLabel, setGestureLabel] = useState("");
  const [rate, setRate] = useState(1);
  const [quality, setQuality] = useState("hd720");
  const [qualityNote, setQualityNote] = useState("YouTube may override this preference based on the stream.");
  const [availableQualities, setAvailableQualities] = useState<string[]>([]);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [info, setInfo] = useState<VideoInfo>({ title: "YouTube study session", description: "", thumbnail_url: "", channelTitle: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const saveProgress = useCallback(async () => {
    const player = playerRef.current;
    if (!player || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) return;
    const current = Math.max(0, Math.floor(player.getCurrentTime()));
    const total = Math.max(0, Math.floor(player.getDuration()));
    setSaving(true);
    try {
      const response = await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          youtubeVideoId: videoId,
          positionSeconds: current,
          durationSeconds: total || null,
          watchedSeconds: watchedRef.current,
          completed: total > 0 && current >= total * 0.95,
          title: info.title,
          description: info.description,
          thumbnailUrl: info.thumbnail_url
        })
      });
      if (!response.ok) {
        const payload = await response.json() as { error?: string };
        throw new Error(payload.error ?? "Progress save failed.");
      }
      lastPositionRef.current = current;
      try {
        localStorage.setItem("studytube-last-video", JSON.stringify({ id: videoId, title: info.title, position: current, updatedAt: Date.now() }));
        window.dispatchEvent(new Event("studytube-last-video-updated"));
      } catch { /* Resume shortcut is optional when storage is unavailable. */ }
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : "Progress save failed.");
    } finally {
      setSaving(false);
    }
  }, [videoId, info]);

  useEffect(() => { saveRef.current = saveProgress; }, [saveProgress]);

  useEffect(() => {
    let cancelled = false;
    async function initialise() {
      if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
        setError("This YouTube video link is not valid.");
        setLoading(false);
        return;
      }
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        router.replace("/login?next=" + encodeURIComponent("/watch/" + videoId));
        return;
      }
      const [{ data: video }, progressResponse] = await Promise.all([
        supabase.from("videos").select("title,description,thumbnail_url").eq("user_id", user.id).eq("youtube_video_id", videoId).maybeSingle(),
        fetch("/api/progress?videoId=" + encodeURIComponent(videoId))
      ]);
      if (cancelled) return;
      const progressPayload = await progressResponse.json() as { progress: Progress | null };
      const videoTitle = video?.title ?? "YouTube study session";
      setInfo({
        title: videoTitle,
        description: video?.description ?? "",
        thumbnail_url: video?.thumbnail_url ?? "https://i.ytimg.com/vi/" + videoId + "/hqdefault.jpg",
        channelTitle: ""
      });
      watchedRef.current = progressPayload.progress?.watched_seconds ?? 0;
      lastPositionRef.current = progressPayload.progress?.position_seconds ?? 0;
      setPosition(lastPositionRef.current);
      try {
        localStorage.setItem("studytube-last-video", JSON.stringify({ id: videoId, title: videoTitle, position: lastPositionRef.current, updatedAt: Date.now() }));
        window.dispatchEvent(new Event("studytube-last-video-updated"));
      } catch { /* Resume shortcut is optional when storage is unavailable. */ }
      setLoading(false);
    }
    void initialise().catch(loadError => {
      if (!cancelled) {
        setError(loadError instanceof Error ? loadError.message : "Could not load video.");
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [videoId, router]);

  useEffect(() => {
    if (loading || error) return;
    let disposed = false;
    let script = document.querySelector<HTMLScriptElement>('script[src="https://www.youtube.com/iframe_api"]');
    const initialisePlayer = () => {
      if (disposed || !window.YT?.Player) return;
      const player = new window.YT.Player("studytube-youtube-player", {
        videoId,
        playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, modestbranding: 1, rel: 0, playsinline: 1, iv_load_policy: 3 },
        events: {
          onReady: event => {
            playerRef.current = event.target;
            event.target.setVolume(85);
            if (lastPositionRef.current > 0) event.target.seekTo(lastPositionRef.current, true);
            setReady(true);
            setDuration(event.target.getDuration());
            const levels = event.target.getAvailableQualityLevels?.() ?? [];
            setAvailableQualities(levels);
            setQuality(event.target.getPlaybackQuality?.() ?? "default");
          },
          onStateChange: event => {
            const states = window.YT?.PlayerState;
            if (!states) return;
            setPlaying(event.data === states.PLAYING);
            if (event.data === states.PLAYING) {
              let preferred = "hd720";
              try { preferred = localStorage.getItem("studytube-quality-preference") || "hd720"; } catch { /* Ignore unavailable storage. */ }
              event.target.setPlaybackQuality?.(preferred);
            }
            if (event.data === states.PLAYING && saveTimerRef.current === null) {
              saveTimerRef.current = setInterval(() => {
                const activePlayer = playerRef.current;
                if (!activePlayer) return;
                const current = activePlayer.getCurrentTime();
                const delta = Math.max(0, Math.min(15, current - lastPositionRef.current));
                watchedRef.current += Math.floor(delta);
                setPosition(current);
                setDuration(activePlayer.getDuration());
                lastPositionRef.current = current;
                void saveRef.current();
              }, 15000);
            } else if (event.data !== states.PLAYING && saveTimerRef.current !== null) {
              const activePlayer = playerRef.current;
              if (activePlayer) {
                const current = activePlayer.getCurrentTime();
                const delta = Math.max(0, Math.min(15, current - lastPositionRef.current));
                watchedRef.current += Math.floor(delta);
                lastPositionRef.current = current;
                setPosition(current);
              }
              clearInterval(saveTimerRef.current);
              saveTimerRef.current = null;
              void saveRef.current();
            }
            if (event.data === states.ENDED) {
              setPosition(event.target.getDuration());
              toast.success("Study session complete!");
            }
          },
          onPlaybackQualityChange: event => {
            setQuality(event.data);
            const preferred = (() => { try { return localStorage.getItem("studytube-quality-preference"); } catch { return null; } })();
            if (preferred && event.data !== preferred) setQualityNote("YouTube is currently playing at " + (qualityLabels[event.data] ?? event.data) + "; your preference may be overridden.");
            else setQualityNote("Current playback: " + (qualityLabels[event.data] ?? event.data) + ". YouTube may still adjust quality.");
          },
          onError: event => setError("YouTube player error (" + event.data + "). This video may be private, restricted, or unavailable for embedding.")
        }
      });
    };
    if (window.YT?.Player) initialisePlayer();
    else {
      window.onYouTubeIframeAPIReady = initialisePlayer;
      if (!script) {
        script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        document.head.appendChild(script);
      }
    }
    return () => {
      disposed = true;
      if (saveTimerRef.current !== null) clearInterval(saveTimerRef.current);
      saveTimerRef.current = null;
      if (playerRef.current) {
        const current = playerRef.current.getCurrentTime();
        const delta = Math.max(0, Math.min(15, current - lastPositionRef.current));
        watchedRef.current += Math.floor(delta);
        lastPositionRef.current = current;
        void saveRef.current();
        playerRef.current.destroy();
        playerRef.current = null;
      }
      setReady(false);
    };
  }, [loading, error, videoId]);

  function seek(seconds: number) {
    const player = playerRef.current;
    if (!player) return;
    const next = Math.max(0, Math.min(duration || player.getDuration(), position + seconds));
    player.seekTo(next, true);
    setPosition(next);
  }

  function togglePlay() {
    const player = playerRef.current;
    if (!player) return;
    if (playing) player.pauseVideo(); else player.playVideo();
  }

  function changeRate(next: number) {
    playerRef.current?.setPlaybackRate(next);
    setRate(next);
  }

  function changeQuality(next: string) {
    const player = playerRef.current;
    if (!player?.setPlaybackQuality) {
      toast.info("YouTube is controlling video quality automatically on this device.");
      return;
    }
    player.setPlaybackQuality(next);
    setQuality(next);
    toast.success(next === "default" ? "Video quality set to Auto" : "Quality preference: " + (qualityLabels[next] ?? next));
  }

  function toggleMute() {
    const player = playerRef.current;
    if (!player) return;
    if (player.isMuted()) player.unMute(); else player.mute();
    setMuted(player.isMuted());
  }

  useEffect(() => {
    function handleKeyboard(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName))) return;
      const player = playerRef.current;
      if (!player || !ready) return;
      if (event.code === "Space") { event.preventDefault(); togglePlay(); }
      else if (event.key === "ArrowLeft") { event.preventDefault(); seek(-5); }
      else if (event.key === "ArrowRight") { event.preventDefault(); seek(5); }
      else if (event.key.toLowerCase() === "m") { event.preventDefault(); toggleMute(); }
      else if (event.key.toLowerCase() === "f") { event.preventDefault(); fullscreen(); }
    }
    window.addEventListener("keydown", handleKeyboard);
    return () => window.removeEventListener("keydown", handleKeyboard);
  }, [ready, playing, muted, position, duration]);

  function fullscreen() {
    const surface = playerSurfaceRef.current;
    if (surface?.requestFullscreen) void surface.requestFullscreen();
  }

  async function pinPlayer() {
    const player = playerRef.current;
    if (!player || !ready) return;
    const startSeconds = Math.max(0, Math.floor(player.getCurrentTime()));
    player.pauseVideo();
    await saveProgress();
    window.dispatchEvent(new CustomEvent("studytube:pin-player", {
      detail: { videoId, title: info.title, startSeconds }
    }));
    toast.success("ভিডিওটি সব পেজের জন্য পিন করা হয়েছে");
  }

  function showGesture(message: string) {
    setGestureLabel(message);
    if (gestureTimerRef.current) clearTimeout(gestureTimerRef.current);
    gestureTimerRef.current = setTimeout(() => setGestureLabel(""), 850);
  }

  function onTouchStart(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "touch") return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const player = playerRef.current;
    gestureStartRef.current = { x: event.clientX, y: event.clientY, position: player?.getCurrentTime() ?? position, volume: player?.getVolume() ?? volume, brightness };
  }

  function onTouchMove(event: ReactPointerEvent<HTMLDivElement>) {
    const start = gestureStartRef.current;
    if (!start || event.pointerType !== "touch") return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    const rect = event.currentTarget.getBoundingClientRect();
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 18) {
      const next = Math.max(0, Math.min(duration || 86400, start.position + (dx / Math.max(1, rect.width)) * Math.max(duration, 60)));
      playerRef.current?.seekTo(next, true); setPosition(next); showGesture("Seek · " + formatTime(next));
    } else if (Math.abs(dy) > 18) {
      const change = (-dy / Math.max(1, rect.height)) * 100;
      if (start.x - rect.left < rect.width / 2) {
        const next = Math.max(20, Math.min(100, start.brightness + change)); setBrightness(next); showGesture("Brightness · " + Math.round(next) + "%");
      } else {
        const next = Math.max(0, Math.min(100, start.volume + change)); playerRef.current?.setVolume(next); setVolume(next);
        if (next > 0 && muted) { playerRef.current?.unMute(); setMuted(false); }
        showGesture("Volume · " + Math.round(next) + "%");
      }
    }
  }

  function onTouchEnd(event: ReactPointerEvent<HTMLDivElement>) {
    const start = gestureStartRef.current; gestureStartRef.current = null;
    if (!start || event.pointerType !== "touch") return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (Math.abs(dx) > 18 || Math.abs(dy) > 18) return;
    if (lastTapRef.current !== null && Date.now() - lastTapRef.current < 280) {
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
      const rect = event.currentTarget.getBoundingClientRect();
      const direction = event.clientX - rect.left < rect.width / 2 ? -10 : 10;
      seek(direction); showGesture(direction < 0 ? "−10 seconds" : "+10 seconds"); lastTapRef.current = null;
    } else {
      lastTapRef.current = Date.now();
      tapTimerRef.current = setTimeout(() => { togglePlay(); lastTapRef.current = null; }, 280);
    }
  }

  const percent = duration > 0 ? Math.min(100, (position / duration) * 100) : 0;

  return (
    <main className="grid-bg min-h-screen px-4 py-6 text-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-5 flex items-center justify-between"><Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={17}/> Back to StudyTube</Link><a href={"https://www.youtube.com/watch?v=" + videoId} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-xs text-slate-500 hover:text-white">YouTube <ExternalLink size={14}/></a></div>
        <div className="mb-4"><p className="text-xs font-semibold uppercase tracking-[.2em] text-violet-300">FOCUS PLAYER</p><h1 className="mt-2 line-clamp-2 text-xl font-bold sm:text-2xl">{info.title}</h1>{info.channelTitle && <p className="mt-1 text-xs text-slate-500">{info.channelTitle}</p>}</div>
        <section className="glass overflow-hidden rounded-3xl p-2 sm:p-3">
          <div ref={playerSurfaceRef} className="relative aspect-video overflow-hidden rounded-2xl bg-black">
            <div id="studytube-youtube-player" className="absolute inset-0 h-full w-full"/>
            {ready && !error && <div aria-label="Touch player gestures" onPointerDown={onTouchStart} onPointerMove={onTouchMove} onPointerUp={onTouchEnd} onPointerCancel={() => { gestureStartRef.current = null; }} onContextMenu={event => event.preventDefault()} className="absolute inset-0 z-10 touch-none select-none"/>}
            {ready && brightness < 100 && <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 bg-black" style={{opacity:(100-brightness)/100}}/>}
            {gestureLabel && <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center"><span className="rounded-2xl border border-white/10 bg-black/75 px-5 py-3 text-sm font-semibold text-white shadow-2xl backdrop-blur">{gestureLabel}</span></div>}
            {(!ready || loading) && <div className="absolute inset-0 z-10 grid place-items-center bg-[#050509]"><LoaderCircle className="animate-spin text-violet-300" size={30}/></div>}
            {error && <div className="absolute inset-0 z-20 grid place-items-center bg-[#08080e] p-6 text-center"><p className="max-w-md text-sm text-rose-300">{error}</p></div>}
          </div>
          <div className="px-2 pb-2 pt-4 sm:px-3">
            <div className="mb-4 flex items-center gap-3"><span className="w-12 text-right font-mono text-xs text-slate-400">{formatTime(position)}</span><input aria-label="Seek video" type="range" min={0} max={Math.max(duration, 1)} step={1} value={Math.min(position, Math.max(duration, 1))} onChange={event => seek(Number(event.target.value) - position)} disabled={!ready} className="h-1.5 min-w-0 flex-1 cursor-pointer accent-violet-400"/><span className="w-12 font-mono text-xs text-slate-400">{formatTime(duration)}</span></div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2"><button onClick={togglePlay} disabled={!ready} aria-label={playing ? "Pause" : "Play"} className="grid h-11 w-11 place-items-center rounded-xl bg-violet-500 text-white hover:bg-violet-400 disabled:opacity-40">{playing ? <Pause size={19} fill="currentColor"/> : <Play size={19} fill="currentColor"/>}</button><button onClick={() => seek(-10)} disabled={!ready} aria-label="Back 10 seconds" className="rounded-xl border border-white/10 p-3 text-slate-300 hover:bg-white/5 disabled:opacity-40"><RotateCcw size={17}/></button><button onClick={() => seek(10)} disabled={!ready} aria-label="Forward 10 seconds" className="rounded-xl border border-white/10 p-3 text-slate-300 hover:bg-white/5 disabled:opacity-40"><RotateCw size={17}/></button><button onClick={toggleMute} disabled={!ready} aria-label={muted ? "Unmute" : "Mute"} className="rounded-xl border border-white/10 p-3 text-slate-300 hover:bg-white/5 disabled:opacity-40">{muted ? <VolumeX size={17}/> : <Volume2 size={17}/>}</button></div>
              <div className="flex flex-wrap items-center gap-2"><label htmlFor="playback-quality" className="sr-only">Video quality</label><select id="playback-quality" value={quality} onChange={event => changeQuality(event.target.value)} disabled={!ready} title="Video quality preference" className="max-w-[112px] rounded-xl border border-white/10 bg-[#151520] px-2.5 py-3 text-xs text-slate-200">{[...new Set([...availableQualities, "highres", "hd2880", "hd2160", "hd1440", "hd1080", "hd720", "large", "medium", "small", "tiny"])].map(value => <option key={value} value={value}>{qualityLabels[value] ?? value}</option>)}</select><Gauge size={16} className="text-slate-500"/><label htmlFor="playback-rate" className="sr-only">Playback speed</label><select id="playback-rate" value={rate} onChange={event => changeRate(Number(event.target.value))} disabled={!ready} className="rounded-xl border border-white/10 bg-[#151520] px-3 py-3 text-xs text-slate-200">{rates.map(value => <option key={value} value={value}>{value}x</option>)}</select><button onClick={pinPlayer} disabled={!ready} aria-label="Pin player across pages" title="সব পেজে পিন করুন" className="inline-flex items-center gap-2 rounded-xl border border-violet-300/30 bg-violet-500/15 px-3 py-3 text-xs font-semibold text-violet-100 hover:bg-violet-500/25 disabled:opacity-40"><Pin size={16}/> <span className="hidden sm:inline">Pin</span></button><button onClick={fullscreen} disabled={!ready} aria-label="Fullscreen" className="rounded-xl border border-white/10 p-3 text-slate-300 hover:bg-white/5 disabled:opacity-40"><Maximize size={17}/></button></div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3 text-xs text-slate-500"><span>{saving ? "Saving progress…" : "Progress saves automatically"}</span><span className="inline-flex items-center gap-1">{ready && <Check size={13} className="text-emerald-400"/>}Resume enabled · YouTube may adjust quality</span></div>
            <div className="mt-3 rounded-xl border border-amber-300/10 bg-amber-300/[.04] px-3 py-2"><p className="text-[11px] leading-5 text-amber-100/80">{qualityNote} YouTube’s embedded player does not provide a guaranteed quality lock.</p></div>
            <div className="mt-3 rounded-xl border border-white/5 bg-white/[.025] px-3 py-3"><p className="text-xs font-semibold text-slate-300">Touch controls</p><p className="mt-1 text-xs leading-5 text-slate-500">Double-tap left/right: −10s / +10s · Swipe horizontally: seek · Swipe up/down on left: brightness · Swipe up/down on right: volume · Tap: play/pause</p></div>
          </div>
        </section>
        {info.description && <section className="glass mt-5 rounded-2xl p-5"><h2 className="text-sm font-semibold">About this lesson</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-400">{info.description}</p></section>}
      </div>
    </main>
  );
}


function formatTime(seconds: number): string {
  const value = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  const secs = value % 60;
  return hours > 0 ? hours + ":" + String(minutes).padStart(2, "0") + ":" + String(secs).padStart(2, "0") : minutes + ":" + String(secs).padStart(2, "0");
}
