"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { formatDate, formatNaira } from "@/lib/format";
import {
  radioBookingStatusBadgeClass,
  radioBookingStatusLabel,
} from "@/lib/radio-status";
import type { AdminRadioBookingView } from "@/server/data/radio";
import {
  approveRadioBookingAction,
  rejectRadioBookingAction,
} from "@/server/actions/radio-bookings";

const FILTERS = [
  { value: "ALL", label: "All" },
  { value: "IN_REVIEW", label: "In Review" },
  { value: "APPROVED", label: "Approved" },
  { value: "PAID", label: "Paid" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
];

function money(value: string): string {
  const numeric = Number(value);
  return formatNaira(Number.isFinite(numeric) ? numeric : 0);
}

export default function RadioBookingsPanel({
  bookings,
}: {
  bookings: AdminRadioBookingView[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [filter, setFilter] = useState("ALL");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(
    () => bookings.filter((booking) => filter === "ALL" || booking.status === filter),
    [bookings, filter]
  );

  const approve = (booking: AdminRadioBookingView) => {
    setError(null);
    setNotice(null);
    setBusyId(booking.id);
    startTransition(async () => {
      const result = await approveRadioBookingAction(booking.id);
      setBusyId(null);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setNotice(
        `Booking approved. A pending invoice was created and the client's payment button is now enabled.`
      );
      router.refresh();
    });
  };

  const reject = (booking: AdminRadioBookingView) => {
    const reason = window.prompt("Reason for rejecting this radio booking:");
    if (!reason || !reason.trim()) return;
    setError(null);
    setNotice(null);
    setBusyId(booking.id);
    startTransition(async () => {
      const result = await rejectRadioBookingAction({
        bookingId: booking.id,
        reason: reason.trim(),
      });
      setBusyId(null);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setNotice("Booking rejected and the advertiser has been notified.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <div className="card bg-base-200 border border-base-300 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <div>
          <h2 className="text-base font-bold text-base-content">Radio Bookings</h2>
          <p className="text-xs text-base-content/60">
            Radio bookings submitted by clients. Approving creates a pending
            invoice for the quoted total and enables payment for the client.
          </p>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setFilter(item.value)}
              className={`btn btn-xs sm:btn-sm rounded-xl text-xs font-bold ${
                filter === item.value
                  ? "bg-[var(--surface-active-nav)] text-[var(--advers-orange)] border-none"
                  : "btn-ghost border border-base-300"
              }`}
            >
              {item.label}
              <span className="badge badge-xs badge-ghost">
                {item.value === "ALL"
                  ? bookings.length
                  : bookings.filter((booking) => booking.status === item.value).length}
              </span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="alert alert-error text-xs rounded-xl">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="alert alert-success text-xs rounded-xl">
          <CheckCircle2 className="w-4 h-4" />
          <span>{notice}</span>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="card bg-base-200 border border-base-300 rounded-2xl p-10 text-center text-xs text-base-content/60">
          No radio bookings in this view.
        </div>
      ) : (
        filtered.map((booking) => (
          <div
            key={booking.id}
            className="card bg-base-200 border border-base-300 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4"
          >
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 pb-3 border-b border-base-300">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-primary">
                    {booking.campaignNumber}
                  </span>
                  <span
                    className={`badge badge-sm font-bold ${radioBookingStatusBadgeClass(
                      booking.status
                    )}`}
                  >
                    {radioBookingStatusLabel(booking.status)}
                  </span>
                  {booking.invoice && (
                    <span
                      className={`badge badge-sm font-bold ${
                        booking.invoice.status === "PAID"
                          ? "badge-success badge-soft"
                          : "badge-warning badge-soft"
                      }`}
                    >
                      Invoice {booking.invoice.status}
                    </span>
                  )}
                </div>
                <h3 className="text-sm font-black text-base-content mt-1">
                  {booking.stationName}
                  {booking.stationFrequency ? ` ${booking.stationFrequency}` : ""}
                  {" · "}
                  {booking.categoryName} — {booking.optionLabel}
                </h3>
                <div className="text-[11px] text-base-content/60">
                  {booking.advertiserName}
                  {booking.advertiserEmail ? ` (${booking.advertiserEmail})` : ""}
                  {" · "}Submitted {formatDate(booking.createdAt)}
                </div>
              </div>
              <div className="text-left lg:text-right">
                <div className="text-lg font-black font-mono text-base-content">
                  {money(booking.grandTotal)}
                </div>
                <div className="text-[10px] text-base-content/60">
                  {booking.currency} · Qty {booking.quantity}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[var(--surface-hover)] space-y-1">
                <div className="text-[10px] font-bold uppercase text-base-content/50">
                  Schedule
                </div>
                <div className="font-bold text-base-content">
                  {booking.airDate}
                  {booking.airTime ? ` at ${booking.airTime}` : ""}
                </div>
                <div className="text-[11px] text-base-content/60">
                  Slot: {booking.timeSlotName || "Flat / no time slot"}
                  {booking.slotWasAlcoholOverride
                    ? " (alcohol override applied)"
                    : ""}
                </div>
                {!booking.airTime && (
                  <div className="text-[11px] text-base-content/60">
                    Air time: Provided by station
                  </div>
                )}
                <div className="text-[11px] text-base-content/60">
                  {booking.isAlcoholic ? "Alcoholic brand" : "Non-alcoholic brand"}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[var(--surface-hover)] space-y-1">
                <div className="text-[10px] font-bold uppercase text-base-content/50">
                  Pricing
                </div>
                <div className="text-[11px] text-base-content/70">
                  Unit: {money(booking.unitPrice)} × {booking.quantity} ={" "}
                  {money(booking.subtotal)}
                </div>
                <div className="text-[11px] text-base-content/70">
                  Surcharges: {money(booking.surchargeTotal)}
                </div>
                <div className="text-[11px] text-base-content/70">
                  Discount: {booking.discountPercent}% ({money(booking.discountAmount)})
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[var(--surface-hover)] space-y-1">
                <div className="text-[10px] font-bold uppercase text-base-content/50">
                  Taxes &amp; total
                </div>
                <div className="text-[11px] text-base-content/70">
                  VAT {booking.vatPercent}%: {money(booking.vatAmount)}
                </div>
                <div className="text-[11px] text-base-content/70">
                  NBC levy {booking.levyPercent}%: {money(booking.levyAmount)}
                </div>
                <div className="text-xs font-bold text-base-content">
                  Grand total: {money(booking.grandTotal)}
                </div>
              </div>
            </div>

            {booking.mediaAsset && (
              <div className="p-3 rounded-xl bg-[var(--surface-hover)] space-y-2">
                <div className="text-[10px] font-bold uppercase text-base-content/50">
                  Submitted audio — MP3
                </div>
                <audio
                  controls
                  src={booking.mediaAsset.url}
                  className="w-full h-9"
                />
                <a
                  href={booking.mediaAsset.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-bold text-primary underline"
                >
                  Open / download audio
                </a>
              </div>
            )}

            {booking.surcharges.length > 0 && (
              <div className="text-[11px] text-base-content/70">
                Surcharges:{" "}
                {booking.surcharges
                  .map((item) => `${item.name} (${item.percent}%: ${money(item.amount)})`)
                  .join(", ")}
              </div>
            )}

            {booking.rejectionReason && (
              <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-[11px] text-base-content/80">
                Rejection reason: {booking.rejectionReason}
              </div>
            )}

            {booking.status === "IN_REVIEW" && (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-base-300">
                <button
                  type="button"
                  onClick={() => reject(booking)}
                  disabled={isPending && busyId === booking.id}
                  className="btn btn-sm btn-ghost text-base-content/70 hover:text-error rounded-xl text-xs font-bold gap-1.5"
                >
                  <XCircle className="w-4 h-4" />
                  Reject booking
                </button>
                <button
                  type="button"
                  onClick={() => approve(booking)}
                  disabled={isPending && busyId === booking.id}
                  className="btn btn-sm btn-primary rounded-xl text-xs font-bold gap-1.5"
                >
                  {isPending && busyId === booking.id ? (
                    <span className="loading loading-spinner loading-xs" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  Approve booking
                </button>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
