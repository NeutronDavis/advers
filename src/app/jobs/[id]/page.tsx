import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { formatDate, formatNaira } from "@/lib/format";
import {
  boosterJobConditionLabel,
  boosterJobMetaDescription,
  boosterJobSharePath,
  boosterJobShareSummary,
} from "@/lib/booster-job-share";
import { getPublicBoosterJob } from "@/server/data/booster";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const job = await getPublicBoosterJob(id);
  if (!job) {
    return {
      title: "Booster job not found",
      description: "This Advers Booster job could not be found.",
    };
  }

  const description = boosterJobMetaDescription(job);
  const path = boosterJobSharePath(job.id);
  const image = {
    url: `${path}/opengraph-image`,
    width: 1200,
    height: 630,
    alt: `${job.title} — Advers Booster Job`,
  };

  return {
    title: job.title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      locale: "en_NG",
      siteName: "Advers",
      url: path,
      title: `${job.title} | Advers Booster Job`,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: `${job.title} | Advers Booster Job`,
      description,
      images: [image.url],
    },
  };
}

export default async function PublicBoosterJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const job = await getPublicBoosterJob(id);
  if (!job) notFound();

  const condition = boosterJobConditionLabel(job);
  const summary = boosterJobShareSummary(job);
  const isDraft = job.status === "DRAFT";

  return (
    <div className="min-h-screen bg-[var(--surface-page)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--border-default)] bg-[var(--surface-card)]">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="Advers"
              className="h-8 w-auto object-contain"
            />
            <span className="text-lg font-extrabold tracking-tight">
              Advers
            </span>
          </Link>
          <Link
            href="/signup"
            className="btn btn-sm rounded-xl border-none bg-[var(--advers-orange)] font-bold text-[var(--color-primary-content)]"
          >
            Join as AdBooster
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge badge-sm badge-primary badge-soft font-bold">
            {job.categoryLabel}
          </span>
          <span className={`badge badge-sm font-bold ${job.statusBadgeClass}`}>
            {job.statusLabel}
          </span>
          <span className="badge badge-sm badge-ghost border border-[var(--border-default)] font-mono">
            {job.jobNumber}
          </span>
        </div>

        <div className="space-y-3">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            {job.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--advers-orange)]/15 px-3 py-1 font-bold text-[var(--advers-orange)]">
              <MapPin className="h-3.5 w-3.5" />
              {condition}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-card)] px-3 py-1 font-bold text-[var(--text-secondary)] border border-[var(--border-default)]">
              <Briefcase className="h-3.5 w-3.5" />
              Booster job
            </span>
          </div>
          <p className="text-sm text-[var(--text-secondary)]">{summary}</p>
        </div>

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-4">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              <Wallet className="h-3.5 w-3.5" />
              Budget
            </div>
            <div className="mt-1.5 text-xl font-black font-mono">
              {formatNaira(job.budget)}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              {job.paymentModelLabel}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-4">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              <CalendarDays className="h-3.5 w-3.5" />
              Deadline
            </div>
            <div className="mt-1.5 text-sm font-bold">
              {job.deadline ? formatDate(job.deadline) : "Flexible deadline"}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              Posted {formatDate(job.createdAt)}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-4">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Condition
            </div>
            <div className="mt-1.5 text-sm font-bold">
              {job.isRemote ? "Remote" : "On-site"}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              {job.isRemote ? "Work from anywhere" : job.location}
            </div>
          </div>
        </section>

        {isDraft && (
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-4 text-xs text-[var(--text-secondary)]">
            This job has been submitted and is awaiting Advers review before it is
            published to the Booster marketplace.
          </div>
        )}

        <section className="space-y-4 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Briefcase className="h-4 w-4 text-[var(--advers-orange)]" />
            Job brief
          </h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
            {job.description}
          </p>
          {job.scope && (
            <div className="rounded-xl bg-[var(--surface-hover)] p-3 text-xs whitespace-pre-line text-[var(--text-secondary)]">
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wider">
                Scope / work package
              </div>
              {job.scope}
            </div>
          )}
          {job.requiredSkills.length > 0 && (
            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Required skills
              </div>
              <div className="flex flex-wrap gap-1.5">
                {job.requiredSkills.map((skill) => (
                  <span
                    key={skill}
                    className="badge badge-sm border border-[var(--border-default)] bg-[var(--surface-hover)] font-medium"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
          {job.proofRequirements.length > 0 && (
            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Required proof
              </div>
              <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
                {job.proofRequirements.map((item) => (
                  <li key={item} className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--advers-orange)]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {(job.verificationLevel ||
            job.businessProfileName ||
            job.clientName ||
            job.campaignName ||
            job.teamName) && (
            <div className="grid grid-cols-1 gap-2 border-t border-[var(--border-default)] pt-3 text-xs sm:grid-cols-2">
              {job.verificationLevel && (
                <div>
                  <span className="text-[var(--text-secondary)]">
                    Verification:{" "}
                  </span>
                  <span className="font-bold">{job.verificationLevel}</span>
                </div>
              )}
              {job.businessProfileName && (
                <div>
                  <span className="text-[var(--text-secondary)]">
                    Business:{" "}
                  </span>
                  <span className="font-bold">{job.businessProfileName}</span>
                </div>
              )}
              {job.clientName && (
                <div>
                  <span className="text-[var(--text-secondary)]">
                    Advertiser:{" "}
                  </span>
                  <span className="font-bold">{job.clientName}</span>
                </div>
              )}
              {job.campaignName && (
                <div>
                  <span className="text-[var(--text-secondary)]">
                    Campaign:{" "}
                  </span>
                  <span className="font-bold">{job.campaignName}</span>
                </div>
              )}
              {job.teamName && (
                <div>
                  <span className="text-[var(--text-secondary)]">Team: </span>
                  <span className="font-bold">{job.teamName}</span>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-sm font-bold">
              <Sparkles className="h-4 w-4 text-[var(--advers-orange)]" />
              Interested in this job?
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Sign in to your AdBooster account to view the full workspace and
              apply.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/booster/jobs/${job.id}`}
              className="btn btn-sm rounded-xl border-none bg-[var(--advers-orange)] font-bold text-[var(--color-primary-content)] gap-1.5"
            >
              Open in Booster workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/login"
              className="btn btn-sm btn-ghost rounded-xl border border-[var(--border-default)] font-bold"
            >
              Sign in
            </Link>
          </div>
        </section>

        <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
          <Clock className="h-3.5 w-3.5" />
          Job details are provided by the advertiser and reviewed by Advers.
        </div>
      </main>
    </div>
  );
}
