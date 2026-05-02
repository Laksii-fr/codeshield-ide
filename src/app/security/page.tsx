import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteNav } from "@/components/landing/site-nav";

export const metadata: Metadata = {
  title: "Security — CodeShield IDE",
  description:
    "How CodeShield approaches vulnerability detection, data handling, and GitHub access.",
};

const principles = [
  {
    title: "Least privilege",
    body: "GitHub OAuth is scoped to what the product needs (e.g. repo for clone and push). Tokens are used on the server only — never embedded in client bundles.",
  },
  {
    title: "Workspace isolation",
    body: "Repositories are materialized under a controlled workspace path on the server. File APIs resolve paths inside the clone and reject escapes.",
  },
  {
    title: "LLM boundaries",
    body: "When OPENAI_API_KEY is set, selected flows call OpenAI from the server. You control the key; prompts send code snippets or files only as implemented in those routes.",
  },
  {
    title: "Defense in depth",
    body: "Heuristic scans can run without an LLM. Whole-repo scans persist structured reports for audit without replacing your existing SAST/DAST program.",
  },
];

export default function SecurityPage() {
  return (
    <div className="min-h-screen bg-background text-on-background">
      <SiteNav current="security" />
      <main className="grid-pattern pt-28 lg:pt-32 pb-24 px-6">
        <div className="max-w-3xl mx-auto">
          <div className="label-caps mb-6">Trust & safety</div>
          <h1 className="text-4xl md:text-5xl font-black uppercase tracking-tighter text-primary mb-6">
            Security
          </h1>
          <p className="text-neutral-600 text-lg leading-relaxed font-medium mb-16">
            CodeShield is built for teams who treat the editor as part of the
            attack surface — not as an afterthought.
          </p>

          <div className="space-y-12 border-t border-primary/10 pt-12">
            {principles.map((p) => (
              <article key={p.title}>
                <h2 className="text-xl font-black uppercase text-primary mb-3">
                  {p.title}
                </h2>
                <p className="text-neutral-600 text-sm leading-relaxed font-medium">
                  {p.body}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-20 p-8 bg-primary-container/30 border-2 border-primary">
            <p className="text-sm font-medium text-neutral-600 leading-relaxed">
              Found a vulnerability in CodeShield itself? We welcome responsible
              disclosure through your usual security contact channel for this
              deployment.
            </p>
          </div>

          <div className="mt-12">
            <Link href="/docs" className="text-sm font-bold uppercase tracking-widest text-primary/60 hover:text-primary no-underline">
              Read the docs →
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
