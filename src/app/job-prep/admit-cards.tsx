"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { CalendarDays, CheckCircle2, Clock3, Download, IdCard, LoaderCircle, MapPin, Printer, RefreshCw, ShieldCheck, Ticket, UserRound } from "lucide-react";

type Exam = { id:string; title:string; starts_at:string; ends_at:string; status:string };
type AdmitCard = { id:string; exam_id:string; user_id:string; roll_number:string; candidate_name:string; exam_title:string; exam_date:string; reporting_time:string; center_name:string; center_address:string; seat_number:string; instructions:string; status:string; created_at:string };
const db=()=>createClient() as any;
const dateLabel=(value:string)=>new Date(value+"T00:00:00").toLocaleDateString("bn-BD",{year:"numeric",month:"long",day:"numeric",weekday:"long"});

export default function AdmitCards(){
  const [userId,setUserId]=useState("");
  const [role,setRole]=useState("student");
  const [cards,setCards]=useState<AdmitCard[]>([]);
  const [exams,setExams]=useState<Exam[]>([]);
  const [selectedExam,setSelectedExam]=useState("");
  const [rollPrefix,setRollPrefix]=useState("ST");
  const [examDate,setExamDate]=useState("");
  const [reportingTime,setReportingTime]=useState("08:00 AM");
  const [centerName,setCenterName]=useState("");
  const [centerAddress,setCenterAddress]=useState("");
  const [instructions,setInstructions]=useState("প্রবেশপত্রের প্রিন্ট কপি এবং বৈধ পরিচয়পত্র সঙ্গে আনতে হবে। পরীক্ষার নির্ধারিত সময়ের অন্তত ৩০ মিনিট আগে কেন্দ্রে উপস্থিত হোন।");
  const [loading,setLoading]=useState(true);
  const [issuing,setIssuing]=useState(false);
  const [query,setQuery]=useState("");

  const load=useCallback(async()=>{
    setLoading(true);
    try{
      const client=db();
      const {data:{user},error:authError}=await client.auth.getUser();
      if(authError||!user){window.location.href="/login";return;}
      setUserId(user.id);
      const [profile,examRes,cardRes]=await Promise.all([
        client.from("profiles").select("role").eq("id",user.id).maybeSingle(),
        client.from("job_exams").select("id,title,starts_at,ends_at,status").neq("status","draft").order("starts_at",{ascending:false}),
        client.from("job_admit_cards").select("id,exam_id,user_id,roll_number,candidate_name,exam_title,exam_date,reporting_time,center_name,center_address,seat_number,instructions,status,created_at").order("exam_date",{ascending:false})
      ]);
      if(profile.error)throw profile.error;
      if(examRes.error)throw examRes.error;
      if(cardRes.error)throw cardRes.error;
      setRole(profile.data?.role??"student");
      setExams((examRes.data??[]) as Exam[]);
      setCards((cardRes.data??[]) as AdmitCard[]);
      if(!selectedExam&&examRes.data?.length)setSelectedExam(examRes.data[0].id);
    }catch(e){toast.error(e instanceof Error?e.message:"প্রবেশপত্রের তথ্য লোড হয়নি");}
    finally{setLoading(false);}
  },[selectedExam]);

  useEffect(()=>{void load();},[load]);

  const selected=exams.find(x=>x.id===selectedExam);
  const filtered=useMemo(()=>cards.filter(c=>!query||c.roll_number.toLowerCase().includes(query.toLowerCase())||c.exam_title.toLowerCase().includes(query.toLowerCase())),[cards,query]);
  const ownCards=role==="admin"?filtered:filtered.filter(c=>c.user_id===userId);

  async function issueCards(){
    if(!selectedExam||!centerName.trim()||!centerAddress.trim()||!examDate||!rollPrefix.trim()){
      toast.error("পরীক্ষা, রোল প্রিফিক্স, তারিখ ও কেন্দ্রের তথ্য পূরণ করুন");return;
    }
    setIssuing(true);
    try{
      const client=db();
      const {data:registrations,error:regError}=await client.from("job_exam_registrations").select("user_id").eq("exam_id",selectedExam).order("registered_at",{ascending:true});
      if(regError)throw regError;
      if(!registrations?.length){toast.error("এই পরীক্ষায় এখনো কেউ রেজিস্ট্রেশন করেনি");return;}
      const ids=registrations.map((r:any)=>r.user_id);
      const {data:profiles,error:profileError}=await client.from("profiles").select("id,display_name").in("id",ids);
      if(profileError)throw profileError;
      const names=new Map((profiles??[]).map((p:any)=>[p.id,p.display_name]));
      const rows=registrations.map((r:any,index:number)=>({
        exam_id:selectedExam,user_id:r.user_id,roll_number:rollPrefix.trim().toUpperCase()+"-"+String(index+1).padStart(4,"0"),
        candidate_name:String(names.get(r.user_id)||"StudyTube Candidate").trim(),exam_title:selected?.title??"Job Exam",
        exam_date:examDate,reporting_time:reportingTime.trim(),center_name:centerName.trim(),center_address:centerAddress.trim(),
        seat_number:String(index+1).padStart(3,"0"),instructions:instructions.trim(),status:"published",issued_by:userId
      }));
      const {error}=await client.from("job_admit_cards").upsert(rows,{onConflict:"exam_id,user_id"});
      if(error)throw error;
      toast.success(registrations.length+" জন পরীক্ষার্থীর প্রবেশপত্র তৈরি হয়েছে");
      await load();
    }catch(e){toast.error(e instanceof Error?e.message:"প্রবেশপত্র তৈরি করা যায়নি");}
    finally{setIssuing(false);}
  }

  if(loading)return <section className="rounded-2xl border border-white/10 bg-white/[.03] p-10 text-center text-slate-300"><LoaderCircle className="mx-auto mb-3 animate-spin" size={24}/>Admit Card System প্রস্তুত হচ্ছে...</section>;

  return <section className="space-y-5">
    <div className="relative overflow-hidden rounded-3xl border border-cyan-300/15 bg-gradient-to-br from-cyan-500/15 via-[#11182a] to-violet-500/10 p-6 sm:p-8">
      <div className="absolute -right-10 -top-12 h-48 w-48 rounded-full bg-cyan-400/10 blur-3xl"/>
      <div className="relative flex flex-wrap items-start justify-between gap-4"><div><span className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-[10px] font-bold tracking-[.18em] text-cyan-100"><IdCard size={13}/> EXAM CREDENTIALS</span><h2 className="mt-3 text-2xl font-black sm:text-3xl">Admit Card Center</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">পরীক্ষার প্রবেশপত্র, রোল নম্বর, আসন ও কেন্দ্রের তথ্য এক জায়গায় দেখুন। প্রবেশপত্র প্রিন্ট করুন অথবা PDF হিসেবে সংরক্ষণ করুন।</p></div><div className="rounded-2xl border border-white/10 bg-black/20 p-4"><Ticket className="mb-2 text-cyan-200" size={22}/><p className="text-2xl font-black">{ownCards.length}</p><p className="text-xs text-slate-400">{role==="admin"?"Issued cards":"Your admit cards"}</p></div></div>
    </div>

    {role==="admin"&&<section className="no-print rounded-2xl border border-violet-300/20 bg-violet-400/[.04] p-5">
      <div className="mb-4 flex items-center gap-2"><ShieldCheck className="text-violet-200" size={19}/><div><h3 className="font-bold">Admin · Bulk Admit Card Issuance</h3><p className="text-xs text-slate-500">নির্বাচিত পরীক্ষায় রেজিস্টার করা প্রত্যেক শিক্ষার্থীর জন্য আলাদা রোল ও প্রবেশপত্র তৈরি হবে।</p></div></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-xs text-slate-400">পরীক্ষা<select value={selectedExam} onChange={e=>{setSelectedExam(e.target.value);const x=exams.find(v=>v.id===e.target.value);if(x)setExamDate(x.starts_at.slice(0,10));}} className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"><option value="">পরীক্ষা নির্বাচন করুন</option>{exams.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
        <label className="text-xs text-slate-400">রোল নম্বর Prefix<input value={rollPrefix} onChange={e=>setRollPrefix(e.target.value)} maxLength={12} placeholder="যেমন BCS27" className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label>
        <label className="text-xs text-slate-400">পরীক্ষার তারিখ<input type="date" value={examDate} onChange={e=>setExamDate(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label>
        <label className="text-xs text-slate-400">রিপোর্টিং টাইম<input value={reportingTime} onChange={e=>setReportingTime(e.target.value)} placeholder="08:00 AM" className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label>
        <label className="text-xs text-slate-400">পরীক্ষার কেন্দ্র<input value={centerName} onChange={e=>setCenterName(e.target.value)} placeholder="কেন্দ্রের নাম" className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label>
        <label className="text-xs text-slate-400">কক্ষ / কেন্দ্রের ঠিকানা<input value={centerAddress} onChange={e=>setCenterAddress(e.target.value)} placeholder="পূর্ণ ঠিকানা" className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label>
      </div>
      <label className="mt-3 block text-xs text-slate-400">পরীক্ষার্থীদের নির্দেশনা<textarea value={instructions} onChange={e=>setInstructions(e.target.value)} rows={3} className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label>
      <button onClick={()=>void issueCards()} disabled={issuing||!selectedExam} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-cyan-500 p-3.5 text-sm font-bold text-white disabled:opacity-50">{issuing?<LoaderCircle className="animate-spin" size={17}/>:<CheckCircle2 size={17}/>} {issuing?"প্রবেশপত্র তৈরি হচ্ছে...":"রেজিস্টার্ড সবাইকে প্রবেশপত্র ইস্যু করুন"}</button>
      <p className="mt-2 text-[11px] text-slate-500">প্রতিটি পরীক্ষায় রেজিস্ট্রেশন তালিকার ক্রম অনুযায়ী unique roll ও seat number তৈরি হবে। পুনরায় ইস্যু করলে একই পরীক্ষার্থীর কার্ড আপডেট হবে।</p>
    </section>}

    <div className="no-print flex flex-wrap items-center gap-3"><div className="min-w-0 flex-1"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="রোল নম্বর বা পরীক্ষার নাম দিয়ে খুঁজুন..." className="w-full rounded-xl border border-white/10 bg-white/[.04] px-4 py-3 text-sm text-white outline-none focus:border-cyan-300/40"/></div><button onClick={()=>void load()} className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-xs font-semibold text-slate-300 hover:bg-white/5"><RefreshCw size={15}/> Refresh</button><button onClick={()=>window.print()} disabled={!ownCards.length} className="flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-3 text-xs font-bold text-slate-950 disabled:opacity-40"><Printer size={15}/> Print / Save PDF</button></div>

    {ownCards.length===0?<div className="rounded-2xl border border-dashed border-white/15 p-12 text-center"><IdCard className="mx-auto mb-3 text-slate-500" size={32}/><h3 className="font-bold">এখনো কোনো প্রবেশপত্র পাওয়া যায়নি</h3><p className="mt-2 text-sm text-slate-500">{role==="admin"?"প্রথমে একটি পরীক্ষা তৈরি করুন, শিক্ষার্থীদের রেজিস্ট্রেশন সম্পন্ন করুন, তারপর উপরের ফর্ম থেকে প্রবেশপত্র ইস্যু করুন।":"আপনি যে পরীক্ষায় রেজিস্ট্রেশন করেছেন, অ্যাডমিন প্রবেশপত্র প্রকাশ করলে এখানে দেখতে পাবেন।"}</p></div>:<div className="admit-print-area grid gap-5 lg:grid-cols-2">{ownCards.map(card=><article key={card.id} className="relative overflow-hidden rounded-2xl border border-cyan-300/20 bg-[#f8fbff] p-5 text-slate-900 shadow-xl">
      <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-cyan-100 blur-2xl"/>
      <div className="relative border-b-2 border-dashed border-slate-300 pb-4 text-center"><div className="mx-auto mb-2 grid h-11 w-11 place-items-center rounded-xl bg-slate-900 text-white"><IdCard size={22}/></div><p className="text-[10px] font-black tracking-[.2em] text-cyan-700">STUDYTUBE · EXAMINATION AUTHORITY</p><h3 className="mt-1 text-xl font-black">প্রবেশপত্র / ADMIT CARD</h3><p className="mt-1 text-xs font-semibold text-slate-500">{card.exam_title}</p></div>
      <div className="relative mt-4 grid grid-cols-[1fr_auto] gap-4"><div className="space-y-3 text-sm"><div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Candidate Name / পরীক্ষার্থীর নাম</p><p className="mt-0.5 text-base font-black">{card.candidate_name}</p></div><div className="grid grid-cols-2 gap-3"><div><p className="text-[10px] font-bold text-slate-500">Roll Number</p><p className="mt-1 text-lg font-black text-cyan-800">{card.roll_number}</p></div><div><p className="text-[10px] font-bold text-slate-500">Seat Number</p><p className="mt-1 font-bold">{card.seat_number||"—"}</p></div></div><div><p className="text-[10px] font-bold text-slate-500">Exam Date / পরীক্ষার তারিখ</p><p className="mt-1 font-bold">{dateLabel(card.exam_date)}</p></div></div><div className="grid h-24 w-24 place-items-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-center"><UserRound className="text-slate-400" size={30}/><span className="text-[9px] text-slate-400">Candidate</span></div></div>
      <div className="relative mt-4 grid gap-3 rounded-xl bg-slate-100 p-3 sm:grid-cols-2"><div><p className="flex items-center gap-1 text-[10px] font-bold text-slate-500"><Clock3 size={11}/> REPORTING TIME</p><p className="mt-1 text-sm font-black">{card.reporting_time}</p></div><div><p className="flex items-center gap-1 text-[10px] font-bold text-slate-500"><MapPin size={11}/> EXAM CENTER</p><p className="mt-1 text-sm font-black">{card.center_name}</p></div><div className="sm:col-span-2"><p className="text-[10px] font-bold text-slate-500">CENTER ADDRESS</p><p className="mt-1 text-xs leading-5">{card.center_address}</p></div></div>
      <div className="relative mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3"><p className="text-[10px] font-black tracking-wider text-amber-800">IMPORTANT INSTRUCTIONS</p><p className="mt-1 whitespace-pre-line text-xs leading-5 text-slate-700">{card.instructions}</p></div>
      <div className="relative mt-4 flex items-end justify-between border-t border-dashed border-slate-300 pt-3"><div><p className="text-[9px] text-slate-400">ADMIT CARD ID</p><p className="font-mono text-[10px] font-bold">{card.id.slice(0,8).toUpperCase()}</p></div><div className="text-right"><p className="text-[10px] font-bold text-slate-700">Authorized Signature</p><p className="mt-4 border-t border-slate-400 pt-1 text-[9px] text-slate-400">StudyTube Exam Cell</p></div></div>
    </article>)}</div>}
    <style jsx global>{`@media print { body * { visibility:hidden !important; } .admit-print-area, .admit-print-area * { visibility:visible !important; } .admit-print-area { position:absolute !important; inset:0 auto auto 0 !important; width:100% !important; display:grid !important; grid-template-columns:1fr 1fr !important; gap:10mm !important; padding:8mm !important; } .admit-print-area article { break-inside:avoid; page-break-inside:avoid; box-shadow:none !important; border:1px solid #cbd5e1 !important; } .no-print { display:none !important; } @page { size:A4; margin:8mm; } }`}</style>
  </section>;
}
