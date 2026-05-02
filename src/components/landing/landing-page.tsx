/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { motion } from "motion/react";
import {
  ArrowRight,
  FileCode,
  Search,
  Wand2,
  Zap,
  Brain,
  BarChart3,
  Shield,
} from "lucide-react";

const navItems = [
  { label: "Features", href: "/#features" },
  { label: "Security", href: "/#security" },
  { label: "Docs", href: "/#philosophy" },
  { label: "Pricing", href: "/#archive" },
] as const;

const Navbar = () => (
  <header className="fixed top-0 left-0 right-0 z-[100] bg-background/80 backdrop-blur-md border-b border-primary/10">
    <div className="max-w-7xl mx-auto px-6 h-20 flex justify-between items-baseline pt-8">
      <Link href="/" className="block text-left hover:opacity-80 transition-opacity">
        <div className="label-caps">Volume 012 / Issue 04</div>
        <div className="text-lg font-black uppercase text-primary">
          CodeShield IDE perspectives
        </div>
      </Link>
      <nav className="hidden lg:flex items-center gap-12 text-primary/40">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="label-caps hover:text-primary transition-colors"
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="text-right">
        <button
          type="button"
          onClick={() => signIn("github")}
          className="bg-primary text-on-primary px-6 py-2 text-[10px] font-black uppercase tracking-widest hover:opacity-90 cursor-pointer transition-all"
        >
          Join the wave
        </button>
      </div>
    </div>
  </header>
);

const EditorPreview = () => (
  <div className="relative">
    <div className="editor-chrome rounded-sm overflow-hidden bg-neutral-900">
      <div className="bg-white/5 px-6 py-4 flex items-center justify-between border-b border-white/10">
        <div className="label-caps text-white opacity-30">
          Section 04 / Code Analysis
        </div>
        <div className="text-[11px] text-white/60 font-mono flex items-center gap-2 uppercase font-bold tracking-wider">
          <FileCode className="w-3 h-3 opacity-40" />
          server.js
        </div>
        <div className="flex gap-4">
          <Search className="text-white/20 w-4 h-4" />
        </div>
      </div>
      <div className="flex h-[440px] flex-col md:flex-row">
        <div className="flex-1 p-8 font-mono text-[13px] overflow-auto bg-neutral-900">
          <div className="space-y-1">
            <div className="flex gap-6">
              <span className="text-neutral-600 w-4 font-bold">01</span>
              <span>
                <span className="text-purple-400 font-bold">const</span>{" "}
                <span className="text-blue-400">express</span> ={" "}
                <span className="text-yellow-400">require</span>(
                <span className="text-green-400">&apos;express&apos;</span>);
              </span>
            </div>
            <div className="flex gap-6">
              <span className="text-neutral-600 w-4 font-bold">02</span>
              <span>
                <span className="text-purple-400 font-bold">const</span>{" "}
                <span className="text-white">app</span> ={" "}
                <span className="text-yellow-400">express</span>();
              </span>
            </div>
            <div className="flex gap-6">
              <span className="text-neutral-600 w-4 font-bold">03</span>
              <span></span>
            </div>
            <div className="flex gap-6 vulnerability-pulse py-1 -mx-8 px-8 group relative cursor-help">
              <span className="text-error/60 w-4 font-bold">04</span>
              <span className="text-white">
                db.
                <span className="text-yellow-300 font-bold">query</span>(
                <span className="text-orange-300">
                  `SELECT * FROM users WHERE id ={" "}
                  <span className="text-error underline decoration-error underline-offset-4 font-black bg-error/10">
                    {"${req.query.id}"}
                  </span>
                  `
                </span>
                );
              </span>
              <div className="absolute left-full ml-4 top-0 bg-neutral-800 border border-white/10 p-4 w-64 opacity-0 group-hover:opacity-100 transition-opacity z-50 pointer-events-none shadow-2xl">
                <div className="text-error font-black text-[10px] mb-1 uppercase tracking-widest">
                  Logic Leak
                </div>
                <div className="text-white font-bold text-[11px] leading-snug">
                  SQL INJECTION PATTERN. USER INPUT IS UNSAFELY CONCATENATED.
                </div>
              </div>
            </div>
            <div className="flex gap-6">
              <span className="text-neutral-600 w-4 font-bold">05</span>
              <span className="text-neutral-500 italic">
                {"// Process valid request"}
              </span>
            </div>
          </div>
        </div>
        <div className="w-full md:w-80 bg-white/[0.02] border-l border-white/10 p-8 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <div className="label-caps text-error opacity-100 italic">
              Vulnerability report
            </div>
            <div className="text-white font-black text-2xl uppercase tracking-tighter leading-[0.9]">
              SQL Injection.
            </div>
            <p className="text-neutral-400 text-[11px] leading-relaxed mt-2 font-medium">
              A study in structural failure. This allows attackers to manipulate
              your database through the{" "}
              <code className="bg-white/5 px-1.5 py-0.5 border border-white/10 rounded-sm text-white/50">
                id
              </code>{" "}
              parameter.
            </p>
          </div>
          <div className="mt-auto space-y-4">
            <div className="p-4 bg-black border border-white/10">
              <div className="label-caps mb-2 opacity-10 text-white/20">
                Proposed Correction
              </div>
              <div className="text-[10px] font-mono text-white/40 font-bold">
                query(&apos;... id = ?&apos;, [id])
              </div>
            </div>
            <button className="w-full bg-white text-black py-4 text-xs font-black uppercase tracking-[0.2em] hover:bg-neutral-200 transition-all flex items-center justify-center gap-2 cursor-pointer">
              <Wand2 className="w-4 h-4" />
              Correct logic
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
);

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- matches upstream landing component API
const FeatureCard = ({ icon: Icon, title, description, large = false }: any) => (
  <div
    className={`${large ? "md:col-span-8" : "md:col-span-4"} editorial-card flex flex-col justify-between group`}
  >
    <div>
      <div className="label-caps opacity-10 mb-8 font-mono text-primary">
        Module.0{large ? "1" : "X"}
      </div>
      <h3
        className={`${large ? "text-4xl" : "text-xl"} font-black uppercase mb-4 text-primary transition-colors`}
      >
        {title}
      </h3>
      <p className="text-neutral-500 text-sm leading-relaxed max-w-xs font-medium">
        {description}
      </p>
    </div>
    <div className="mt-12 flex items-center justify-between border-t border-primary/5 pt-6">
      <Icon className="w-5 h-5 opacity-20 group-hover:opacity-100 transition-opacity text-primary" />
      <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0 text-primary" />
    </div>
  </div>
);

export function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-on-background selection:bg-primary/10">
      <Navbar />

      <main className="grid-pattern overflow-hidden">
        {/* Hero Section */}
        <section
          id="top"
          className="relative max-w-7xl mx-auto px-6 pt-40 pb-32 scroll-mt-24"
        >
          <div className="flex flex-col gap-12">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="flex flex-col"
            >
              <div className="label-caps mb-8">Volume 012 / Issue 04</div>
              <h1 className="massive-title">
                Engineer <br />
                <span className="font-serif italic text-3xl md:text-5xl text-neutral-500 block normal-case font-light my-8 border-l-2 border-primary/20 pl-8 ml-2">
                  the invisible grid
                </span>
                Secure Code <br />
                at Speed.
              </h1>

              <div className="editorial-divider" />

              <div className="flex flex-col lg:flex-row gap-12 lg:items-end">
                <p className="text-neutral-600 text-xl max-w-lg leading-relaxed font-medium">
                  The AI architecture that identifies risks before they&apos;re
                  committed. A study in structure as a vessel for light.
                </p>
                <div className="flex flex-wrap gap-4 ml-auto">
                  <button
                    type="button"
                    onClick={() => signIn("github")}
                    className="bg-primary text-on-primary px-8 py-4 font-bold tracking-widest uppercase text-xs hover:opacity-90 transition-all cursor-pointer"
                  >
                    Login with GitHub
                  </button>
                  <Link
                    href="/#archive"
                    className="border-2 border-primary px-8 py-4 font-bold tracking-widest uppercase text-xs hover:bg-primary/5 transition-all cursor-pointer inline-flex items-center justify-center"
                  >
                    View Archive
                  </Link>
                </div>
              </div>
            </motion.div>

            <motion.div
              id="security"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="scroll-mt-24"
            >
              <EditorPreview />
            </motion.div>
          </div>
        </section>

        {/* Features Section */}
        <section
          id="features"
          className="py-32 border-y-2 border-primary bg-primary-container/30 scroll-mt-24"
        >
          <div className="max-w-7xl mx-auto px-6">
            <div className="mb-20 space-y-4">
              <div className="label-caps">Precision Instruments</div>
              <h2 className="text-5xl tracking-tight font-black uppercase">
                Secure Engineering.
              </h2>
              <div className="serif-accent max-w-xl">
                &quot;In the raw textures of logic, we find a meditative
                clarity.&quot;
              </div>
            </div>
            <div className="grid md:grid-cols-12 gap-1 border-t border-primary">
              <FeatureCard
                icon={Wand2}
                title="Autonomous Remediation"
                description="Our specialized AI models generate production-ready pull requests that fix vulnerabilities while preserving your specific design patterns."
                large
              />
              <FeatureCard
                icon={Zap}
                title="Live Streaming"
                description="Sub-millisecond latency. Every keystroke is analyzed against 2,000+ security rules."
              />
              <FeatureCard
                icon={Brain}
                title="Contextual Docs"
                description="AI explanations provide real-world attack scenarios for every flag."
              />
              <FeatureCard
                icon={BarChart3}
                title="Threat Scoring"
                description="Industry-standard CVSS scoring for all findings, helping your team prioritize."
              />
              <FeatureCard
                icon={Shield}
                title="Zero Trust Core"
                description="Your code never leaves your VPC. Our models run locally."
              />
            </div>
          </div>
        </section>

        {/* Why Section */}
        <section
          id="philosophy"
          className="py-32 relative scroll-mt-24"
        >
          <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row gap-24 items-center">
            <div className="flex-1 space-y-12">
              <div className="space-y-4">
                <div className="label-caps">The Philosophy</div>
                <h2 className="text-5xl font-black uppercase tracking-tighter">
                  Beyond the Screen.
                </h2>
                <div className="editorial-divider" />
              </div>
              <ul className="space-y-12">
                {[
                  {
                    title: "Integrated Ecosystem",
                    desc: "One IDE for code, security, and deployment. No more context switching.",
                  },
                  {
                    title: "GitHub Native",
                    desc: "Direct integration with your repositories, issues, and CI/CD pipelines.",
                  },
                  {
                    title: "Editorial UX",
                    desc: "A premium aesthetic that defies the digital noise of the modern era.",
                  },
                ].map((item, i) => (
                  <motion.li
                    key={item.title}
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    className="flex items-start gap-6"
                  >
                    <div className="text-4xl font-black opacity-10 font-mono">
                      0{i + 1}
                    </div>
                    <div>
                      <span className="text-primary font-black uppercase text-xl leading-none">
                        {item.title}
                      </span>
                      <p className="text-neutral-500 text-sm mt-2 max-w-sm font-medium">
                        {item.desc}
                      </p>
                    </div>
                  </motion.li>
                ))}
              </ul>
            </div>
            <div className="flex-1 relative p-12 bg-primary-container/20 border-2 border-primary">
              <div className="vertical-tag absolute right-4 top-1/2 -translate-y-1/2 text-[10px] uppercase tracking-[0.4em] opacity-30 origin-right -rotate-90">
                Formalism & New Wave
              </div>
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- remote editorial asset; unchanged from reference landing */}
                <img
                  alt="Code analysis screen"
                  className="grayscale hover:grayscale-0 transition-all duration-1000"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuAY-IXgPunTp20_BCExRzdXWA_CgsfhMJpQGOrFcXe96DltfiOc9-ORxi4PDqmmWVf9XruVb7OmVXzOrlSPf4Fv6RMgWQXt_DmEyGJwhBSnwVef0fAgUuAw8TdSrYreyViKEQSLLV-yRoDsT3SN46NxqdfmTp0sDY_QDE1mmLk87K0075ngQ_k5gbWCfYH0KZFVot9tZFRv3-shPNq8vAGcQHDSQ9aRwegiPNoYGigMrbkhT8r4RgJzRbMYCMZJ3Pv7zaI0h2-a5MQ"
                />
                <div className="absolute -bottom-6 -left-6 bg-primary text-on-primary p-4 border-2 border-primary-container">
                  <span className="text-xs font-black uppercase tracking-widest">
                    Plate 08 / Nordic Brutalism
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section
          id="archive"
          className="py-48 text-center bg-primary text-on-primary overflow-hidden relative scroll-mt-24"
        >
          <div className="grid-pattern absolute inset-0 opacity-10" />
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="max-w-4xl mx-auto px-6 relative z-10"
          >
            <div className="label-caps opacity-40 mb-8 text-on-primary">
              Digital Folio AR-2024
            </div>
            <h2 className="massive-title !text-on-primary mb-12">
              SILENCE <br /> & SPACE.
            </h2>
            <Link
              href="/#features"
              className="inline-block bg-on-primary text-primary px-12 py-5 font-black text-lg tracking-widest uppercase hover:opacity-90 transition-all cursor-pointer"
            >
              Read Full Archive
            </Link>
          </motion.div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-20 px-6 max-w-7xl mx-auto">
        <div className="grid md:grid-cols-4 gap-12 border-t border-primary/10 pt-12">
          <div>
            <div className="label-caps text-primary">Organization</div>
            <div className="text-lg font-black uppercase mt-1 text-primary">
              CodeShield IDE
            </div>
            <p className="mt-4 text-xs opacity-40 text-primary leading-relaxed font-medium">
              Mission critical security for modern engineering teams. Stockholm,
              Sweden.
            </p>
          </div>
          {[
            { title: "Curator", items: ["Marcus V. Arkhé", "Digital Folio"] },
            { title: "Location", items: ["Stockholm", "New York"] },
            { title: "Typography", items: ["Inter", "Neue Haas Grotesk"] },
          ].map((col) => (
            <div key={col.title}>
              <div className="label-caps text-primary">{col.title}</div>
              <ul className="mt-2 space-y-1">
                {col.items.map((item) => (
                  <li
                    key={item}
                    className="text-xs font-black uppercase text-primary/40"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-20 flex justify-between text-[10px] font-bold uppercase tracking-[0.2em] opacity-20 text-primary">
          <p>© 2024 CodeShield IDE Technologies Inc.</p>
          <p>All Systems Operational</p>
        </div>
      </footer>
    </div>
  );
}
