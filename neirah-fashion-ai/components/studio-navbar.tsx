"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/dashboard/products", label: "Products" },
  { href: "/dashboard/projects", label: "Projects" },
  { href: "/dashboard", label: "Your creative workspace" },
];

export function StudioNavbar() {
  const pathname = usePathname();

  return (
    <div className="relative left-1/2 w-screen -ml-[50vw] border-b border-[#eeedf3] bg-white">
    <header className="mx-auto flex min-h-20 max-w-screen-2xl flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 py-2 sm:px-8 lg:px-10">
      <Link href="/dashboard" className="flex shrink-0 items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7654d6]">
        <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8055df] to-[#bc4ec7] text-sm font-bold text-white shadow-md shadow-violet-200">N</span>
        <span className="text-sm font-semibold tracking-tight">neirah <span className="font-normal text-[#74758a]">studio</span></span>
      </Link>
      <div className="flex min-w-0 items-center gap-3 sm:gap-5">
        <nav aria-label="Workspace navigation" className="flex items-center gap-3 text-[11px] font-medium text-[#686981] sm:gap-5 sm:text-xs">
          {links.map(({ href, label }) => {
            const active = href === "/dashboard" ? pathname === href : pathname.startsWith(href);
            return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`whitespace-nowrap transition hover:text-[#7654d6] ${active ? "text-[#7654d6]" : ""}`}>{label}</Link>;
          })}
        </nav>
        <span aria-label="Neirah account" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#ece7fa] text-xs font-semibold text-[#7654d6]">N</span>
      </div>
    </header>
    </div>
  );
}
