import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteNav } from "@/components/landing/site-nav";

export const metadata: Metadata = {
  title: "Pricing — CodeShield IDE",
  description: "Plans and usage for CodeShield IDE.",
};

const tiers = [
  {
    name: "Studio",
    price: "Free",
    period: "",
    blurb: "Individuals and small experiments.",
    bullets: [
      "GitHub sign-in & dashboard",
      "Clone repos into your workspace",
      "Heuristic + optional OpenAI scans",
      "Community support",
    ],
  },
  {
    name: "Atelier",
    price: "Contact",
    period: "",
    blurb: "Teams that need policy, SSO, and dedicated capacity.",
    bullets: [
      "Everything in Studio",
      "Org-wide reporting & retention",
      "Custom models & VPC deployment",
      "SLA & onboarding",
    ],
    highlight: true,
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-background text-on-background">
      <SiteNav current="pricing" />
      <main className="grid-pattern pt-28 lg:pt-32 pb-24 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="label-caps mb-6">Commercial register</div>
          <h1 className="text-4xl md:text-5xl font-black uppercase tracking-tighter text-primary mb-6">
            Pricing
          </h1>
          <p className="text-neutral-600 text-lg leading-relaxed font-medium max-w-2xl mb-20">
            Start free. Scale when security becomes a first-class lane in your
            delivery pipeline — we will meet you there.
          </p>

          <div className="grid md:grid-cols-2 gap-1 border-t border-primary">
            {tiers.map((tier) => (
              <div
                key={tier.name}
                className={`editorial-card flex flex-col justify-between min-h-[420px] ${
                  tier.highlight ? "md:border-l-0 md:border-t-0 border-primary bg-primary-container/40" : ""
                }`}
              >
                <div>
                  <div className="label-caps opacity-40 mb-4">{tier.name}</div>
                  <div className="text-4xl font-black uppercase text-primary mb-2">
                    {tier.price}
                  </div>
                  {tier.period ? (
                    <div className="text-sm text-neutral-500 mb-6">{tier.period}</div>
                  ) : (
                    <div className="h-6 mb-6" />
                  )}
                  <p className="text-neutral-600 text-sm font-medium mb-8">
                    {tier.blurb}
                  </p>
                  <ul className="space-y-3 text-sm text-neutral-600 font-medium">
                    {tier.bullets.map((b) => (
                      <li key={b} className="flex gap-2">
                        <span className="text-primary font-black">·</span>
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-10 pt-8 border-t border-primary/10">
                  <Link
                    href="/dashboard"
                    className="inline-block w-full text-center bg-primary text-on-primary py-4 text-xs font-black uppercase tracking-widest no-underline hover:opacity-90 transition-all"
                  >
                    {tier.highlight ? "Talk to us" : "Get started"}
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-16 text-xs text-neutral-500 max-w-2xl leading-relaxed">
            OpenAI usage for scans, explanations, and fixes is billed through your
            own API key where configured. Enterprise terms, DPAs, and invoicing
            are available for Atelier — email your procurement contact after
            &quot;Talk to us&quot;.
          </p>

          <div className="mt-12">
            <Link href="/features" className="text-sm font-bold uppercase tracking-widest text-primary/60 hover:text-primary no-underline">
              ← Features
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
