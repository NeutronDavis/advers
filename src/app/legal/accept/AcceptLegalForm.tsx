"use client";

import React, { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { acceptLegalTermsAction } from "@/server/actions/legal";

export default function AcceptLegalForm({
  next,
  termsVersion,
  privacyVersion,
  termsEffective,
  privacyEffective,
}: {
  next: string;
  termsVersion: string;
  privacyVersion: string;
  termsEffective: string;
  privacyEffective: string;
}) {
  const [state, formAction, isPending] = useActionState(
    acceptLegalTermsAction,
    undefined
  );

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="next" value={next} />

      {state?.error ? (
        <div className="alert alert-error rounded-2xl py-3 text-xs">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      ) : null}

      <div className="space-y-3">
        <Link
          href="/legal/terms"
          target="_blank"
          rel="noreferrer"
          className="flex items-start justify-between gap-4 rounded-2xl border border-base-300 bg-base-200 p-4 transition-colors hover:border-primary/40"
        >
          <div>
            <p className="text-sm font-bold text-base-content">Terms of Service</p>
            <p className="mt-0.5 text-[11px] text-base-content/60">
              Version {termsVersion} · Effective {termsEffective}
            </p>
          </div>
          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden />
        </Link>

        <Link
          href="/legal/privacy"
          target="_blank"
          rel="noreferrer"
          className="flex items-start justify-between gap-4 rounded-2xl border border-base-300 bg-base-200 p-4 transition-colors hover:border-primary/40"
        >
          <div>
            <p className="text-sm font-bold text-base-content">Privacy Policy</p>
            <p className="mt-0.5 text-[11px] text-base-content/60">
              Version {privacyVersion} · Effective {privacyEffective}
            </p>
          </div>
          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden />
        </Link>
      </div>

      <label
        htmlFor="legal-accept"
        className="flex cursor-pointer items-start gap-3 rounded-2xl border border-base-300 bg-[var(--surface-hover)] p-4"
      >
        <input
          id="legal-accept"
          name="accept"
          type="checkbox"
          className="checkbox checkbox-primary checkbox-sm mt-0.5"
        />
        <span className="text-xs font-medium leading-6 text-base-content/80">
          I have read and agree to the Terms of Service and Privacy Policy. I understand that
          accepting is recorded with a timestamp and the document version.
        </span>
      </label>

      <button
        type="submit"
        disabled={isPending}
        className="btn btn-primary w-full rounded-xl font-bold"
      >
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Recording acceptance…
          </>
        ) : (
          <>
            <ShieldCheck className="h-4 w-4" aria-hidden />
            Accept and continue
          </>
        )}
      </button>

      <p className="text-center text-[11px] text-base-content/50">
        Changed your mind? You can sign out from the account menu instead.
      </p>
    </form>
  );
}
