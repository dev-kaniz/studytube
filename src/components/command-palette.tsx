"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  BookOpen, Compass, Search, Settings, Sparkles, Timer,
  Video, Youtube, StickyNote, Keyboard, X
} from "lucide-react";

type LastVideo = { id: string; title?: string };

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [lastVideo, setLastVideo] = useState<LastVideo | null>(null);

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
        onClick={() => setOpen(true)}
        aria-label="Open command palette"
        title="Quick commands (Ctrl K)"
        className="fixed bottom-20 right-4 z-[65] inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-[#11111b]/95 px-3.5 py-2.5 text-xs font-semibold text-slate-200 shadow-[0_12px_40px_rgba(0,0,0,.4)] backdrop-blur-xl transition hover:border-violet-300/50 hover:bg-violet-500/15 sm:bottom-5 sm:right-5"
      >
        <Keyboard size={15} className="text-violet-300" />
        <span>Quick actions</span>
        <kbd className="hidden rounded-md border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 sm:inline">⌘ K</kbd>
      </button>

      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        label="StudyTube command palette"
        overlayClassName="fixed inset-0 z-[100] bg-black/70 p-4 backdrop-blur-sm"
        contentClassName="mx-auto mt-[12vh] w-full max-w-xl overflow-hidden rounded-2xl border border-violet-300/20 bg-[#10101a] shadow-[0_24px_90px_rgba(0,0,0,.65)]"
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4">
          <Search size={18} className="shrink-0 text-violet-300" />
          <Command.Input
            autoFocus
            placeholder="Search pages and actions..."
            className="h-14 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
          />
          <button type="button" onClick={() => setOpen(false)} aria-label="Close command palette" className="rounded-lg p-2 text-slate-500 hover:bg-white/5 hover:text-white">
            <X size={16} />
          </button>
        </div>
        <Command.List className="max-h-[min(60vh,480px)] overflow-y-auto p-2">
          <Command.Empty className="px-4 py-10 text-center text-sm text-slate-500">No matching command found.</Command.Empty>
          {lastVideo && (
            <Command.Group heading="Continue learning" className="px-2 py-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500 [&_[cmdk-group-items]]:mt-2">
              <Command.Item
                value={"resume last lesson " + (lastVideo.title ?? "")}
                onSelect={() => go("/watch/" + encodeURIComponent(lastVideo.id))}
                className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-200 outline-none data-[selected=true]:bg-violet-500/15 data-[selected=true]:text-white"
              >
                <Video size={17} className="text-cyan-300" />
                <span className="min-w-0 flex-1 truncate">{lastVideo.title || "Resume your last lesson"}</span>
                <span className="text-[10px] text-slate-500">Resume</span>
              </Command.Item>
            </Command.Group>
          )}
          <Command.Group heading="Workspace" className="px-2 py-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500 [&_[cmdk-group-items]]:mt-2">
            <Command.Item value="discover search youtube" onSelect={() => go("/dashboard")} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-200 outline-none data-[selected=true]:bg-violet-500/15 data-[selected=true]:text-white">
              <Search size={17} className="text-violet-300" /> Discover and search videos
            </Command.Item>
            <Command.Item value="my library saved videos" onSelect={() => go("/library")} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-200 outline-none data-[selected=true]:bg-violet-500/15 data-[selected=true]:text-white">
              <BookOpen size={17} className="text-cyan-300" /> My learning library
            </Command.Item>
            <Command.Item value="channel explorer subscriptions sources" onSelect={() => go("/dashboard/channels")} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-200 outline-none data-[selected=true]:bg-violet-500/15 data-[selected=true]:text-white">
              <Youtube size={17} className="text-red-300" /> Channel Explorer
            </Command.Item>
            <Command.Item value="study tools notes bookmarks analytics" onSelect={() => go("/study-tools")} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-200 outline-none data-[selected=true]:bg-violet-500/15 data-[selected=true]:text-white">
              <StickyNote size={17} className="text-amber-300" /> Notes, bookmarks and analytics
            </Command.Item>
            <Command.Item value="BCS job prep job solution PDF MCQ exam negative marking admin" onSelect={() => go("/job-prep")} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-200 outline-none data-[selected=true]:bg-violet-500/15 data-[selected=true]:text-white"><BookOpen size={17} className="text-amber-300" /> BCS Job Prep Master Edition</Command.Item>
            <Command.Item value="focus lab pomodoro planner flashcards" onSelect={() => go("/focus")} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-200 outline-none data-[selected=true]:bg-violet-500/15 data-[selected=true]:text-white">
              <Timer size={17} className="text-emerald-300" /> Focus Lab and study planner
            </Command.Item>
          </Command.Group>
          <Command.Separator className="mx-2 my-2 h-px bg-white/10" />
          <Command.Group heading="Settings" className="px-2 py-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500 [&_[cmdk-group-items]]:mt-2">
            <Command.Item value="profile settings account" onSelect={() => go("/settings/profile")} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-200 outline-none data-[selected=true]:bg-violet-500/15 data-[selected=true]:text-white">
              <Settings size={17} className="text-slate-300" /> Profile settings
            </Command.Item>
          </Command.Group>
        </Command.List>
        <div className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-2"><Sparkles size={12} className="text-violet-300" /> StudyTube Quick Actions</span>
          <span>↑ ↓ Navigate · Enter Open · Esc Close</span>
        </div>
      </Command.Dialog>
    </>
  );
}
