"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LoaderCircle, Mail, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

export default function ForgotPasswordPage() {
  const [email,setEmail] = useState("");
  const [busy,setBusy] = useState(false);
  const [sent,setSent] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin + "/auth/callback?next=/reset-password"
      });
      if (error) throw error;
      setSent(true);
      toast.success("Password reset email sent. Check your inbox.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send password reset email.");
    } finally { setBusy(false); }
  }
  return <main className="grid min-h-screen place-items-center px-5 py-12 grid-bg"><div className="glass w-full max-w-md rounded-3xl p-8 shadow-glow"><Link href="/login" className="mb-8 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Back to sign in</Link><div className="mb-7"><div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-violet-500"><ShieldCheck/></div><h1 className="text-3xl font-bold">Forgot password?</h1><p className="mt-2 text-sm text-slate-400">Enter your account email and we’ll send you a secure reset link.</p></div>{sent ? <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-5"><p className="font-semibold text-emerald-200">Check your email</p><p className="mt-2 text-sm leading-6 text-slate-400">If an account exists for {email.trim()}, a password reset link has been sent. Check your spam folder too.</p><button onClick={()=>setSent(false)} className="mt-4 text-sm font-semibold text-violet-300 hover:text-violet-200">Send another link</button></div> : <form onSubmit={submit} className="space-y-4"><label className="block text-sm text-slate-300">Account email<div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-4"><Mail size={17} className="text-slate-500"/><input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" className="w-full bg-transparent py-3 outline-none placeholder:text-slate-600"/></div></label><button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-500 py-3 font-semibold hover:bg-violet-400 disabled:opacity-60">{busy&&<LoaderCircle className="animate-spin" size={17}/>}Send reset link</button></form>}<p className="mt-6 text-center text-xs text-slate-500">For your security, reset links expire and can only be used once.</p></div></main>;
}
