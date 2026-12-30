"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { formatNaira } from "@/lib/format";
import { normalizeCampaignStatus } from "@/lib/campaign-status";
import {
  createCampaignQuoteAction,
  rejectCampaignAction,
  requestCampaignRevisionAction,
  startCampaignReviewAction,
} from "@/server/actions/admin-campaigns";
import {
  approveRadioBookingAction,
  rejectRadioBookingAction,
} from "@/server/actions/radio-bookings";
import {
  approveCampaignAction,
  archiveCampaignAction,
  resumeCampaignAction,
  suspendCampaignAction,
} from "@/server/actions/admin-campaign-management";
import { radioBookingStatusLabel } from "@/lib/radio-status";

type ActionResult = { success: true } | { success: false; error: string };

const EMPTY_QUOTE = {
  mediaCost: "",
  adversFee: "",
  productionCost: "",
  logisticsCost: "",
  smsCost: "",
  taxAmount: "",
  notes: "",
  expiresInDays: "7",
};

export default function ModerationActions({
  campaignId,
  campaignName,
  status,
  statusLabel,
  budget,
  hasQuote,
  archived,
  radioBooking,
}: {
  campaignId: string;
  campaignName: string;
  status: string;
  statusLabel: string;
  budget: number;
  hasQuote: boolean;
  archived: boolean;
  radioBooking: { id: string; status: string } | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteForm, setQuoteForm] = useState(EMPTY_QUOTE);

  const run = (action: () => Promise<ActionResult>, message: string) => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await action();
      if (!result.success) {
        setError(result.error);
        return;
      }
      setNotice(message);
      setQuoteOpen(false);
      router.refresh();
    });
  };

  const normalized = normalizeCampaignStatus(status);
  const isRadioBooking = Boolean(radioBooking);
  const canStartReview = !archived && !isRadioBooking && normalized === "SUBMITTED";
  const canApprove =
    !archived &&
    !isRadioBooking &&
    ["SUBMITTED", "UNDER_REVIEW", "QUOTE_REQUIRED", "AWAITING_APPROVAL"].includes(
      normalized
    );
  const canQuote =
    !archived &&
    !isRadioBooking &&
    !hasQuote &&
    ["UNDER_REVIEW", "QUOTE_REQUIRED"].includes(normalized);
  const canDecide =
    !archived &&
    !isRadioBooking &&
    [
      "SUBMITTED",
      "UNDER_REVIEW",
      "QUOTE_REQUIRED",
      "PENDING_REVIEW",
      "REVISION_REQUESTED",
    ].includes(normalized);
  const canSuspend =
    !archived && ["CONFIRMED", "IN_PROGRESS"].includes(normalized);
  const canResume = !archived && normalized === "ON_HOLD";
  const canArchive = !archived;

  const openQuote = () => {
    setError(null);
    setNotice(null);
    setQuoteForm({
      mediaCost: String(Math.round(budget * 0.8)),
      adversFee: String(Math.round(budget * 0.2)),
      productionCost: "0",
      logisticsCost: "0",
      smsCost: "0",
      taxAmount: "0",
      notes: "",
      expiresInDays: "7",
    });
    setQuoteOpen(true);
  };

  const quoteTotal =
    Number(quoteForm.mediaCost || 0) +
    Number(quoteForm.adversFee || 0) +
    Number(quoteForm.productionCost || 0) +
    Number(quoteForm.logisticsCost || 0) +
    Number(quoteForm.smsCost || 0) +
    Number(quoteForm.taxAmount || 0);

  const submitQuote = () => {
    run(
      () =>
        createCampaignQuoteAction({
          campaignId,
          mediaCost: Number(quoteForm.mediaCost || 0),
          adversFee: Number(quoteForm.adversFee || 0),
          productionCost: Number(quoteForm.productionCost || 0),
          logisticsCost: Number(quoteForm.logisticsCost || 0),
          smsCost: Number(quoteForm.smsCost || 0),
          taxAmount: Number(quoteForm.taxAmount || 0),
          notes: quoteForm.notes,
          expiresInDays: Number(quoteForm.expiresInDays || 7),
        }),
      `Quote issued for ${campaignName}.`
    );
  };

  return (
    <div className="card bg-base-200 border border-base-300 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold">Moderation actions</h2>
        {radioBooking && (
          <span className="badge badge-sm badge-ghost font-bold">
            Booking: {radioBookingStatusLabel(radioBooking.status)}
          </span>
        )}
      </div>

      {error && (
        <div className="alert alert-error text-xs rounded-2xl">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="alert alert-success text-xs rounded-2xl">
          <CheckCircle2 className="w-4 h-4" />
          <span>{notice}</span>
        </div>
      )}

      {!archived && radioBooking?.status === "IN_REVIEW" && (
        <div className="flex flex-wrap items-center justify-end gap-2 p-3 rounded-xl border border-primary/30 bg-primary/5">
          <button
            type="button"
            onClick={() => {
              const reason = window.prompt(
                "Reason for rejecting this radio booking:"
              );
              if (!reason) return;
              run(
                () =>
                  rejectRadioBookingAction({
                    bookingId: radioBooking.id,
                    reason,
                  }),
                `${campaignName} radio booking rejected.`
              );
            }}
            disabled={isPending}
            className="btn btn-sm btn-ghost text-error rounded-xl text-xs font-bold gap-1.5"
          >
            <XCircle className="w-4 h-4" />
            Reject booking
          </button>
          <button
            type="button"
            onClick={() =>
              run(
                () => approveRadioBookingAction(radioBooking.id),
                "Radio booking approved. Pending invoice created for client payment."
              )
            }
            disabled={isPending}
            className="btn btn-sm btn-primary rounded-xl text-xs font-bold gap-1.5"
          >
            {isPending ? (
              <span className="loading loading-spinner loading-xs" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            Approve radio booking
          </button>
        </div>
      )}

      {quoteOpen && (
        <div className="p-4 rounded-2xl border border-primary/30 bg-primary/5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold text-base-content flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-primary" />
              Create itemised quote
            </div>
            <button
              type="button"
              onClick={() => setQuoteOpen(false)}
              className="btn btn-xs btn-ghost rounded-lg"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {[
              { key: "mediaCost", label: "Media placement" },
              { key: "adversFee", label: "Advers service fee" },
              { key: "productionCost", label: "Production" },
              { key: "logisticsCost", label: "Logistics" },
              { key: "smsCost", label: "SMS delivery" },
              { key: "taxAmount", label: "Taxes / charges" },
            ].map((field) => (
              <label key={field.key} className="space-y-1">
                <span className="text-[10px] font-bold text-base-content/70">
                  {field.label}
                </span>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={quoteForm[field.key as keyof typeof EMPTY_QUOTE]}
                  onChange={(event) =>
                    setQuoteForm((current) => ({
                      ...current,
                      [field.key]: event.target.value,
                    }))
                  }
                  className="input input-bordered input-sm w-full text-xs rounded-lg"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] font-bold text-base-content/70">
                Expires in days
              </span>
              <input
                type="number"
                min="1"
                max="60"
                value={quoteForm.expiresInDays}
                onChange={(event) =>
                  setQuoteForm((current) => ({
                    ...current,
                    expiresInDays: event.target.value,
                  }))
                }
                className="input input-bordered input-sm w-full text-xs rounded-lg"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold text-base-content/70">
                Quote notes
              </span>
              <input
                type="text"
                value={quoteForm.notes}
                onChange={(event) =>
                  setQuoteForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                placeholder="Optional notes for the advertiser"
                className="input input-bordered input-sm w-full text-xs rounded-lg"
              />
            </label>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-primary/20">
            <div className="text-xs font-bold text-base-content">
              Total: <span className="font-mono">{formatNaira(quoteTotal)}</span>
            </div>
            <button
              type="button"
              onClick={submitQuote}
              disabled={isPending || quoteTotal <= 0}
              className="btn btn-sm btn-primary rounded-xl text-xs font-bold gap-1.5"
            >
              {isPending ? (
                <span className="loading loading-spinner loading-xs" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              Issue quote
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {archived && (
          <span className="badge badge-sm badge-ghost font-bold">Archived</span>
        )}
        {canStartReview && (
          <button
            type="button"
            onClick={() =>
              run(
                () => startCampaignReviewAction(campaignId),
                `${campaignName} moved into review.`
              )
            }
            disabled={isPending}
            className="btn btn-sm btn-ghost border border-base-300 rounded-xl text-xs font-bold gap-1.5"
          >
            <Clock className="w-4 h-4" />
            Start review
          </button>
        )}

        {canQuote && (
          <button
            type="button"
            onClick={openQuote}
            disabled={isPending}
            className="btn btn-sm btn-ghost border border-base-300 rounded-xl text-xs font-bold gap-1.5"
          >
            <FileText className="w-4 h-4" />
            Issue quote
          </button>
        )}

        {canApprove && (
          <button
            type="button"
            onClick={() =>
              run(
                () => approveCampaignAction(campaignId),
                `${campaignName} approved. Invoice created and advertiser notified to pay.`
              )
            }
            disabled={isPending}
            className="btn btn-sm btn-primary rounded-xl text-xs font-bold gap-1.5"
          >
            {isPending ? (
              <span className="loading loading-spinner loading-xs" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            Approve
          </button>
        )}

        {canSuspend && (
          <button
            type="button"
            onClick={() => {
              const reason = window.prompt("Reason for suspending this campaign:");
              if (reason === null) return;
              run(
                () => suspendCampaignAction(campaignId, reason || undefined),
                `${campaignName} suspended.`
              );
            }}
            disabled={isPending}
            className="btn btn-sm btn-ghost text-warning rounded-xl text-xs font-bold gap-1.5"
          >
            <Clock className="w-4 h-4" />
            Suspend
          </button>
        )}

        {canResume && (
          <button
            type="button"
            onClick={() =>
              run(
                () => resumeCampaignAction(campaignId),
                `${campaignName} resumed.`
              )
            }
            disabled={isPending}
            className="btn btn-sm btn-primary rounded-xl text-xs font-bold gap-1.5"
          >
            <Clock className="w-4 h-4" />
            Resume
          </button>
        )}

        {canDecide && (
          <>
            <button
              type="button"
              onClick={() => {
                const note = window.prompt("Describe the revision required:");
                if (!note) return;
                run(
                  () => requestCampaignRevisionAction(campaignId, note),
                  `Revision requested for ${campaignName}.`
                );
              }}
              disabled={isPending}
              className="btn btn-sm btn-ghost text-warning rounded-xl text-xs font-bold gap-1.5"
            >
              <ChevronDown className="w-4 h-4" />
              Request revision
            </button>
            <button
              type="button"
              onClick={() => {
                const reason = window.prompt(
                  "Reason for rejecting this campaign:"
                );
                if (!reason) return;
                run(
                  () => rejectCampaignAction(campaignId, reason),
                  `${campaignName} rejected.`
                );
              }}
              disabled={isPending}
              className="btn btn-sm btn-ghost text-error rounded-xl text-xs font-bold gap-1.5"
            >
              <XCircle className="w-4 h-4" />
              Reject
            </button>
          </>
        )}

        {canArchive && (
          <button
            type="button"
            onClick={() => {
              if (
                !window.confirm(
                  "Archive this campaign? It will be hidden from default lists but financial/audit history is preserved."
                )
              ) {
                return;
              }
              run(
                () => archiveCampaignAction(campaignId),
                `${campaignName} archived.`
              );
            }}
            disabled={isPending}
            className="btn btn-sm btn-ghost text-error rounded-xl text-xs font-bold gap-1.5"
          >
            <XCircle className="w-4 h-4" />
            Archive
          </button>
        )}

        {!archived &&
          !canStartReview &&
          !canApprove &&
          !canQuote &&
          !canDecide &&
          !canSuspend &&
          !canResume &&
          radioBooking?.status !== "IN_REVIEW" && (
            <span className="badge badge-sm badge-ghost font-bold gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              {radioBooking
                ? radioBookingStatusLabel(radioBooking.status)
                : statusLabel}
            </span>
          )}
      </div>
    </div>
  );
}
