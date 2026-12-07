"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, LoaderCircle, LockKeyhole, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password,setPassword] = useState("");
  const [confirm,setConfirm] = useState("");
  const [checking,setChecking] = useState(true);
  const [valid,setValid] = useState(false);
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    const supabase = createClient();
    void supabase.auth.getSession().then(({data}) => {
      setValid(Boolean(data.session));
      setChecking(false);
    });
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) { toast.error("Use at least 8 characters."); return; }
    if (password !== confirm) { toast.error("The passwords do not match."); return; }
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Your password has been updated.");
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update password. Request a new reset link.");
    } finally { setBusy(false); }
  }
  return <main className="grid min-h-screen place-items-center px-5 py-12 grid-bg"><div className="glass w-full max-w-md rounded-3xl p-8 shadow-glow"><Link href="/login" className="mb-8 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Sign in</Link><div className="mb-7"><div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-violet-500"><ShieldCheck/></div><h1 className="text-3xl font-bold">Create a new password</h1><p className="mt-2 text-sm text-slate-400">Choose a strong password with at least 8 characters.</p></div>{checking ? <div className="flex items-center gap-2 py-6 text-sm text-slate-400"><LoaderCircle className="animate-spin"/> Verifying your secure reset session…</div> : !valid ? <div className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5"><p className="font-semibold text-amber-200">Reset link unavailable or expired</p><p className="mt-2 text-sm leading-6 text-slate-400">Please request a fresh password reset link and open it from the same browser.</p><Link href="/forgot-password" className="mt-4 inline-block rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-semibold">Request new link</Link></div> : <form onSubmit={submit} className="space-y-4"><label className="block text-sm text-slate-300">New password<div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-4"><LockKeyhole size={17} className="text-slate-500"/><input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" className="w-full bg-transparent py-3 outline-none"/></div></label><label className="block text-sm text-slate-300">Confirm new password<div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-4"><LockKeyhole size={17} className="text-slate-500"/><input required minLength={8} type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Enter it again" className="w-full bg-transparent py-3 outline-none"/></div></label><button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-500 py-3 font-semibold hover:bg-violet-400 disabled:opacity-60">{busy&&<LoaderCircle className="animate-spin" size={17}/>}Update password</button></form>}</div></main>;
}
