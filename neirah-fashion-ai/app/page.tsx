import Link from "next/link";
import { ArrowRight, Clapperboard, Languages, Sparkles } from "lucide-react";

const inspirations = [
  { title: "The festive edit", detail: "Instagram Reel · 9:16", palette: "from-[#f0b3a8] via-[#d98f81] to-[#8f4e52]", tag: "Just made" },
  { title: "New season, new you", detail: "Product story · 9:16", palette: "from-[#dfc6e9] via-[#ad91c7] to-[#70557f]", tag: "A fresh idea" },
  { title: "Made for the moment", detail: "Collection teaser · 9:16", palette: "from-[#f0d49b] via-[#c19e66] to-[#765d40]", tag: "Brand story" },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f7fb] text-[#23243b]">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-10">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Neirah home">
          <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8055df] to-[#bc4ec7] text-sm font-bold text-white shadow-md shadow-violet-200">N</span>
          <span className="text-[15px] font-semibold tracking-tight">neirah <span className="font-normal text-[#74758a]">studio</span></span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-3">
          <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-[#50516a] transition hover:bg-white">Log in</Link>
          <Link href="/login" className="inline-flex items-center gap-2 rounded-lg bg-[#7654d6] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#6441c4]">Start creating <ArrowRight className="size-4" /></Link>
        </nav>
      </header>

      <section className="relative mx-auto max-w-7xl px-5 pb-10 pt-10 sm:px-8 sm:pt-14 lg:px-10 lg:pb-16 lg:pt-16">
        <div className="absolute left-[8%] top-16 size-48 rounded-full bg-[#d9cdfb]/40 blur-3xl" />
        <div className="absolute right-[5%] top-32 size-56 rounded-full bg-[#f8d4e7]/45 blur-3xl" />
        <div className="relative mx-auto max-w-3xl text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#e9e6f1] bg-white/80 px-3.5 py-1.5 text-[11px] font-medium text-[#625e7f] shadow-sm"><Sparkles className="size-3.5 text-[#8a63df]" /> Your fashion brand’s creative studio</div>
          <h1 className="mt-6 text-4xl font-semibold leading-[1.08] tracking-[-.045em] sm:text-6xl lg:text-[68px]">Big ideas deserve <span className="bg-gradient-to-r from-[#7654d6] via-[#a64fca] to-[#df628f] bg-clip-text text-transparent">beautiful videos.</span></h1>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-6 text-[#73748b] sm:text-base sm:leading-7">Bring your product clips, brand story and campaign ideas together. Make social video that looks and sounds like you.</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3"><Link href="/login" className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#7654d6] px-5 text-sm font-medium text-white shadow-lg shadow-[#7654d6]/20 transition hover:-translate-y-0.5 hover:bg-[#6441c4]">Create a video <ArrowRight className="size-4" /></Link><span className="text-xs text-[#88899b]">A creative space made for fashion</span></div>
        </div>

        <div className="relative mx-auto mt-12 max-w-5xl sm:mt-16">
          <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-r from-[#e5ddfc] via-[#fae5ef] to-[#dcecff] blur-xl" />
          <div className="relative overflow-hidden rounded-2xl border border-white bg-white shadow-[0_28px_90px_-45px_rgba(61,48,115,.45)]">
            <div className="flex h-12 items-center justify-between border-b border-[#eeedf3] px-4"><div className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-[#ff8c8c]" /><span className="size-2.5 rounded-full bg-[#ffce6f]" /><span className="size-2.5 rounded-full bg-[#72c998]" /></div><span className="hidden rounded-md bg-[#f7f6fa] px-3 py-1.5 text-[10px] text-[#85859a] sm:block">Your campaign preview · Neirah Studio</span><span className="rounded-md bg-[#7654d6] px-3 py-1.5 text-[10px] font-medium text-white">Preview</span></div>
            <div className="grid min-h-[350px] grid-cols-[58px_1fr] sm:grid-cols-[66px_1fr]">
              <aside className="flex flex-col items-center gap-4 border-r border-[#eeedf3] bg-[#fcfbfd] py-4 text-[#85839a]"><span className="flex size-8 items-center justify-center rounded-lg bg-[#eee9fc] text-[#7654d6]"><Sparkles className="size-4" /></span><span className="text-[9px]">Design</span><span className="mt-1 flex size-8 items-center justify-center rounded-lg"><Clapperboard className="size-4" /></span><span className="text-[9px]">Videos</span><span className="flex size-8 items-center justify-center rounded-lg"><Languages className="size-4" /></span><span className="text-[9px]">Captions</span></aside>
              <div className="bg-[#f4f3f8] p-4 sm:p-7">
                <div className="mx-auto flex min-h-[260px] max-w-3xl items-center justify-center rounded-xl border border-[#e9e7ef] bg-[#ebeaf1] p-5 sm:p-8"><div className="relative aspect-video w-full max-w-2xl overflow-hidden rounded-lg bg-gradient-to-br from-[#f4d9c9] via-[#d5adc1] to-[#8a739c] shadow-xl"><div className="absolute inset-0 bg-[radial-gradient(ellipse_at_66%_25%,#ffe5cd_0,transparent_28%),linear-gradient(145deg,transparent,#402d50aa)]" /><div className="absolute -right-[8%] top-[12%] h-[115%] w-[52%] rotate-[-10deg] rounded-[50%_50%_0_0] bg-gradient-to-br from-[#a44152] via-[#803347] to-[#442642] shadow-2xl" /><div className="absolute bottom-[15%] left-[9%] rounded-md bg-white/90 px-3 py-2 text-[#342943] shadow-lg"><span className="block text-[8px] uppercase tracking-[.2em] text-[#8a63a3]">The new collection</span><span className="mt-1 block font-serif text-lg">Wear your story.</span></div><span className="absolute bottom-3 right-3 rounded-full bg-black/25 px-2 py-1 text-[9px] text-white backdrop-blur">00:08</span></div></div>
                <div className="mx-auto mt-4 flex max-w-3xl items-center gap-2 rounded-lg border border-[#e9e7ef] bg-white p-2.5"><span className="flex size-7 items-center justify-center rounded-md bg-[#eee9fc] text-[#7654d6]"><Clapperboard className="size-3.5" /></span><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#eeeef3]"><div className="h-full w-[39%] rounded-full bg-gradient-to-r from-[#7654d6] to-[#d05ac0]" /></div><span className="text-[9px] text-[#88899b]">00:08 / 00:21</span></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-[#eae9f0] bg-white/70"><div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10 lg:py-16"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#8a63df]">A little inspiration</p><h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">What will you make today?</h2><p className="mt-2 text-sm text-[#77788d]">Start with a campaign style and make it your own.</p></div><Link href="/login" className="hidden items-center gap-2 text-xs font-medium text-[#7654d6] sm:inline-flex">Explore your studio <ArrowRight className="size-4" /></Link></div>
          <div className="mt-7 grid gap-4 sm:grid-cols-3">{inspirations.map((item) => <Link href="/login" key={item.title} className="group overflow-hidden rounded-xl border border-[#eeedf3] bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"><div className={`relative aspect-[1.65] overflow-hidden bg-gradient-to-br ${item.palette}`}><div className="absolute inset-0 opacity-70" style={{ backgroundImage: "radial-gradient(ellipse at 70% 25%, rgba(255,255,255,.7), transparent 24%), linear-gradient(135deg, transparent 50%, rgba(42,31,50,.35))" }} /><span className="absolute left-3 top-3 rounded-md bg-white/85 px-2 py-1 text-[9px] font-medium text-[#55536a] backdrop-blur">{item.tag}</span><span className="absolute bottom-3 left-3 font-serif text-xl text-white drop-shadow">{item.title}</span></div><div className="flex items-center justify-between p-3.5"><div><p className="text-xs font-semibold">{item.title}</p><p className="mt-1 text-[10px] text-[#85859a]">{item.detail}</p></div><ArrowRight className="size-4 text-[#aaa8b8] transition group-hover:translate-x-1 group-hover:text-[#7654d6]" /></div></Link>)}</div>
        </div></section>
      <footer className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 text-[10px] text-[#9999a9] sm:px-8 lg:px-10"><Link href="/" className="font-semibold text-[#55556b]">neirah studio</Link><span>Make something lovely.</span></footer>
    </main>
  );
}
