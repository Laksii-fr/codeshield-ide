import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteNav } from "@/components/landing/site-nav";

export const metadata: Metadata = {
  title: "Features — CodeShield IDE",
  description:
    "In-editor scanning, whole-repo analysis, LLM fixes, and GitHub workflows in one product.",
};

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-background text-on-background">
      <SiteNav current="features" />
      <main className="grid-pattern pt-28 lg:pt-32 pb-24 px-6">
        <div className="max-w-3xl mx-auto">
          <div className="label-caps mb-6">Product folio</div>
          <h1 className="text-4xl md:text-5xl font-black uppercase tracking-tighter text-primary mb-6">
            Features
          </h1>
          <p className="text-neutral-600 text-lg leading-relaxed font-medium mb-16">
            Everything you need to find, understand, and remediate issues before
            they ship — without leaving the editor.
          </p>

          <ul className="space-y-14 border-t border-primary/10 pt-12">
            {[
              {
                n: "01",
                title: "Browser IDE",
                body: "Open GitHub repos in a VS Code–inspired shell: explorer, search in files, source control, Monaco editor, and a dedicated Security panel.",
              },
              {
                n: "02",
                title: "Detect & explain",
                body: "Run heuristics or OpenAI-backed scans on the current file. Hover highlights, severity colors, and one-click explanations for each finding.",
              },
              {
                n: "03",
                title: "Whole-repository scan",
                body: "Scan many files in your local clone, persist reports, and see per-file results with quick navigation into the editor.",
              },
              {
                n: "04",
                title: "LLM fix & bulk fix",
                body: "Apply suggested fixes to the buffer or fix all reported issues across files in one flow, with optional diff-style highlighting of what changed.",
              },
              {
                n: "05",
                title: "GitHub push",
                body: "Commit local changes on an automatically named branch and push using your GitHub OAuth session — then open compare to start a PR.",
              },
            ].map((block) => (
              <li key={block.n} className="flex gap-8">
                <span className="text-2xl font-black text-primary/20 font-mono shrink-0">
                  {block.n}
                </span>
                <div>
                  <h2 className="text-xl font-black uppercase text-primary mb-2">
                    {block.title}
                  </h2>
                  <p className="text-neutral-600 text-sm leading-relaxed font-medium">
                    {block.body}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-20 pt-12 border-t border-primary/10 flex flex-wrap gap-4">
            <Link
              href="/pricing"
              className="inline-flex bg-primary text-on-primary px-8 py-4 font-bold tracking-widest uppercase text-xs no-underline hover:opacity-90 transition-all"
            >
              View pricing
            </Link>
            <Link
              href="/docs"
              className="inline-flex border-2 border-primary px-8 py-4 font-bold tracking-widest uppercase text-xs no-underline text-primary hover:bg-primary/5 transition-all"
            >
              Read the docs
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
