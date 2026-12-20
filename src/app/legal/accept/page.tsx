import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Scale } from "lucide-react";
import { getSession } from "@/lib/session";
import { landingPathForContext } from "@/lib/session-context";
import {
  hasAcceptedCurrentLegalTerms,
  safeNextPath,
} from "@/lib/legal";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/content/legal";
import { privacyDocument, termsDocument } from "@/content/legal";
import AcceptLegalForm from "./AcceptLegalForm";

export const metadata: Metadata = {
  title: "Accept updated terms | Advers",
  robots: { index: false, follow: false },
};

export default async function AcceptLegalPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { next } = await searchParams;
  const destination = safeNextPath(next, landingPathForContext(session.context));

  if (hasAcceptedCurrentLegalTerms(session)) {
    redirect(destination);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-page)] text-[var(--text-primary)]">
      <header className="border-b border-base-300 bg-[var(--surface-page)]">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/logo.png" alt="Advers" width={32} height={32} className="h-8 w-auto" />
            <span className="text-base font-extrabold tracking-tight">Advers</span>
          </Link>
          <Link href="/legal" className="text-[11px] font-bold text-base-content/60 hover:text-primary">
            Legal centre
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center sm:py-16">
        <div className="w-full max-w-lg space-y-5">
          <div className="space-y-2">
            <span className="badge badge-outline gap-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider">
              <Scale className="h-3 w-3" aria-hidden />
              Action required
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Please review our updated terms
            </h1>
            <p className="text-sm leading-6 text-base-content/70">
              We have published the current Terms of Service and Privacy Policy. Confirm your
              acceptance to continue to your workspace.
            </p>
          </div>

          <div className="card rounded-3xl border border-base-300 bg-base-200 p-5 sm:p-7">
            <AcceptLegalForm
              next={destination}
              termsVersion={TERMS_VERSION}
              privacyVersion={PRIVACY_VERSION}
              termsEffective={termsDocument.effectiveLabel}
              privacyEffective={privacyDocument.effectiveLabel}
            />
          </div>

          <p className="text-center text-[11px] text-base-content/50">
            You are signed in as <span className="font-bold">{session.email}</span>.
          </p>
        </div>
      </main>
    </div>
  );
}
