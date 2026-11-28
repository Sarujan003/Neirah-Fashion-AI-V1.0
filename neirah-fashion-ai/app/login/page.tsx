"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CircleAlert, LoaderCircle, Sparkles } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (authError) setError(authError.message);
    else router.push("/dashboard");
  }

  return (
    <main className="min-h-screen bg-[#f7f7fb] text-[#23243b] lg:grid lg:grid-cols-[.95fr_1.05fr]">
      <section className="relative hidden min-h-screen overflow-hidden bg-gradient-to-br from-[#6f4bd0] via-[#8153d0] to-[#c14da9] p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">
        <div className="absolute -right-40 -top-36 size-[540px] rounded-full border border-white/15" /><div className="absolute -right-10 top-16 size-[360px] rounded-full border border-white/15" /><div className="absolute -bottom-36 -left-24 size-[420px] rounded-full bg-[#f38fb7]/20 blur-3xl" />
        <Link href="/" className="relative flex w-fit items-center gap-2.5"><span className="flex size-10 items-center justify-center rounded-xl border border-white/35 bg-white/10 text-sm font-bold">N</span><span className="text-sm font-semibold tracking-tight">neirah <span className="font-normal text-white/70">studio</span></span></Link>
        <div className="relative max-w-lg"><span className="mb-6 flex size-11 items-center justify-center rounded-xl bg-white/15"><Sparkles className="size-5 text-white" /></span><p className="text-[10px] font-semibold uppercase tracking-[.22em] text-white/75">Your fashion brand’s creative studio</p><h1 className="mt-4 text-5xl font-semibold leading-[1.08] tracking-[-.04em] xl:text-6xl">Make space for your next <span className="text-[#ffdf9e]">big idea.</span></h1><p className="mt-6 max-w-md text-sm leading-7 text-white/75">Come back to your creative workspace and keep bringing your collection to life.</p><div className="mt-8 flex gap-2"><span className="size-2 rounded-full bg-white"/><span className="size-2 rounded-full bg-white/50"/><span className="size-2 rounded-full bg-white/50"/></div></div>
        <p className="relative text-[10px] tracking-wide text-white/65">Make something lovely with Neirah.</p>
      </section>

      <section className="flex min-h-screen flex-col px-6 py-7 sm:px-10 lg:px-14 xl:px-20"><div className="flex items-center justify-between"><Link href="/" className="inline-flex items-center gap-2 text-xs font-medium text-[#686981] transition hover:text-[#7654d6]"><ArrowLeft className="size-4" /> Back to Neirah</Link><Link href="/" className="flex items-center gap-2 lg:hidden"><span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#8055df] to-[#bc4ec7] text-xs font-bold text-white">N</span><span className="text-xs font-semibold">neirah studio</span></Link></div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12"><div className="mb-8"><span className="mb-6 flex size-11 items-center justify-center rounded-xl bg-[#eee9fc] text-[#7654d6]"><Sparkles className="size-5" /></span><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#8a63df]">Welcome to your studio</p><h2 className="mt-3 text-4xl font-semibold tracking-tight">Welcome back.</h2><p className="mt-2 text-sm text-[#73748b]">Sign in to continue creating for your brand.</p></div>
          <form onSubmit={handleLogin} className="space-y-5"><div><label htmlFor="email" className="mb-2 block text-xs font-medium text-[#50516a]">Email address</label><input id="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required className="h-12 w-full rounded-lg border border-[#e4e3ec] bg-white px-4 text-sm outline-none transition placeholder:text-[#a3a3b3] focus:border-[#8b69df] focus:ring-4 focus:ring-[#8b69df]/10" /></div><div><label htmlFor="password" className="mb-2 block text-xs font-medium text-[#50516a]">Password</label><input id="password" type="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} required className="h-12 w-full rounded-lg border border-[#e4e3ec] bg-white px-4 text-sm outline-none transition placeholder:text-[#a3a3b3] focus:border-[#8b69df] focus:ring-4 focus:ring-[#8b69df]/10" /></div>
            {error && <div role="alert" className="flex items-start gap-2 rounded-lg bg-[#fff0f1] px-3 py-3 text-xs leading-5 text-[#ac4554]"><CircleAlert className="mt-0.5 size-4 shrink-0" />{error}</div>}
            <button type="submit" disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#7654d6] text-sm font-medium text-white shadow-md shadow-[#7654d6]/15 transition hover:bg-[#6441c4] disabled:cursor-wait disabled:opacity-60">{busy ? <><LoaderCircle className="size-4 animate-spin" /> Signing in…</> : <>Continue to your studio <ArrowRight className="size-4" /></>}</button>
          </form><p className="mt-6 text-center text-[10px] leading-5 text-[#9091a2]">Your workspace is private to your business.</p></div><footer className="text-center text-[10px] text-[#9999a9]">© 2026 Neirah Fashion AI</footer></section>
    </main>
  );
}
