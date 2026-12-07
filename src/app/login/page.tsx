"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { toast } from "sonner";

export default function LoginPage() {
  const router = useRouter();
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [busy,setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      toast.success("Welcome back!"); const requestedNext = new URLSearchParams(window.location.search).get("next"); const destination = requestedNext?.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/dashboard"; router.replace(destination); router.refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to sign in."); }
    finally { setBusy(false); }
  }
  return <main className="grid min-h-screen place-items-center px-5 py-12 grid-bg"><div className="glass w-full max-w-md rounded-3xl p-8 shadow-glow"><Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Home</Link><div className="mb-7"><div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-violet-500"><LockKeyhole/></div><h1 className="text-3xl font-bold">Welcome back</h1><p className="mt-2 text-sm text-slate-400">Sign in to return to your study space.</p></div><form onSubmit={submit} className="space-y-4"><label className="block text-sm text-slate-300">Email<div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-4"><Mail size={17} className="text-slate-500"/><input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" className="w-full bg-transparent py-3 outline-none placeholder:text-slate-600"/></div></label><label className="block text-sm text-slate-300">Password<div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-4"><LockKeyhole size={17} className="text-slate-500"/><input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password" className="w-full bg-transparent py-3 outline-none placeholder:text-slate-600"/></div></label><div className="flex justify-end"><Link href="/forgot-password" className="text-sm font-semibold text-violet-300 hover:text-violet-200">Forgot password?</Link></div><button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-500 py-3 font-semibold hover:bg-violet-400 disabled:opacity-60">{busy&&<LoaderCircle className="animate-spin" size={17}/>}Sign in</button></form><p className="mt-6 text-center text-sm text-slate-400">New to StudyTube? <Link className="font-semibold text-violet-300 hover:text-violet-200" href="/signup">Create an account</Link></p></div></main>;
}