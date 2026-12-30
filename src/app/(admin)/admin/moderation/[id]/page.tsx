import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  Image as ImageIcon,
  MapPin,
  Music,
  ShieldCheck,
} from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { formatDate, formatNaira } from "@/lib/format";
import { campaignStatusBadgeClass } from "@/lib/campaign-status";
import { radioBookingStatusBadgeClass, radioBookingStatusLabel } from "@/lib/radio-status";
import { getAdminCampaignModerationDetail } from "@/server/data/admin-moderation";
import ModerationActions from "./ModerationActions";

export const dynamic = "force-dynamic";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default async function AdminCampaignModerationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireStaff();
  const { id } = await params;
  const campaign = await getAdminCampaignModerationDetail(id);
  if (!campaign) notFound();

  const currentAssets = new Set(campaign.media.map((item) => item.url));
  const hasExternalCreative =
    Boolean(campaign.creativeAssetUrl) &&
    !currentAssets.has(campaign.creativeAssetUrl!);

  return (
    <div className="space-y-6 pb-12">
      <Link
        href="/admin/moderation"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-base-content/60 hover:text-base-content"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Campaign Moderation
      </Link>

      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-3 border-b border-base-300">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-primary">
              {campaign.campaignNumber}
            </span>
            <span
              className={`badge badge-sm font-bold ${campaignStatusBadgeClass(
                campaign.status
              )}`}
            >
              {campaign.statusLabel}
            </span>
            <span className="badge badge-sm badge-ghost font-bold">
              {campaign.channel}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {campaign.name}
          </h1>
          <p className="mt-1 text-xs text-base-content/60">
            Advertiser: <span className="font-bold">{campaign.clientName}</span>
            {campaign.businessProfileName ? ` · ${campaign.businessProfileName}` : ""}
            {" · "}Submitted {formatDate(campaign.createdAt)}
          </p>
        </div>
        <div className="text-left lg:text-right">
          <div className="font-mono text-xl font-black">
            {formatNaira(campaign.budget)}
          </div>
          <div className="text-[10px] text-base-content/60">
            {campaign.duration} · {campaign.currency}
          </div>
        </div>
      </div>

      {campaign.archivedAt && (
        <div className="alert alert-warning text-xs rounded-2xl">
          <AlertCircle className="w-4 h-4" />
          <span>
            This campaign was archived on {formatDate(campaign.archivedAt)}. It is
            hidden from default lists but retained for audit and financial history.
          </span>
        </div>
      )}

      <ModerationActions
        campaignId={campaign.id}
        campaignName={campaign.name}
        status={campaign.status}
        statusLabel={campaign.statusLabel}
        budget={campaign.budget}
        hasQuote={campaign.quotes.length > 0}
        archived={Boolean(campaign.archivedAt)}
        radioBooking={
          campaign.radioBooking
            ? { id: campaign.radioBooking.id, status: campaign.radioBooking.status }
            : null
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card bg-base-200 border border-base-300 rounded-2xl p-4 space-y-2 text-xs lg:col-span-2">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <ShieldCheck className="w-4 h-4 text-primary" />
            Campaign details
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="text-[10px] font-bold uppercase text-base-content/50">
                Objective
              </div>
              <div className="font-medium">{campaign.objective}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-base-content/50">
                Channel &amp; location
              </div>
              <div className="font-medium">{campaign.channel}</div>
              <div className="text-base-content/60 flex items-start gap-1">
                <MapPin className="mt-0.5 w-3 h-3 shrink-0" />
                {campaign.targetLocation}
              </div>
              {campaign.inventoryName && (
                <div className="text-primary mt-1">
                  Slot: {campaign.inventoryName}
                  {campaign.inventoryCity ? ` · ${campaign.inventoryCity}` : ""}
                </div>
              )}
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-base-content/50">
                Product / service
              </div>
              <div>{campaign.productService || "Not specified"}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-base-content/50">
                Target audience
              </div>
              <div>{campaign.targetAudience || "Not specified"}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-base-content/50">
                Schedule
              </div>
              <div className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {campaign.startDate ? formatDate(campaign.startDate) : "—"} →{" "}
                {campaign.endDate ? formatDate(campaign.endDate) : "—"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-base-content/50">
                Contact
              </div>
              <div>{campaign.contactName || "—"}</div>
              <div className="text-base-content/60">
                {[campaign.contactEmail, campaign.contactPhone]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </div>
            </div>
          </div>
          {campaign.notes && (
            <div className="p-3 rounded-xl bg-warning/10 border border-warning/20">
              <span className="font-bold">Advertiser notes: </span>
              {campaign.notes}
            </div>
          )}
          {campaign.creativeAssetType && (
            <div className="text-base-content/60">
              Creative type: <span className="font-bold">{campaign.creativeAssetType}</span>
            </div>
          )}
        </div>

        <div className="card bg-base-200 border border-base-300 rounded-2xl p-4 space-y-2 text-xs">
          <h2 className="text-sm font-bold">Status &amp; financials</h2>
          <div className="flex items-center justify-between">
            <span className="text-base-content/60">Quotes</span>
            <span className="font-bold">{campaign.quotes.length}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-base-content/60">Invoices</span>
            <span className="font-bold">{campaign.invoices.length}</span>
          </div>
          {campaign.quotes[0] && (
            <div className="p-2 rounded-lg bg-[var(--surface-hover)]">
              Latest quote: <span className="font-mono font-bold">{campaign.quotes[0].quoteNumber}</span>{" "}
              · {formatNaira(campaign.quotes[0].amount)} · {campaign.quotes[0].status}
            </div>
          )}
          {campaign.invoices[0] && (
            <div className="p-2 rounded-lg bg-[var(--surface-hover)]">
              Latest invoice: <span className="font-mono font-bold">{campaign.invoices[0].invoiceNumber}</span>{" "}
              · {formatNaira(campaign.invoices[0].amount)} · {campaign.invoices[0].status}
            </div>
          )}
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <ImageIcon className="w-4 h-4 text-primary" />
            Provided media ({campaign.media.length})
          </h2>
          {campaign.creativeAssetUrl && (
            <a
              href={campaign.creativeAssetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-bold text-primary hover:underline"
            >
              Open creative URL →
            </a>
          )}
        </div>

        {campaign.media.length === 0 && !hasExternalCreative ? (
          <div className="card bg-base-200 border border-base-300 rounded-2xl p-8 text-center text-xs text-base-content/60">
            No media uploaded for this campaign.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {hasExternalCreative && (
              <div className="card bg-base-200 border border-base-300 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" />
                  <span className="text-xs font-bold">Creative asset URL</span>
                </div>
                <a
                  href={campaign.creativeAssetUrl!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-primary break-all hover:underline"
                >
                  {campaign.creativeAssetUrl}
                </a>
                <div className="text-[10px] text-base-content/60">
                  {campaign.creativeAssetType || "External or legacy creative URL"}
                </div>
              </div>
            )}
            {campaign.media.map((asset) => (
              <div
                key={`${asset.source}-${asset.id}`}
                className="card bg-base-200 border border-base-300 rounded-2xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="badge badge-xs badge-primary badge-soft font-bold">
                    {asset.kind}
                  </span>
                  <span className="badge badge-xs badge-ghost font-bold">
                    {asset.source === "RADIO_BOOKING" ? "Radio booking" : asset.fieldKey || "Campaign media"}
                  </span>
                  <span className="text-[10px] text-base-content/50 font-mono ml-auto">
                    {formatBytes(asset.bytes)}
                  </span>
                </div>

                {asset.kind === "IMAGE" ? (
                  <img
                    src={asset.url}
                    alt="Campaign media"
                    className="w-full h-44 object-contain rounded-xl bg-base-300 border border-base-300"
                  />
                ) : asset.kind === "VIDEO" ? (
                  <video
                    controls
                    preload="metadata"
                    src={asset.url}
                    className="w-full h-44 rounded-xl bg-black object-contain"
                  />
                ) : asset.kind === "AUDIO" ? (
                  <div className="p-3 rounded-xl bg-base-300 flex items-center gap-2">
                    <Music className="w-4 h-4 text-primary shrink-0" />
                    <audio controls src={asset.url} className="w-full h-8" />
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-base-300 flex items-center gap-2 text-xs font-bold">
                    <FileText className="w-5 h-5 text-primary" />
                    {asset.mime}
                  </div>
                )}

                <div className="text-[10px] text-base-content/60 space-y-0.5">
                  <div>{asset.mime}{asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ""}{asset.durationSec ? ` · ${asset.durationSec}s` : ""}</div>
                  <div>Uploaded {formatDate(asset.createdAt)}</div>
                  <a
                    href={asset.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary font-bold hover:underline break-all block"
                  >
                    Open / download from Cloudinary →
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {campaign.radioBooking && (
        <section className="card bg-base-200 border border-base-300 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Clock className="w-4 h-4 text-primary" />
              Radio booking details
            </h2>
            <span
              className={`badge badge-sm font-bold ${radioBookingStatusBadgeClass(
                campaign.radioBooking.status
              )}`}
            >
              {radioBookingStatusLabel(campaign.radioBooking.status)}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <div className="p-3 rounded-xl bg-[var(--surface-hover)]">
              <div className="text-[10px] font-bold uppercase text-base-content/50">
                Station &amp; option
              </div>
              <div className="font-bold mt-0.5">
                {campaign.radioBooking.stationName}
                {campaign.radioBooking.stationFrequency ? ` ${campaign.radioBooking.stationFrequency}` : ""}
              </div>
              <div className="text-base-content/60">
                {[campaign.radioBooking.stationCity, campaign.radioBooking.stationState]
                  .filter(Boolean)
                  .join(", ")}
              </div>
              <div className="text-base-content/60">
                {campaign.radioBooking.categoryName} · {campaign.radioBooking.optionLabel}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--surface-hover)]">
              <div className="text-[10px] font-bold uppercase text-base-content/50">
                Schedule &amp; slot
              </div>
              <div className="font-bold mt-0.5">
                {campaign.radioBooking.airDate}
                {campaign.radioBooking.airTime ? ` at ${campaign.radioBooking.airTime}` : " · time provided by station"}
              </div>
              <div className="text-base-content/60">
                {campaign.radioBooking.timeSlotName || "Flat / no time slot"}
                {campaign.radioBooking.timeSlotWindow ? ` (${campaign.radioBooking.timeSlotWindow})` : ""}
              </div>
              <div className="text-base-content/60">
                Qty {campaign.radioBooking.quantity} ·{" "}
                {campaign.radioBooking.isAlcoholic ? "Alcoholic brand" : "Non-alcoholic brand"}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--surface-hover)]">
              <div className="text-[10px] font-bold uppercase text-base-content/50">
                Pricing
              </div>
              <div className="font-bold font-mono mt-0.5">
                {formatNaira(Number(campaign.radioBooking.grandTotal))}
              </div>
              <div className="text-base-content/60">
                Unit {formatNaira(Number(campaign.radioBooking.unitPrice))} · Sub {formatNaira(Number(campaign.radioBooking.subtotal))}
              </div>
              <div className="text-base-content/60">
                Discount {campaign.radioBooking.discountPercent}% · VAT {campaign.radioBooking.vatPercent}% · Levy {campaign.radioBooking.levyPercent}%
              </div>
            </div>
          </div>
          {campaign.radioBooking.rejectionReason && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-error/10 text-xs text-error">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Rejection reason: {campaign.radioBooking.rejectionReason}</span>
            </div>
          )}
        </section>
      )}

      {campaign.statusEvents.length > 0 && (
        <section className="card bg-base-200 border border-base-300 rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold">Status history</h2>
          <ul className="space-y-2 text-xs">
            {campaign.statusEvents.map((event) => (
              <li key={event.id} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">{event.toStatus}</span>
                  {event.fromStatus ? ` (from ${event.fromStatus})` : ""}
                  <span className="text-base-content/60"> · {formatDate(event.createdAt)}</span>
                  {event.actorName && (
                    <span className="text-base-content/60"> · {event.actorName}</span>
                  )}
                  {event.note && <div className="text-base-content/70 mt-0.5">{event.note}</div>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
