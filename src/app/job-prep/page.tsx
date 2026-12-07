"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import AdmitCards from "./admit-cards";
import { toast } from "sonner";
import {
  ArrowLeft, BookOpen, Bookmark, CheckCircle2, ChevronLeft, ChevronRight,
  Clock3, Download, FileText, Filter, GraduationCap, LayoutDashboard,
  ListChecks, LoaderCircle, LockKeyhole, MinusCircle, Plus, Search,
  ShieldCheck, Sparkles, Timer, Trophy, XCircle
} from "lucide-react";

type Question = {
  id: string; subject: string; topic: string; difficulty: "easy"|"medium"|"hard";
  question: string; options: string[];
  source_label: string; exam_year: number|null;
};
type Resource = {
  id: string; title: string; category: string; description: string; resource_type: string;
  file_url: string; exam_name: string; published_year: number|null;
};
type ResultDetail = { question_id:string; question:string; options:string[]; selected:number|null; answer_index:number; explanation:string };
type ResultSummary = { total_questions:number; correct_count:number; wrong_count:number; skipped_count:number; raw_score:number; negative_marks:number; final_score:number; time_taken_seconds:number };
type Attempt = {
  id: string; exam_title: string; total_questions: number; correct_count: number;
  wrong_count: number; skipped_count: number; final_score: number; completed_at: string;
};
type LiveExam = { id:string; title:string; description:string; exam_category:string; status:string; starts_at:string; ends_at:string; duration_minutes:number; negative_mark:number; question_ids:string[]; max_participants:number|null };
type Leader = { rank:number; display_name:string; exams_completed:number; total_score:number; best_score:number };
type ExamDraftQuestion = { subject:string; topic:string; difficulty:"easy"|"medium"|"hard"; question:string; options:string[]; answer_index:number; explanation:string };

const db = () => createClient() as any;
const formatTime = (seconds: number) => {
  const safe = Math.max(0, seconds);
  return String(Math.floor(safe/60)).padStart(2,"0")+":"+String(safe%60).padStart(2,"0");
};

export default function JobPrepPage() {
  const [userId,setUserId] = useState("");
  const [role,setRole] = useState("student");
  const [questions,setQuestions] = useState<Question[]>([]);
  const [resources,setResources] = useState<Resource[]>([]);
  const [attempts,setAttempts] = useState<Attempt[]>([]);
  const [bookmarks,setBookmarks] = useState<string[]>([]);
  const [liveExams,setLiveExams] = useState<LiveExam[]>([]);
  const [registrations,setRegistrations] = useState<string[]>([]);
  const [leaders,setLeaders] = useState<Leader[]>([]);
  const [eventTitle,setEventTitle] = useState("");
  const [eventDescription,setEventDescription] = useState("");
  const [eventCategory,setEventCategory] = useState("BCS");
  const [eventStarts,setEventStarts] = useState("");
  const [eventEnds,setEventEnds] = useState("");
  const [eventDuration,setEventDuration] = useState(60);
  const [eventQuestionCount,setEventQuestionCount] = useState(100);
  const [eventNegative,setEventNegative] = useState(0.25);
  const [examWizardStep,setExamWizardStep] = useState<1|2>(1);
  const [examDraftQuestions,setExamDraftQuestions] = useState<ExamDraftQuestion[]>([]);
  const [examPublishing,setExamPublishing] = useState(false);
  const practiceSectionRef = useRef<HTMLElement|null>(null);
  const quickScrollPending = useRef(false);
  const [eventTitleOverride,setEventTitleOverride] = useState("");
  const [loading,setLoading] = useState(true);
  const [tab,setTab] = useState<"overview"|"practice"|"exam"|"events"|"leaderboard"|"pdf"|"history"|"admit"|"admin">("overview");
  const [subject,setSubject] = useState("All");
  const [search,setSearch] = useState("");
  const [mode,setMode] = useState<"practice"|"timed"|"full">("practice");
  const [questionCount,setQuestionCount] = useState(25);
  const [duration,setDuration] = useState(30);
  const [negative,setNegative] = useState(0.25);
  const [examQuestions,setExamQuestions] = useState<Question[]>([]);
  const [answers,setAnswers] = useState<Record<string,number>>({});
  const [current,setCurrent] = useState(0);
  const [remaining,setRemaining] = useState(0);
  const [startedAt,setStartedAt] = useState(0);
  const [submitted,setSubmitted] = useState(false);
  const [resultSummary,setResultSummary] = useState<ResultSummary|null>(null);
  const [resultDetails,setResultDetails] = useState<Record<string,ResultDetail>>({});
  const [saving,setSaving] = useState(false);
  const [quickBusy,setQuickBusy] = useState("");
  const [searchResults,setSearchResults] = useState<Question[]>([]);
  const [searchLoading,setSearchLoading] = useState(false);
  const [adminTitle,setAdminTitle] = useState("");
  const [adminUrl,setAdminUrl] = useState("");
  const [adminCategory,setAdminCategory] = useState("BCS");
  const [adminQuestion,setAdminQuestion] = useState("");
  const [adminOptions,setAdminOptions] = useState(["","","",""]);
  const [adminAnswer,setAdminAnswer] = useState(0);
  const [adminExplanation,setAdminExplanation] = useState("");
  const [adminSubject,setAdminSubject] = useState("বাংলাদেশ বিষয়াবলি");
  const [adminTopic,setAdminTopic] = useState("");
  const [adminDifficulty,setAdminDifficulty] = useState<"easy"|"medium"|"hard">("medium");
  const [questionBuilderMode,setQuestionBuilderMode] = useState<"single"|"bulk">("single");
  const [bulkText,setBulkText] = useState("");
  const [bulkPreview,setBulkPreview] = useState<Array<{subject:string;topic:string;question:string;options:string[];answer_index:number;explanation:string;difficulty:"easy"|"medium"|"hard"}>>([]);
  const [bulkBusy,setBulkBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const client=db();
      const {data:{user},error:authError}=await client.auth.getUser();
      if(authError||!user) { window.location.href="/login"; return; }
      setUserId(user.id);
      const [profileRes,questionRes,resourceRes,attemptRes,bookmarkRes,examRes,registrationRes,leaderRes]=await Promise.all([
        client.from("profiles").select("role").eq("id",user.id).maybeSingle(),
        client.from("job_questions").select("id,subject,topic,difficulty,question,options,source_label,exam_year").eq("is_published",true).order("subject").limit(500),
        client.from("job_resources").select("id,title,category,description,resource_type,file_url,exam_name,published_year").eq("is_published",true).order("created_at",{ascending:false}),
        client.from("job_exam_attempts").select("id,exam_title,total_questions,correct_count,wrong_count,skipped_count,final_score,completed_at").order("completed_at",{ascending:false}).limit(10),
        client.from("job_question_bookmarks").select("question_id"),
        client.from("job_exams").select("id,title,description,exam_category,status,starts_at,ends_at,duration_minutes,negative_mark,question_ids,max_participants").neq("status","draft").order("starts_at",{ascending:true}),
        client.from("job_exam_registrations").select("exam_id"),
        client.rpc("get_job_leaderboard",{limit_count:50})
      ]);
      if(profileRes.error) throw profileRes.error;
      setRole(profileRes.data?.role??"student");
      if(questionRes.error) throw questionRes.error;
      if(resourceRes.error) throw resourceRes.error;
      if(attemptRes.error) throw attemptRes.error;
      if(bookmarkRes.error) console.warn("Job Prep bookmarks unavailable:",bookmarkRes.error.message);
      if(examRes.error) console.warn("Live exams unavailable:",examRes.error.message);
      if(registrationRes.error) console.warn("Exam registrations unavailable:",registrationRes.error.message);
      if(leaderRes.error) console.warn("Leaderboard unavailable:",leaderRes.error.message);
      setQuestions((questionRes.data??[]) as Question[]);
      setResources((resourceRes.data??[]) as Resource[]);
      setAttempts((attemptRes.data??[]) as Attempt[]);
      setBookmarks((bookmarkRes.data??[]).map((x:any)=>x.question_id));
      setLiveExams((examRes.data??[]) as LiveExam[]);
      setRegistrations((registrationRes.data??[]).map((x:any)=>x.exam_id));
      setLeaders((leaderRes.data??[]) as Leader[]);
    } catch(e) { toast.error(e instanceof Error?e.message:"ডেটা লোড করা যায়নি"); }
    finally { setLoading(false); }
  },[]);

  useEffect(()=>{void loadData();},[loadData]);
  useEffect(()=>{
    const term=search.trim();
    if(!term){setSearchResults([]);setSearchLoading(false);return;}
    let active=true;
    const timer=window.setTimeout(async()=>{
      setSearchLoading(true);
      try{
        const safe=term.replace(/[,%()]/g," ").trim();
        if(!safe){if(active)setSearchResults([]);return;}
        const {data,error}=await db().from("job_questions")
          .select("id,subject,topic,difficulty,question,options,source_label,exam_year")
          .eq("is_published",true)
          .or("question.ilike.%"+safe+"%,subject.ilike.%"+safe+"%,topic.ilike.%"+safe+"%")
          .order("created_at",{ascending:false}).limit(10);
        if(error)throw error;
        if(active)setSearchResults((data??[]) as Question[]);
      }catch(error){
        if(active){setSearchResults([]);toast.error(error instanceof Error?error.message:"Search চালানো যায়নি");}
      }finally{if(active)setSearchLoading(false);}
    },260);
    return ()=>{active=false;window.clearTimeout(timer);};
  },[search]);
  useEffect(()=>{
    if(tab!=="practice"||!quickScrollPending.current)return;
    const frame=window.requestAnimationFrame(()=>{
      practiceSectionRef.current?.scrollIntoView({behavior:"smooth",block:"start"});
      quickScrollPending.current=false;
    });
    return ()=>window.cancelAnimationFrame(frame);
  },[tab]);
  useEffect(()=>{
    if(!examQuestions.length||submitted||mode==="practice") return;
    const timer=window.setInterval(()=>{
      setRemaining(value=>{
        if(value<=1){window.clearInterval(timer);return 0;}
        return value-1;
      });
    },1000);
    return ()=>window.clearInterval(timer);
  },[examQuestions.length,submitted,mode]);
  useEffect(()=>{
    if(examQuestions.length && mode!=="practice" && remaining===0 && !submitted && startedAt>0) void submitExam(true);
    // submitExam is intentionally triggered only when the countdown reaches zero.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[remaining]);

  const coreSubjects=["বাংলা","English","বাংলাদেশ বিষয়াবলি","আন্তর্জাতিক","বিজ্ঞান","গণিত","কম্পিউটার ও ICT","ভূগোল ও পরিবেশ","নৈতিকতা ও সুশাসন","বাংলাদেশ অর্থনীতি"];
  const subjects=useMemo(()=>["All",...Array.from(new Set([...coreSubjects,...questions.map(q=>q.subject)]))],[questions]);
  const filtered=useMemo(()=>questions.filter(q=>(subject==="All"||q.subject===subject)&&(!search||q.question.toLowerCase().includes(search.toLowerCase())||q.subject.toLowerCase().includes(search.toLowerCase()))),[questions,subject,search]);
  const correct=resultSummary?.correct_count??0;
  const wrong=resultSummary?.wrong_count??0;
  const skipped=resultSummary?.skipped_count??0;
  const finalScore=resultSummary?.final_score??0;

  async function launchQuickPractice(label:string, query:()=>Promise<any>){
    if(quickBusy) return;
    setQuickBusy(label);
    try{
      const {data,error}=await query();
      if(error) throw error;
      const rows=(data??[]) as Question[];
      if(!rows.length){toast.error("এই Quick Action-এর জন্য প্রশ্ন পাওয়া যায়নি");return;}
      const shuffled=[...rows].sort(()=>Math.random()-.5);
      setExamQuestions(shuffled.slice(0,10));
      setAnswers({});
      setCurrent(0);
      setMode("practice");
      setRemaining(0);
      setStartedAt(Date.now());
      setSubmitted(false);
      setResultSummary(null);
      setResultDetails({});
      setSubject(label==="Demo Questions"?"All":label);
      quickScrollPending.current=true;
      setTab("practice");
      toast.success(label+" শুরু হয়েছে");
    }catch(e){
      toast.error(e instanceof Error?e.message:"প্রশ্ন লোড করা যায়নি");
    }finally{
      setQuickBusy("");
    }
  }

  function startDemoTest(){
    return launchQuickPractice("Demo Questions",()=>db().from("job_questions")
      .select("id,subject,topic,difficulty,question,options,source_label,exam_year")
      .eq("is_published",true).eq("source_label","Demo Practice Set").limit(100));
  }

  function startQuickSubject(subjectName:string){
    return launchQuickPractice(subjectName,()=>db().from("job_questions")
      .select("id,subject,topic,difficulty,question,options,source_label,exam_year")
      .eq("is_published",true).eq("subject",subjectName).order("created_at",{ascending:false}).limit(100));
  }

  function startExam(nextMode:"practice"|"timed"|"full") {
    if(!questions.length){toast.error("প্রশ্নব্যাংক এখনো লোড হয়নি");return;}
    const pool=questions.filter(q=>subject==="All"||q.subject===subject);
    if(!pool.length){toast.error("এই বিষয়ের প্রশ্ন পাওয়া যায়নি");return;}
    const shuffled=[...pool].sort(()=>Math.random()-.5);
    const count=nextMode==="full"?Math.min(100,shuffled.length):Math.min(questionCount,shuffled.length);
    setExamQuestions(shuffled.slice(0,count));
    setAnswers({});
    setCurrent(0);
    setMode(nextMode);
    setRemaining(nextMode==="practice"?0:duration*60);
    setStartedAt(Date.now());
    setSubmitted(false);
    setResultSummary(null);
    setResultDetails({});
    setTab(nextMode==="practice"?"practice":"exam");
  }

  async function submitExam(auto=false) {
    if(submitted||!examQuestions.length||saving)return;
    setSaving(true);
    const used=startedAt?Math.max(0,Math.floor((Date.now()-startedAt)/1000)):0;
    try{
      const response=await fetch("/api/job-prep/submit",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          exam_title:eventTitleOverride||(mode==="full"?"BCS Full Model Test":mode==="timed"?"Timed Job Exam":"Practice Session"),
          exam_mode:mode,
          negative_mark:negative,
          time_taken_seconds:used,
          answers:examQuestions.map(q=>({question_id:q.id,selected:answers[q.id]??null}))
        })
      });
      const payload=await response.json() as {error?:string;summary?:ResultSummary;details?:ResultDetail[]};
      if(!response.ok||!payload.summary||!payload.details) throw new Error(payload.error??"Could not submit exam.");
      setResultSummary(payload.summary);
      setEventTitleOverride("");
      setResultDetails(Object.fromEntries(payload.details.map(item=>[item.question_id,item])));
      setSubmitted(true);
      toast.success(auto?"সময় শেষ—পরীক্ষা জমা হয়েছে":"পরীক্ষার ফলাফল সংরক্ষিত হয়েছে");
      await loadData();
    }catch(e){toast.error(e instanceof Error?e.message:"ফলাফল সংরক্ষণ হয়নি");}
    finally{setSaving(false);}
  }

  async function toggleBookmark(id:string){
    const client=db();
    if(bookmarks.includes(id)){
      const {error}=await client.from("job_question_bookmarks").delete().eq("user_id",userId).eq("question_id",id);
      if(error){toast.error(error.message);return;}
      setBookmarks(old=>old.filter(x=>x!==id));
    }else{
      const {error}=await client.from("job_question_bookmarks").insert({user_id:userId,question_id:id});
      if(error){toast.error(error.message);return;}
      setBookmarks(old=>[...old,id]);
    }
  }

  async function addResource(){
    if(!adminTitle.trim()||!/^https?:\/\//i.test(adminUrl)){toast.error("PDF/ফাইলের শিরোনাম ও বৈধ https লিংক দিন");return;}
    const {error}=await db().from("job_resources").insert({title:adminTitle.trim(),category:adminCategory,description:"",resource_type:adminUrl.toLowerCase().includes(".pdf")?"pdf":"link",file_url:adminUrl.trim(),created_by:userId});
    if(error){toast.error(error.message);return;}
    setAdminTitle("");setAdminUrl("");toast.success("রিসোর্স প্রকাশিত হয়েছে");await loadData();
  }

  async function addQuestion(){
    if(!adminQuestion.trim()||adminOptions.some(x=>!x.trim())){toast.error("প্রশ্ন ও চারটি অপশন পূরণ করুন");return;}
    const {error}=await db().from("job_questions").insert({subject:adminSubject,topic:adminTopic.trim()||adminSubject,question:adminQuestion.trim(),options:adminOptions,answer_index:adminAnswer,explanation:adminExplanation.trim(),difficulty:adminDifficulty,source_label:"Admin curated",is_published:true});
    if(error){toast.error(error.message);return;}
    setAdminQuestion("");setAdminOptions(["","","",""]);setAdminExplanation("");setAdminTopic("");setAdminDifficulty("medium");
    toast.success("প্রশ্ন সফলভাবে প্রকাশিত হয়েছে");await loadData();
  }

  function prepareBulkPreview(){
    try{
      const raw=bulkText.trim(); if(!raw){toast.error("প্রথমে প্রশ্নের ডেটা পেস্ট করুন");return;}
      let rows:any[]=[];
      if(raw.startsWith("[")) rows=JSON.parse(raw);
      else {
        const lines=raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
        rows=lines.map(line=>{const c=line.split(line.includes("|")?"|":"\t").map(x=>x.trim());if(c.length<8)throw new Error("প্রতিটি লাইনে | দিয়ে অন্তত ৮টি কলাম দিন");return {subject:c[0],topic:c[1],question:c[2],options:c.slice(3,7),answer:c[7],explanation:c[8]||"",difficulty:c[9]||"medium"};});
        if(rows[0]&&String(rows[0].question||"").toLowerCase()==="question")rows.shift();
      }
      const parsed=rows.map((r:any,i:number)=>{
        const opts=Array.isArray(r.options)?r.options:[r.option_a,r.option_b,r.option_c,r.option_d];
        const a=r.answer_index??r.answer??r.correct_answer;
        const ai=typeof a==="number"?a:(["A","B","C","D"].indexOf(String(a).trim().toUpperCase())>=0?["A","B","C","D"].indexOf(String(a).trim().toUpperCase()):Number(a)-1);
        const d=String(r.difficulty||"medium").toLowerCase();
        if(!r.question||!Array.isArray(opts)||opts.length!==4||opts.some((v:any)=>!String(v??"").trim())||![0,1,2,3].includes(ai))throw new Error((i+1)+" নম্বর প্রশ্নে তথ্য অসম্পূর্ণ বা সঠিক উত্তর ভুল");
        return {subject:String(r.subject||adminSubject),topic:String(r.topic||r.subject||adminSubject),question:String(r.question).trim(),options:opts.map((v:any)=>String(v).trim()),answer_index:ai,explanation:String(r.explanation||""),difficulty:(["easy","medium","hard"].includes(d)?d:"medium") as "easy"|"medium"|"hard"};
      });
      if(!parsed.length)throw new Error("কোনো প্রশ্ন পাওয়া যায়নি");
      setBulkPreview(parsed);toast.success(parsed.length+"টি প্রশ্ন যাচাই হয়েছে");
    }catch(e){toast.error(e instanceof Error?e.message:"ডেটা পড়া যায়নি");}
  }

  async function publishBulkQuestions(){
    if(!bulkPreview.length||bulkBusy)return;setBulkBusy(true);
    try{
      const client=db();
      for(let i=0;i<bulkPreview.length;i+=50){
        const {error}=await client.from("job_questions").insert(bulkPreview.slice(i,i+50).map(q=>({...q,source_label:"Admin bulk import",is_published:true})));
        if(error)throw error;
      }
      toast.success(bulkPreview.length+"টি প্রশ্ন প্রকাশিত হয়েছে");setBulkText("");setBulkPreview([]);await loadData();
    }catch(e){toast.error(e instanceof Error?e.message:"প্রশ্ন Import করা যায়নি");}
    finally{setBulkBusy(false);}
  }


  async function registerForExam(exam:LiveExam){
    if(registrations.includes(exam.id)){toast.info("আপনি ইতিমধ্যে রেজিস্টার করেছেন");return;}
    const {error}=await db().from("job_exam_registrations").insert({exam_id:exam.id,user_id:userId});
    if(error){toast.error(error.message);return;}
    setRegistrations(old=>[...old,exam.id]);toast.success("পরীক্ষার জন্য রেজিস্ট্রেশন সম্পন্ন");await loadData();
  }

  async function joinScheduledExam(exam:LiveExam){
    const now=Date.now();
    if(now<new Date(exam.starts_at).getTime()){toast.error("পরীক্ষা এখনো শুরু হয়নি");return;}
    if(now>=new Date(exam.ends_at).getTime()){toast.error("এই পরীক্ষার সময় শেষ হয়েছে");return;}
    if(!registrations.includes(exam.id)){await registerForExam(exam);}
    const selected=exam.question_ids.map(id=>questions.find(q=>q.id===id)).filter(Boolean) as Question[];
    if(!selected.length){toast.error("এই পরীক্ষার প্রশ্ন পাওয়া যায়নি");return;}
    setExamQuestions(selected);setAnswers({});setCurrent(0);setMode("timed");
    setDuration(exam.duration_minutes);setNegative(Number(exam.negative_mark));
    setRemaining(Math.max(1,Math.min(exam.duration_minutes*60,Math.floor((new Date(exam.ends_at).getTime()-now)/1000))));
    setStartedAt(Date.now());setSubmitted(false);setResultSummary(null);setResultDetails({});
    setEventTitleOverride(exam.title);setTab("exam");
  }

  function beginExamQuestionBuilder(){
    if(!eventTitle.trim()||!eventStarts||!eventEnds){toast.error("পরীক্ষার নাম ও শুরুর/শেষের সময় পূরণ করুন");return;}
    const start=new Date(eventStarts),end=new Date(eventEnds);
    if(Number.isNaN(start.getTime())||Number.isNaN(end.getTime())||end<=start){toast.error("পরীক্ষার শেষ সময় শুরুর সময়ের পরে হতে হবে");return;}
    if(!Number.isInteger(eventDuration)||eventDuration<1||eventDuration>300){toast.error("পরীক্ষার সময় ১ থেকে ৩০০ মিনিটের মধ্যে দিন");return;}
    if(!Number.isInteger(eventQuestionCount)||eventQuestionCount<1||eventQuestionCount>100){toast.error("প্রশ্নের সংখ্যা ১ থেকে ১০০-এর মধ্যে দিন");return;}
    setExamDraftQuestions(Array.from({length:eventQuestionCount},()=>({subject:"বাংলাদেশ বিষয়াবলি",topic:"",difficulty:"medium",question:"",options:["","","",""],answer_index:0,explanation:""})));
    setExamWizardStep(2);
  }

  function updateExamDraftQuestion(index:number,patch:Partial<ExamDraftQuestion>){
    setExamDraftQuestions(old=>old.map((question,i)=>i===index?{...question,...patch}:question));
  }

  async function publishScheduledExam(){
    if(examPublishing)return;
    if(examDraftQuestions.length!==eventQuestionCount){toast.error("প্রশ্নের সংখ্যা ঠিকমতো তৈরি হয়নি");return;}
    const invalidIndex=examDraftQuestions.findIndex(q=>!q.question.trim()||q.options.length!==4||q.options.some(o=>!o.trim())||new Set(q.options.map(o=>o.trim())).size!==4);
    if(invalidIndex>=0){toast.error("প্রশ্ন "+(invalidIndex+1)+": প্রশ্ন ও চারটি আলাদা অপশন পূরণ করুন");return;}
    const start=new Date(eventStarts),end=new Date(eventEnds);
    if(!eventTitle.trim()||Number.isNaN(start.getTime())||Number.isNaN(end.getTime())||end<=start){toast.error("পরীক্ষার নাম ও সঠিক সময় দিন");setExamWizardStep(1);return;}
    setExamPublishing(true);
    try{
      const rows=examDraftQuestions.map(q=>({
        subject:q.subject,topic:q.topic.trim()||q.subject,question:q.question.trim(),
        options:q.options.map(o=>o.trim()),answer_index:q.answer_index,
        explanation:q.explanation.trim(),difficulty:q.difficulty
      }));
      const {data:examId,error}=await db().rpc("create_job_exam_with_questions",{
        p_exam:{
          title:eventTitle.trim(),description:eventDescription.trim(),exam_category:eventCategory,
          starts_at:start.toISOString(),ends_at:end.toISOString(),
          duration_minutes:eventDuration,negative_mark:eventNegative
        },
        p_questions:rows
      });
      if(error)throw error;
      if(!examId)throw new Error("ডেটাবেস কোনো Exam ID ফেরত দেয়নি। আবার চেষ্টা করুন।");
      toast.success(eventQuestionCount+"টি প্রশ্নসহ পরীক্ষা সফলভাবে তৈরি হয়েছে");
      setEventTitle("");setEventDescription("");setEventStarts("");setEventEnds("");
      setExamDraftQuestions([]);setExamWizardStep(1);
      setTab("events");await loadData();
    }catch(e){
      const message=e instanceof Error?e.message:"অজানা ডেটাবেস সমস্যা";
      toast.error("পরীক্ষা তৈরি হয়নি: "+message,{duration:9000});
    }finally{setExamPublishing(false);}
  }

  const activeQuestion=examQuestions[current];
  const nav=[["overview","Overview",LayoutDashboard],["practice","MCQ Practice",ListChecks],["exam","Timed Exam",Timer],["events","Live & Upcoming",Clock3],["leaderboard","Global Leaderboard",Trophy],["pdf","Job Solution PDFs",FileText],["history","My Results",Trophy],["admit","Admit Card",FileText],...(role==="admin"?[["admin","Admin Panel",ShieldCheck] as const]:[])] as const;
  if(loading)return <main className="min-h-screen grid-bg grid place-items-center text-slate-300"><LoaderCircle className="animate-spin mr-2" size={22}/> Master Edition প্রস্তুত হচ্ছে...</main>;

  return <main className="min-h-screen grid-bg text-slate-100">
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#080b14]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <a href="/dashboard" className="flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={17}/> StudyTube</a>
        <div className="flex items-center gap-2"><span className="rounded-full border border-violet-300/20 bg-violet-400/10 px-3 py-1 text-[10px] font-bold tracking-wider text-violet-200">MASTER EDITION</span>{role==="admin"&&<a href="#admin" onClick={()=>setTab("admin")} className="rounded-lg border border-amber-300/20 px-3 py-1.5 text-xs text-amber-200"><ShieldCheck size={13} className="mr-1 inline"/>Admin</a>}</div>
      </div>
    </header>
    <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6">
      <section className="relative mb-7 overflow-hidden rounded-3xl border border-violet-300/15 bg-gradient-to-br from-violet-600/20 via-[#12152a] to-cyan-600/10 p-6 sm:p-8">
        <div className="absolute -right-10 -top-16 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl"/>
        <p className="relative text-xs font-bold tracking-[.22em] text-cyan-200">BANGLADESH JOB PREPARATION SUITE</p>
        <h1 className="relative mt-3 text-3xl font-black sm:text-4xl">BCS & Job Solution <span className="gradient-text">Master Edition</span></h1>
        <p className="relative mt-3 max-w-2xl text-sm leading-6 text-slate-400">বিসিএস, ব্যাংক, প্রাথমিক শিক্ষক, NTRCA ও অন্যান্য চাকরি পরীক্ষার জন্য MCQ অনুশীলন, সময়ভিত্তিক পরীক্ষা, নেগেটিভ মার্কিং, ফলাফল বিশ্লেষণ ও PDF রিসোর্স।</p>
        <div className="relative mt-6 flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-white/10 px-3 py-1.5">{questions.length} MCQ Questions</span><span className="rounded-full bg-white/10 px-3 py-1.5">{subjects.length-1} Subjects</span><span className="rounded-full bg-white/10 px-3 py-1.5">{resources.length} Study PDFs</span><span className="rounded-full bg-white/10 px-3 py-1.5">Negative marking enabled</span></div>
      </section>

      {tab==="overview"&&<section className="mb-6 rounded-2xl border border-cyan-300/15 bg-cyan-400/[.035] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Quick Practice · দ্রুত অনুশীলন</h2><p className="mt-1 text-xs text-slate-400">এক ক্লিকে ১০টি প্রশ্ন শুরু করুন—বিষয়ভিত্তিক অথবা Demo Set</p></div><button disabled={!!quickBusy} onClick={()=>void startDemoTest()} className="rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 px-4 py-2.5 text-xs font-bold text-white disabled:cursor-wait disabled:opacity-50">{quickBusy==="Demo Questions"?"Loading...":"Demo Questions · ১০টি"}</button></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{subjects.filter(x=>x!=="All").map(s=><button key={s} disabled={!!quickBusy} onClick={()=>void startQuickSubject(s)} className="flex min-h-16 flex-col items-start justify-center rounded-xl border border-white/10 bg-black/10 px-3 py-2 text-left transition hover:border-cyan-300/30 hover:bg-cyan-400/[.06] disabled:cursor-wait disabled:opacity-50"><span className="text-xs font-semibold text-slate-200">{quickBusy===s?"Loading...":s}</span><span className="mt-1 text-[10px] text-slate-500">{questions.filter(q=>q.subject===s).length} প্রশ্ন · Quick 10</span></button>)}</div>
      </section>}

      <nav className="mb-7 flex gap-2 overflow-x-auto pb-2">{nav.map(([id,label,Icon])=><button key={id} onClick={()=>setTab(id)} className={"flex shrink-0 items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold transition "+(tab===id?"border-violet-300/40 bg-violet-500/20 text-white":"border-white/10 bg-white/[.03] text-slate-400 hover:text-white")}><Icon size={15}/>{label}</button>)}</nav>

      {tab==="overview"&&<div className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[{label:"Question Bank",value:questions.length,sub:"Curated practice MCQs",icon:BookOpen},{label:"Subjects",value:subjects.length-1,sub:"Core BCS subjects",icon:GraduationCap},{label:"Exams Completed",value:attempts.length,sub:"Recent saved attempts",icon:Trophy},{label:"Bookmarked",value:bookmarks.length,sub:"Your revision list",icon:Bookmark}].map(x=><div key={x.label} className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><x.icon className="mb-3 text-violet-300" size={19}/><p className="text-2xl font-black">{x.value}</p><p className="mt-1 text-sm font-semibold">{x.label}</p><p className="mt-1 text-xs text-slate-500">{x.sub}</p></div>)}
        </div>
        <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
          <section className="rounded-2xl border border-white/10 bg-white/[.03] p-5"><div className="mb-4 flex items-center gap-2"><Sparkles size={18} className="text-amber-300"/><h2 className="font-bold">Start your preparation</h2></div>
            <label className="mb-2 block text-xs text-slate-400">Subject / বিষয়</label><select value={subject} onChange={e=>setSubject(e.target.value)} className="mb-4 w-full rounded-xl border border-white/10 bg-[#101525] px-3 py-3 text-sm">{subjects.map(x=><option key={x}>{x}</option>)}</select>
            <div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-2 block text-xs text-slate-400">Question count</label><select value={questionCount} onChange={e=>setQuestionCount(Number(e.target.value))} className="w-full rounded-xl border border-white/10 bg-[#101525] px-3 py-3 text-sm">{[10,20,25,50,100].map(n=><option key={n} value={n}>{n} Questions</option>)}</select></div><div><label className="mb-2 block text-xs text-slate-400">Exam duration</label><select value={duration} onChange={e=>setDuration(Number(e.target.value))} className="w-full rounded-xl border border-white/10 bg-[#101525] px-3 py-3 text-sm">{[10,20,30,60,120].map(n=><option key={n} value={n}>{n} Minutes</option>)}</select></div></div>
            <div className="mt-4"><label className="mb-2 block text-xs text-slate-400">Negative mark per wrong answer</label><select value={negative} onChange={e=>setNegative(Number(e.target.value))} className="w-full rounded-xl border border-white/10 bg-[#101525] px-3 py-3 text-sm"><option value={0}>0.00 (No negative)</option><option value={0.25}>0.25</option><option value={0.5}>0.50</option><option value={1}>1.00</option></select></div>
            <div className="mt-5 grid gap-2 sm:grid-cols-3"><button onClick={()=>startExam("practice")} className="rounded-xl bg-violet-500 px-3 py-3 text-xs font-bold hover:bg-violet-400">Practice Mode</button><button onClick={()=>startExam("timed")} className="rounded-xl border border-cyan-300/30 bg-cyan-400/10 px-3 py-3 text-xs font-bold text-cyan-100 hover:bg-cyan-400/20">Timed Exam</button><button onClick={()=>startExam("full")} className="rounded-xl border border-amber-300/30 bg-amber-400/10 px-3 py-3 text-xs font-bold text-amber-100 hover:bg-amber-400/20">Full Model Test</button></div>
          </section>
          <section className="rounded-2xl border border-white/10 bg-white/[.03] p-5"><h2 className="mb-4 font-bold">Exam rules & scoring</h2><div className="space-y-3 text-sm text-slate-400"><p className="flex gap-2"><CheckCircle2 size={16} className="shrink-0 text-emerald-300"/> Correct answer: +1 mark</p><p className="flex gap-2"><XCircle size={16} className="shrink-0 text-rose-300"/> Wrong answer: selected negative mark</p><p className="flex gap-2"><MinusCircle size={16} className="shrink-0 text-slate-500"/> Unanswered: 0 mark</p><p className="flex gap-2"><Clock3 size={16} className="shrink-0 text-cyan-300"/> Timer auto-submits the exam at zero</p><p className="flex gap-2"><Bookmark size={16} className="shrink-0 text-amber-300"/> Bookmark difficult questions for revision</p></div><button onClick={()=>setTab("pdf")} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-3 text-xs font-semibold hover:bg-white/5"><FileText size={15}/> Browse Job Solution PDFs</button></section>
        </div>
        <section className="rounded-2xl border border-white/10 bg-white/[.03] p-5"><h2 className="mb-4 font-bold">Recent exam performance</h2>{attempts.length===0?<p className="text-sm text-slate-500">এখনো কোনো পরীক্ষা দেননি। প্রথম মডেল টেস্ট শুরু করুন।</p>:<div className="space-y-3">{attempts.slice(0,5).map(a=><div key={a.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-3 last:border-0"><div><p className="text-sm font-semibold">{a.exam_title}</p><p className="mt-1 text-xs text-slate-500">{new Date(a.completed_at).toLocaleString()}</p></div><div className="text-right"><p className="font-bold text-cyan-200">{Number(a.final_score).toFixed(2)} / {a.total_questions}</p><p className="text-[11px] text-slate-500">{a.correct_count} correct · {a.wrong_count} wrong</p></div></div>)}</div>}</section>
      </div>}

      {(tab==="practice"||tab==="exam")&&<section ref={practiceSectionRef} className="scroll-mt-24 rounded-2xl border border-white/10 bg-white/[.03] p-4 sm:p-6">
        <div className="relative z-20 mb-6 rounded-2xl border border-cyan-300/25 bg-gradient-to-br from-[#142036] to-[#101827] p-4 shadow-[0_16px_50px_rgba(0,0,0,.28)] sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-cyan-200"><Sparkles size={14}/> Smart Question Search</p><p className="mt-1 text-xs text-slate-400">প্রশ্ন, বিষয় অথবা টপিক লিখুন—টাইপ করার সঙ্গে সঙ্গে ফলাফল আসবে।</p></div><span className="rounded-full border border-emerald-300/20 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-200">LIVE SEARCH</span></div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cyan-200" size={19}/>
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="যেমন: বাংলা ব্যাকরণ, মুক্তিযুদ্ধ, গণিত..." aria-label="Search questions, subjects and topics" autoComplete="off" className="h-14 w-full rounded-xl border border-cyan-200/20 bg-[#080f1d] pl-12 pr-12 text-sm text-white shadow-inner outline-none placeholder:text-slate-500 focus:border-cyan-300/60 focus:ring-2 focus:ring-cyan-300/15"/>
            {searchLoading?<LoaderCircle className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-cyan-200" size={18}/>:search?<button type="button" onClick={()=>{setSearch("");setSearchResults([]);}} aria-label="Clear search" className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"><XCircle size={17}/></button>:null}
          </div>
          {search.trim()&&<div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-[#080f1d] shadow-2xl">
            {searchLoading?<div className="flex items-center gap-2 p-4 text-xs text-slate-400"><LoaderCircle size={15} className="animate-spin"/> প্রশ্ন খোঁজা হচ্ছে...</div>:searchResults.length===0?<p className="p-4 text-xs text-slate-400">কোনো প্রশ্ন পাওয়া যায়নি। অন্য শব্দ দিয়ে খুঁজুন।</p>:<div><div className="flex items-center justify-between border-b border-white/10 px-4 py-2"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Search results</span><span className="text-[10px] text-cyan-200">{searchResults.length}টি পাওয়া গেছে</span></div>{searchResults.map((item,i)=><button type="button" key={item.id} onClick={()=>{setExamQuestions([item]);setAnswers({});setCurrent(0);setMode("practice");setRemaining(0);setStartedAt(Date.now());setSubmitted(false);setResultSummary(null);setResultDetails({});setSubject(item.subject);setEventTitleOverride("");setSearch("");setSearchResults([]);setTab("practice");}} className="flex w-full items-start gap-3 border-b border-white/5 px-4 py-3 text-left last:border-0 hover:bg-cyan-300/[.07] focus:bg-cyan-300/[.07] focus:outline-none"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-cyan-300/10 text-[11px] font-bold text-cyan-200">{i+1}</span><span className="min-w-0 flex-1"><span className="block text-xs font-semibold leading-5 text-slate-100">{item.question}</span><span className="mt-1 block text-[10px] text-slate-500">{item.subject} · {item.topic||"সাধারণ"}</span></span><ChevronRight size={15} className="mt-1 shrink-0 text-slate-500"/></button>)}</div>}
          </div>}
        </div>
        {!examQuestions.length?<div className="py-12 text-center"><ListChecks className="mx-auto mb-3 text-violet-300" size={30}/><h2 className="font-bold">কোনো পরীক্ষা চালু নেই</h2><button onClick={()=>setTab("overview")} className="mt-4 rounded-xl bg-violet-500 px-5 py-3 text-sm">Start an exam</button></div>:<>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs text-violet-300">{mode.toUpperCase()} MODE</p><h2 className="mt-1 font-bold">{subject==="All"?"BCS Master Test":subject}</h2></div><div className="flex items-center gap-3"><span className="text-xs text-slate-400">{current+1} / {examQuestions.length}</span>{mode!=="practice"&&<span className={"flex items-center gap-2 rounded-xl px-3 py-2 font-mono text-sm "+(remaining<60?"bg-rose-500/15 text-rose-200":"bg-cyan-400/10 text-cyan-100")}><Timer size={15}/>{formatTime(remaining)}</span>}</div></div>
          <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400" style={{width:((current+1)/examQuestions.length*100)+"%"}}/></div>
          {!submitted?<><div className="mb-5 flex items-center justify-between gap-3"><span className="rounded-full bg-violet-400/10 px-3 py-1 text-xs text-violet-200">{activeQuestion?.subject}</span>{activeQuestion&&<button onClick={()=>void toggleBookmark(activeQuestion.id)} className={"rounded-lg border p-2 "+(bookmarks.includes(activeQuestion.id)?"border-amber-300/40 text-amber-200":"border-white/10 text-slate-400")} aria-label="Bookmark question"><Bookmark size={16} fill={bookmarks.includes(activeQuestion.id)?"currentColor":"none"}/></button>}</div>
            <h3 className="mb-6 text-lg font-bold leading-8 sm:text-xl">{activeQuestion?.question}</h3>
            <div className="grid gap-3">{activeQuestion?.options.map((option,i)=><button key={i} onClick={()=>setAnswers(old=>({...old,[activeQuestion.id]:i}))} className={"flex items-center gap-3 rounded-xl border p-4 text-left text-sm transition "+(answers[activeQuestion.id]===i?"border-violet-300/50 bg-violet-500/15 text-white":"border-white/10 bg-black/10 text-slate-300 hover:border-white/20 hover:bg-white/5")}><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 text-xs font-bold">{String.fromCharCode(65+i)}</span>{option}</button>)}</div>
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3"><button disabled={current===0} onClick={()=>setCurrent(x=>Math.max(0,x-1))} className="rounded-xl border border-white/10 px-4 py-3 text-xs disabled:opacity-30"><ChevronLeft size={15} className="mr-1 inline"/> Previous</button><button onClick={()=>setCurrent(x=>Math.min(examQuestions.length-1,x+1))} className="rounded-xl border border-white/10 px-4 py-3 text-xs">Next <ChevronRight size={15} className="ml-1 inline"/></button><button disabled={saving} onClick={()=>void submitExam()} className="rounded-xl bg-emerald-500 px-5 py-3 text-xs font-bold text-white disabled:opacity-50">{saving?"Saving...":"Submit exam"}</button></div>
            <div className="mt-6 flex flex-wrap gap-2 border-t border-white/10 pt-5">{examQuestions.map((q,i)=><button key={q.id} onClick={()=>setCurrent(i)} className={"grid h-8 w-8 place-items-center rounded-lg text-[11px] "+(current===i?"bg-violet-500 text-white":answers[q.id]!==undefined?"bg-emerald-400/20 text-emerald-200":"bg-white/5 text-slate-500")}>{i+1}</button>)}</div>
          </>:<><div className="grid gap-3 sm:grid-cols-4">{[{label:"Final score",value:finalScore.toFixed(2),color:"text-cyan-200"},{label:"Correct",value:correct,color:"text-emerald-200"},{label:"Wrong",value:wrong,color:"text-rose-200"},{label:"Skipped",value:skipped,color:"text-slate-300"}].map(x=><div key={x.label} className="rounded-xl border border-white/10 bg-black/10 p-4"><p className="text-xs text-slate-500">{x.label}</p><p className={"mt-2 text-2xl font-black "+x.color}>{x.value}</p></div>)}</div><div className="mt-5 flex flex-wrap gap-3"><button onClick={()=>{setExamQuestions([]);setSubmitted(false);setTab("overview");}} className="rounded-xl bg-violet-500 px-5 py-3 text-sm font-bold">Back to dashboard</button><button onClick={()=>window.print()} className="rounded-xl border border-white/10 px-5 py-3 text-sm"><Download size={15} className="mr-2 inline"/> Print result / Save PDF</button></div><div className="mt-6 space-y-4">{examQuestions.map((q,i)=><article key={q.id} className="rounded-xl border border-white/10 p-4"><p className="text-sm font-semibold">{i+1}. {q.question}</p><p className="mt-2 text-xs text-slate-400">Your answer: {answers[q.id]===undefined?"Not answered":q.options[answers[q.id]]}</p><p className="mt-1 text-xs text-emerald-200">Correct answer: {resultDetails[q.id]?.options[resultDetails[q.id]?.answer_index]}</p><p className="mt-2 text-xs leading-5 text-slate-500">{resultDetails[q.id]?.explanation}</p></article>)}</div></>}
        </>}
      </section>}


      {tab==="admit"&&<AdmitCards/>}

      {tab==="events"&&<section className="space-y-5">
        <div><h2 className="text-xl font-bold">Live & Upcoming Exams</h2><p className="mt-1 text-sm text-slate-500">নির্ধারিত সময় অনুযায়ী পরীক্ষায় রেজিস্ট্রেশন ও অংশগ্রহণ করুন</p></div>
        {liveExams.length===0?<div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-sm text-slate-500">এখনো কোনো লাইভ বা আসন্ন পরীক্ষা প্রকাশিত হয়নি।</div>:<div className="grid gap-4 lg:grid-cols-2">{liveExams.map(exam=>{const now=Date.now(),start=new Date(exam.starts_at).getTime(),end=new Date(exam.ends_at).getTime(),isLive=now>=start&&now<end,isOver=now>=end;return <article key={exam.id} className="rounded-2xl border border-white/10 bg-white/[.035] p-5"><div className="flex items-center justify-between gap-3"><span className="rounded-full bg-violet-400/10 px-3 py-1 text-xs text-violet-200">{exam.exam_category}</span><span className={"rounded-full px-3 py-1 text-xs font-bold "+(isLive?"bg-emerald-400/15 text-emerald-200":isOver?"bg-slate-500/15 text-slate-400":"bg-amber-400/15 text-amber-200")}>{isLive?"LIVE NOW":isOver?"COMPLETED":"UPCOMING"}</span></div><h3 className="mt-4 text-lg font-bold">{exam.title}</h3><p className="mt-2 text-sm text-slate-400">{exam.description||"প্রস্তুতিমূলক অনলাইন পরীক্ষা"}</p><div className="mt-4 grid grid-cols-2 gap-3 text-xs text-slate-400"><p>শুরু: {new Date(exam.starts_at).toLocaleString("bn-BD")}</p><p>শেষ: {new Date(exam.ends_at).toLocaleString("bn-BD")}</p><p>{exam.question_ids.length} টি প্রশ্ন</p><p>{exam.duration_minutes} মিনিট · ভুলে -{exam.negative_mark}</p></div><div className="mt-5 flex flex-wrap gap-2">{isLive?<button onClick={()=>void joinScheduledExam(exam)} className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold">Join Live Exam</button>:!isOver?<button onClick={()=>void registerForExam(exam)} disabled={registrations.includes(exam.id)} className="rounded-xl border border-cyan-300/30 bg-cyan-400/10 px-4 py-2.5 text-xs font-bold text-cyan-100 disabled:opacity-60">{registrations.includes(exam.id)?"Registered ✓":"Register Now"}</button>:<span className="rounded-xl bg-white/5 px-4 py-2.5 text-xs text-slate-500">পরীক্ষা শেষ</span>}</div></article>})}</div>}
      </section>}

      {tab==="leaderboard"&&<section className="rounded-2xl border border-white/10 bg-white/[.03] p-5"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-xl font-bold">Global Leaderboard</h2><p className="mt-1 text-sm text-slate-500">সকল শিক্ষার্থীর সংরক্ষিত পরীক্ষার মোট স্কোর অনুযায়ী র‍্যাংকিং</p></div><Trophy className="text-amber-300" size={24}/></div>{leaders.length===0?<p className="py-8 text-center text-sm text-slate-500">লিডারবোর্ডে এখনো কোনো ফলাফল নেই। প্রথম পরীক্ষা দিন!</p>:<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs text-slate-500"><tr><th className="p-3">Rank</th><th className="p-3">শিক্ষার্থী</th><th className="p-3">পরীক্ষা</th><th className="p-3">মোট স্কোর</th><th className="p-3">সেরা</th></tr></thead><tbody>{leaders.map(item=><tr key={item.rank} className="border-t border-white/5"><td className="p-3 font-bold text-amber-200">#{item.rank}</td><td className="p-3 font-semibold">{item.display_name}</td><td className="p-3 text-slate-400">{item.exams_completed}</td><td className="p-3 text-cyan-200">{Number(item.total_score).toFixed(2)}</td><td className="p-3 text-emerald-200">{Number(item.best_score).toFixed(2)}</td></tr>)}</tbody></table></div>}</section>}

      {tab==="pdf"&&<section><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-bold">Job Solution PDF Library</h2><p className="mt-1 text-sm text-slate-500">BCS, bank, primary, NTRCA and other job preparation materials</p></div><span className="rounded-full bg-white/5 px-3 py-2 text-xs text-slate-400">{resources.length} resources</span></div>{resources.length===0?<div className="rounded-2xl border border-dashed border-white/15 p-12 text-center"><FileText className="mx-auto mb-3 text-slate-500" size={30}/><p className="font-semibold">PDF library is ready</p><p className="mt-2 text-sm text-slate-500">Admin panel থেকে বৈধ PDF লিংক যোগ করলে এখানে দেখা যাবে।</p></div>:<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{resources.map(r=><article key={r.id} className="rounded-2xl border border-white/10 bg-white/[.03] p-5"><div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-rose-400/10 text-rose-200"><FileText size={20}/></div><p className="text-xs font-bold uppercase tracking-wider text-violet-200">{r.category} {r.published_year??""}</p><h3 className="mt-2 font-bold">{r.title}</h3><p className="mt-2 line-clamp-3 text-xs leading-5 text-slate-500">{r.description||r.exam_name||"Job preparation resource"}</p><a href={r.file_url} target="_blank" rel="noreferrer" className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-xs font-semibold hover:bg-white/5"><Download size={15}/> Open / Download PDF</a></article>)}</div>}</section>}

      {tab==="history"&&<section className="rounded-2xl border border-white/10 bg-white/[.03] p-5"><h2 className="mb-5 text-xl font-bold">My Exam History</h2>{attempts.length===0?<p className="text-sm text-slate-500">আপনার পরীক্ষার ফলাফল এখানে সংরক্ষিত হবে।</p>:<div className="space-y-3">{attempts.map(a=><div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-4"><div><p className="font-semibold">{a.exam_title}</p><p className="mt-1 text-xs text-slate-500">{new Date(a.completed_at).toLocaleString()}</p><p className="mt-1 text-xs text-slate-500">{a.correct_count} correct · {a.wrong_count} wrong · {a.skipped_count} skipped</p></div><p className="text-xl font-black text-cyan-200">{Number(a.final_score).toFixed(2)}<span className="text-xs text-slate-500"> / {a.total_questions}</span></p></div>)}</div>}</section>}

      {tab==="admin"&&<section id="admin" className="space-y-5">{role!=="admin"?<div className="rounded-2xl border border-amber-300/20 bg-amber-400/5 p-7 text-center"><LockKeyhole className="mx-auto mb-3 text-amber-200" size={30}/><h2 className="text-lg font-bold">Admin access required</h2><p className="mx-auto mt-2 max-w-lg text-sm text-slate-400">এই প্যানেলটি ডাটাবেস-নির্ধারিত admin role দিয়ে সুরক্ষিত। সাধারণ student account দিয়ে প্রশ্ন বা রিসোর্স প্রকাশ করা যাবে না।</p></div>:<>
        <div><h2 className="text-xl font-bold">Master Admin Panel</h2><p className="mt-1 text-sm text-slate-500">Question bank ও PDF resources পরিচালনা করুন</p></div>
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="space-y-4 rounded-2xl border border-emerald-300/15 bg-gradient-to-br from-emerald-400/[.07] to-cyan-400/[.03] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-bold">Create Exam · দুই ধাপের Exam Studio</h3><p className="mt-1 text-xs text-slate-400">প্রথমে পরীক্ষার নিয়ম ও সময় দিন, পরের ধাপে নির্দিষ্ট সংখ্যক প্রশ্ন তৈরি করুন।</p></div><div className="flex items-center gap-2 text-[11px]"><span className={"rounded-full px-3 py-1.5 "+(examWizardStep===1?"bg-emerald-400 text-slate-950":"bg-white/10 text-slate-400")}>01 · Exam Setup</span><span className={"rounded-full px-3 py-1.5 "+(examWizardStep===2?"bg-cyan-300 text-slate-950":"bg-white/10 text-slate-400")}>02 · Add Questions</span></div></div>
            {examWizardStep===1?<form onSubmit={e=>{e.preventDefault();beginExamQuestionBuilder();}} className="space-y-3">
              <label className="block text-xs text-slate-400">পরীক্ষার নাম<input required value={eventTitle} onChange={e=>setEventTitle(e.target.value)} placeholder="যেমন: BCS Preliminary Model Test – 01" className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label>
              <label className="block text-xs text-slate-400">পরীক্ষার বিবরণ<textarea value={eventDescription} onChange={e=>setEventDescription(e.target.value)} placeholder="পরীক্ষার সংক্ষিপ্ত বিবরণ ও নির্দেশনা" className="mt-1 min-h-20 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-slate-400">পরীক্ষার ক্যাটাগরি<select value={eventCategory} onChange={e=>setEventCategory(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white">{["BCS","Bank","Primary","NTRCA","Ministry","Other"].map(x=><option key={x}>{x}</option>)}</select></label>
                <label className="text-xs text-slate-400">মোট প্রশ্ন<select value={eventQuestionCount} onChange={e=>setEventQuestionCount(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white">{[5,10,20,25,50,100].map(n=><option key={n} value={n}>{n}টি প্রশ্ন</option>)}</select></label>
                <label className="text-xs text-slate-400">শুরুর সময়<input required type="datetime-local" value={eventStarts} onChange={e=>setEventStarts(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label>
                <label className="text-xs text-slate-400">শেষ সময়<input required type="datetime-local" value={eventEnds} onChange={e=>setEventEnds(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label>
                <label className="text-xs text-slate-400">পরীক্ষার সময় (মিনিট)<input required type="number" min="1" max="300" value={eventDuration} onChange={e=>setEventDuration(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label>
                <label className="text-xs text-slate-400">প্রতি ভুল উত্তরে নেগেটিভ মার্ক<select value={eventNegative} onChange={e=>setEventNegative(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"><option value={0}>0.00</option><option value={0.25}>0.25</option><option value={0.5}>0.50</option><option value={1}>1.00</option></select></label>
              </div>
              <div className="rounded-xl border border-cyan-300/15 bg-cyan-400/[.04] p-3 text-xs leading-5 text-slate-400">পরবর্তী ধাপে ঠিক {eventQuestionCount}টি আলাদা প্রশ্নের ফর্ম তৈরি হবে। প্রতিটি প্রশ্নে বিষয়, চারটি অপশন, সঠিক উত্তর ও ব্যাখ্যা যোগ করতে পারবেন।</div>
              <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 p-3.5 text-sm font-bold text-slate-950">Next: Add {eventQuestionCount} Questions <ChevronRight size={17}/></button>
            </form>:<div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-300/15 bg-cyan-400/[.04] p-4"><div><p className="font-bold text-cyan-100">{eventTitle}</p><p className="mt-1 text-xs text-slate-400">{eventQuestionCount} questions · {eventDuration} minutes · Negative {eventNegative}</p></div><button type="button" onClick={()=>setExamWizardStep(1)} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5">← Edit exam setup</button></div>
              <div className="flex items-center justify-between"><div><h4 className="font-bold">Question Builder</h4><p className="mt-1 text-xs text-slate-500">প্রতিটি প্রশ্নের ফর্ম পূরণ করুন · মোট {examDraftQuestions.length}টি</p></div><span className="rounded-full bg-violet-400/10 px-3 py-1.5 text-xs font-bold text-violet-200">{examDraftQuestions.filter(q=>q.question.trim()&&q.options.every(o=>o.trim())).length}/{eventQuestionCount} ready</span></div>
              <div className="max-h-[68vh] space-y-4 overflow-y-auto pr-1">{examDraftQuestions.map((q,i)=><article key={i} className="rounded-2xl border border-white/10 bg-[#0b1120]/80 p-4 sm:p-5">
                <div className="mb-4 flex items-center justify-between"><h5 className="font-bold text-cyan-100">Question {String(i+1).padStart(2,"0")}</h5><span className="text-[10px] text-slate-500">MCQ · {i+1} of {eventQuestionCount}</span></div>
                <div className="grid gap-3 sm:grid-cols-3"><label className="text-xs text-slate-400">বিষয়<select value={q.subject} onChange={e=>updateExamDraftQuestion(i,{subject:e.target.value})} className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white">{subjects.filter(x=>x!=="All").map(x=><option key={x}>{x}</option>)}</select></label><label className="text-xs text-slate-400">অধ্যায় / টপিক<input value={q.topic} onChange={e=>updateExamDraftQuestion(i,{topic:e.target.value})} placeholder="টপিকের নাম" className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label><label className="text-xs text-slate-400">কঠিনতার মান<select value={q.difficulty} onChange={e=>updateExamDraftQuestion(i,{difficulty:e.target.value as ExamDraftQuestion["difficulty"]})} className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"><option value="easy">সহজ</option><option value="medium">মাঝারি</option><option value="hard">কঠিন</option></select></label></div>
                <label className="mt-3 block text-xs font-semibold text-slate-300">প্রশ্ন<textarea value={q.question} onChange={e=>updateExamDraftQuestion(i,{question:e.target.value})} placeholder={"প্রশ্ন "+(i+1)+" লিখুন..."} className="mt-1 min-h-20 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm leading-6 text-white"/></label>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">{q.options.map((option,j)=><label key={j} className={"flex items-center gap-2 rounded-xl border p-3 "+(q.answer_index===j?"border-emerald-300/30 bg-emerald-400/[.06]":"border-white/10 bg-[#101525]")}><input type="radio" name={"exam-question-"+i} checked={q.answer_index===j} onChange={()=>updateExamDraftQuestion(i,{answer_index:j})} className="h-4 w-4 accent-emerald-400"/><span className="text-[10px] font-bold text-slate-500">{String.fromCharCode(65+j)}</span><input value={option} onChange={e=>updateExamDraftQuestion(i,{options:q.options.map((v,k)=>k===j?e.target.value:v)})} placeholder={"Option "+String.fromCharCode(65+j)} className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none"/></label>)}</div>
                <label className="mt-3 block text-xs text-slate-400">ব্যাখ্যা / সমাধান<textarea value={q.explanation} onChange={e=>updateExamDraftQuestion(i,{explanation:e.target.value})} placeholder="সঠিক উত্তর কেন সঠিক—লিখুন..." className="mt-1 min-h-16 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label>
              </article>)}</div>
              <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-white/10 bg-[#0b1120]/95 py-3 backdrop-blur"><button type="button" onClick={()=>setExamWizardStep(1)} className="rounded-xl border border-white/15 px-4 py-3 text-sm text-slate-300">Back</button><button type="button" disabled={examPublishing} onClick={()=>void publishScheduledExam()} className="flex-1 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-3 text-sm font-bold text-slate-950 disabled:opacity-50">{examPublishing?"প্রশ্ন ও পরীক্ষা প্রকাশ হচ্ছে...":"Publish Exam · "+eventQuestionCount+" Questions"}</button></div>
            </div>}
          </section>

          <section className="space-y-4 rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-500/[.08] to-cyan-400/[.03] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-bold">Question Studio</h3><p className="mt-1 text-xs text-slate-400">একটি করে প্রশ্ন তৈরি অথবা একসঙ্গে অনেক প্রশ্ন Import করুন</p></div><span className="rounded-full border border-violet-300/20 bg-violet-400/10 px-3 py-1 text-[11px] text-violet-200">ADMIN BUILDER</span></div>
            <div className="flex rounded-xl border border-white/10 bg-black/20 p-1"><button type="button" onClick={()=>setQuestionBuilderMode("single")} className={"flex-1 rounded-lg px-3 py-2.5 text-xs font-bold "+(questionBuilderMode==="single"?"bg-violet-500 text-white":"text-slate-400")}>একটি প্রশ্ন তৈরি</button><button type="button" onClick={()=>setQuestionBuilderMode("bulk")} className={"flex-1 rounded-lg px-3 py-2.5 text-xs font-bold "+(questionBuilderMode==="bulk"?"bg-violet-500 text-white":"text-slate-400")}>Bulk Import</button></div>
            {questionBuilderMode==="single"?<form onSubmit={e=>{e.preventDefault();void addQuestion();}} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3"><label className="text-xs text-slate-400">বিষয়<select required value={adminSubject} onChange={e=>setAdminSubject(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white">{subjects.filter(x=>x!=="All").map(x=><option key={x}>{x}</option>)}</select></label><label className="text-xs text-slate-400">অধ্যায় / টপিক<input value={adminTopic} onChange={e=>setAdminTopic(e.target.value)} placeholder="যেমন: ভাষা ও ব্যাকরণ" className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label><label className="text-xs text-slate-400">কঠিনতার মান<select value={adminDifficulty} onChange={e=>setAdminDifficulty(e.target.value as any)} className="mt-1 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"><option value="easy">সহজ</option><option value="medium">মাঝারি</option><option value="hard">কঠিন</option></select></label></div>
              <label className="block text-xs font-semibold text-slate-300">প্রশ্ন<textarea required value={adminQuestion} onChange={e=>setAdminQuestion(e.target.value)} placeholder="এখানে সম্পূর্ণ প্রশ্ন লিখুন..." className="mt-2 min-h-28 w-full rounded-xl border border-white/10 bg-[#101525] p-4 text-sm leading-6 text-white"/></label>
              <div className="space-y-2"><div className="flex items-center justify-between"><p className="text-xs font-semibold text-slate-300">চারটি অপশন</p><p className="text-[11px] text-slate-500">সঠিক উত্তরের পাশে টিক দিন</p></div>{adminOptions.map((x,i)=><label key={i} className={"flex items-center gap-3 rounded-xl border p-3 "+(adminAnswer===i?"border-emerald-300/30 bg-emerald-400/[.07]":"border-white/10 bg-[#101525]")}><input type="radio" name="correct-answer" checked={adminAnswer===i} onChange={()=>setAdminAnswer(i)} className="h-4 w-4 accent-emerald-400"/><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/5 text-xs font-bold">{String.fromCharCode(65+i)}</span><input required value={x} onChange={e=>setAdminOptions(old=>old.map((v,j)=>j===i?e.target.value:v))} placeholder={"অপশন "+String.fromCharCode(65+i)} className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none"/></label>)}</div>
              <label className="block text-xs font-semibold text-slate-300">ব্যাখ্যা / সমাধান<textarea value={adminExplanation} onChange={e=>setAdminExplanation(e.target.value)} placeholder="সঠিক উত্তর কেন সঠিক—লিখুন..." className="mt-2 min-h-20 w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm text-white"/></label>
              <button className="w-full rounded-xl bg-gradient-to-r from-violet-500 to-indigo-500 p-3.5 text-sm font-bold text-white">প্রশ্ন প্রকাশ করুন</button>
            </form>:<div className="space-y-4">
              <div className="rounded-xl border border-cyan-300/15 bg-cyan-400/[.04] p-4"><p className="text-sm font-bold text-cyan-100">Import format</p><p className="mt-1 text-xs leading-5 text-slate-400">প্রতি লাইনে একটি প্রশ্ন দিন। | দিয়ে কলাম আলাদা করুন: বিষয় | টপিক | প্রশ্ন | অপশন A | অপশন B | অপশন C | অপশন D | সঠিক উত্তর (A/B/C/D) | ব্যাখ্যা | difficulty। অথবা JSON array পেস্ট করুন।</p></div>
              <textarea value={bulkText} onChange={e=>{setBulkText(e.target.value);setBulkPreview([]);}} placeholder="Excel/Google Sheets থেকে কপি করা | দিয়ে আলাদা প্রশ্ন পেস্ট করুন অথবা JSON array দিন..." className="min-h-48 w-full rounded-xl border border-white/10 bg-[#101525] p-4 font-mono text-xs leading-6 text-white"/>
              <div className="flex flex-wrap gap-2"><button type="button" onClick={prepareBulkPreview} className="flex-1 rounded-xl border border-cyan-300/30 bg-cyan-400/10 p-3 text-sm font-bold text-cyan-100">প্রিভিউ ও যাচাই করুন</button><button type="button" onClick={()=>{setBulkText("");setBulkPreview([]);}} className="rounded-xl border border-white/10 px-4 py-3 text-xs text-slate-400">Clear</button></div>
              {bulkPreview.length>0&&<div className="space-y-3 rounded-xl border border-emerald-300/20 bg-emerald-400/[.04] p-4"><div className="flex items-center justify-between"><p className="text-sm font-bold text-emerald-200">{bulkPreview.length}টি প্রশ্ন যাচাই সম্পন্ন</p><span className="text-[11px] text-slate-400">প্রথম ২০টি Preview</span></div><div className="max-h-72 space-y-3 overflow-y-auto">{bulkPreview.slice(0,20).map((q,i)=><article key={i} className="rounded-lg border border-white/10 bg-black/20 p-3"><p className="text-[11px] text-violet-200">{i+1}. {q.subject} · {q.topic}</p><p className="mt-1 text-sm font-semibold">{q.question}</p><div className="mt-2 grid gap-1 sm:grid-cols-2">{q.options.map((o,j)=><p key={j} className={"text-xs "+(j===q.answer_index?"text-emerald-200":"text-slate-400")}>{String.fromCharCode(65+j)}. {o}{j===q.answer_index?" ✓":""}</p>)}</div></article>)}</div>{bulkPreview.length>20&&<p className="text-xs text-slate-500">প্রথম ২০টি দেখানো হচ্ছে; মোট {bulkPreview.length}টি Import হবে।</p>}<button type="button" disabled={bulkBusy} onClick={()=>void publishBulkQuestions()} className="w-full rounded-xl bg-emerald-500 p-3.5 text-sm font-bold text-white disabled:opacity-50">{bulkBusy?"প্রশ্ন প্রকাশ হচ্ছে...":bulkPreview.length+"টি প্রশ্ন প্রকাশ করুন"}</button></div>}
            </div>}
          </section>
          <form onSubmit={e=>{e.preventDefault();void addResource();}} className="space-y-3 rounded-2xl border border-white/10 bg-white/[.03] p-5"><h3 className="font-bold">Add PDF / Job Solution</h3><input value={adminTitle} onChange={e=>setAdminTitle(e.target.value)} placeholder="PDF title" className="w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm"/><select value={adminCategory} onChange={e=>setAdminCategory(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm">{["BCS","Bank","Primary","NTRCA","Ministry","Other"].map(x=><option key={x}>{x}</option>)}</select><input type="url" value={adminUrl} onChange={e=>setAdminUrl(e.target.value)} placeholder="Public PDF URL (https://...)" className="w-full rounded-xl border border-white/10 bg-[#101525] p-3 text-sm"/><p className="text-xs leading-5 text-slate-500">নিরাপত্তার জন্য এখানে সরাসরি ফাইল আপলোড নয়; অনুমোদিত public PDF URL যুক্ত করুন। পরে Supabase Storage সংযোগ করে native upload যোগ করা যাবে।</p><button className="w-full rounded-xl border border-cyan-300/30 bg-cyan-400/10 p-3 text-sm font-bold text-cyan-100">Publish resource</button></form>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[.03] p-5"><h3 className="mb-3 font-bold">Content overview</h3><p className="text-sm text-slate-400">{questions.length} published questions · {resources.length} published resources</p></div>
      </>}</section>}
      <footer className="mt-10 border-t border-white/5 pt-5 text-center text-[11px] text-slate-600">StudyTube Job Prep Master Edition · Practice questions are for preparation; verify official exam notices and answer keys.</footer>
    </div>
  </main>;
}
