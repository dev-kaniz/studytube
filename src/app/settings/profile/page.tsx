"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, Camera, LoaderCircle, Save, UserRound } from "lucide-react";
import { toast } from "sonner";

type ProfileForm = {
  display_name: string;
  locale: string;
  timezone: string;
  theme: "dark" | "light" | "system";
  daily_goal_minutes: number;
  avatar_url: string | null;
};

const initialProfile: ProfileForm = {
  display_name: "",
  locale: "en",
  timezone: "UTC",
  theme: "dark",
  daily_goal_minutes: 60,
  avatar_url: null
};

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ACCEPTED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export default function ProfileSettingsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileForm>(initialProfile);
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    async function loadProfile() {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        router.replace("/login");
        return;
      }
      const { data, error } = await supabase.from("profiles").select("display_name, avatar_url, locale, theme, timezone, daily_goal_minutes").eq("id", user.id).maybeSingle();
      if (error) {
        toast.error(error.message);
        if (active) setLoading(false);
        return;
      }
      if (!active) return;
      setUserId(user.id);
      setEmail(user.email ?? "");
      setProfile({
        display_name: data?.display_name || String(user.user_metadata.display_name ?? user.email?.split("@")[0] ?? ""),
        avatar_url: data?.avatar_url ?? null,
        locale: data?.locale ?? "en",
        theme: data?.theme === "light" || data?.theme === "system" ? data.theme : "dark",
        timezone: data?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
        daily_goal_minutes: data?.daily_goal_minutes ?? 60
      });
      setLoading(false);
    }
    void loadProfile();
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function update<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!(ACCEPTED_AVATAR_TYPES as readonly string[]).includes(file.type)) {
      toast.error("Choose a JPG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error("Avatar must be 2 MB or smaller.");
      event.target.value = "";
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId) return;
    if (!profile.display_name.trim()) {
      toast.error("Please enter your display name.");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    try {
      let avatarUrl = profile.avatar_url;
      if (selectedFile) {
        setUploading(true);
        const extension = selectedFile.type === "image/jpeg" ? "jpg" : selectedFile.type === "image/png" ? "png" : "webp";
        const filePath = userId + "/avatar." + extension;
        const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, selectedFile, {
          cacheControl: "3600",
          contentType: selectedFile.type,
          upsert: true
        });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
        avatarUrl = data.publicUrl;
        setUploading(false);
      }
      const { error } = await supabase.from("profiles").upsert({
        id: userId,
        display_name: profile.display_name.trim(),
        avatar_url: avatarUrl,
        locale: profile.locale,
        theme: profile.theme,
        timezone: profile.timezone.trim() || "UTC",
        daily_goal_minutes: profile.daily_goal_minutes
      });
      if (error) throw error;
      setProfile((current) => ({ ...current, avatar_url: avatarUrl }));
      setSelectedFile(null);
      setPreviewUrl(null);
      toast.success("Profile saved.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save your profile.");
    } finally {
      setSaving(false);
      setUploading(false);
    }
  }

  const avatarSource = previewUrl ?? profile.avatar_url;

  return (
    <main className="grid-bg min-h-screen px-4 py-8 text-white sm:px-6">
      <div className="mx-auto max-w-3xl">
        <a href="/dashboard" className="mb-7 inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"><ArrowLeft size={16} /> Back to dashboard</a>
        <div className="mb-7">
          <p className="text-sm font-semibold uppercase tracking-widest text-violet-300">Your account</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Profile settings</h1>
          <p className="mt-2 text-sm text-slate-400">Manage your identity and daily study preferences.</p>
        </div>
        {loading ? (
          <div className="glass flex items-center justify-center gap-3 rounded-3xl p-12 text-slate-300"><LoaderCircle className="animate-spin" size={20} /> Loading profile…</div>
        ) : (
          <form onSubmit={saveProfile} className="glass space-y-7 rounded-3xl p-5 sm:p-8">
            <section className="flex flex-col items-center gap-4 border-b border-white/10 pb-7 sm:flex-row">
              <div className="relative grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full border border-violet-300/30 bg-violet-400/10 text-violet-200">
                {avatarSource ? <img src={avatarSource} alt="Profile avatar preview" className="h-full w-full object-cover" /> : <UserRound size={38} />}
                <label htmlFor="avatar-file" className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/50 opacity-0 transition hover:opacity-100" aria-label="Choose avatar"><Camera size={23} /></label>
              </div>
              <div className="text-center sm:text-left">
                <h2 className="font-semibold">Profile photo</h2>
                <p className="mt-1 text-xs text-slate-400">JPG, PNG or WebP. Maximum 2 MB.</p>
                <label htmlFor="avatar-file" className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-violet-300/20 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-400/10"><Camera size={14} /> Choose image</label>
                <input id="avatar-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} className="sr-only" />
              </div>
            </section>

            <section className="grid gap-5 sm:grid-cols-2">
              <label className="block sm:col-span-2"><span className="mb-2 block text-sm font-medium text-slate-300">Display name</span><input required maxLength={80} value={profile.display_name} onChange={(event) => update("display_name", event.target.value)} className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none focus:border-violet-400" placeholder="Your name" /></label>
              <label className="block sm:col-span-2"><span className="mb-2 block text-sm font-medium text-slate-300">Email address</span><input disabled value={email} className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-500" /></label>
              <label className="block"><span className="mb-2 block text-sm font-medium text-slate-300">Language</span><select value={profile.locale} onChange={(event) => update("locale", event.target.value)} className="w-full rounded-xl border border-white/10 bg-[#12121a] px-4 py-3 text-sm"><option value="en">English</option><option value="bn">বাংলা</option></select></label>
              <label className="block"><span className="mb-2 block text-sm font-medium text-slate-300">Appearance</span><select value={profile.theme} onChange={(event) => update("theme", event.target.value as ProfileForm["theme"])} className="w-full rounded-xl border border-white/10 bg-[#12121a] px-4 py-3 text-sm"><option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option></select></label>
              <label className="block sm:col-span-2"><span className="mb-2 block text-sm font-medium text-slate-300">Timezone</span><input value={profile.timezone} onChange={(event) => update("timezone", event.target.value)} maxLength={100} className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none focus:border-violet-400" placeholder="Asia/Dhaka" /></label>
              <label className="block sm:col-span-2"><span className="mb-2 block text-sm font-medium text-slate-300">Daily study goal</span><div className="flex items-center gap-3"><input type="number" min={5} max={1440} step={5} value={profile.daily_goal_minutes} onChange={(event) => update("daily_goal_minutes", Number(event.target.value))} className="w-32 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none focus:border-violet-400" /><span className="text-sm text-slate-400">minutes per day</span></div></label>
            </section>
            <div className="flex flex-col-reverse gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">Your profile is private to your account. Avatar images use a public image URL.</p>
              <button type="submit" disabled={saving || uploading || !userId} className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-60">{saving ? <LoaderCircle className="animate-spin" size={17} /> : <Save size={17} />}{uploading ? "Uploading…" : saving ? "Saving…" : "Save changes"}</button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
