import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Play,
  Scale,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import LegalToc from "@/components/legal/LegalToc";
import LegalSectionBody, { LegalBlockView } from "@/components/legal/LegalSectionBody";
import LegalText from "@/components/legal/LegalText";
import DraftNotice from "@/components/legal/DraftNotice";
import PrintButton from "@/components/legal/PrintButton";
import {
  LEGAL_DOCUMENTS,
  OFFICIAL_CHANNELS,
  getLegalDocument,
  legalContactChannels,
  publicSections,
} from "@/content/legal";

export const dynamicParams = false;

export function generateStaticParams() {
  return LEGAL_DOCUMENTS.map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const doc = getLegalDocument(slug);
  if (!doc) return {};

  return {
    title: `${doc.title} | Advers`,
    description: doc.summary,
    alternates: { canonical: `/legal/${doc.slug}` },
    openGraph: {
      title: `${doc.title} — Advers`,
      description: doc.summary,
      type: "article",
      url: `/legal/${doc.slug}`,
      images: [
        {
          url: "/logo.png",
          width: 500,
          height: 500,
          alt: "Advers logo",
        },
      ],
    },
  };
}

const CHANNEL_ICONS = {
  email: Mail,
  phone: Phone,
  address: MapPin,
} as const;

const SOCIAL_ICONS = {
  x: ExternalLink,
  whatsapp: MessageCircle,
  youtube: Play,
} as const;

export default async function LegalDocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = getLegalDocument(slug);
  if (!doc) notFound();

  const schedules = publicSections(doc);
  const toc = [
    ...doc.sections.map((section) => ({
      id: section.id,
      label: `${section.number}. ${section.title}`,
    })),
    ...schedules.map((schedule) => ({
      id: schedule.id,
      label: `Schedule ${schedule.number}. ${schedule.title}`,
    })),
  ];
  const other = LEGAL_DOCUMENTS.find((item) => item.slug !== doc.slug);
  const channels = legalContactChannels();

  return (
    <div id="top" className="relative flex min-h-screen flex-col bg-[var(--surface-page)] text-[var(--text-primary)]">
      <div className="legal-no-print">
        <Navbar />
      </div>

      <main className="relative z-10 flex-1">
        <header className="border-b border-base-300 bg-[var(--surface-page)]">
          <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 sm:py-14">
            <nav aria-label="Breadcrumb" className="breadcrumbs mb-5 text-[11px] text-base-content/50">
              <ul>
                <li>
                  <Link href="/" className="hover:text-primary">
                    Home
                  </Link>
                </li>
                <li>
                  <Link href="/legal" className="hover:text-primary">
                    Legal
                  </Link>
                </li>
                <li className="font-bold text-base-content/70">{doc.title}</li>
              </ul>
            </nav>

            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl space-y-3">
                <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-primary">
                  <Scale className="h-3.5 w-3.5" aria-hidden />
                  Advers legal
                </p>
                <h1 className="text-3xl font-extrabold tracking-tight text-base-content sm:text-5xl">
                  {doc.title}
                </h1>
                <p className="text-sm text-base-content/70 sm:text-base">{doc.subtitle}</p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="badge badge-outline rounded-full text-[10px] font-bold uppercase tracking-wider">
                    Version {doc.version}
                  </span>
                  <span className="badge badge-outline rounded-full text-[10px] font-bold uppercase tracking-wider">
                    Effective <time dateTime={doc.effectiveDate}>{doc.effectiveLabel}</time>
                  </span>
                  <span className="badge badge-outline rounded-full text-[10px] font-bold uppercase tracking-wider">
                    {doc.jurisdiction}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <PrintButton />
                <Link
                  href="/legal"
                  className="btn btn-ghost btn-sm rounded-xl gap-2 text-xs font-bold"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                  All legal documents
                </Link>
              </div>
            </div>
          </div>
        </header>

        <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-14">
          <aside className="legal-toc lg:sticky lg:top-24 lg:h-fit">
            <LegalToc items={toc} />
          </aside>

          <article className="legal-article min-w-0 space-y-8">
            <DraftNotice />

            {doc.banner ? (
              <div className="alert alert-warning items-start rounded-2xl">
                <Scale className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <div className="space-y-1.5">
                  <p className="text-xs font-black uppercase tracking-wider">
                    {doc.banner.title}
                  </p>
                  <p className="text-sm leading-6">
                    <LegalText text={doc.banner.body} />
                  </p>
                </div>
              </div>
            ) : null}

            {doc.intro ? (
              <section id="introduction" className="scroll-mt-28 space-y-4">
                <h2 className="text-base font-black uppercase tracking-wide text-base-content sm:text-lg">
                  {doc.intro.heading}
                </h2>
                <div className="space-y-4">
                  {doc.intro.blocks.map((block, index) => (
                    <LegalBlockView key={index} block={block} />
                  ))}
                </div>
              </section>
            ) : null}

            <div className="divider my-2" />

            {doc.sections.map((section) => (
              <div key={section.id} className="border-b border-base-300 pb-8 last:border-none">
                <LegalSectionBody section={section} />
              </div>
            ))}

            {schedules.length > 0 ? (
              <section className="space-y-8 pt-2">
                <h2 className="text-lg font-black uppercase tracking-wide text-base-content sm:text-xl">
                  Schedules
                </h2>
                {schedules.map((schedule) => (
                  <div key={schedule.id} className="border-b border-base-300 pb-8 last:border-none">
                    <LegalSectionBody section={schedule} />
                  </div>
                ))}
              </section>
            ) : null}

            <div className="card rounded-3xl border border-base-300 bg-base-200 p-5 sm:p-7">
              <h2 className="text-sm font-black uppercase tracking-wider text-base-content">
                Contact and notices
              </h2>
              <p className="mt-2 text-xs leading-6 text-base-content/70">
                Keep these channels monitored. Include the account, Order or campaign reference and
                never send passwords, one-time passcodes, full card numbers or wallet recovery
                phrases.
              </p>

              <div className="mt-5 space-y-2.5">
                <p className="text-[10px] font-black uppercase tracking-wider text-base-content/50">
                  Official Advers channels
                </p>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {OFFICIAL_CHANNELS.map((channel) => {
                    const Icon = SOCIAL_ICONS[channel.id];
                    return (
                      <a
                        key={channel.id}
                        href={channel.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group rounded-2xl border border-base-300 bg-base-200 p-3.5 transition-colors hover:border-primary/40"
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-xs font-bold text-base-content">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
                              <Icon className="h-3.5 w-3.5" aria-hidden />
                            </span>
                            {channel.label}
                          </span>
                          <ExternalLink
                            className="h-3 w-3 shrink-0 text-base-content/30 transition-colors group-hover:text-primary"
                            aria-hidden
                          />
                        </span>
                        <span className="mt-1.5 block truncate text-xs font-semibold text-base-content/70">
                          {channel.handle}
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-5 text-base-content/50">
                          {channel.description}
                        </span>
                      </a>
                    );
                  })}
                </div>
                <p className="text-[11px] leading-5 text-base-content/50">
                  Only these channels are operated or authorised by Advers. They are for general
                  enquiries and updates, not for legal notices or privacy rights requests.
                </p>
              </div>

              {channels.length > 0 ? (
                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  {channels.map((channel) => {
                    const Icon = CHANNEL_ICONS[channel.kind];
                    const value = channel.value as string;
                    return (
                      <div
                        key={channel.label}
                        className="flex items-start gap-2.5 rounded-2xl border border-base-300 bg-base-200 p-3"
                      >
                        <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                        <div className="min-w-0">
                          <dt className="text-[10px] font-bold uppercase tracking-wider text-base-content/50">
                            {channel.label}
                          </dt>
                          <dd className="truncate text-xs font-semibold text-base-content">
                            {channel.kind === "email" ? (
                              <a href={`mailto:${value}`} className="link link-hover">
                                {value}
                              </a>
                            ) : (
                              value
                            )}
                          </dd>
                        </div>
                      </div>
                    );
                  })}
                </dl>
              ) : (
                <p className="mt-4 rounded-2xl border border-dashed border-base-300 p-3 text-xs text-base-content/60">
                  Contact channels appear here once the company profile is completed.
                </p>
              )}

              <p className="mt-4 flex items-center gap-2 text-[11px] font-semibold text-base-content/60">
                <Globe className="h-3.5 w-3.5" aria-hidden />
                <a href={doc.website} className="link link-hover">
                  {doc.website}
                </a>
                <span aria-hidden>·</span>
                {doc.tagline}
              </p>
            </div>

            {other ? (
              <Link
                href={`/legal/${other.slug}`}
                className="group flex items-center justify-between gap-4 rounded-3xl border border-base-300 p-5 transition-colors hover:border-primary/40 hover:bg-[var(--surface-hover)]"
              >
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-base-content/40">
                    Also read
                  </p>
                  <p className="text-sm font-bold text-base-content">{other.title}</p>
                  <p className="mt-0.5 text-xs text-base-content/60">{other.subtitle}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            ) : null}

            <div className="flex items-center justify-between border-t border-base-300 pt-6 text-[11px] text-base-content/50">
              <span>
                {doc.title} · Version {doc.version} · Effective {doc.effectiveLabel}
              </span>
              <a href="#top" className="flex items-center gap-1 font-bold hover:text-primary">
                Back to top
                <ChevronRight className="h-3 w-3 -rotate-90" aria-hidden />
              </a>
            </div>
          </article>
        </div>
      </main>

      <div className="legal-no-print">
        <Footer />
      </div>
    </div>
  );
}
