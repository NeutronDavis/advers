"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Music,
  Search,
  Trash2,
} from "lucide-react";
import { formatDate } from "@/lib/format";
import { campaignStatusBadgeClass } from "@/lib/campaign-status";
import { deleteCampaignMediaAssetAction } from "@/server/actions/admin-media";
import type {
  AdminCampaignMediaItem,
  CampaignMediaCleanupData,
} from "@/server/data/admin-media";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function MediaPreview({ item }: { item: AdminCampaignMediaItem }) {
  if (item.kind === "IMAGE") {
    return (
      <img
        src={item.url}
        alt={item.fieldKey || "Campaign media"}
        className="h-32 w-full rounded-xl border border-base-300 bg-base-300 object-contain"
      />
    );
  }
  if (item.kind === "VIDEO") {
    return (
      <video
        controls
        preload="metadata"
        src={item.url}
        className="h-32 w-full rounded-xl border border-base-300 bg-black object-contain"
      />
    );
  }
  if (item.kind === "AUDIO") {
    return (
      <div className="flex h-32 w-full items-center justify-center gap-2 rounded-xl border border-base-300 bg-base-300 p-3">
        <Music className="h-5 w-5 shrink-0 text-primary" />
        <audio controls src={item.url} className="w-full h-8" />
      </div>
    );
  }
  return (
    <div className="flex h-32 w-full items-center justify-center gap-2 rounded-xl border border-base-300 bg-base-300 text-xs font-bold">
      <FileText className="h-6 w-6 text-primary" />
      {item.mime}
    </div>
  );
}

export default function InventoryClient({
  data,
}: {
  data: CampaignMediaCleanupData;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [mediaSearch, setMediaSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [kindFilter, setKindFilter] = useState("ALL");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filteredMedia = useMemo(() => {
    const query = mediaSearch.toLowerCase().trim();
    return data.items.filter((item) => {
      const matchesSearch =
        !query ||
        item.campaignName.toLowerCase().includes(query) ||
        item.campaignNumber.toLowerCase().includes(query) ||
        (item.clientName || "").toLowerCase().includes(query) ||
        (item.businessProfileName || "").toLowerCase().includes(query) ||
        (item.fieldKey || "").toLowerCase().includes(query) ||
        item.assetId.toLowerCase().includes(query) ||
        item.mime.toLowerCase().includes(query);
      const matchesStatus =
        statusFilter === "ALL" || item.campaignStatus === statusFilter;
      const matchesKind = kindFilter === "ALL" || item.kind === kindFilter;
      return matchesSearch && matchesStatus && matchesKind;
    });
  }, [data.items, mediaSearch, statusFilter, kindFilter]);

  const deleteAsset = (item: AdminCampaignMediaItem) => {
    if (
      !window.confirm(
        `Delete this ${item.kind.toLowerCase()} file from Cloudinary?\n\nCampaign: ${item.campaignNumber} — ${item.campaignName}\nSize: ${formatBytes(item.bytes)}`
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    setDeletingId(item.assetId);
    startTransition(async () => {
      const result = await deleteCampaignMediaAssetAction(item.assetId);
      setDeletingId(null);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setNotice("Media file deleted from Cloudinary and removed from the database.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-base-300">
        <div>
          <div className="text-[10px] font-black uppercase tracking-widest text-primary">
            Asset Registry &amp; Storage
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-base-content tracking-tight">
            Media Inventory
          </h1>
          <p className="text-xs sm:text-sm text-base-content/70 mt-0.5">
            Manage Cloudinary media from rejected and completed campaigns.
          </p>
        </div>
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

      <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="card bg-base-200 border border-base-300 rounded-2xl p-4">
              <div className="text-[10px] font-bold uppercase text-base-content/50">
                Cloudinary files
              </div>
              <div className="mt-1 text-2xl font-black">{data.totals.assetCount}</div>
            </div>
            <div className="card bg-base-200 border border-base-300 rounded-2xl p-4">
              <div className="text-[10px] font-bold uppercase text-base-content/50">
                Storage used
              </div>
              <div className="mt-1 text-2xl font-black">
                {formatBytes(data.totals.totalBytes)}
              </div>
            </div>
            <div className="card bg-base-200 border border-base-300 rounded-2xl p-4">
              <div className="text-[10px] font-bold uppercase text-base-content/50">
                Rejected campaigns
              </div>
              <div className="mt-1 text-2xl font-black">
                {data.totals.rejectedCount}
              </div>
            </div>
            <div className="card bg-base-200 border border-base-300 rounded-2xl p-4">
              <div className="text-[10px] font-bold uppercase text-base-content/50">
                Completed campaigns
              </div>
              <div className="mt-1 text-2xl font-black">
                {data.totals.completedCount}
              </div>
            </div>
          </div>

          <div className="card bg-base-200 border border-base-300 rounded-2xl p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative sm:col-span-2">
                <input
                  type="text"
                  value={mediaSearch}
                  onChange={(event) => setMediaSearch(event.target.value)}
                  placeholder="Search campaign, client, asset ID or field..."
                  className="input input-bordered input-sm w-full bg-[var(--surface-input)] border-base-300 rounded-xl pl-9 text-xs"
                />
                <Search className="w-3.5 h-3.5 text-base-content/50 absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="select select-bordered select-sm w-full bg-[var(--surface-input)] border-base-300 text-xs rounded-xl"
                aria-label="Filter by campaign status"
              >
                <option value="ALL">All campaign statuses</option>
                <option value="REJECTED">Rejected campaigns</option>
                <option value="COMPLETED">Completed campaigns</option>
              </select>
              <select
                value={kindFilter}
                onChange={(event) => setKindFilter(event.target.value)}
                className="select select-bordered select-sm w-full bg-[var(--surface-input)] border-base-300 text-xs rounded-xl"
                aria-label="Filter by media kind"
              >
                <option value="ALL">All media types</option>
                <option value="IMAGE">Images</option>
                <option value="VIDEO">Videos</option>
                <option value="AUDIO">Audio</option>
                <option value="DOCUMENT">Documents</option>
              </select>
            </div>
          </div>

          {filteredMedia.length === 0 ? (
            <div className="card bg-base-200 border border-base-300 rounded-3xl p-12 text-center text-xs text-base-content/60">
              {data.items.length === 0
                ? "No Cloudinary media found for rejected or completed campaigns."
                : "No media matches the current filters."}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredMedia.map((item) => (
                <div
                  key={item.assetId}
                  className="card bg-base-200 border border-base-300 rounded-2xl p-4 space-y-3 shadow-xs"
                >
                  <MediaPreview item={item} />

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`badge badge-xs font-bold ${campaignStatusBadgeClass(
                        item.campaignStatus
                      )}`}
                    >
                      {item.campaignStatusLabel}
                    </span>
                    <span className="badge badge-xs badge-primary badge-soft font-bold">
                      {item.kind}
                    </span>
                    <span className="badge badge-xs badge-ghost font-bold">
                      {item.source === "RADIO_BOOKING"
                        ? "Radio booking media"
                        : item.fieldKey || "Campaign media"}
                    </span>
                    <span className="ml-auto font-mono text-[10px] text-base-content/50">
                      {formatBytes(item.bytes)}
                    </span>
                  </div>

                  <div className="space-y-0.5 text-xs">
                    <div className="font-black text-base-content">
                      {item.campaignName}
                    </div>
                    <div className="text-[10px] font-mono text-base-content/50">
                      {item.campaignNumber} · {item.channel}
                    </div>
                    <div className="text-[11px] text-base-content/60">
                      {item.advertiserName}
                      {item.clientName && item.clientName !== item.advertiserName
                        ? ` · ${item.clientName}`
                        : ""}
                      {item.businessProfileName ? ` · ${item.businessProfileName}` : ""}
                    </div>
                  </div>

                  <div className="text-[10px] text-base-content/60">
                    {item.mime}
                    {item.width && item.height ? ` · ${item.width}×${item.height}` : ""}
                    {item.durationSec ? ` · ${item.durationSec}s` : ""} · uploaded{" "}
                    {formatDate(item.createdAt)}
                  </div>

                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block truncate text-[10px] text-primary hover:underline"
                  >
                    {item.url}
                  </a>

                  <div className="flex items-center justify-between gap-2 border-t border-base-300 pt-2">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-xs btn-ghost border border-base-300 rounded-lg font-bold"
                    >
                      Open file
                    </a>
                    <button
                      type="button"
                      onClick={() => deleteAsset(item)}
                      disabled={isPending || deletingId !== null}
                      className="btn btn-xs btn-error rounded-lg font-bold gap-1"
                    >
                      {deletingId === item.assetId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      Delete from Cloudinary
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
    </div>
  );
}
