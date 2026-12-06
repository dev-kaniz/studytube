"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, LoaderCircle, LockKeyhole, Mail, UserRound } from "lucide-react";
import { toast } from "sonner";

export default function SignupPage() {
  const router = useRouter();
  const [name,setName] = useState("");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [busy,setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: name.trim() }, emailRedirectTo: window.location.origin + "/auth/callback" } });
      if (error) throw error;
      if (data.session) { toast.success("Account created."); router.replace("/dashboard"); }
      else toast.success("Check your email to confirm your account.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to create account."); }
    finally { setBusy(false); }
  }
  return <main className="grid min-h-screen place-items-center px-5 py-12 grid-bg"><div className="glass w-full max-w-md rounded-3xl p-8 shadow-glow"><Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Home</Link><div className="mb-7"><div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-violet-500"><UserRound/></div><h1 className="text-3xl font-bold">Create your space</h1><p className="mt-2 text-sm text-slate-400">A little more focus starts here.</p></div><form onSubmit={submit} className="space-y-4"><label className="block text-sm text-slate-300">Your name<div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-4"><UserRound size={17} className="text-slate-500"/><input required minLength={2} value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" className="w-full bg-transparent py-3 outline-none"/></div></label><label className="block text-sm text-slate-300">Email<div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-4"><Mail size={17} className="text-slate-500"/><input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" className="w-full bg-transparent py-3 outline-none"/></div></label><label className="block text-sm text-slate-300">Password<div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-4"><LockKeyhole size={17} className="text-slate-500"/><input required type="password" minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" className="w-full bg-transparent py-3 outline-none"/></div></label><button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-500 py-3 font-semibold hover:bg-violet-400 disabled:opacity-60">{busy&&<LoaderCircle className="animate-spin" size={17}/>}Create account</button></form><p className="mt-6 text-center text-sm text-slate-400">Already registered? <Link className="font-semibold text-violet-300" href="/login">Sign in</Link></p></div></main>;
}