"use client";

import Link from "next/link";
import { signIn, useSession } from "next-auth/react";

export type SiteNavKey = "home" | "features" | "security" | "docs" | "pricing";

const LINKS: { key: SiteNavKey; label: string; href: string }[] = [
  { key: "features", label: "Features", href: "/features" },
  { key: "security", label: "Security", href: "/security" },
  { key: "docs", label: "Docs", href: "/docs" },
  { key: "pricing", label: "Pricing", href: "/pricing" },
];

export function SiteNav({ current = "home" }: { current?: SiteNavKey }) {
  const { status } = useSession();
  const authed = status === "authenticated";

  return (
    <header className="fixed top-0 left-0 right-0 z-[100] bg-background/80 backdrop-blur-md border-b border-primary/10">
      <div className="max-w-7xl mx-auto px-6 h-20 flex justify-between items-baseline pt-8 gap-4">
        <Link
          href="/"
          className="block min-w-0 text-left hover:opacity-80 transition-opacity no-underline"
        >
          <div className="label-caps">Volume 012 / Issue 04</div>
          <div className="text-lg font-black uppercase text-primary truncate">
            CodeShield IDE perspectives
          </div>
        </Link>
        <nav className="hidden lg:flex items-center gap-12 text-primary/40 shrink-0">
          {LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`label-caps transition-colors no-underline ${
                current === item.key
                  ? "text-primary"
                  : "hover:text-primary"
              }`}
              aria-current={current === item.key ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="text-right shrink-0">
          {authed ? (
            <Link
              href="/dashboard"
              className="inline-block bg-primary text-on-primary px-6 py-2 text-[10px] font-black uppercase tracking-widest hover:opacity-90 transition-all no-underline"
            >
              Dashboard
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => void signIn("github", { callbackUrl: "/dashboard" })}
              className="bg-primary text-on-primary px-6 py-2 text-[10px] font-black uppercase tracking-widest hover:opacity-90 cursor-pointer transition-all"
            >
              Join the wave
            </button>
          )}
        </div>
      </div>
      <nav className="flex lg:hidden flex-wrap gap-x-4 gap-y-2 px-6 pb-4 border-t border-primary/5 text-[10px] font-bold uppercase tracking-widest text-primary/50">
        {LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`no-underline ${
              current === item.key ? "text-primary" : "hover:text-primary"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
