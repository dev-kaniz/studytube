"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen, Compass, Search, Settings, Sparkles, Timer,
  Video, Youtube, StickyNote, Keyboard, X
} from "lucide-react";

type LastVideo = { id: string; title?: string };

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [lastVideo, setLastVideo] = useState<LastVideo | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const openPalette = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(value => !value);
      }
      if (event.key === "Escape") setOpen(false);
    };
    const syncLastVideo = () => {
      try {
        const raw = localStorage.getItem("studytube-last-video");
        if (!raw) { setLastVideo(null); return; }
        const parsed = JSON.parse(raw) as LastVideo;
        setLastVideo(/^[A-Za-z0-9_-]{11}$/.test(parsed.id) ? parsed : null);
      } catch { setLastVideo(null); }
    };
    window.addEventListener("keydown", openPalette);
    window.addEventListener("studytube-last-video-updated", syncLastVideo);
    window.addEventListener("storage", syncLastVideo);
    syncLastVideo();
    return () => {
      window.removeEventListener("keydown", openPalette);
      window.removeEventListener("studytube-last-video-updated", syncLastVideo);
      window.removeEventListener("storage", syncLastVideo);
    };
  }, []);

  function go(path: string) {
    setOpen(false);
    router.push(path);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setQuery(""); setOpen(true); }}
        aria-label="Open command palette"
        title="Quick commands (Ctrl K)"
        className="fixed bottom-20 right-4 z-[65] inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-[#11111b]/95 px-3.5 py-2.5 text-xs font-semibold text-slate-200 shadow-[0_12px_40px_rgba(0,0,0,.4)] backdrop-blur-xl transition hover:border-violet-300/50 hover:bg-violet-500/15 sm:bottom-5 sm:right-5"
      >
        <Keyboard size={15} className="text-violet-300" />
        <span>Quick actions</span>
        <kbd className="hidden rounded-md border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 sm:inline">⌘ K</kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/80 px-3 pb-8 pt-[max(8vh,24px)] backdrop-blur-md sm:px-4"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="StudyTube Quick Actions"
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-violet-300/25 bg-[#10101a] shadow-[0_24px_90px_rgba(0,0,0,.75)]"
          >
            <div className="flex items-center gap-3 border-b border-white/10 px-4">
              <Search size={18} className="shrink-0 text-violet-300" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="পেজ বা কাজ খুঁজুন..."
                aria-label="Search quick actions"
                className="h-14 min-w-0 flex-1 bg-transparent text-base text-white outline-none placeholder:text-slate-500"
              />
              <button type="button" onClick={() => setOpen(false)} aria-label="Close quick actions" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white">
                <X size={18} />
              </button>
            </div>
            <div className="max-h-[min(65vh,520px)] overflow-y-auto p-3">
              {lastVideo && (!query || ("resume last lesson " + (lastVideo.title ?? "")).toLowerCase().includes(query.toLowerCase())) && (
                <div className="mb-3">
                  <p className="px-3 py-2 text-[11px] font-bold uppercase tracking-widest text-slate-500">Continue learning</p>
                  <button type="button" onClick={() => go("/watch/" + encodeURIComponent(lastVideo.id))} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-slate-200 hover:bg-violet-500/15">
                    <Video size={18} className="text-cyan-300" />
                    <span className="min-w-0 flex-1 truncate">{lastVideo.title || "Resume your last lesson"}</span>
                    <span className="text-[10px] text-slate-500">Resume</span>
                  </button>
                </div>
              )}
              <p className="px-3 py-2 text-[11px] font-bold uppercase tracking-widest text-slate-500">Workspace</p>
              {([
                ["Discover and search videos","discover search youtube","/dashboard",Search,"text-violet-300"],
                ["My learning library","my library saved videos","/library",BookOpen,"text-cyan-300"],
                ["Channel Explorer","channel explorer subscriptions sources","/dashboard/channels",Youtube,"text-red-300"],
                ["Notes, bookmarks and analytics","study tools notes bookmarks analytics","/study-tools",StickyNote,"text-amber-300"],
                ["BCS Job Prep Master Edition","BCS job prep job solution PDF MCQ exam negative marking admin","/job-prep",BookOpen,"text-amber-300"],
                ["Focus Lab and study planner","focus lab pomodoro planner flashcards","/focus",Timer,"text-emerald-300"]
              ] as const).filter(([label,keywords]) => (label+" "+keywords).toLowerCase().includes(query.toLowerCase())).map(([label,,path,Icon,color]) => (
                <button key={path} type="button" onClick={() => go(path)} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-slate-200 transition hover:bg-violet-500/15 hover:text-white">
                  <Icon size={18} className={color} />
                  <span>{label}</span>
                </button>
              ))}
              <p className="mt-3 px-3 py-2 text-[11px] font-bold uppercase tracking-widest text-slate-500">Settings</p>
              {("profile settings account".includes(query.toLowerCase())) && (
                <button type="button" onClick={() => go("/settings/profile")} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-slate-200 transition hover:bg-violet-500/15 hover:text-white">
                  <Settings size={18} className="text-slate-300" /> Profile settings
                </button>
              )}
              {(() => {
                const workspaceMatches = [
                  "discover search youtube","my library saved videos","channel explorer subscriptions sources",
                  "study tools notes bookmarks analytics","BCS job prep job solution PDF MCQ exam negative marking admin",
                  "focus lab pomodoro planner flashcards"
                ].some(item => item.includes(query.toLowerCase()));
                const settingsMatch = "profile settings account".includes(query.toLowerCase());
                const videoMatch = !!lastVideo && ("resume last lesson " + (lastVideo.title ?? "")).toLowerCase().includes(query.toLowerCase());
                return !workspaceMatches && !settingsMatch && !videoMatch ? <p className="px-4 py-10 text-center text-sm text-slate-500">কোনো মিল পাওয়া যায়নি। অন্য শব্দ দিয়ে খুঁজুন।</p> : null;
              })()}
            </div>
            <div className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-2"><Sparkles size={12} className="text-violet-300" /> StudyTube Quick Actions</span>
              <span>Tap an action · Esc to close</span>
            </div>
          </section>
        </div>
      )}ialog>
    </>
  );
}
