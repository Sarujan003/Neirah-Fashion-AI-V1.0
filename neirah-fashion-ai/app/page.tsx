import Link from "next/link";
import { ArrowRight, AudioLines, Captions, Check, Clapperboard, Package, Palette, Upload } from "lucide-react";

const steps = [
  { icon: Upload, label: "Upload", detail: "Add your product video" },
  { icon: Package, label: "Pair", detail: "Choose a catalog product" },
  { icon: Palette, label: "Style", detail: "Pick a layout and colors" },
  { icon: Captions, label: "Caption", detail: "Create English + Tamil copy" },
];

const inspirations = [
  { title: "Elegant", detail: "Refined footer · 9:16", palette: "from-[#e8c5b2] via-[#bb8994] to-[#314454]" },
  { title: "Luxury", detail: "Centered product details · 9:16", palette: "from-[#d8c6a5] via-[#806c72] to-[#243744]" },
  { title: "Modern", detail: "Inset panel · 9:16", palette: "from-[#c9b6e8] via-[#776a9b] to-[#202a3c]" },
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

      <section className="relative mx-auto max-w-7xl px-5 pb-12 pt-10 sm:px-8 sm:pt-14 lg:px-10 lg:pb-16 lg:pt-16">
        <div className="absolute left-[8%] top-16 size-48 rounded-full bg-[#d9cdfb]/40 blur-3xl" />
        <div className="absolute right-[5%] top-32 size-56 rounded-full bg-[#f8d4e7]/45 blur-3xl" />
        <div className="relative mx-auto max-w-3xl text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#e9e6f1] bg-white/80 px-3.5 py-1.5 text-[11px] font-medium text-[#625e7f] shadow-sm">✦ Your fashion brand’s creative studio</div>
          <h1 className="mt-6 text-4xl font-semibold leading-[1.08] tracking-[-.045em] sm:text-6xl lg:text-[68px]">Product clips, made into <span className="bg-gradient-to-r from-[#7654d6] via-[#a64fca] to-[#df628f] bg-clip-text text-transparent">brand videos.</span></h1>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-6 text-[#73748b] sm:text-base sm:leading-7">Turn your own fashion footage into a polished vertical campaign with your product details, brand style, soundtrack, and ready-to-share captions.</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3"><Link href="/login" className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#7654d6] px-5 text-sm font-medium text-white shadow-lg shadow-[#7654d6]/20 transition hover:-translate-y-0.5 hover:bg-[#6441c4]">Create a video <ArrowRight className="size-4" /></Link><span className="text-xs text-[#88899b]">Upload · Style · Render · Share</span></div>
        </div>

        <div className="relative mx-auto mt-12 max-w-5xl sm:mt-16">
          <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-r from-[#e5ddfc] via-[#fae5ef] to-[#dcecff] blur-xl" />
          <div className="relative overflow-hidden rounded-2xl border border-white bg-white shadow-[0_28px_90px_-45px_rgba(61,48,115,.45)]">
            <div className="flex h-12 items-center justify-between border-b border-[#eeedf3] px-4"><div className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-[#ff8c8c]" /><span className="size-2.5 rounded-full bg-[#ffce6f]" /><span className="size-2.5 rounded-full bg-[#72c998]" /></div><span className="hidden rounded-md bg-[#f7f6fa] px-3 py-1.5 text-[10px] text-[#85859a] sm:block">Campaign setup · Neirah Studio</span><span className="rounded-md bg-[#7654d6] px-3 py-1.5 text-[10px] font-medium text-white">9:16 MP4</span></div>
            <div className="grid min-h-[350px] grid-cols-[58px_1fr] sm:grid-cols-[170px_1fr]">
              <aside className="flex flex-col gap-3 border-r border-[#eeedf3] bg-[#fcfbfd] p-2 text-[#686981] sm:p-4">{steps.map(({ icon: Icon, label, detail }, index) => <div key={label} className={`flex items-center gap-3 rounded-lg p-2 ${index === 2 ? "bg-[#eee9fc] text-[#7654d6]" : ""}`}><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white"><Icon className="size-4" /></span><span className="hidden min-w-0 sm:block"><span className="block text-xs font-semibold">{label}</span><span className="mt-0.5 block text-[9px] leading-4 text-[#85859a]">{detail}</span></span></div>)}<div className="mt-auto hidden rounded-lg border border-[#eeedf3] bg-white p-2 text-[9px] leading-4 text-[#85859a] sm:block"><AudioLines className="mb-1 size-4 text-[#7654d6]" />Optional soundtrack<br />Upload your own music</div></aside>
              <div className="bg-[#f4f3f8] p-4 sm:p-7">
                <div className="mx-auto grid max-w-3xl items-center gap-5 md:grid-cols-[minmax(0,1fr)_180px]">
                  <div className="mx-auto flex min-h-[260px] w-full items-center justify-center rounded-xl border border-[#e9e7ef] bg-[#ebeaf1] p-4 sm:p-6"><div className="relative aspect-[9/16] h-[250px] overflow-hidden rounded-lg bg-[radial-gradient(ellipse_at_28%_24%,rgba(244,211,185,.85),transparent_26%),radial-gradient(ellipse_at_70%_38%,rgba(92,143,171,.8),transparent_38%),linear-gradient(155deg,#8eb5c5_0%,#31546c_49%,#172631_100%)] shadow-xl sm:h-[300px]"><div className="absolute inset-0 bg-gradient-to-b from-black/5 via-transparent to-black/55"/><span className="absolute left-3 right-3 top-3 flex items-center gap-1.5 rounded bg-black/45 px-2 py-1.5 text-[8px] font-medium text-white"><span className="flex size-5 items-center justify-center rounded-full bg-white text-[6px] font-bold text-[#7654d6]">S</span>Sahana Textile</span><div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-black/25 px-3 pb-3 pt-8 text-white"><p className="text-sm font-semibold">Silk Saree</p><p className="mt-1 text-[10px]">LKR 2,500.00</p><p className="mt-2 text-[8px] text-white/80">077 123 4567 · sahanatextile.com</p></div><span className="absolute bottom-[47%] right-2 rounded-full bg-black/35 px-1.5 py-1 text-[7px] text-white">MP4 PREVIEW</span></div></div>
                  <div className="hidden space-y-3 md:block"><div className="rounded-xl border border-[#e8e5ef] bg-white p-3"><p className="text-[10px] font-semibold">Campaign style</p><p className="mt-1 text-[9px] text-[#85859a]">Elegant · brand colors</p><div className="mt-2 flex gap-1.5"><span className="size-4 rounded-full bg-[#7654d6]"/><span className="size-4 rounded-full bg-[#b94f70]"/><span className="size-4 rounded-full bg-[#147d78]"/></div></div><div className="rounded-xl border border-[#e8e5ef] bg-white p-3"><p className="flex items-center gap-1.5 text-[10px] font-semibold"><AudioLines className="size-3.5 text-[#7654d6]"/>Your soundtrack</p><p className="mt-1 text-[9px] text-[#85859a]">Optional music upload</p><div className="mt-2 h-1 rounded-full bg-[#eeeaf6]"><div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#7654d6] to-[#d05ac0]"/></div></div><div className="rounded-xl border border-[#e8e5ef] bg-white p-3"><p className="flex items-center gap-1.5 text-[10px] font-semibold"><Captions className="size-3.5 text-[#7654d6]"/>Social captions</p><p className="mt-1 text-[9px] text-[#85859a]">English + Tamil · hashtags</p><span className="mt-2 inline-flex items-center gap-1 text-[9px] text-[#5e9b79]"><Check className="size-3"/> Ready to review</span></div></div>
                </div>
                <div className="mx-auto mt-4 flex max-w-3xl items-center gap-2 rounded-lg border border-[#e9e7ef] bg-white p-2.5"><span className="flex size-7 items-center justify-center rounded-md bg-[#eee9fc] text-[#7654d6]"><Clapperboard className="size-3.5"/></span><span className="hidden text-[9px] text-[#85859a] sm:inline">Source video</span><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#eeeef3]"><div className="h-full w-[39%] rounded-full bg-gradient-to-r from-[#7654d6] to-[#d05ac0]"/></div><span className="text-[9px] text-[#88899b]">Render preview</span></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-[#eae9f0] bg-white/70"><div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10 lg:py-16"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#8a63df]">Choose a campaign layout</p><h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Three ways to frame your product.</h2><p className="mt-2 text-sm text-[#77788d]">Each layout places your saved brand and product details in a different way.</p></div><Link href="/login" className="hidden items-center gap-2 text-xs font-medium text-[#7654d6] sm:inline-flex">Open your studio <ArrowRight className="size-4"/></Link></div>
          <div className="mt-7 grid gap-4 sm:grid-cols-3">{inspirations.map((item) => <article key={item.title} className="overflow-hidden rounded-xl border border-[#eeedf3] bg-white shadow-sm"><div className={`relative mx-auto flex aspect-[9/16] max-h-52 items-end bg-gradient-to-br ${item.palette}`}><div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/70"/><span className="absolute left-3 right-3 top-3 rounded bg-black/35 px-2 py-1 text-[8px] font-medium text-white">Sahana Textile · logo</span><div className="relative w-full px-3 pb-3 text-white"><p className="text-xs font-semibold">Silk Saree</p><p className="mt-1 text-[9px]">LKR 2,500 · 077 123 4567</p><p className="text-[8px]">sahanatextile.com</p></div></div><div className="p-3.5"><p className="text-xs font-semibold">{item.title}</p><p className="mt-1 text-[10px] text-[#85859a]">{item.detail}</p></div></article>)}</div>
        </div></section>
      <footer className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 text-[10px] text-[#9999a9] sm:px-8 lg:px-10"><Link href="/" className="font-semibold text-[#55556b]">neirah studio</Link><span>Make something lovely.</span></footer>
    </main>
  );
}
