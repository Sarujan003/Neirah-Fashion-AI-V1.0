"use client";

import Link from "next/link";
import { StudioNavbar } from "@/components/studio-navbar";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, CircleAlert, FileVideo2, Film, LoaderCircle, ShieldCheck, Sparkles, Upload, X } from "lucide-react";
import { supabase } from "@/lib/supabase";

const MAX_SIZE = 100 * 1024 * 1024;
const ACCEPTED_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
type ProductOption = { id: string; name: string };

function formatSize(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;
}

export default function UploadPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const [workspaceError, setWorkspaceError] = useState("");
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    async function loadProducts() {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        setWorkspaceError("Sign in before creating a video project.");
        setWorkspaceLoading(false);
        return;
      }
      const { data: business, error: businessError } = await supabase
        .from("businesses")
        .select("id")
        .eq("owner_user_id", user.id)
        .maybeSingle();
      if (businessError) {
        setWorkspaceError(`Could not load your business profile: ${businessError.message}`);
        setWorkspaceLoading(false);
        return;
      }
      if (!business) {
        setWorkspaceError("Set up your business profile and add a product before uploading a campaign.");
        setWorkspaceLoading(false);
        return;
      }
      const { data, error: productsError } = await supabase
        .from("products")
        .select("id, name")
        .eq("business_id", business.id)
        .eq("is_active", true)
        .order("name");
      if (productsError) setWorkspaceError(`Could not load products: ${productsError.message}`);
      else {
        const availableProducts = data || [];
        setProducts(availableProducts);
        if (availableProducts.length === 0) setWorkspaceError("Add a product to your catalog before uploading a campaign.");
        else setSelectedProductId(availableProducts[0].id);
      }
      setWorkspaceLoading(false);
    }
    void loadProducts();
  }, []);

  function chooseFile(candidate?: File) {
    setMessage(null);
    if (!candidate) return;
    if (!ACCEPTED_TYPES.includes(candidate.type)) {
      setFile(null);
      setMessage({ type: "error", text: "Choose an MP4, MOV, or WebM video file." });
      return;
    }
    if (candidate.size > MAX_SIZE) {
      setFile(null);
      setMessage({ type: "error", text: "This video is larger than 100 MB. Choose a smaller clip for this upload flow." });
      return;
    }
    setFile(candidate);
  }

  async function uploadVideo() {
    if (!file || busy || !selectedProductId) return;
    setMessage(null);
    setBusy(true);
    setProgress(0);

    try {
      const { data: { session }, error: authError } = await supabase.auth.getSession();
      if (authError || !session) {
        setMessage({ type: "error", text: "Please sign in before uploading a video." });
        return;
      }

      const signatureResponse = await fetch("/api/cloudinary/signature", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const signatureData = await signatureResponse.json() as {
        error?: string;
        cloudName?: string;
        apiKey?: string;
        timestamp?: number;
        folder?: string;
        publicId?: string;
        type?: string;
        signature?: string;
      };
      if (!signatureResponse.ok || !signatureData.cloudName || !signatureData.apiKey || !signatureData.signature || !signatureData.timestamp || !signatureData.folder || !signatureData.publicId || !signatureData.type) {
        throw new Error(signatureData.error || "Could not prepare a secure upload.");
      }

      const form = new FormData();
      form.append("file", file);
      form.append("api_key", signatureData.apiKey);
      form.append("timestamp", String(signatureData.timestamp));
      form.append("folder", signatureData.folder);
      form.append("public_id", signatureData.publicId);
      form.append("type", signatureData.type);
      form.append("signature", signatureData.signature);

      const cloudinaryAsset = await new Promise<{ publicId: string; version: number; signature: string; format: string; bytes: number }>((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open("POST", `https://api.cloudinary.com/v1_1/${signatureData.cloudName}/video/upload`);
        request.upload.onprogress = (event) => {
          if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100));
        };
        request.onload = () => {
          try {
            const response = JSON.parse(request.responseText) as { error?: { message?: string }; public_id?: string; version?: number; signature?: string; format?: string; bytes?: number };
            if (request.status < 200 || request.status >= 300) {
              reject(new Error(response.error?.message || "Cloudinary could not accept this video."));
              return;
            }
            if (!response.public_id || !response.version || !response.signature || !response.format || !response.bytes) {
              reject(new Error("Cloudinary upload completed without the metadata needed to save a project."));
              return;
            }
            resolve({ publicId: response.public_id, version: response.version, signature: response.signature, format: response.format, bytes: response.bytes });
          } catch {
            reject(new Error("Cloudinary returned an unreadable upload response."));
          }
        };
        request.onerror = () => reject(new Error("Network error while uploading to Cloudinary."));
        request.onabort = () => reject(new Error("Upload was cancelled."));
        request.send(form);
      });

      const title = file.name.replace(/\.[^.]+$/, "").slice(0, 160) || "Untitled campaign";
      const projectResponse = await fetch("/api/videos/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ ...cloudinaryAsset, productId: selectedProductId, title }),
      });
      const projectData = await projectResponse.json() as { error?: string; project?: { title: string; status: string } };
      if (!projectResponse.ok || !projectData.project) {
        throw new Error(`${projectData.error || "Could not save the draft project."} The uploaded Cloudinary asset may need cleanup.`);
      }

      setProgress(100);
      setMessage({ type: "success", text: `“${projectData.project.title}” was uploaded and saved as a draft. Open Projects to choose a template, generate captions, and render the video.` });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Storage upload could not be completed.";
      setMessage({ type: "error", text: detail });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f7fb] px-5 pb-7 pt-0 text-[#23243b] sm:px-8 lg:px-12 lg:pb-10">
      <div className="mx-auto max-w-6xl">
        <StudioNavbar />
        <header className="mt-7"><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#8a63df]">Your video studio</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Start with your footage.</h1><p className="mt-2 max-w-xl text-sm leading-6 text-[#73748b]">Choose a short video from your collection. You’ll be able to pair it with a product and shape your campaign as the studio grows.</p></header>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1.35fr_.65fr]">
          <section className="rounded-2xl border border-[#eeedf3] bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center justify-between"><div><h2 className="text-sm font-semibold">Upload a source video</h2><p className="mt-1 text-xs text-[#85859a]">Your original clip stays private to your account.</p></div><span className="flex size-10 items-center justify-center rounded-xl bg-[#eee9fc] text-[#7654d6]"><Film className="size-5" /></span></div>
            {workspaceLoading ? <div className="mt-5 flex items-center gap-2 rounded-lg bg-[#f7f6fa] px-4 py-3 text-xs text-[#686981]"><LoaderCircle className="size-4 animate-spin" /> Loading your products…</div> : products.length > 0 ? <div className="mt-5"><label htmlFor="product-select" className="mb-2 block text-xs font-medium">Choose the product for this video</label><select id="product-select" value={selectedProductId} onChange={(event) => setSelectedProductId(event.target.value)} className="h-11 w-full rounded-lg border border-[#e4e3ec] bg-white px-3.5 text-sm outline-none transition focus:border-[#8b69df] focus:ring-4 focus:ring-[#8b69df]/10">{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></div> : <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#fff7e8] px-4 py-3 text-xs leading-5 text-[#795b24]"><span>{workspaceError || "Add a product before uploading a campaign."}</span><Link href="/dashboard/products" className="shrink-0 font-semibold text-[#7654d6] hover:underline">Set up business and products →</Link></div>}
            <button type="button" onClick={() => inputRef.current?.click()} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files[0]); }} className={`mt-6 flex min-h-64 w-full flex-col items-center justify-center rounded-xl border border-dashed px-5 py-9 text-center transition ${dragging ? "border-[#8b69df] bg-[#f3efff]" : "border-[#dcd9e8] bg-[#faf9fc] hover:border-[#a38ae1] hover:bg-[#f7f4fc]"}`}>
              <span className="flex size-14 items-center justify-center rounded-2xl bg-white text-[#7654d6] shadow-sm"><Upload className="size-6" /></span><span className="mt-4 text-sm font-semibold">{dragging ? "Drop your video here" : "Drag your video here"}</span><span className="mt-1 text-xs text-[#85859a]">or browse from your device</span><span className="mt-4 rounded-full border border-[#e4e3ec] bg-white px-3 py-1.5 text-[10px] text-[#686981]">MP4, MOV or WebM · Up to 100 MB</span>
            </button>
            <input ref={inputRef} type="file" accept="video/mp4,video/quicktime,video/webm" className="sr-only" onChange={(event) => chooseFile(event.target.files?.[0])} />

            {file && <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#eeedf3] bg-white p-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#eee9fc] text-[#7654d6]"><FileVideo2 className="size-5" /></span><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium">{file.name}</p><p className="mt-1 text-[10px] text-[#85859a]">{formatSize(file.size)} · Ready to upload</p></div><button type="button" onClick={() => { setFile(null); setMessage(null); }} aria-label="Remove selected video" className="rounded-lg p-2 text-[#85859a] transition hover:bg-[#f1eff7] hover:text-[#7654d6]"><X className="size-4" /></button></div>}

            {busy && <div className="mt-4"><div className="mb-2 flex justify-between text-[10px] text-[#686981]"><span>Uploading securely…</span><span>{progress}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-[#eeedf3]"><div className="h-full rounded-full bg-gradient-to-r from-[#7654d6] to-[#d05ac0] transition-all" style={{ width: `${progress}%` }} /></div></div>}
            {message && <div role="status" className={`mt-4 flex items-start gap-2 rounded-xl px-3 py-3 text-xs leading-5 ${message.type === "error" ? "bg-[#fff1ed] text-[#a64d3c]" : "bg-[#edf5eb] text-[#526d4a]"}`}>{message.type === "error" ? <CircleAlert className="mt-0.5 size-4 shrink-0" /> : <Check className="mt-0.5 size-4 shrink-0" />}<span>{message.text}</span></div>}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#eeedf3] pt-5"><p className="inline-flex items-center gap-2 text-[10px] text-[#85859a]"><ShieldCheck className="size-4 text-[#5e9b79]" /> Private upload to your workspace</p><button type="button" onClick={uploadVideo} disabled={!file || busy || workspaceLoading || products.length === 0} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#7654d6] px-5 text-xs font-medium text-white transition hover:bg-[#6441c4] disabled:cursor-not-allowed disabled:opacity-40">{busy ? <><LoaderCircle className="size-4 animate-spin" /> Uploading</> : <>Upload video <ArrowLeft className="size-4 rotate-180" /></>}</button></div>
          </section>

          <aside className="space-y-4"><div className="rounded-2xl border border-[#eeedf3] bg-white p-5"><div className="flex items-center gap-2"><Sparkles className="size-4 text-[#8a63df]" /><h2 className="text-sm font-semibold">A few helpful tips</h2></div><ul className="mt-4 space-y-3 text-xs leading-5 text-[#73748b]"><li className="flex gap-2"><Check className="mt-0.5 size-3.5 shrink-0 text-[#5e9b79]" /> Vertical clips work beautifully for social stories.</li><li className="flex gap-2"><Check className="mt-0.5 size-3.5 shrink-0 text-[#5e9b79]" /> Choose a clear, well-lit view of your product.</li><li className="flex gap-2"><Check className="mt-0.5 size-3.5 shrink-0 text-[#5e9b79]" /> Keep your original video; this upload creates a private copy.</li></ul></div><div className="rounded-2xl border border-[#e6e1f2] bg-gradient-to-br from-[#f1edfc] to-[#fff0f6] p-5"><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#7654d6]">Your workflow</p><p className="mt-3 text-lg font-semibold">Upload · Pair · Create</p><p className="mt-2 text-xs leading-5 text-[#73748b]">Product selection, campaign rendering and review will appear here as those workspace features are enabled.</p></div></aside>
        </div>
        <footer className="mt-8 text-center text-[10px] text-[#9999a9]">Make something lovely with Neirah Studio.</footer>
      </div>
    </main>
  );
}
