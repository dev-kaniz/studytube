"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Grip, Minus, Maximize2, X, Play, Pause, Pin, Move, Volume2 } from "lucide-react";

type PinnedVideo = { videoId: string; title: string; startSeconds: number; pinnedAt: number };
type Frame = { x: number; y: number; width: number; height: number };
type DragState = { pointerId: number; startX: number; startY: number; frame: Frame; mode: "move" | "resize" };

const STORAGE_KEY = "studytube-pinned-player-v1";
const FRAME_KEY = "studytube-pinned-player-frame-v1";

export function GlobalPinnedPlayer() {
  const [video, setVideo] = useState<PinnedVideo | null>(null);
  const [frame, setFrame] = useState<Frame>({ x: 24, y: 24, width: 420, height: 286 });
  const [collapsed, setCollapsed] = useState(false);
  const dragRef = useRef<DragState | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setVideo(JSON.parse(saved) as PinnedVideo);
      const savedFrame = localStorage.getItem(FRAME_KEY);
      if (savedFrame) {
        const parsed = JSON.parse(savedFrame) as Frame;
        setFrame({
          x: Math.max(8, Math.min(parsed.x, window.innerWidth - 180)),
          y: Math.max(8, Math.min(parsed.y, window.innerHeight - 100)),
          width: Math.max(240, Math.min(parsed.width, window.innerWidth - 16)),
          height: Math.max(170, Math.min(parsed.height, window.innerHeight - 16))
        });
      }
    } catch { /* Ignore invalid saved player state. */ }

    const handlePin = (event: Event) => {
      const detail = (event as CustomEvent<PinnedVideo>).detail;
      if (!detail || !/^[A-Za-z0-9_-]{11}$/.test(detail.videoId)) return;
      const next = { ...detail, pinnedAt: Date.now() };
      setVideo(next);
      setCollapsed(false);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* Storage is optional. */ }
    };
    window.addEventListener("studytube:pin-player", handlePin);
    return () => window.removeEventListener("studytube:pin-player", handlePin);
  }, []);

  useEffect(() => {
    if (!video) return;
    try { localStorage.setItem(FRAME_KEY, JSON.stringify(frame)); } catch { /* Storage is optional. */ }
  }, [frame, video]);

  const onPointerMove = useCallback((event: PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (drag.mode === "move") {
      setFrame(current => ({
        ...current,
        x: Math.max(8, Math.min(window.innerWidth - Math.min(current.width, 180), drag.frame.x + dx)),
        y: Math.max(8, Math.min(window.innerHeight - 72, drag.frame.y + dy))
      }));
    } else {
      setFrame(current => ({
        ...current,
        width: Math.max(240, Math.min(window.innerWidth - current.x - 8, drag.frame.width + dx)),
        height: Math.max(170, Math.min(window.innerHeight - current.y - 8, drag.frame.height + dy))
      }));
    }
  }, []);

  const onPointerUp = useCallback((event: PointerEvent) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  }, []);

  useEffect(() => {
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [onPointerMove, onPointerUp]);

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>, mode: "move" | "resize") => {
    if ((event.target as HTMLElement).closest("button")) return;
    event.preventDefault();
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, frame, mode };
  };

  const close = () => {
    setVideo(null);
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* Storage is optional. */ }
  };

  if (!video) return null;

  const embedUrl = "https://www.youtube.com/embed/" + video.videoId + "?autoplay=1&controls=1&rel=0&modestbranding=1&playsinline=1&start=" + Math.max(0, Math.floor(video.startSeconds));

  return (
    <aside
      aria-label="Pinned StudyTube video player"
      className="fixed z-[9999] overflow-hidden rounded-2xl border border-violet-300/30 bg-[#080914]/95 shadow-[0_24px_90px_rgba(0,0,0,.72),0_0_36px_rgba(124,58,237,.2)] backdrop-blur-2xl"
      style={{ left: frame.x, top: frame.y, width: frame.width, height: collapsed ? 54 : frame.height, maxWidth: "calc(100vw - 16px)", maxHeight: "calc(100dvh - 16px)" }}
    >
      <div
        onPointerDown={event => startDrag(event, "move")}
        className="flex h-[54px] cursor-grab touch-none items-center gap-2 border-b border-white/10 bg-gradient-to-r from-violet-600/25 via-fuchsia-500/10 to-cyan-400/15 px-3 active:cursor-grabbing"
      >
        <Grip size={16} className="shrink-0 text-violet-200" />
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-bold uppercase tracking-[.18em] text-cyan-200">STUDYTUBE · PINNED PLAYER</p>
          <p className="truncate text-xs font-semibold text-white">{video.title}</p>
        </div>
        <button type="button" onClick={() => setCollapsed(value => !value)} aria-label={collapsed ? "Expand player" : "Minimize player"} className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><Minus size={15}/></button>
        <button type="button" onClick={() => setFrame(current => ({ ...current, x: 16, y: 16, width: Math.min(420, window.innerWidth - 32), height: Math.min(286, window.innerHeight - 32) }))} aria-label="Reset player size and position" className="rounded-lg p-2 text-slate-300 hover:bg-white/10"><Maximize2 size={15}/></button>
        <button type="button" onClick={close} aria-label="Close pinned player" className="rounded-lg p-2 text-slate-300 hover:bg-rose-500/20 hover:text-rose-200"><X size={15}/></button>
      </div>
      {!collapsed && (
        <div className="relative h-[calc(100%-54px)] w-full bg-black">
          <iframe
            key={video.videoId + "-" + video.pinnedAt}
            src={embedUrl}
            title={video.title}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
          <div
            onPointerDown={event => startDrag(event, "resize")}
            className="absolute bottom-0 right-0 z-10 grid h-7 w-7 cursor-nwse-resize touch-none place-items-center rounded-tl-xl border-l border-t border-white/20 bg-violet-500/80 text-white shadow-lg"
            aria-label="Resize player"
            role="separator"
          >
            <Move size={13}/>
          </div>
        </div>
      )}
    </aside>
  );
}
