"use client";

import Link from "next/link";
import { StudioNavbar } from "@/components/studio-navbar";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, Clapperboard, CircleAlert, Download, ExternalLink, LoaderCircle, Play, RefreshCw, Send, Sparkles } from "lucide-react";
import { captionTemplates, type CaptionTemplateId } from "@/lib/caption-templates";
import { supabase } from "@/lib/supabase";

type Project = {
  id: string;
  title: string;
  product_id: string | null;
  status: string;
  source_format: string | null;
  source_bytes: number | null;
  output_format: string | null;
  output_bytes: number | null;
  created_at: string;
  last_error: string | null;
  template_key: string;
  render_color: string;
  render_text_color: string;
  render_panel_color: string;
  render_panel_enabled: boolean;
  render_panel_opacity: number;
};

type ProjectCaption = {
  id?: string;
  project_id: string;
  language: "en" | "ta";
  caption: string;
  hashtags: string[];
  generated_by: "user" | "gemini";
  caption_template: CaptionTemplateId;
};

const templates = [
  { id: "elegant", name: "Elegant", note: "Full bleed with a refined footer" },
  { id: "luxury", name: "Luxury", note: "Centered brand and spacious details" },
  { id: "modern", name: "Modern", note: "Inset panel with a bold color rail" },
] as const;
const palette = ["#7654d6", "#b94f70", "#147d78", "#c47b25", "#1e5caa", "#252525"];

function TemplatePreview({ template, accentColor, textColor, panelColor, panelEnabled, panelOpacity }: { template: string; accentColor: string; textColor: string; panelColor: string; panelEnabled: boolean; panelOpacity: number }) {
  const overlayColor = `${panelColor}${Math.round(panelOpacity * 2.55).toString(16).padStart(2, "0")}`;
  const panelStyle = { backgroundColor: panelEnabled ? overlayColor : "transparent", color: textColor };
  const textStyle = { color: textColor };
  return (
    <div className="relative mx-auto aspect-[9/16] w-full max-w-32 overflow-hidden rounded-lg bg-[radial-gradient(ellipse_at_28%_24%,rgba(244,211,185,.85),transparent_26%),radial-gradient(ellipse_at_70%_38%,rgba(92,143,171,.8),transparent_38%),linear-gradient(155deg,#8eb5c5_0%,#31546c_49%,#172631_100%)] shadow-inner">
      <div className="absolute inset-0 bg-gradient-to-b from-black/5 via-transparent to-black/25" />
      <span className="absolute right-1.5 top-[39%] rounded-full bg-black/45 px-1.5 py-0.5 text-[6px] font-medium tracking-wide text-white">SAMPLE</span>
      <span title="Uploaded logo appears here" aria-label="Sample position for your uploaded logo" className={`absolute top-2 z-10 flex size-[18px] items-center justify-center rounded-full border border-white/90 bg-white/90 text-[5px] font-bold tracking-tight text-[#31313b] shadow ${template === "luxury" ? "left-2" : "right-2"}`}>LOGO</span>
      {template === "luxury" ? (
        <>
          <div className="absolute inset-x-2 top-5 text-center" style={textStyle}><span className="mx-auto block h-px w-8" style={{ backgroundColor: accentColor }} /><p className="mx-auto mt-1 w-fit rounded-sm px-1.5 py-0.5 text-[7px] font-medium tracking-[.08em]" style={panelStyle}>Sahana Textile</p><span className="mx-auto mt-1 block h-px w-8" style={{ backgroundColor: accentColor }} /></div>
          <div className="absolute inset-x-2 top-[43%] rounded-sm border px-2 py-2 text-center" style={{ ...panelStyle, borderColor: `${textColor}55` }}><p className="font-serif text-[12px] leading-tight">Silk Saree</p><p className="mt-1 text-[8px]" style={{ color: accentColor }}>LKR 2,500.00</p></div>
          <div className="absolute inset-x-2 bottom-2 border-t pt-1.5 text-center text-[6px] leading-3" style={{ ...textStyle, borderColor: `${textColor}88` }}><p>+94 77 123 4567</p><p>sahanatextile.com</p></div>
        </>
      ) : template === "modern" ? (
        <>
          <div className="absolute left-2 top-7 rounded-sm px-2 py-1 text-[7px] font-semibold shadow" style={panelStyle}>Sahana Textile</div>
          <div className="absolute bottom-2 left-2 right-2 rounded-md py-2 pl-3 pr-2 shadow-lg" style={panelStyle}><span className="absolute bottom-0 left-0 top-0 w-1 rounded-l-md" style={{ backgroundColor: accentColor }} /><p className="text-[12px] font-semibold leading-tight">Silk Saree</p><div className="mt-1 flex items-center justify-between gap-1"><p className="text-[8px] font-medium" style={{ color: accentColor }}>LKR 2,500</p><p className="text-[5px] opacity-75">+94 77 123 4567</p></div><p className="mt-1 text-[6px] opacity-70">sahanatextile.com</p></div>
        </>
      ) : (
        <>
          <div className="absolute left-2 right-6 top-3 rounded-sm px-2 py-1.5 text-[7px] font-medium" style={panelStyle}>Sahana Textile</div>
          <div className="absolute inset-x-0 bottom-0 px-2.5 pb-2.5 pt-10" style={panelStyle}><span className="mb-1 block h-0.5 w-5 rounded" style={{ backgroundColor: accentColor }} /><p className="text-[12px] font-medium leading-tight">Silk Saree</p><p className="mt-1 text-[8px] opacity-85">LKR 2,500.00</p><p className="mt-1.5 text-[6px] opacity-75">+94 77 123 4567</p><p className="text-[6px] opacity-60">sahanatextile.com</p></div>
        </>
      )}
    </div>
  );
}

function ClosingCardPreview({ textColor }: { textColor: string }) {
  return (
    <div className="relative mx-auto flex aspect-[9/16] w-24 shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg bg-black px-2 text-center shadow-inner sm:mx-0">
      <span className="absolute right-1.5 top-1.5 rounded-full bg-white/15 px-1.5 py-0.5 text-[5px] font-medium text-white/80">FINAL 4 SEC</span>
      <span className="mb-3 flex size-6 items-center justify-center rounded-full border border-white/80 bg-white text-[5px] font-bold text-black">LOGO</span>
      <p className="text-[8px] font-semibold leading-tight" style={{ color: textColor }}>Sahana Textile</p>
      <span className="my-2 h-px w-6 bg-white/40" />
      <p className="text-[9px] font-medium leading-tight" style={{ color: textColor }}>Silk Saree</p>
      <p className="mt-1 text-[7px]" style={{ color: textColor }}>LKR 2,500.00</p>
      <p className="mt-2 text-[6px]" style={{ color: textColor }}>+94 77 123 4567</p>
      <p className="mt-1 text-[6px]" style={{ color: textColor }}>sahanatextile.com</p>
    </div>
  );
}

const statusStyles: Record<string, string> = {
  draft: "bg-[#f1eff7] text-[#77758d]",
  queued: "bg-[#fff4dc] text-[#936a1f]",
  processing: "bg-[#e9f2ff] text-[#3e70a9]",
  rendered: "bg-[#eaf5ee] text-[#457c5d]",
  failed: "bg-[#fff0f1] text-[#ac4554]",
  needs_changes: "bg-[#fff4dc] text-[#936a1f]",
  approved: "bg-[#eaf5ee] text-[#457c5d]",
};

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [productNames, setProductNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyProject, setBusyProject] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<{ id: string; title: string; url: string } | null>(null);
  const [configureProject, setConfigureProject] = useState<Project | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState("elegant");
  const [accentColor, setAccentColor] = useState(palette[0]);
  const [textColor, setTextColor] = useState("#ffffff");
  const [panelColor, setPanelColor] = useState("#111820");
  const [panelEnabled, setPanelEnabled] = useState(true);
  const [panelOpacity, setPanelOpacity] = useState(58);
  const [captionsByProject, setCaptionsByProject] = useState<Record<string, ProjectCaption[]>>({});
  const [captionStyles, setCaptionStyles] = useState<Record<string, CaptionTemplateId>>({});
  const [captionBusyProject, setCaptionBusyProject] = useState<string | null>(null);
  const [captionSaveBusyProject, setCaptionSaveBusyProject] = useState<string | null>(null);
  const [xConnected, setXConnected] = useState(false);
  const [xUsername, setXUsername] = useState<string | null>(null);
  const [xPublishBusy, setXPublishBusy] = useState<string | null>(null);
  const [xPostLinks, setXPostLinks] = useState<Record<string, string>>({});

  async function loadXConnection() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const response = await fetch("/api/x/connection", { headers: { Authorization: `Bearer ${session.access_token}` } });
    const result = await response.json() as { error?: string; connected?: boolean; username?: string | null };
    if (response.ok) {
      setXConnected(Boolean(result.connected));
      setXUsername(result.username || null);
    }
  }

  async function loadProjects() {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      setNotice("Please sign in to view your projects.");
      setLoading(false);
      return;
    }
    const { data: business, error: businessError } = await supabase.from("businesses").select("id").eq("owner_user_id", user.id).maybeSingle();
    if (businessError || !business) {
      setNotice(businessError?.message || "Set up your business profile to see projects.");
      setLoading(false);
      return;
    }
    const [{ data: projectData, error: projectError }, { data: productData }] = await Promise.all([
      supabase.from("video_projects").select("id,title,product_id,status,source_format,source_bytes,output_format,output_bytes,created_at,last_error,template_key,render_color,render_text_color,render_panel_color,render_panel_enabled,render_panel_opacity").eq("business_id", business.id).order("created_at", { ascending: false }),
      supabase.from("products").select("id,name").eq("business_id", business.id),
    ]);
    if (projectError) setNotice(`Could not load projects: ${projectError.message}`);
    else {
      const projectIds = (projectData || []).map((project) => project.id);
      const { data: captionData, error: captionError } = projectIds.length
        ? await supabase.from("project_captions").select("id,project_id,language,caption,hashtags,generated_by,caption_template").in("project_id", projectIds)
        : { data: [], error: null };
      if (captionError) setNotice(`Projects loaded, but captions could not be read: ${captionError.message}`);
      const groupedCaptions = (captionData || []).reduce<Record<string, ProjectCaption[]>>((groups, caption) => {
        const record = caption as ProjectCaption;
        groups[record.project_id] = [...(groups[record.project_id] || []), record];
        return groups;
      }, {});
      setCaptionsByProject(groupedCaptions);
      setCaptionStyles(Object.fromEntries(Object.entries(groupedCaptions).map(([projectId, rows]) => [projectId, rows[0]?.caption_template || "product_spotlight"])));
      setProjects(projectData || []);
      setProductNames(Object.fromEntries((productData || []).map((product) => [product.id, product.name])));
      if (!captionError) setNotice("");
    }
    setLoading(false);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProjects();
      void loadXConnection();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function publishToX(project: Project, caption: ProjectCaption) {
    const key = `${project.id}:${caption.language}`;
    setXPublishBusy(key);
    setNotice("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Please sign in again.");
      const text = [caption.caption.trim(), caption.hashtags.join(" ")].filter(Boolean).join("\n\n");
      const response = await fetch("/api/x/publish", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: project.id, language: caption.language, text }),
      });
      const result = await response.json() as { error?: string; url?: string; username?: string; historySaved?: boolean };
      if (!response.ok || !result.url) throw new Error(result.error || "Could not publish this video to X.");
      setXPostLinks((current) => ({ ...current, [key]: result.url! }));
      setNotice(result.historySaved === false ? `Video published to @${result.username || xUsername || "X"}, but Neirah could not save the post history.` : `Video published to @${result.username || xUsername || "X"}.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "X publishing failed.");
    } finally {
      setXPublishBusy(null);
    }
  }

  async function queueRender(project: Project) {
    setBusyProject(project.id);
    setNotice("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Please sign in again.");
      const response = await fetch("/api/videos/render", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: project.id, template: selectedTemplate, accentColor, textColor, panelColor, panelEnabled, panelOpacity }),
      });
      const result = await response.json() as { error?: string; project?: { status: string } };
      if (!response.ok) throw new Error(result.error || "Could not queue the render.");
      setProjects((current) => current.map((item) => item.id === project.id ? { ...item, status: "queued", last_error: null } : item));
      setNotice("Your video is queued. Keep the render worker running, then refresh this page to check its status.");
      setConfigureProject(null);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not queue the render.");
    } finally {
      setBusyProject(null);
    }
  }

  async function generateCaptions(project: Project) {
    setCaptionBusyProject(project.id);
    setNotice("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Please sign in again.");
      const templateId = captionStyles[project.id] || "product_spotlight";
      const response = await fetch("/api/ai/generate-caption", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: project.id, templateId }),
      });
      const result = await response.json() as { error?: string; captions?: ProjectCaption[] };
      if (!response.ok || !result.captions) throw new Error(result.error || "Could not generate captions.");
      setCaptionsByProject((current) => ({ ...current, [project.id]: result.captions! }));
      setNotice("English and Tamil captions with hashtags are ready. Review and save any edits.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Caption generation failed.");
    } finally {
      setCaptionBusyProject(null);
    }
  }

  async function saveCaptions(projectId: string) {
    const rows = captionsByProject[projectId] || [];
    if (!rows.length) return;
    setCaptionSaveBusyProject(projectId);
    setNotice("");
    const templateId = captionStyles[projectId] || "product_spotlight";
    const { data, error } = await supabase.from("project_captions").upsert(
      rows.map((row) => ({ ...row, generated_by: "user" as const, caption_template: templateId })),
      { onConflict: "project_id,language" },
    ).select("id,project_id,language,caption,hashtags,generated_by,caption_template");
    if (error) setNotice(`Could not save caption edits: ${error.message}`);
    else {
      setCaptionsByProject((current) => ({ ...current, [projectId]: (data || []) as ProjectCaption[] }));
      setNotice("Caption edits saved to this project.");
    }
    setCaptionSaveBusyProject(null);
  }

  async function previewOutput(project: Project) {
    setBusyProject(project.id);
    setNotice("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Please sign in again.");
      const response = await fetch(`/api/videos/delivery?projectId=${encodeURIComponent(project.id)}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const result = await response.json() as { error?: string; url?: string };
      if (!response.ok || !result.url) throw new Error(result.error || "Could not open the rendered video.");
      setPreview({ id: project.id, title: project.title, url: result.url });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not open the rendered video.");
    } finally {
      setBusyProject(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f7fb] px-5 pb-7 pt-0 text-[#23243b] sm:px-8 lg:px-10 lg:pb-9">
      <div className="mx-auto max-w-6xl">
        <StudioNavbar />
        <header className="mt-7 flex flex-wrap items-end justify-between gap-4"><div><p className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.2em] text-[#8a63df]"><Sparkles className="size-3.5" /> Your creative work</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Video projects</h1><p className="mt-2 text-sm text-[#73748b]">Queue a real FFmpeg render and review completed videos here.</p></div><div className="flex gap-2"><button type="button" onClick={() => { setLoading(true); void loadProjects(); }} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#e4e3ec] bg-white px-4 text-xs font-medium text-[#686981] hover:border-[#cfc5e9]"><RefreshCw className="size-3.5" /> Refresh</button><Link href="/dashboard/upload" className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#7654d6] px-4 text-xs font-medium text-white hover:bg-[#6441c4]"><Clapperboard className="size-3.5" /> New video</Link></div></header>

        {notice && <div role="status" className="mt-5 flex items-start gap-2 rounded-lg bg-[#fff7e8] px-4 py-3 text-xs leading-5 text-[#795b24]"><CircleAlert className="mt-0.5 size-4 shrink-0" />{notice}</div>}
        {loading ? <div className="mt-8 flex items-center gap-2 text-sm text-[#73748b]"><LoaderCircle className="size-4 animate-spin" /> Loading projects…</div> : projects.length === 0 ? <section className="mt-8 rounded-2xl border border-dashed border-[#dcd9e8] bg-white px-6 py-16 text-center"><Clapperboard className="mx-auto size-8 text-[#a49abd]" /><h2 className="mt-4 text-base font-semibold">Your first project starts with a video</h2><p className="mt-2 text-sm text-[#85859a]">Upload footage and pair it with one of your products.</p><Link href="/dashboard/upload" className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#7654d6] px-4 text-xs font-medium text-white">Upload a video <ArrowLeft className="size-3.5 rotate-180" /></Link></section> : <section className="mt-7 grid gap-4">{projects.map((project) => <article key={project.id} className="rounded-2xl border border-[#eeedf3] bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div className="flex min-w-0 gap-3"><span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#eee9fc] text-[#7654d6]"><Clapperboard className="size-5" /></span><div className="min-w-0"><h2 className="truncate text-sm font-semibold">{project.title}</h2><p className="mt-1 text-xs text-[#73748b]">Product: {project.product_id ? productNames[project.product_id] || "Product" : "Not selected"}</p><p className="mt-1 text-[10px] text-[#9999a9]">Added {new Date(project.created_at).toLocaleString()} · Source {project.source_format?.toUpperCase() || "VIDEO"}</p></div></div><span className={`rounded-full px-3 py-1.5 text-[10px] font-semibold capitalize ${statusStyles[project.status] || statusStyles.draft}`}>{project.status.replaceAll("_", " ")}</span></div>
          {project.last_error && <p className="mt-4 rounded-lg bg-[#fff0f1] px-3 py-2 text-xs text-[#ac4554]">{project.last_error}</p>}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#eeedf3] pt-4"><p className="text-[10px] text-[#85859a]">{project.status === "rendered" ? `MP4 · ${project.output_bytes ? `${(project.output_bytes / 1024 / 1024).toFixed(1)} MB` : "Ready"}` : `Vertical 1080 × 1920 · ${templates.find((template) => template.id === project.template_key)?.name || "Elegant"} template`}</p><div className="flex flex-wrap gap-2">{(project.status === "draft" || project.status === "failed" || project.status === "rendered") && <button type="button" onClick={() => { setSelectedTemplate(project.template_key || "elegant"); setAccentColor(project.render_color || palette[0]); setTextColor(project.render_text_color || "#ffffff"); setPanelColor(project.render_panel_color || "#111820"); setPanelEnabled(project.render_panel_enabled ?? true); setPanelOpacity(project.render_panel_opacity || 58); setConfigureProject(project); }} disabled={busyProject === project.id} className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#7654d6] px-4 text-xs font-medium text-white hover:bg-[#6441c4] disabled:opacity-50"><Clapperboard className="size-3.5" />{project.status === "rendered" ? "Change style & render again" : "Choose style & render"}</button>}{project.status === "rendered" && <button type="button" onClick={() => void previewOutput(project)} disabled={busyProject === project.id} className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e4e3ec] bg-white px-4 text-xs font-medium text-[#686981] hover:border-[#cfc5e9] disabled:opacity-50">{busyProject === project.id ? <LoaderCircle className="size-3.5 animate-spin" /> : <Play className="size-3.5" />} Preview MP4</button>}</div></div>
          <details className="mt-4 border-t border-[#eeedf3] pt-4">
            <summary className="cursor-pointer list-none text-xs font-semibold text-[#3a3654]">Social media captions {captionsByProject[project.id]?.length ? <span className="ml-1 font-normal text-[#85859a]">· English + Tamil saved</span> : null}</summary>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <label className="min-w-48 flex-1 text-[10px] font-medium text-[#686981]">Caption template<select value={captionStyles[project.id] || "product_spotlight"} onChange={(event) => setCaptionStyles((current) => ({ ...current, [project.id]: event.target.value as CaptionTemplateId }))} className="mt-1.5 h-10 w-full rounded-lg border border-[#e4e3ec] bg-white px-3 text-xs text-[#23243b] outline-none focus:border-[#8b69df]">{captionTemplates.map((template) => <option key={template.id} value={template.id}>{template.label}</option>)}</select></label>
              <button type="button" onClick={() => void generateCaptions(project)} disabled={captionBusyProject === project.id || !project.product_id} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#7654d6] px-4 text-xs font-medium text-white hover:bg-[#6441c4] disabled:opacity-50">{captionBusyProject === project.id ? <LoaderCircle className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}{captionBusyProject === project.id ? "Generating…" : "Generate captions"}</button>
            </div>
            <p className="mt-2 text-[10px] leading-4 text-[#85859a]">Generates English and Tamil captions with hashtags. Uses the product description when provided and includes the product name and saved price.</p>
            <div className="mt-4 grid gap-3 lg:grid-cols-2">{(["en", "ta"] as const).map((language) => {
              const caption = captionsByProject[project.id]?.find((item) => item.language === language);
              const label = language === "en" ? "English" : "தமிழ் · Tamil";
              return <fieldset key={language} className="min-w-0 rounded-xl border border-[#eeedf3] p-3"><legend className="px-1 text-[10px] font-semibold">{label}</legend>{caption ? <><label className="sr-only" htmlFor={`${project.id}-${language}-caption`}>{label} caption</label><textarea id={`${project.id}-${language}-caption`} value={caption.caption} onChange={(event) => setCaptionsByProject((current) => ({ ...current, [project.id]: (current[project.id] || []).map((item) => item.language === language ? { ...item, caption: event.target.value } : item) }))} maxLength={1200} rows={5} className="w-full resize-y rounded-lg border border-[#e4e3ec] bg-white p-3 text-xs leading-5 outline-none focus:border-[#8b69df]" /><label className="mt-3 block text-[10px] font-medium text-[#686981]">Hashtags <input aria-label={`${label} hashtags`} value={caption.hashtags.join(" ")} onChange={(event) => { const nextHashtags = event.target.value.split(/[\s,]+/).filter(Boolean).slice(0, 12); setCaptionsByProject((current) => ({ ...current, [project.id]: (current[project.id] || []).map((item) => item.language === language ? { ...item, hashtags: nextHashtags } : item) })); }} className="mt-1.5 h-9 w-full rounded-lg border border-[#e4e3ec] bg-white px-3 text-[10px] font-normal outline-none focus:border-[#8b69df]" /></label></> : <p className="py-8 text-center text-[10px] text-[#9999a9]">Generate captions to get a {language === "en" ? "English" : "Tamil"} draft here.</p>}</fieldset>;
            })}</div>
            {(captionsByProject[project.id]?.length || 0) > 0 && <div className="mt-3 flex justify-end"><button type="button" onClick={() => void saveCaptions(project.id)} disabled={captionSaveBusyProject === project.id} className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e4e3ec] bg-white px-3.5 text-xs font-medium text-[#686981] hover:border-[#cfc5e9] disabled:opacity-50">{captionSaveBusyProject === project.id ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}{captionSaveBusyProject === project.id ? "Saving…" : "Save caption edits"}</button></div>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f8f7fb] px-3 py-3">
              <div><p className="text-[10px] font-semibold">Post your video on X</p><p className="mt-1 text-[10px] text-[#85859a]">{xConnected ? `Connected as @${xUsername}. Each post includes this business's rendered MP4.` : "Connect this business's X account in Products before publishing."}</p></div>
              {!xConnected && <Link href="/dashboard/products" className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e4e3ec] bg-white px-3.5 text-[10px] font-medium text-[#7654d6] hover:border-[#b8a5e8]">Set up account <ExternalLink className="size-3.5" /></Link>}
            </div>
            {xConnected && project.status === "rendered" && <div className="mt-3 flex flex-wrap gap-2">{(["en", "ta"] as const).map((language) => {
              const caption = captionsByProject[project.id]?.find((item) => item.language === language);
              const key = `${project.id}:${language}`;
              if (!caption) return null;
              return <div key={language} className="flex items-center gap-2"><button type="button" onClick={() => void publishToX(project, caption)} disabled={Boolean(xPublishBusy)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#202124] px-3.5 text-[10px] font-medium text-white hover:bg-black disabled:opacity-50">{xPublishBusy === key ? <LoaderCircle className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}{xPublishBusy === key ? "Publishing…" : `Post ${language === "en" ? "English" : "Tamil"} + video`}</button>{xPostLinks[key] && <a href={xPostLinks[key]} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] font-medium text-[#7654d6] hover:underline">View post <ExternalLink className="size-3" /></a>}</div>;
            })}</div>}
          </details>
        </article>)}</section>}
        {configureProject && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#201b35]/70 p-4" role="dialog" aria-modal="true" aria-label="Choose video template and colors" onClick={(event) => { if (event.target === event.currentTarget) setConfigureProject(null); }}><div className="my-auto w-full max-w-3xl rounded-2xl bg-white p-5 shadow-2xl sm:p-7"><div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#8a63df]">Before rendering</p><h2 className="mt-1 text-xl font-semibold">Choose your campaign look</h2><p className="mt-1 text-xs text-[#73748b]">Select a layout and accent color. These choices are applied to the rendered MP4.</p></div><button type="button" onClick={() => setConfigureProject(null)} className="rounded-lg px-3 py-2 text-xs text-[#686981] hover:bg-[#f1eff7]">Close</button></div>
          <fieldset className="mt-6"><legend className="mb-1 text-xs font-semibold">Template layout</legend><p className="mb-3 text-[10px] text-[#85859a]">Sample business and product details are shown. The circular LOGO marker indicates where your uploaded brand logo will appear in each layout.</p><div className="grid gap-3 sm:grid-cols-3">{templates.map((template) => <button key={template.id} type="button" aria-pressed={selectedTemplate === template.id} onClick={() => setSelectedTemplate(template.id)} className={`rounded-xl border p-3 text-left transition ${selectedTemplate === template.id ? "border-[#7654d6] bg-[#f7f4ff] ring-2 ring-[#7654d6]/15" : "border-[#e4e3ec] hover:border-[#cfc5e9]"}`}><TemplatePreview template={template.id} accentColor={accentColor} textColor={textColor} panelColor={panelColor} panelEnabled={panelEnabled} panelOpacity={panelOpacity} /><span className="mt-2 block text-xs font-semibold">{template.name}</span><span className="mt-1 block text-[10px] leading-4 text-[#85859a]">{template.note}</span></button>)}</div></fieldset>
          <section className="mt-5 flex items-center justify-between gap-4 rounded-xl border border-[#eeedf3] bg-[#faf9fc] p-3"><div><p className="text-xs font-semibold">Closing card · final 4 seconds</p><p className="mt-1 max-w-sm text-[10px] leading-4 text-[#85859a]">Black end screen with your logo, business name, product, price, phone, and website in your selected text color.</p></div><ClosingCardPreview textColor={textColor} /></section>
          <fieldset className="mt-6"><legend className="mb-3 text-xs font-semibold">Accent color</legend><div className="flex flex-wrap items-center gap-2">{palette.map((color) => <button key={color} type="button" aria-label={`Use ${color} accent`} aria-pressed={accentColor === color} onClick={() => setAccentColor(color)} className={`flex size-9 items-center justify-center rounded-full border-2 ${accentColor === color ? "border-[#23243b]" : "border-white ring-1 ring-[#dedce6]"}`} style={{ backgroundColor: color }}>{accentColor === color && <Check className="size-4 text-white" />}</button>)}<label className="ml-2 flex cursor-pointer items-center gap-2 text-xs text-[#686981]">Custom<input aria-label="Custom accent color" type="color" value={accentColor} onChange={(event) => setAccentColor(event.target.value)} className="size-9 cursor-pointer rounded-lg border-0 bg-transparent p-0" /></label><span className="text-[10px] text-[#85859a]">{accentColor.toUpperCase()}</span></div></fieldset>
          <fieldset className="mt-6"><legend className="mb-3 text-xs font-semibold">Text and background</legend><div className="grid gap-4 sm:grid-cols-2"><label className="flex items-center justify-between gap-3 rounded-xl border border-[#eeedf3] p-3 text-xs font-medium">Text color <span className="flex items-center gap-2"><input aria-label="Text color" type="color" value={textColor} onChange={(event) => setTextColor(event.target.value)} className="size-9 cursor-pointer rounded-md border-0 bg-transparent p-0" /><span className="font-mono text-[10px] text-[#85859a]">{textColor.toUpperCase()}</span></span></label><label className="flex items-center justify-between gap-3 rounded-xl border border-[#eeedf3] p-3 text-xs font-medium">Panel color <span className="flex items-center gap-2"><input aria-label="Panel background color" type="color" value={panelColor} onChange={(event) => setPanelColor(event.target.value)} className="size-9 cursor-pointer rounded-md border-0 bg-transparent p-0" /><span className="font-mono text-[10px] text-[#85859a]">{panelColor.toUpperCase()}</span></span></label></div><div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#eeedf3] p-3"><label className="flex items-center gap-2 text-xs font-medium"><input type="checkbox" checked={panelEnabled} onChange={(event) => setPanelEnabled(event.target.checked)} className="size-4 accent-[#7654d6]" /> Show text background panels</label><label className="flex min-w-48 flex-1 items-center gap-3 text-xs text-[#686981]">Opacity <input type="range" min="10" max="90" step="5" value={panelOpacity} disabled={!panelEnabled} onChange={(event) => setPanelOpacity(Number(event.target.value))} className="h-2 flex-1 accent-[#7654d6] disabled:opacity-40" /><span className="w-9 text-right text-[10px]">{panelOpacity}%</span></label></div><p className="mt-2 text-[10px] text-[#85859a]">Turn panels off for text directly over your footage. Preview colors update as you adjust them.</p></fieldset>
          <div className="mt-7 flex justify-end gap-2 border-t border-[#eeedf3] pt-5"><button type="button" onClick={() => setConfigureProject(null)} className="h-10 rounded-lg border border-[#e4e3ec] px-4 text-xs font-medium text-[#686981]">Cancel</button><button type="button" onClick={() => void queueRender(configureProject)} disabled={busyProject === configureProject.id} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#7654d6] px-4 text-xs font-medium text-white hover:bg-[#6441c4] disabled:opacity-50">{busyProject === configureProject.id ? <LoaderCircle className="size-4 animate-spin" /> : <Clapperboard className="size-4" />} Render video</button></div>
        </div></div>}
        {preview && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#201b35]/70 p-4" role="dialog" aria-modal="true" aria-label={`Preview ${preview.title}`} onClick={(event) => { if (event.target === event.currentTarget) setPreview(null); }}><div className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-2xl"><div className="mb-3 flex items-center justify-between gap-3"><h2 className="truncate text-sm font-semibold">{preview.title}</h2><button type="button" onClick={() => setPreview(null)} className="rounded-lg px-2 py-1 text-xs text-[#686981] hover:bg-[#f1eff7]">Close</button></div><video className="max-h-[75vh] w-full rounded-xl bg-black" src={preview.url} controls autoPlay playsInline /><div className="mt-3 flex items-center justify-between gap-3"><p className="text-[10px] text-[#85859a]">Private link expires in 5 minutes.</p><a href={preview.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md bg-[#7654d6] px-3 py-2 text-[10px] font-medium text-white"><Download className="size-3.5" /> Open / download</a></div></div></div>}
        <footer className="mt-8 text-center text-[10px] text-[#9999a9]">Renders run in the separate FFmpeg worker.</footer>
      </div>
    </main>
  );
}
