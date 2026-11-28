"use client";

import Link from "next/link";
import { StudioNavbar } from "@/components/studio-navbar";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, CircleAlert, ExternalLink, ImagePlus, LoaderCircle, Package2, Pencil, Plus, Save, Sparkles, Trash2, Unplug } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Business = { id: string; name: string; website_url: string | null; contact_phone: string | null; brand_color: string; logo_public_id: string | null; logo_format: string | null };
type Product = { id: string; name: string; description: string | null; price: number | null; currency: string; is_active: boolean };

export default function ProductsPage() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [businessName, setBusinessName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [productName, setProductName] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [productPrice, setProductPrice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [xConnected, setXConnected] = useState(false);
  const [xUsername, setXUsername] = useState<string | null>(null);
  const [xBusy, setXBusy] = useState(false);
  const [xLoading, setXLoading] = useState(true);

  async function loadXConnection() {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const response = await fetch("/api/x/connection", { headers: { Authorization: `Bearer ${session.access_token}` } });
      const result = await response.json() as { connected?: boolean; username?: string | null };
      if (response.ok) {
        setXConnected(Boolean(result.connected));
        setXUsername(result.username || null);
      }
    } catch {
      setNotice({ kind: "error", text: "Could not check the X account connection. Refresh and try again." });
    } finally {
      setXLoading(false);
    }
  }

  async function loadWorkspace() {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      setNotice({ kind: "error", text: "Please sign in to manage your business and products." });
      setLoading(false);
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("businesses")
      .select("id, name, website_url, contact_phone, brand_color, logo_public_id, logo_format")
      .eq("owner_user_id", user.id)
      .maybeSingle();
    if (profileError) {
      setNotice({ kind: "error", text: `Could not load your business profile: ${profileError.message}` });
      setLoading(false);
      return;
    }
    setBusiness(profile);
    if (profile) {
      setBusinessName(profile.name);
      setWebsiteUrl(profile.website_url || "");
      setContactPhone(profile.contact_phone || "");
      const { data, error: productsError } = await supabase
        .from("products")
        .select("id, name, description, price, currency, is_active")
        .eq("business_id", profile.id)
        .order("created_at", { ascending: false });
      if (productsError) setNotice({ kind: "error", text: `Could not load products: ${productsError.message}` });
      else setProducts(data || []);
    }
    setLoading(false);
  }

  async function uploadLogo(file?: File) {
    if (!file || !business || logoBusy) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setNotice({ kind: "error", text: "Choose a PNG, JPEG or WebP logo under 5 MB." });
      return;
    }
    setLogoBusy(true);
    setNotice(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Your session expired. Please sign in again.");
      const signatureResponse = await fetch("/api/cloudinary/signature", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ assetType: "logo" }),
      });
      const signature = await signatureResponse.json() as { error?: string; cloudName?: string; apiKey?: string; timestamp?: number; folder?: string; publicId?: string; type?: string; resourceType?: string; signature?: string };
      if (!signatureResponse.ok || !signature.cloudName || !signature.apiKey || !signature.timestamp || !signature.folder || !signature.publicId || !signature.type || !signature.signature || signature.resourceType !== "image") {
        throw new Error(signature.error || "Could not prepare a secure logo upload.");
      }
      const form = new FormData();
      form.append("file", file);
      form.append("api_key", signature.apiKey);
      form.append("timestamp", String(signature.timestamp));
      form.append("folder", signature.folder);
      form.append("public_id", signature.publicId);
      form.append("type", signature.type);
      form.append("signature", signature.signature);
      const cloudResponse = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`, { method: "POST", body: form });
      const asset = await cloudResponse.json() as { error?: { message?: string }; public_id?: string; version?: number; signature?: string; format?: string };
      if (!cloudResponse.ok || !asset.public_id || !asset.version || !asset.signature || !asset.format) throw new Error(asset.error?.message || "Cloudinary could not upload the logo.");
      const saveResponse = await fetch("/api/business/logo", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ publicId: asset.public_id, version: asset.version, signature: asset.signature, format: asset.format }),
      });
      const saveResult = await saveResponse.json() as { error?: string };
      if (!saveResponse.ok) throw new Error(saveResult.error || "The logo uploaded but could not be linked to your profile.");
      setBusiness((current) => current ? { ...current, logo_public_id: asset.public_id!, logo_format: asset.format!.toLowerCase() } : current);
      setNotice({ kind: "success", text: "Brand logo saved. New renders will include it." });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Logo upload failed." });
    } finally {
      setLogoBusy(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadWorkspace();
      void loadXConnection();
      const callbackResult = new URLSearchParams(window.location.search).get("x");
      const callbackMessages: Record<string, { kind: "error" | "success"; text: string }> = {
        connected: { kind: "success", text: "Your X account is connected to this business. Posts will publish from this account." },
        "connect-error": { kind: "error", text: "X account connection did not complete. Try connecting again." },
        "config-error": { kind: "error", text: "X app configuration is incomplete. Check the server environment and callback URL." },
        "state-error": { kind: "error", text: "X returned to a different app address or the connection expired. Open the app with the configured callback hostname and try again." },
        "token-error": { kind: "error", text: "X did not authorize the app. Check its OAuth settings and scopes." },
        "profile-error": { kind: "error", text: "Could not read the authorized X profile. Try connecting again." },
        "save-error": { kind: "error", text: "X authorized the app, but the connection could not be saved. Apply migration 006 and reconnect." },
      };
      if (callbackResult && callbackMessages[callbackResult]) {
        setNotice(callbackMessages[callbackResult]);
        window.history.replaceState({}, "", window.location.pathname);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function connectX() {
    setXBusy(true);
    setNotice(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Please sign in again.");
      const response = await fetch("/api/x/connect", { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` } });
      const result = await response.json() as { authorizationUrl?: string; error?: string };
      if (!response.ok || !result.authorizationUrl) throw new Error(result.error || "Could not start X authorization.");
      window.location.assign(result.authorizationUrl);
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Could not connect X." });
      setXBusy(false);
    }
  }

  async function disconnectX() {
    setXBusy(true);
    setNotice(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Please sign in again.");
      const response = await fetch("/api/x/connection", { method: "DELETE", headers: { Authorization: `Bearer ${session.access_token}` } });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not disconnect X.");
      setXConnected(false);
      setXUsername(null);
      setNotice({ kind: "success", text: "X account disconnected from this business." });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Could not disconnect X." });
    } finally {
      setXBusy(false);
    }
  }

  async function saveBusiness(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setNotice({ kind: "error", text: "Your session expired. Please sign in again." });
      setBusy(false);
      return;
    }

    const payload = { name: businessName.trim(), website_url: websiteUrl.trim() || null, contact_phone: contactPhone.trim() || null };
    const result = business
      ? await supabase.from("businesses").update(payload).eq("id", business.id).select("id, name, website_url, contact_phone, brand_color, logo_public_id, logo_format").single()
      : await supabase.from("businesses").insert({ ...payload, owner_user_id: user.id }).select("id, name, website_url, contact_phone, brand_color, logo_public_id, logo_format").single();
    if (result.error) setNotice({ kind: "error", text: result.error.message });
    else {
      setBusiness(result.data);
      setNotice({ kind: "success", text: "Business profile saved." });
    }
    setBusy(false);
  }

  async function saveProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!business) return;
    setBusy(true);
    setNotice(null);
    const numericPrice = productPrice.trim() ? Number(productPrice) : null;
    if (numericPrice !== null && (!Number.isFinite(numericPrice) || numericPrice < 0)) {
      setNotice({ kind: "error", text: "Enter a valid non-negative product price." });
      setBusy(false);
      return;
    }
    const payload = { name: productName.trim(), description: productDescription.trim() || null, price: numericPrice, currency: "LKR" };
    const result = editingId
      ? await supabase.from("products").update(payload).eq("id", editingId).eq("business_id", business.id).select("id, name, description, price, currency, is_active").single()
      : await supabase.from("products").insert({ ...payload, business_id: business.id }).select("id, name, description, price, currency, is_active").single();
    if (result.error) setNotice({ kind: "error", text: result.error.message });
    else {
      setProducts((current) => editingId ? current.map((item) => item.id === editingId ? result.data : item) : [result.data, ...current]);
      setProductName("");
      setProductDescription("");
      setProductPrice("");
      setEditingId(null);
      setNotice({ kind: "success", text: editingId ? "Product updated." : "Product added." });
    }
    setBusy(false);
  }

  function beginEdit(product: Product) {
    setEditingId(product.id);
    setProductName(product.name);
    setProductDescription(product.description || "");
    setProductPrice(product.price === null ? "" : String(product.price));
    setNotice(null);
  }

  async function deleteProduct(product: Product) {
    if (!business || !window.confirm(`Delete “${product.name}”?`)) return;
    setBusy(true);
    const { error } = await supabase.from("products").delete().eq("id", product.id).eq("business_id", business.id);
    if (error) setNotice({ kind: "error", text: error.message });
    else {
      setProducts((current) => current.filter((item) => item.id !== product.id));
      setNotice({ kind: "success", text: "Product deleted." });
    }
    setBusy(false);
  }

  const inputClass = "h-11 w-full rounded-lg border border-[#e4e3ec] bg-white px-3.5 text-sm outline-none transition placeholder:text-[#a3a3b3] focus:border-[#8b69df] focus:ring-4 focus:ring-[#8b69df]/10";

  return (
    <main className="min-h-screen bg-[#f7f7fb] px-5 pb-7 pt-0 text-[#23243b] sm:px-8 lg:px-10 lg:pb-9">
      <div className="mx-auto max-w-5xl">
        <StudioNavbar />
        <header className="mt-7"><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#8a63df]">Business setup</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Your brand and products.</h1><p className="mt-2 text-sm text-[#73748b]">Set up the details that will appear in your fashion campaigns.</p></header>

        {notice && <div role={notice.kind === "error" ? "alert" : "status"} className={`mt-5 flex items-start gap-2 rounded-lg px-4 py-3 text-xs leading-5 ${notice.kind === "error" ? "bg-[#fff0f1] text-[#ac4554]" : "bg-[#eaf5ee] text-[#457c5d]"}`}>{notice.kind === "error" ? <CircleAlert className="mt-0.5 size-4 shrink-0" /> : <Check className="mt-0.5 size-4 shrink-0" />}{notice.text}</div>}

        {loading ? <div className="mt-8 flex items-center gap-2 text-sm text-[#73748b]"><LoaderCircle className="size-4 animate-spin" /> Loading your workspace…</div> : <>
          <section className="mt-7 rounded-2xl border border-[#eeedf3] bg-white p-5 shadow-sm sm:p-7"><div className="mb-5 flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-[#eee9fc] text-[#7654d6]"><Sparkles className="size-5" /></span><div><h2 className="text-sm font-semibold">Business profile</h2><p className="mt-1 text-xs text-[#85859a]">One profile is connected to your login for this V1.</p></div></div>
            <form onSubmit={saveBusiness} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end"><div><label htmlFor="business-name" className="mb-1.5 block text-xs font-medium">Business name</label><input id="business-name" className={inputClass} value={businessName} onChange={(event) => setBusinessName(event.target.value)} placeholder="e.g. Neirah Fashion" required maxLength={120} /></div><div><label htmlFor="website-url" className="mb-1.5 block text-xs font-medium">Website (optional)</label><input id="website-url" className={inputClass} type="url" value={websiteUrl} onChange={(event) => setWebsiteUrl(event.target.value)} placeholder="https://yourbrand.com" /></div><div><label htmlFor="contact-phone" className="mb-1.5 block text-xs font-medium">Contact telephone (optional)</label><input id="contact-phone" className={inputClass} type="tel" value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} placeholder="+94 77 123 4567" maxLength={32} /></div><button disabled={busy} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#7654d6] px-4 text-xs font-medium text-white transition hover:bg-[#6441c4] disabled:opacity-50"><Save className="size-4" /> Save profile</button></form>
            {business && <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#eeedf3] bg-[#faf9fc] p-4"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-lg bg-white text-[#7654d6]"><ImagePlus className="size-5" /></span><div><p className="text-xs font-semibold">Brand logo</p><p className="mt-1 text-[10px] text-[#85859a]">{business.logo_public_id ? "Logo saved · included on new video renders" : "Add a PNG, JPEG or WebP logo (up to 5 MB)"}</p></div></div><input ref={logoInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => void uploadLogo(event.target.files?.[0])} /><button type="button" disabled={logoBusy} onClick={() => logoInputRef.current?.click()} className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e4e3ec] bg-white px-3.5 text-xs font-medium text-[#7654d6] hover:border-[#b8a5e8] disabled:opacity-50">{logoBusy ? <LoaderCircle className="size-3.5 animate-spin" /> : <ImagePlus className="size-3.5" />}{business.logo_public_id ? "Replace logo" : "Upload logo"}</button></div>}
            {business && <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#eeedf3] bg-[#faf9fc] p-4"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-lg bg-white text-[#7654d6]"><ExternalLink className="size-5" /></span><div><p className="text-xs font-semibold">Social account</p><p className="mt-1 text-[10px] text-[#85859a]">{xLoading ? "Checking connection…" : xConnected ? `Connected to X as @${xUsername}. Posts for ${business.name} go to this account.` : `Connect the X account that belongs to ${business.name}. Each business authorizes its own account.`}</p><p className="mt-1 text-[10px] text-[#85859a]">Neirah&apos;s X developer app enables sign-in; this connects your business&apos;s own account.</p></div></div><div className="flex items-center gap-2">{xConnected ? <button type="button" onClick={() => void disconnectX()} disabled={xBusy || xLoading} className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e4e3ec] bg-white px-3.5 text-xs font-medium text-[#686981] disabled:opacity-50">{xBusy ? <LoaderCircle className="size-3.5 animate-spin" /> : <Unplug className="size-3.5" />}Disconnect X</button> : <button type="button" onClick={() => void connectX()} disabled={xBusy || xLoading} className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e4e3ec] bg-white px-3.5 text-xs font-medium text-[#7654d6] hover:border-[#b8a5e8] disabled:opacity-50">{xBusy ? <LoaderCircle className="size-3.5 animate-spin" /> : <ExternalLink className="size-3.5" />}Connect X account</button>}</div></div>}
          </section>

          {business && <section className="mt-6 grid gap-6 lg:grid-cols-[.9fr_1.1fr]">
            <div className="rounded-2xl border border-[#eeedf3] bg-white p-5 shadow-sm sm:p-6"><div className="mb-5 flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-[#fcecf3] text-[#bd5985]"><Package2 className="size-5" /></span><div><h2 className="text-sm font-semibold">{editingId ? "Edit product" : "Add a product"}</h2><p className="mt-1 text-xs text-[#85859a]">Products are private to your business.</p></div></div>
              <form onSubmit={saveProduct} className="space-y-4"><div><label htmlFor="product-name" className="mb-1.5 block text-xs font-medium">Product name</label><input id="product-name" className={inputClass} value={productName} onChange={(event) => setProductName(event.target.value)} placeholder="e.g. Kanchipuram silk saree" required maxLength={160} /></div><div><label htmlFor="product-description" className="mb-1.5 block text-xs font-medium">Description (optional)</label><textarea id="product-description" className="min-h-24 w-full resize-y rounded-lg border border-[#e4e3ec] bg-white px-3.5 py-3 text-sm outline-none transition placeholder:text-[#a3a3b3] focus:border-[#8b69df] focus:ring-4 focus:ring-[#8b69df]/10" value={productDescription} onChange={(event) => setProductDescription(event.target.value)} placeholder="Fabric, color, collection details…" /></div><div><label htmlFor="product-price" className="mb-1.5 block text-xs font-medium">Price in LKR (optional)</label><input id="product-price" className={inputClass} type="number" min="0" step="0.01" value={productPrice} onChange={(event) => setProductPrice(event.target.value)} placeholder="0.00" /></div><div className="flex gap-2"><button disabled={busy} className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#7654d6] px-4 text-xs font-medium text-white transition hover:bg-[#6441c4] disabled:opacity-50">{busy ? <LoaderCircle className="size-4 animate-spin" /> : editingId ? <Save className="size-4" /> : <Plus className="size-4" />}{editingId ? "Save changes" : "Add product"}</button>{editingId && <button type="button" onClick={() => { setEditingId(null); setProductName(""); setProductDescription(""); setProductPrice(""); }} className="h-10 rounded-lg border border-[#e4e3ec] px-4 text-xs font-medium text-[#686981]">Cancel</button>}</div></form>
            </div>

            <div className="rounded-2xl border border-[#eeedf3] bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center justify-between"><div><h2 className="text-sm font-semibold">Your products</h2><p className="mt-1 text-xs text-[#85859a]">{products.length} {products.length === 1 ? "product" : "products"} in your catalog</p></div><span className="rounded-full bg-[#f1eff7] px-3 py-1.5 text-[10px] font-medium text-[#77758d]">{business.name}</span></div>
              {products.length === 0 ? <div className="mt-5 rounded-xl border border-dashed border-[#dcd9e8] bg-[#faf9fc] px-5 py-12 text-center"><Package2 className="mx-auto size-7 text-[#a49abd]" /><p className="mt-3 text-sm font-medium">Your catalog starts here</p><p className="mt-1 text-xs text-[#85859a]">Add a product to use it in your first video campaign.</p></div> : <ul className="mt-4 divide-y divide-[#eeedf3]">{products.map((product) => <li key={product.id} className="flex items-start gap-3 py-4"><span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#fcecf3] text-[#bd5985]"><Package2 className="size-4" /></span><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{product.name}</p><p className="mt-1 line-clamp-2 text-[10px] leading-4 text-[#85859a]">{product.description || "No description"}</p><p className="mt-1 text-[10px] font-medium text-[#686981]">{product.price === null ? "Price not set" : `${product.currency} ${Number(product.price).toFixed(2)}`}{!product.is_active && " · Archived"}</p></div><button type="button" onClick={() => beginEdit(product)} aria-label={`Edit ${product.name}`} className="rounded-lg p-2 text-[#85859a] hover:bg-[#f1eff7] hover:text-[#7654d6]"><Pencil className="size-4" /></button><button type="button" onClick={() => void deleteProduct(product)} disabled={busy} aria-label={`Delete ${product.name}`} className="rounded-lg p-2 text-[#85859a] hover:bg-[#fff0f1] hover:text-[#ac4554] disabled:opacity-40"><Trash2 className="size-4" /></button></li>)}</ul>}
            </div>
          </section>}

          {business && <div className="mt-6 rounded-xl border border-[#e6e1f2] bg-gradient-to-r from-[#f1edfc] to-[#fff0f6] p-4"><p className="text-xs font-semibold">Ready to make a product video?</p><p className="mt-1 text-[10px] text-[#73748b]">Add at least one product, then choose it when you upload campaign footage.</p><Link href="/dashboard/upload" className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-[#7654d6]">Go to video upload <ArrowLeft className="size-3.5 rotate-180" /></Link></div>}
        </>}
        <footer className="mt-8 text-center text-[10px] text-[#9999a9]">Make something lovely with Neirah Studio.</footer>
      </div>
    </main>
  );
}
