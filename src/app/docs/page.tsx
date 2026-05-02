import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteNav } from "@/components/landing/site-nav";

export const metadata: Metadata = {
  title: "Docs — CodeShield IDE",
  description: "How to use CodeShield IDE: auth, workspace, security, and GitHub.",
};

const sections = [
  {
    title: "Getting started",
    items: [
      {
        label: "Sign in with GitHub",
        text: "Use the landing or dashboard “Login with GitHub”. Your session needs the repo scope to clone and push.",
      },
      {
        label: "Clone a repository",
        text: "From the dashboard, clone a repository into the server workspace. Then open it in the web IDE under /ide/owner/repo.",
      },
      {
        label: "Environment variables",
        text: "Copy .env.example to .env. Set NEXTAUTH_URL, GitHub OAuth credentials, database URL, and optionally OPENAI_API_KEY for LLM features.",
      },
    ],
  },
  {
    title: "Security workflow",
    items: [
      {
        label: "Detect vulnerabilities",
        text: "Opens the Security sidebar → “Detect vulnerabilities” on the current file. Results highlight in Monaco.",
      },
      {
        label: "Scan whole repository",
        text: "Runs a persisted repo scan from the Security panel. Results list files; open a file to merge findings with buffer scans.",
      },
      {
        label: "Fix & push",
        text: "Single-file LLM fix updates the editor buffer. “Fix all repo issues” writes to the clone. “Push changes (new branch)” commits and pushes with an auto branch name and message.",
      },
    ],
  },
  {
    title: "Editor & workspace",
    items: [
      {
        label: "Search in files",
        text: "Activity bar → Search. Type at least two characters; results show path, line, and preview.",
      },
      {
        label: "Source control",
        text: "Activity bar → Source control shows git status for the clone. Refresh reloads porcelain output.",
      },
    ],
  },
];

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-background text-on-background">
      <SiteNav current="docs" />
      <main className="grid-pattern pt-28 lg:pt-32 pb-24 px-6">
        <div className="max-w-3xl mx-auto">
          <div className="label-caps mb-6">Technical manual</div>
          <h1 className="text-4xl md:text-5xl font-black uppercase tracking-tighter text-primary mb-6">
            Documentation
          </h1>
          <p className="text-neutral-600 text-lg leading-relaxed font-medium mb-16">
            Operator notes for the CodeShield web IDE. For API and schema details,
            read the source under <code className="text-xs bg-primary-container px-1">src/app/api</code>{" "}
            and <code className="text-xs bg-primary-container px-1">prisma/schema.prisma</code>.
          </p>

          <div className="space-y-16">
            {sections.map((sec) => (
              <section key={sec.title}>
                <h2 className="text-2xl font-black uppercase text-primary mb-8 border-b border-primary/10 pb-4">
                  {sec.title}
                </h2>
                <dl className="space-y-10">
                  {sec.items.map((item) => (
                    <div key={item.label}>
                      <dt className="text-sm font-black uppercase tracking-wide text-primary mb-2">
                        {item.label}
                      </dt>
                      <dd className="text-neutral-600 text-sm leading-relaxed font-medium">
                        {item.text}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>

          <div className="mt-20 flex flex-wrap gap-6 text-sm font-bold uppercase tracking-widest">
            <Link href="/features" className="text-primary/60 hover:text-primary no-underline">
              Features
            </Link>
            <Link href="/pricing" className="text-primary/60 hover:text-primary no-underline">
              Pricing
            </Link>
            <Link href="/security" className="text-primary/60 hover:text-primary no-underline">
              Security overview
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
