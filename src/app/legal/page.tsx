import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ExternalLink, FileText, ShieldCheck } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import DraftNotice from "@/components/legal/DraftNotice";
import { LEGAL_DOCUMENTS, OFFICIAL_CHANNELS } from "@/content/legal";

export const metadata: Metadata = {
  title: "Legal centre | Advers",
  description:
    "The Terms of Service and Privacy Policy that govern use of the Advers website, applications, advertising platform and managed services.",
  alternates: { canonical: "/legal" },
};

const ICONS = {
  terms: FileText,
  privacy: ShieldCheck,
} as const;

export default function LegalIndexPage() {
  return (
    <div className="relative flex min-h-screen flex-col bg-[var(--surface-page)] text-[var(--text-primary)]">
      <div className="legal-no-print">
        <Navbar />
      </div>

      <main className="relative z-10 flex-1">
        <section className="border-b border-base-300 bg-[var(--surface-page)]">
          <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-20">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">
              Advers legal
            </p>
            <h1 className="mt-3 max-w-3xl text-3xl font-extrabold tracking-tight text-base-content sm:text-5xl">
              The rules behind the platform.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-base-content/70 sm:text-base">
              Two documents govern how Advers works with you: the Terms of Service for the commercial
              relationship and platform use, and the Privacy Policy for personal information. Both are
              written under the laws of the Federal Republic of Nigeria.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-[1200px] space-y-6 px-4 py-10 sm:px-6 sm:py-16">
          <DraftNotice />

          <div className="grid gap-6 md:grid-cols-2">
            {LEGAL_DOCUMENTS.map((doc) => {
              const Icon = ICONS[doc.slug];
              return (
                <Link
                  key={doc.slug}
                  href={`/legal/${doc.slug}`}
                  className="group card rounded-3xl border border-base-300 bg-base-200 p-6 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-xl sm:p-8"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" aria-hidden />
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <span className="badge badge-outline rounded-full text-[10px] font-bold uppercase tracking-wider">
                        Version {doc.version}
                      </span>
                      <span className="badge badge-outline rounded-full text-[10px] font-bold uppercase tracking-wider">
                        Effective {doc.effectiveLabel}
                      </span>
                    </div>
                  </div>

                  <h2 className="mt-5 text-xl font-extrabold text-base-content sm:text-2xl">
                    {doc.title}
                  </h2>
                  <p className="mt-1 text-xs font-bold uppercase tracking-wider text-primary/80">
                    {doc.subtitle}
                  </p>
                  <p className="mt-3 text-sm leading-7 text-base-content/70">{doc.summary}</p>

                  <div className="mt-5 flex items-center justify-between border-t border-base-300 pt-4">
                    <span className="text-[11px] font-semibold text-base-content/50">
                      {doc.sections.length} sections
                    </span>
                    <span className="flex items-center gap-1.5 text-xs font-bold text-primary">
                      Read
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="rounded-3xl border border-base-300 bg-base-200 p-5 text-xs leading-6 text-base-content/70 sm:p-7">
            <p className="font-bold uppercase tracking-wider text-base-content">Questions</p>
            <p className="mt-2">
              Questions about these documents, a privacy rights request or a suspected fraudulent
              advertisement should go to the contact channels listed inside each document. Include the
              account, Order or campaign reference where relevant.
            </p>
            <p className="mt-2">
              Advers does not ask for passwords, one-time passcodes, private keys or wallet recovery
              phrases, and never requests payment into a personal account.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {OFFICIAL_CHANNELS.map((channel) => (
                <a
                  key={channel.id}
                  href={channel.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-sm gap-2 rounded-xl text-[11px] font-bold"
                >
                  {channel.label}
                  <span className="font-normal text-base-content/50">{channel.handle}</span>
                  <ExternalLink className="h-3 w-3 opacity-50" aria-hidden />
                </a>
              ))}
            </div>
          </div>
        </section>
      </main>

      <div className="legal-no-print">
        <Footer />
      </div>
    </div>
  );
}
