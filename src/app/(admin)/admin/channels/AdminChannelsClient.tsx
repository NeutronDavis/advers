"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Layers,
  MapPin,
  Plus,
  Radio,
  Ruler,
  Trash2,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { CHANNEL_CATALOG, type ChannelTypeValue } from "@/lib/channels";
import { formatNaira } from "@/lib/format";
import type {
  AdminChannelInventoryDTO,
  AdminChannelSlotDTO,
  AdminChannelSpecDTO,
  AdminChannelsData,
} from "@/server/data/admin-channels";
import { uploadMediaFileDirect } from "@/lib/upload-client";
import {
  deleteChannelInventoryAction,
  deleteChannelSlotAction,
  deleteChannelSpecAction,
  saveChannelInventoryAction,
  saveChannelSlotAction,
  saveChannelSpecAction,
  updateChannelRateAction,
} from "@/server/actions/admin-channels";

const MEDIA_INVENTORY_CHANNELS: ChannelTypeValue[] = [
  "DIGITAL_BILLBOARD",
  "STATIC_BILLBOARD",
  "TELEVISION",
  "NEWSPAPER",
  "PODCAST",
];

const BILLBOARD_CHANNELS: ChannelTypeValue[] = [
  "DIGITAL_BILLBOARD",
  "STATIC_BILLBOARD",
];

const UNIT_OPTIONS = [
  "per_day",
  "per_week",
  "per_month",
  "per_spot_15s",
  "per_spot_30s",
  "per_spot_60s",
  "per_issue",
  "per_episode",
  "per_campaign",
];

const BILLBOARD_UNIT_OPTIONS = ["per_day", "per_week", "per_month"];

const ORIENTATION_LABELS: Record<string, string> = {
  PORTRAIT: "Portrait",
  LANDSCAPE: "Landscape",
};

const INVENTORY_STATUSES = ["OPERATIONAL", "MAINTENANCE", "INACTIVE"];
const SLOT_STATUSES = ["AVAILABLE", "LIMITED", "UNAVAILABLE"];
const SPEC_INPUT_TYPES = ["TEXT", "TEXTAREA", "NUMBER", "SELECT", "DATE", "FILE"];
const SPEC_MEDIA_KINDS = ["IMAGE", "VIDEO", "AUDIO", "DOCUMENT"];

function channelLabel(channel: string): string {
  return CHANNEL_CATALOG.find((item) => item.channelType === channel)?.label ?? channel;
}

function isBillboard(channel: string): boolean {
  return (BILLBOARD_CHANNELS as string[]).includes(channel);
}

function formatUpdated(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

function optionsToText(options: string | null): string {
  if (!options) return "";
  try {
    const parsed = JSON.parse(options);
    if (Array.isArray(parsed)) return parsed.join(", ");
  } catch {
    // Fall through and display the raw value.
  }
  return options;
}

function statusBadge(status: string): string {
  if (status === "OPERATIONAL" || status === "AVAILABLE") {
    return "badge-success badge-soft";
  }
  if (status === "LIMITED" || status === "MAINTENANCE") {
    return "badge-warning badge-soft";
  }
  return "badge-ghost";
}

export default function AdminChannelsClient({
  data,
}: {
  data: AdminChannelsData;
}) {
  const router = useRouter();
  const [activeChannel, setActiveChannel] = useState<ChannelTypeValue>("DIGITAL_BILLBOARD");
  const [inventoryModal, setInventoryModal] = useState<{
    open: boolean;
    editing: AdminChannelInventoryDTO | null;
  }>({ open: false, editing: null });
  const [slotInventoryId, setSlotInventoryId] = useState<string | null>(null);
  const [specModal, setSpecModal] = useState<{
    editing: AdminChannelSpecDTO | null;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const channelInventories = useMemo(
    () => data.inventories.filter((item) => item.channel === activeChannel),
    [data.inventories, activeChannel]
  );
  const channelSpecs = data.specsByChannel[activeChannel] ?? [];
  const selectedSlotInventory = useMemo(
    () => data.inventories.find((item) => item.id === slotInventoryId) ?? null,
    [data.inventories, slotInventoryId]
  );
  const activeCatalog =
    CHANNEL_CATALOG.find((item) => item.channelType === activeChannel) ?? CHANNEL_CATALOG[0];
  const showsInventory = MEDIA_INVENTORY_CHANNELS.includes(activeChannel);

  const showResult = (result: { success: true; message?: string } | { success: false; error: string }) => {
    if (!result.success) {
      setError(result.error);
      setNotice(null);
      return false;
    }
    setError(null);
    setNotice(result.message || "Saved.");
    return true;
  };

  const handleQuickRate = async (inventory: AdminChannelInventoryDTO) => {
    const raw = window.prompt(
      `New rate for "${inventory.name}" in Naira (${inventory.unitType}):`,
      String(inventory.ratePerUnit)
    );
    if (raw === null) return;
    const rate = Number(raw);
    if (!Number.isFinite(rate) || rate < 0) {
      setError("Enter a valid non-negative rate.");
      return;
    }
    setBusy(true);
    const result = await updateChannelRateAction({
      inventoryId: inventory.id,
      ratePerUnit: Math.round(rate),
    });
    setBusy(false);
    showResult(result);
    if (result.success) router.refresh();
  };

  const handleDeleteInventory = async (inventory: AdminChannelInventoryDTO) => {
    if (
      !window.confirm(
        `Remove "${inventory.name}"? If campaigns reference it, it will be deactivated instead of deleted.`
      )
    ) {
      return;
    }
    setBusy(true);
    const result = await deleteChannelInventoryAction(inventory.id);
    setBusy(false);
    showResult(result);
    if (result.success) router.refresh();
  };

  const handleDeleteSpec = async (spec: AdminChannelSpecDTO) => {
    if (!spec.id) {
      setError("Default specs cannot be deleted until saved as an override. Edit it first.");
      return;
    }
    if (!window.confirm(`Delete upload spec "${spec.label}"?`)) return;
    setBusy(true);
    const result = await deleteChannelSpecAction(spec.id);
    setBusy(false);
    showResult(result);
    if (result.success) router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-3 border-b border-[var(--border-default)]">
        <div>
          <div className="text-[10px] font-black uppercase tracking-widest text-[var(--advers-orange)]">
            Media network configuration
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)] flex items-center gap-2">
            <Layers className="w-7 h-7 text-[var(--advers-orange)]" />
            Channels &amp; Rates
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 max-w-3xl">
            Manage placements, billboard company/location/dimension, rates, availability
            and upload requirements across channels. Radio stations and radio rate
            matrices remain in Radio Adverts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {showsInventory && (
            <button
              type="button"
              onClick={() => setInventoryModal({ open: true, editing: null })}
              className="btn btn-sm btn-primary rounded-xl font-bold gap-1.5"
            >
              <Plus className="w-4 h-4" />
              {isBillboard(activeChannel) ? "Add billboard" : "Add placement"}
            </button>
          )}
          {activeChannel === "FM_RADIO" && (
            <Link
              href="/admin/radio"
              className="btn btn-sm btn-primary rounded-xl font-bold gap-1.5"
            >
              <Radio className="w-4 h-4" />
              Manage Radio Adverts
            </Link>
          )}
          {activeChannel === "ADBOOSTERS" && (
            <Link
              href="/admin/boosters/jobs"
              className="btn btn-sm btn-primary rounded-xl font-bold gap-1.5"
            >
              <ExternalLink className="w-4 h-4" />
              Open Booster Jobs
            </Link>
          )}
          {activeChannel === "INFLUENCER" && (
            <Link
              href="/admin/influencers"
              className="btn btn-sm btn-primary rounded-xl font-bold gap-1.5"
            >
              <ExternalLink className="w-4 h-4" />
              Open Influencer Hub
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="alert alert-error text-xs rounded-2xl">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="alert alert-success text-xs rounded-2xl text-[var(--color-neutral-content)]">
          <CheckCircle2 className="w-4 h-4" />
          <span>{notice}</span>
        </div>
      )}

      {/* Channel tabs */}
      <div className="flex flex-wrap gap-2">
        {CHANNEL_CATALOG.map((channel) => {
          const active = channel.channelType === activeChannel;
          const count = data.inventories.filter(
            (item) => item.channel === channel.channelType
          ).length;
          return (
            <button
              key={channel.channelType}
              type="button"
              onClick={() => {
                setActiveChannel(channel.channelType);
                setError(null);
                setNotice(null);
              }}
              className={`btn btn-sm rounded-xl font-bold gap-1.5 ${
                active
                  ? "btn-primary"
                  : "btn-ghost border border-[var(--border-default)] bg-[var(--surface-card)]"
              }`}
            >
              <span>{channel.icon}</span>
              <span>{channel.label}</span>
              {MEDIA_INVENTORY_CHANNELS.includes(channel.channelType) && (
                <span className={`badge badge-xs ${active ? "badge-neutral" : "badge-ghost"}`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Channel overview */}
      <section className="card bg-[var(--surface-card)] border border-[var(--border-default)] rounded-3xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {activeCatalog.label}
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
              {activeCatalog.description}
            </p>
          </div>
          <div className="badge badge-outline font-bold text-[11px]">
            {activeChannel === "FM_RADIO"
              ? "Managed in Radio Adverts"
              : activeChannel === "ADBOOSTERS" || activeChannel === "INFLUENCER"
                ? "Operational workflows in linked module"
                : `${channelInventories.length} placement${channelInventories.length === 1 ? "" : "s"}`}
          </div>
        </div>
      </section>

      {activeChannel === "FM_RADIO" && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: "Radio stations", value: data.radio.stations },
            { label: "Active stations", value: data.radio.activeStations },
            { label: "Ad categories", value: data.radio.categories },
            { label: "Active categories", value: data.radio.activeCategories },
          ].map((stat) => (
            <div
              key={stat.label}
              className="card bg-[var(--surface-card)] border border-[var(--border-default)] rounded-2xl p-4"
            >
              <div className="text-[10px] font-bold uppercase text-[var(--text-secondary)]">
                {stat.label}
              </div>
              <div className="text-2xl font-black text-[var(--text-primary)] mt-1">
                {stat.value}
              </div>
            </div>
          ))}
          <div className="col-span-2 lg:col-span-4 p-4 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border-default)] text-xs text-[var(--text-secondary)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>
              Manage radio stations, frequencies by state, advert categories, time slots,
              alcohol rules and the radio rate matrix in the dedicated Radio Adverts module.
              Radio upload requirements can be configured below.
            </span>
            <Link href="/admin/radio" className="btn btn-xs btn-primary rounded-lg font-bold shrink-0">
              Open Radio Adverts
            </Link>
          </div>
        </section>
      )}

      {(activeChannel === "ADBOOSTERS" || activeChannel === "INFLUENCER") && (
        <section className="card bg-[var(--surface-card)] border border-[var(--border-default)] rounded-3xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[var(--advers-orange)]" />
            {activeChannel === "ADBOOSTERS"
              ? "AdBooster operations"
              : "Influencer Hub operations"}
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            {activeChannel === "ADBOOSTERS"
              ? "AdBooster job budgets, packages and promoter network operations are managed in Booster Jobs. Upload/share creative requirements for advertiser submissions can be managed below."
              : "Influencer profiles, marketplace packages and collaboration requests are managed in the Influencer Hub. Brief and deliverable requirements for advertiser submissions can be managed below."}
          </p>
          <Link
            href={
              activeChannel === "ADBOOSTERS"
                ? "/admin/boosters/jobs"
                : "/admin/influencers"
            }
            className="btn btn-sm btn-ghost border border-[var(--border-default)] rounded-xl font-bold gap-1.5 w-fit"
          >
            <ExternalLink className="w-4 h-4" />
            {activeChannel === "ADBOOSTERS" ? "Manage Booster Jobs" : "Manage Influencer Hub"}
          </Link>
        </section>
      )}

      {showsInventory && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                {isBillboard(activeChannel) ? "Billboard placements" : "Channel placements"}
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {isBillboard(activeChannel)
                  ? "Each billboard requires a billboard company name, location and board dimension. Operational placements and rates appear to advertisers immediately."
                  : "Manage partner placements, company details, specs, rates and availability."}
              </p>
            </div>
          </div>

          {channelInventories.length === 0 ? (
            <div className="card bg-[var(--surface-card)] border border-dashed border-[var(--border-default)] rounded-3xl p-10 text-center space-y-2">
              <Layers className="w-8 h-8 text-[var(--text-secondary)] mx-auto" />
              <div className="text-sm font-bold text-[var(--text-primary)]">
                No placements in this channel yet
              </div>
              <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
                Add the first placement with its company, location, specs and rate so
                advertisers can see it in Explore and channel pages.
              </p>
              <button
                type="button"
                onClick={() => setInventoryModal({ open: true, editing: null })}
                className="btn btn-sm btn-primary rounded-xl font-bold gap-1.5 mt-2"
              >
                <Plus className="w-4 h-4" />
                {isBillboard(activeChannel) ? "Add billboard" : "Add placement"}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {channelInventories.map((inventory) => (
                <article
                  key={inventory.id}
                  className="card bg-[var(--surface-card)] border border-[var(--border-default)] rounded-3xl p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-black text-[var(--text-primary)]">
                          {inventory.name}
                        </h3>
                        <span className={`badge badge-xs font-bold ${statusBadge(inventory.status)}`}>
                          {inventory.status}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-[var(--text-secondary)] mt-0.5">
                        {inventory.inventoryCode} · Updated {formatUpdated(inventory.updatedAt)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-black font-mono text-[var(--text-primary)]">
                        {formatNaira(inventory.ratePerUnit)}
                      </div>
                      <div className="text-[9px] text-[var(--text-secondary)]">
                        {inventory.unitType.replace(/_/g, " ")}
                      </div>
                    </div>
                  </div>

                  {inventory.imageUrl && (
                    <div className="flex items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--surface-hover)] aspect-[16/10] max-h-72">
                      <img
                        src={inventory.imageUrl}
                        alt={`${inventory.name} billboard`}
                        className="block h-full w-full object-contain"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2.5 rounded-xl bg-[var(--surface-hover)]">
                      <div className="text-[9px] font-bold uppercase text-[var(--text-secondary)]">
                        {isBillboard(inventory.channel)
                          ? "Billboard company"
                          : "Company / vendor"}
                      </div>
                      <div className="font-bold text-[var(--text-primary)] mt-0.5">
                        {inventory.vendorName}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[var(--surface-hover)]">
                      <div className="text-[9px] font-bold uppercase text-[var(--text-secondary)]">
                        Location
                      </div>
                      <div className="font-bold text-[var(--text-primary)] mt-0.5 flex items-start gap-1">
                        <MapPin className="w-3 h-3 shrink-0 mt-0.5 text-[var(--text-secondary)]" />
                        <span>
                          {inventory.locationDetails} · {inventory.city}, {inventory.state}
                        </span>
                      </div>
                    </div>
                    {inventory.dimension && (
                      <div className="p-2.5 rounded-xl bg-[var(--surface-hover)]">
                        <div className="text-[9px] font-bold uppercase text-[var(--text-secondary)] flex items-center gap-1">
                          <Ruler className="w-3 h-3" />
                          Board dimension
                        </div>
                        <div className="font-bold text-[var(--text-primary)] mt-0.5">
                          {inventory.dimension}
                          {inventory.orientation
                            ? ` · ${ORIENTATION_LABELS[inventory.orientation] ?? inventory.orientation}`
                            : ""}
                        </div>
                      </div>
                    )}
                    <div className="p-2.5 rounded-xl bg-[var(--surface-hover)]">
                      <div className="text-[9px] font-bold uppercase text-[var(--text-secondary)]">
                        {isBillboard(inventory.channel) ? "Billing period" : "Availability"}
                      </div>
                      <div className="font-bold text-[var(--text-primary)] mt-0.5">
                        {isBillboard(inventory.channel)
                          ? `${inventory.unitType.replace(/_/g, " ")} · ${inventory.campaignsCount} linked campaign${
                              inventory.campaignsCount === 1 ? "" : "s"
                            }`
                          : `${inventory.availableSlots} open · ${inventory.slots.length} time slot${
                              inventory.slots.length === 1 ? "" : "s"
                            } · ${inventory.campaignsCount} linked campaign${
                              inventory.campaignsCount === 1 ? "" : "s"
                            }`}
                      </div>
                    </div>
                  </div>

                  {(inventory.screenSpecs || inventory.loopCapacity || inventory.vendorContact) && (
                    <div className="text-[10px] text-[var(--text-secondary)] space-y-0.5">
                      {inventory.screenSpecs && <div>Specs: {inventory.screenSpecs}</div>}
                      {inventory.loopCapacity && <div>Capacity: {inventory.loopCapacity}</div>}
                      {inventory.vendorContact && <div>Contact: {inventory.vendorContact}</div>}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-default)]">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setInventoryModal({ open: true, editing: inventory })}
                      className="btn btn-xs btn-ghost border border-[var(--border-default)] rounded-lg font-bold gap-1"
                    >
                      <Edit3 className="w-3 h-3" />
                      Edit
                    </button>
                    {!isBillboard(inventory.channel) && (
                      <button
                        type="button"
                        onClick={() => setSlotInventoryId(inventory.id)}
                        className="btn btn-xs btn-ghost border border-[var(--border-default)] rounded-lg font-bold gap-1"
                      >
                        <Clock className="w-3 h-3" />
                        Slots ({inventory.slots.length})
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleQuickRate(inventory)}
                      className="btn btn-xs btn-ghost border border-[var(--border-default)] rounded-lg font-bold gap-1"
                    >
                      <Wallet className="w-3 h-3" />
                      Quick rate
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteInventory(inventory)}
                      className="btn btn-xs btn-ghost text-error rounded-lg font-bold gap-1 ml-auto"
                    >
                      <Trash2 className="w-3 h-3" />
                      {inventory.campaignsCount > 0 ? "Deactivate" : "Delete"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Upload specs */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--advers-orange)]" />
              Upload &amp; creative requirements — {activeCatalog.label}
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              These fields appear in the campaign creation flow for this channel. Editing
              a default field creates an admin-managed override.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSpecModal({ editing: null })}
            className="btn btn-xs btn-ghost border border-[var(--border-default)] rounded-lg font-bold gap-1 w-fit"
          >
            <Plus className="w-3.5 h-3.5" />
            Add upload spec
          </button>
        </div>

        {channelSpecs.length === 0 ? (
          <div className="card bg-[var(--surface-card)] border border-dashed border-[var(--border-default)] rounded-2xl p-6 text-center text-xs text-[var(--text-secondary)]">
            No upload requirements configured for this channel yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {channelSpecs.map((spec) => (
              <div
                key={`${spec.id ?? "default"}-${spec.fieldKey}`}
                className={`card bg-[var(--surface-card)] border rounded-2xl p-4 space-y-2 ${
                  spec.active
                    ? "border-[var(--border-default)]"
                    : "border-dashed border-[var(--border-default)] opacity-70"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      {spec.label}
                    </div>
                    <div className="text-[10px] font-mono text-[var(--text-secondary)]">
                      {spec.fieldKey} · {spec.inputType}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1 justify-end">
                    {spec.required && <span className="badge badge-xs badge-warning badge-soft font-bold">Required</span>}
                    {spec.isDefault && <span className="badge badge-xs badge-ghost font-bold">Default</span>}
                    {!spec.active && <span className="badge badge-xs badge-ghost font-bold">Hidden</span>}
                  </div>
                </div>
                <div className="text-[10px] text-[var(--text-secondary)] space-y-0.5">
                  {spec.mediaKind && <div>Media: {spec.mediaKind}</div>}
                  {spec.accept && <div>Accept: {spec.accept}</div>}
                  {spec.options && <div>Options: {optionsToText(spec.options)}</div>}
                  {spec.maxBytes && <div>Max size: {(spec.maxBytes / (1024 * 1024)).toFixed(0)} MB</div>}
                  {(spec.minWidth || spec.maxWidth || spec.minHeight || spec.maxHeight) && (
                    <div>
                      Dimensions: {spec.minWidth ?? "any"}–{spec.maxWidth ?? "any"} ×{" "}
                      {spec.minHeight ?? "any"}–{spec.maxHeight ?? "any"} px
                    </div>
                  )}
                  {(spec.minDurationSec || spec.maxDurationSec) && (
                    <div>
                      Duration: {spec.minDurationSec ?? 0}s–{spec.maxDurationSec ?? "any"}s
                    </div>
                  )}
                  {spec.helpText && <div className="italic">{spec.helpText}</div>}
                </div>
                <div className="flex items-center gap-1.5 pt-2 border-t border-[var(--border-default)]">
                  <button
                    type="button"
                    onClick={() => setSpecModal({ editing: spec })}
                    className="btn btn-xs btn-ghost border border-[var(--border-default)] rounded-lg font-bold gap-1"
                  >
                    <Edit3 className="w-3 h-3" />
                    Edit
                  </button>
                  {spec.id && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteSpec(spec)}
                      className="btn btn-xs btn-ghost text-error rounded-lg font-bold gap-1 ml-auto"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {inventoryModal.open && (
        <InventoryFormModal
          channel={activeChannel}
          editing={inventoryModal.editing}
          onClose={() => setInventoryModal({ open: false, editing: null })}
          onSaved={(message) => {
            setInventoryModal({ open: false, editing: null });
            setError(null);
            setNotice(message || "Placement saved.");
            router.refresh();
          }}
        />
      )}

      {selectedSlotInventory && (
        <SlotManagerModal
          key={selectedSlotInventory.id}
          inventory={selectedSlotInventory}
          onClose={() => setSlotInventoryId(null)}
          onChanged={() => router.refresh()}
        />
      )}

      {specModal && (
        <SpecFormModal
          channel={activeChannel}
          editing={specModal.editing}
          onClose={() => setSpecModal(null)}
          onSaved={(message) => {
            setSpecModal(null);
            setError(null);
            setNotice(message || "Upload spec saved.");
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

function ModalShell({
  title,
  description,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={onClose} />
      <div
        className={`relative w-full ${
          wide ? "max-w-3xl" : "max-w-2xl"
        } max-h-[92vh] overflow-y-auto bg-[var(--surface-card)] text-[var(--text-primary)] rounded-t-3xl sm:rounded-3xl border border-[var(--border-default)] shadow-2xl p-5 sm:p-6 space-y-4 z-10`}
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-default)]">
          <div>
            <h2 className="text-base font-black">{title}</h2>
            {description && (
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-xs btn-circle btn-ghost"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function InventoryFormModal({
  channel,
  editing,
  onClose,
  onSaved,
}: {
  channel: ChannelTypeValue;
  editing: AdminChannelInventoryDTO | null;
  onClose: () => void;
  onSaved: (message?: string) => void;
}) {
  const billboard = isBillboard(channel);
  const [form, setForm] = useState({
    channel: String(editing?.channel ?? channel),
    orientation: editing?.orientation ?? "",
    name: editing?.name ?? "",
    inventoryCode: editing?.inventoryCode ?? "",
    vendorName: editing?.vendorName ?? "",
    locationDetails: editing?.locationDetails ?? "",
    city: editing?.city ?? "",
    state: editing?.state ?? "",
    dimension: editing?.dimension ?? "",
    imageUrl: editing?.imageUrl ?? "",
    screenSpecs: editing?.screenSpecs ?? "",
    loopCapacity: editing?.loopCapacity ?? "",
    ratePerUnit: String(editing?.ratePerUnit ?? ""),
    unitType: editing?.unitType ?? (billboard ? "per_week" : "per_spot_30s"),
    availableSlots: String(editing?.availableSlots ?? 1),
    vendorContact: editing?.vendorContact ?? "",
    status: (editing?.status ?? "OPERATIONAL") as "OPERATIONAL" | "INACTIVE" | "MAINTENANCE",
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const router = useRouter();

  const update = (key: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleImageUpload = async (file: File) => {
    setImageError(null);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type.toLowerCase())) {
      setImageError("Use a JPEG, PNG or WebP image.");
      return;
    }
    setUploadingImage(true);
    try {
      const upload = await uploadMediaFileDirect(file);
      if (!upload.success) {
        setImageError(upload.error);
        return;
      }
      if (upload.asset.kind !== "IMAGE") {
        setImageError("Please upload an image file.");
        return;
      }
      update("imageUrl", upload.asset.url);
    } catch (uploadError) {
      setImageError(
        uploadError instanceof Error ? uploadError.message : "Could not upload image."
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await saveChannelInventoryAction({
      id: editing?.id,
      channel: (billboard ? form.channel : channel) as ChannelTypeValue,
      name: form.name,
      inventoryCode: form.inventoryCode || undefined,
      vendorName: form.vendorName,
      locationDetails: form.locationDetails,
      city: form.city,
      state: form.state,
      dimension: form.dimension || null,
      orientation: billboard ? (form.orientation || null) : null,
      imageUrl: form.imageUrl || null,
      screenSpecs: form.screenSpecs || null,
      loopCapacity: form.loopCapacity || null,
      ratePerUnit: Number(form.ratePerUnit),
      unitType: form.unitType,
      ...(billboard ? {} : { availableSlots: Number(form.availableSlots) }),
      vendorContact: form.vendorContact || null,
      status: form.status,
    });
    setPending(false);
    if (!result.success) {
      setError(result.error);
      return;
    }
    router.refresh();
    onSaved(result.message);
  };

  const baseUnitChoices = billboard ? BILLBOARD_UNIT_OPTIONS : UNIT_OPTIONS;
  const unitChoices = baseUnitChoices.includes(form.unitType)
    ? baseUnitChoices
    : [form.unitType, ...baseUnitChoices];
  const unitOptionLabel = (unit: string) => {
    if (billboard) {
      const labels: Record<string, string> = {
        per_day: "Per day",
        per_week: "Per week",
        per_month: "Per month",
      };
      return labels[unit] ?? unit.replace(/_/g, " ");
    }
    return unit.replace(/_/g, " ");
  };

  return (
    <ModalShell
      title={
        editing
          ? billboard
            ? "Edit billboard"
            : "Edit placement"
          : billboard
            ? "Add billboard"
            : `Add ${channelLabel(channel).toLowerCase()} placement`
      }
      description={
        billboard
          ? "Billboard company name, location and board dimension are required for billboard channels."
          : "Configure the placement details, rate and availability shown to advertisers."
      }
      onClose={onClose}
      wide
    >
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <div className="alert alert-error text-xs rounded-xl">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
        )}

        {billboard && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[var(--text-primary)]">
                Billboard type *
              </label>
              <select
                required
                value={form.channel}
                onChange={(event) => update("channel", event.target.value)}
                className="select select-bordered select-sm w-full rounded-xl"
              >
                <option value="DIGITAL_BILLBOARD">Digital billboard (LED)</option>
                <option value="STATIC_BILLBOARD">Static billboard</option>
              </select>
              <p className="text-[10px] text-[var(--text-secondary)]">
                Clients see digital billboards only under Digital billboards and
                static billboards only under Static billboards.
              </p>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[var(--text-primary)]">
                Orientation *
              </label>
              <select
                required
                value={form.orientation}
                onChange={(event) => update("orientation", event.target.value)}
                className="select select-bordered select-sm w-full rounded-xl"
              >
                <option value="">Select orientation</option>
                <option value="LANDSCAPE">Landscape</option>
                <option value="PORTRAIT">Portrait</option>
              </select>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">
              Placement name *
            </label>
            <input
              required
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder={billboard ? "e.g. Lekki Toll Gate Mega Screen" : "e.g. Channels TV Prime News"}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">
              {billboard ? "Billboard company name *" : "Company / vendor name *"}
            </label>
            <input
              required
              value={form.vendorName}
              onChange={(event) => update("vendorName", event.target.value)}
              placeholder={billboard ? "e.g. Elevate Media Network Limited" : "e.g. Channels Media Group"}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1 sm:col-span-2">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">
              Location details *
            </label>
            <input
              required
              value={form.locationDetails}
              onChange={(event) => update("locationDetails", event.target.value)}
              placeholder="e.g. Lekki-Epe Expressway, opposite Phase 1 Toll Gate"
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">
              Inventory code
            </label>
            <input
              value={form.inventoryCode}
              onChange={(event) => update("inventoryCode", event.target.value)}
              placeholder="Auto-generated if blank"
              className="input input-bordered input-sm w-full rounded-xl font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">City *</label>
            <input
              required
              value={form.city}
              onChange={(event) => update("city", event.target.value)}
              placeholder="e.g. Lagos"
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">State *</label>
            <input
              required
              value={form.state}
              onChange={(event) => update("state", event.target.value)}
              placeholder="e.g. Lagos State"
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          {billboard && (
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[var(--text-primary)]">
                Board dimension *
              </label>
              <input
                required
                value={form.dimension}
                onChange={(event) => update("dimension", event.target.value)}
                placeholder="e.g. 14m x 8m"
                className="input input-bordered input-sm w-full rounded-xl"
              />
            </div>
          )}
        </div>

        {billboard && (
          <div className="space-y-2">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">
              Billboard image
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              {form.imageUrl ? (
                <div className="relative w-full sm:w-48 h-32 rounded-xl overflow-hidden border border-[var(--border-default)] bg-[var(--surface-hover)] shrink-0 flex items-center justify-center">
                  <img
                    src={form.imageUrl}
                    alt="Billboard preview"
                    className="block w-full h-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => update("imageUrl", "")}
                    disabled={uploadingImage}
                    className="btn btn-xs btn-circle btn-error absolute top-2 right-2"
                    aria-label="Remove billboard image"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="w-full sm:w-48 h-32 rounded-xl border border-dashed border-[var(--border-default)] bg-[var(--surface-hover)] flex flex-col items-center justify-center text-[var(--text-secondary)] shrink-0">
                  <ImageIcon className="w-7 h-7 mb-1" />
                  <span className="text-[10px] font-bold">No image yet</span>
                </div>
              )}
              <div className="flex-1 space-y-2">
                <label
                  className={`btn btn-sm btn-ghost border border-[var(--border-default)] rounded-xl font-bold gap-1.5 w-fit ${
                    uploadingImage ? "pointer-events-none opacity-60" : "cursor-pointer"
                  }`}
                >
                  {uploadingImage ? (
                    <span className="loading loading-spinner loading-xs" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  {uploadingImage
                    ? "Uploading image..."
                    : form.imageUrl
                      ? "Replace image"
                      : "Upload billboard image"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={uploadingImage}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void handleImageUpload(file);
                      event.target.value = "";
                    }}
                  />
                </label>
                <p className="text-[10px] text-[var(--text-secondary)]">
                  Upload a clear photo of the billboard (JPEG, PNG or WebP). It will
                  appear on the admin card and advertiser-facing placement pages.
                </p>
                {imageError && (
                  <p className="text-[10px] font-bold text-error">{imageError}</p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">
              Screen / format specs
            </label>
            <input
              value={form.screenSpecs}
              onChange={(event) => update("screenSpecs", event.target.value)}
              placeholder="e.g. 1920x1080 LED, 6500 nits / ProRes 422 master"
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">
              Loop / capacity note
            </label>
            <input
              value={form.loopCapacity}
              onChange={(event) => update("loopCapacity", event.target.value)}
              placeholder="e.g. 12 slots (15s spot)"
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
        </div>

        <div
          className={`grid gap-3 ${
            billboard
              ? "grid-cols-1 sm:grid-cols-3"
              : "grid-cols-2 sm:grid-cols-4"
          }`}
        >
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">
              {billboard ? "Rate per period (₦) *" : "Rate (₦) *"}
            </label>
            <input
              required
              type="number"
              min={0}
              step={100}
              value={form.ratePerUnit}
              onChange={(event) => update("ratePerUnit", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">
              {billboard ? "Billing period *" : "Billing unit *"}
            </label>
            <select
              value={form.unitType}
              onChange={(event) => update("unitType", event.target.value)}
              className="select select-bordered select-sm w-full rounded-xl"
            >
              {unitChoices.map((unit) => (
                <option key={unit} value={unit}>
                  {unitOptionLabel(unit)}
                </option>
              ))}
            </select>
          </div>
          {!billboard && (
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[var(--text-primary)]">
                Available slots *
              </label>
              <input
                required
                type="number"
                min={0}
                value={form.availableSlots}
                onChange={(event) => update("availableSlots", event.target.value)}
                className="input input-bordered input-sm w-full rounded-xl"
              />
            </div>
          )}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">Status *</label>
            <select
              value={form.status}
              onChange={(event) => update("status", event.target.value)}
              className="select select-bordered select-sm w-full rounded-xl"
            >
              {INVENTORY_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[var(--text-primary)]">
            Vendor / partner contact
          </label>
          <input
            value={form.vendorContact}
            onChange={(event) => update("vendorContact", event.target.value)}
            placeholder="Email or phone for partner operations"
            className="input input-bordered input-sm w-full rounded-xl"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-default)]">
          <button type="button" onClick={onClose} className="btn btn-sm btn-ghost rounded-xl font-bold">
            Cancel
          </button>
          <button type="submit" disabled={pending} className="btn btn-sm btn-primary rounded-xl font-bold gap-1.5">
            {pending && <span className="loading loading-spinner loading-xs" />}
            {editing ? "Save changes" : billboard ? "Add billboard" : "Add placement"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function SlotManagerModal({
  inventory,
  onClose,
  onChanged,
}: {
  inventory: AdminChannelInventoryDTO;
  onClose: () => void;
  onChanged: () => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<AdminChannelSlotDTO | null>(null);
  const [form, setForm] = useState({
    label: "",
    startTime: "",
    endTime: "",
    daysOfWeek: "",
    date: "",
    rate: String(inventory.ratePerUnit),
    unitType: inventory.unitType,
    capacity: "1",
    booked: "0",
    status: "AVAILABLE" as "AVAILABLE" | "LIMITED" | "UNAVAILABLE",
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const update = (key: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const startEdit = (slot: AdminChannelSlotDTO) => {
    setEditing(slot);
    setError(null);
    setNotice(null);
    setForm({
      label: slot.label,
      startTime: slot.startTime ?? "",
      endTime: slot.endTime ?? "",
      daysOfWeek: slot.daysOfWeek ?? "",
      date: slot.date ?? "",
      rate: String(slot.rate),
      unitType: slot.unitType,
      capacity: String(slot.capacity),
      booked: String(slot.booked),
      status: slot.status as "AVAILABLE" | "LIMITED" | "UNAVAILABLE",
    });
  };

  const resetForm = () => {
    setEditing(null);
    setForm({
      label: "",
      startTime: "",
      endTime: "",
      daysOfWeek: "",
      date: "",
      rate: String(inventory.ratePerUnit),
      unitType: inventory.unitType,
      capacity: "1",
      booked: "0",
      status: "AVAILABLE",
    });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    setNotice(null);
    const result = await saveChannelSlotAction({
      id: editing?.id,
      inventoryId: inventory.id,
      label: form.label,
      startTime: form.startTime || null,
      endTime: form.endTime || null,
      daysOfWeek: form.daysOfWeek || null,
      date: form.date || null,
      rate: Number(form.rate),
      unitType: form.unitType,
      capacity: Number(form.capacity),
      booked: Number(form.booked),
      status: form.status,
    });
    setPending(false);
    if (!result.success) {
      setError(result.error);
      return;
    }
    setNotice(result.message || "Slot saved.");
    resetForm();
    onChanged();
  };

  const remove = async (slot: AdminChannelSlotDTO) => {
    if (!window.confirm(`Delete slot "${slot.label}"?`)) return;
    setPending(true);
    setError(null);
    const result = await deleteChannelSlotAction(slot.id);
    setPending(false);
    if (!result.success) {
      setError(result.error);
      return;
    }
    setNotice(result.message || "Slot removed.");
    if (editing?.id === slot.id) resetForm();
    onChanged();
  };

  const unitChoices = UNIT_OPTIONS.includes(form.unitType)
    ? UNIT_OPTIONS
    : [form.unitType, ...UNIT_OPTIONS];

  return (
    <ModalShell
      title={`Slots — ${inventory.name}`}
      description="Manage availability windows and slot-specific rates for this placement."
      onClose={onClose}
      wide
    >
      {error && (
        <div className="alert alert-error text-xs rounded-xl">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="alert alert-success text-xs rounded-xl text-[var(--color-neutral-content)]">
          <CheckCircle2 className="w-4 h-4" />
          <span>{notice}</span>
        </div>
      )}

      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
        {inventory.slots.length === 0 ? (
          <div className="p-4 rounded-xl bg-[var(--surface-hover)] text-center text-xs text-[var(--text-secondary)]">
            No time slots yet. Add one below.
          </div>
        ) : (
          inventory.slots.map((slot) => (
            <div
              key={slot.id}
              className="p-3 rounded-xl border border-[var(--border-default)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <div className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-2 flex-wrap">
                  {slot.label}
                  <span className={`badge badge-xs font-bold ${statusBadge(slot.status)}`}>
                    {slot.status}
                  </span>
                </div>
                <div className="text-[10px] text-[var(--text-secondary)] mt-0.5">
                  {slot.date || [slot.startTime, slot.endTime].filter(Boolean).join("–") || "Flexible"}
                  {slot.daysOfWeek ? ` · ${slot.daysOfWeek}` : ""} · {slot.booked}/{slot.capacity} booked
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="text-right">
                  <div className="text-xs font-black font-mono">{formatNaira(slot.rate)}</div>
                  <div className="text-[9px] text-[var(--text-secondary)]">
                    {slot.unitType.replace(/_/g, " ")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => startEdit(slot)}
                  className="btn btn-xs btn-ghost border border-[var(--border-default)] rounded-lg"
                >
                  <Edit3 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => remove(slot)}
                  className="btn btn-xs btn-ghost text-error rounded-lg"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={submit}
        className="p-4 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border-default)] space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-[var(--text-primary)]">
            {editing ? `Edit slot: ${editing.label}` : "Add a time slot"}
          </h3>
          {editing && (
            <button
              type="button"
              onClick={resetForm}
              className="btn btn-xs btn-ghost rounded-lg font-bold"
            >
              Cancel edit
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Slot label *</label>
            <input
              required
              value={form.label}
              onChange={(event) => update("label", event.target.value)}
              placeholder="e.g. Morning drive 07:00–09:00"
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Days of week</label>
            <input
              value={form.daysOfWeek}
              onChange={(event) => update("daysOfWeek", event.target.value)}
              placeholder="e.g. Mon–Fri"
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Start time</label>
            <input
              type="time"
              value={form.startTime}
              onChange={(event) => update("startTime", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">End time</label>
            <input
              type="time"
              value={form.endTime}
              onChange={(event) => update("endTime", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Date</label>
            <input
              type="date"
              value={form.date}
              onChange={(event) => update("date", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Status *</label>
            <select
              value={form.status}
              onChange={(event) => update("status", event.target.value)}
              className="select select-bordered select-sm w-full rounded-xl"
            >
              {SLOT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Rate (₦) *</label>
            <input
              required
              type="number"
              min={0}
              step={100}
              value={form.rate}
              onChange={(event) => update("rate", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Billing unit *</label>
            <select
              value={form.unitType}
              onChange={(event) => update("unitType", event.target.value)}
              className="select select-bordered select-sm w-full rounded-xl"
            >
              {unitChoices.map((unit) => (
                <option key={unit} value={unit}>
                  {unit.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Capacity *</label>
            <input
              required
              type="number"
              min={1}
              value={form.capacity}
              onChange={(event) => update("capacity", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Booked *</label>
            <input
              required
              type="number"
              min={0}
              value={form.booked}
              onChange={(event) => update("booked", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={pending}
              className="btn btn-sm btn-primary rounded-xl font-bold w-full gap-1.5"
            >
              {pending && <span className="loading loading-spinner loading-xs" />}
              {editing ? "Save slot" : "Add slot"}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}

function SpecFormModal({
  channel,
  editing,
  onClose,
  onSaved,
}: {
  channel: ChannelTypeValue;
  editing: AdminChannelSpecDTO | null;
  onClose: () => void;
  onSaved: (message?: string) => void;
}) {
  const [form, setForm] = useState({
    fieldKey: editing?.fieldKey ?? "",
    label: editing?.label ?? "",
    inputType: editing?.inputType ?? "TEXT",
    required: editing?.required ?? false,
    options: optionsToText(editing?.options ?? null),
    mediaKind: editing?.mediaKind ?? "",
    accept: editing?.accept ?? "",
    maxBytes: editing?.maxBytes != null ? String(editing.maxBytes) : "",
    minWidth: editing?.minWidth != null ? String(editing.minWidth) : "",
    maxWidth: editing?.maxWidth != null ? String(editing.maxWidth) : "",
    minHeight: editing?.minHeight != null ? String(editing.minHeight) : "",
    maxHeight: editing?.maxHeight != null ? String(editing.maxHeight) : "",
    minDurationSec: editing?.minDurationSec != null ? String(editing.minDurationSec) : "",
    maxDurationSec: editing?.maxDurationSec != null ? String(editing.maxDurationSec) : "",
    helpText: editing?.helpText ?? "",
    groupName: editing?.groupName ?? "Channel requirements",
    sortOrder: String(editing?.sortOrder ?? 0),
    active: editing?.active ?? true,
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const update = (key: keyof typeof form, value: string | boolean) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const optionalNumber = (value: string): number | null => {
    if (!value.trim()) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await saveChannelSpecAction({
      id: editing?.id ?? undefined,
      channel,
      fieldKey: form.fieldKey,
      label: form.label,
      inputType: form.inputType as "TEXT" | "TEXTAREA" | "NUMBER" | "SELECT" | "DATE" | "FILE",
      required: form.required,
      options: form.options || null,
      mediaKind: (form.mediaKind || null) as
        | "IMAGE"
        | "VIDEO"
        | "AUDIO"
        | "DOCUMENT"
        | null,
      accept: form.accept || null,
      maxBytes: optionalNumber(form.maxBytes),
      minWidth: optionalNumber(form.minWidth),
      maxWidth: optionalNumber(form.maxWidth),
      minHeight: optionalNumber(form.minHeight),
      maxHeight: optionalNumber(form.maxHeight),
      minDurationSec: optionalNumber(form.minDurationSec),
      maxDurationSec: optionalNumber(form.maxDurationSec),
      helpText: form.helpText || null,
      groupName: form.groupName || "Channel requirements",
      sortOrder: Number(form.sortOrder) || 0,
      active: form.active,
    });
    setPending(false);
    if (!result.success) {
      setError(result.error);
      return;
    }
    router.refresh();
    onSaved(result.message);
  };

  return (
    <ModalShell
      title={editing ? `Edit upload spec — ${editing.label}` : "Add upload spec"}
      description={`Channel: ${channelLabel(channel)}. Default fields require saving as an override.`}
      onClose={onClose}
      wide
    >
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <div className="alert alert-error text-xs rounded-xl">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">Label *</label>
            <input
              required
              value={form.label}
              onChange={(event) => update("label", event.target.value)}
              placeholder="e.g. Screen creative (video or image)"
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">Field key *</label>
            <input
              required
              value={form.fieldKey}
              onChange={(event) => update("fieldKey", event.target.value.toLowerCase())}
              placeholder="e.g. media_file"
              className="input input-bordered input-sm w-full rounded-xl font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">Input type *</label>
            <select
              value={form.inputType}
              onChange={(event) => update("inputType", event.target.value)}
              className="select select-bordered select-sm w-full rounded-xl"
            >
              {SPEC_INPUT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">Media kind</label>
            <select
              value={form.mediaKind}
              onChange={(event) => update("mediaKind", event.target.value)}
              className="select select-bordered select-sm w-full rounded-xl"
            >
              <option value="">None</option>
              {SPEC_MEDIA_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {kind}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">Sort order</label>
            <input
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={(event) => update("sortOrder", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="flex gap-4 items-end pb-2">
            <label className="flex items-center gap-2 text-[11px] font-bold">
              <input
                type="checkbox"
                checked={form.required}
                onChange={(event) => update("required", event.target.checked)}
                className="checkbox checkbox-primary checkbox-xs"
              />
              Required
            </label>
            <label className="flex items-center gap-2 text-[11px] font-bold">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(event) => update("active", event.target.checked)}
                className="checkbox checkbox-primary checkbox-xs"
              />
              Active
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">
              Accepted MIME / extensions
            </label>
            <input
              value={form.accept}
              onChange={(event) => update("accept", event.target.value)}
              placeholder="e.g. video/mp4,video/webm,image/jpeg"
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">
              Select options (comma or newline separated)
            </label>
            <input
              value={form.options}
              onChange={(event) => update("options", event.target.value)}
              placeholder="e.g. 15 seconds, 30 seconds, 60 seconds"
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Max bytes</label>
            <input
              type="number"
              min={0}
              value={form.maxBytes}
              onChange={(event) => update("maxBytes", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Min width (px)</label>
            <input
              type="number"
              min={0}
              value={form.minWidth}
              onChange={(event) => update("minWidth", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Max width (px)</label>
            <input
              type="number"
              min={0}
              value={form.maxWidth}
              onChange={(event) => update("maxWidth", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Min height (px)</label>
            <input
              type="number"
              min={0}
              value={form.minHeight}
              onChange={(event) => update("minHeight", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Max height (px)</label>
            <input
              type="number"
              min={0}
              value={form.maxHeight}
              onChange={(event) => update("maxHeight", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Min duration (sec)</label>
            <input
              type="number"
              min={0}
              value={form.minDurationSec}
              onChange={(event) => update("minDurationSec", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-[var(--text-primary)]">Max duration (sec)</label>
            <input
              type="number"
              min={0}
              value={form.maxDurationSec}
              onChange={(event) => update("maxDurationSec", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">Group name</label>
            <input
              value={form.groupName}
              onChange={(event) => update("groupName", event.target.value)}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--text-primary)]">Help text</label>
            <input
              value={form.helpText}
              onChange={(event) => update("helpText", event.target.value)}
              placeholder="Guidance shown to the advertiser"
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-default)]">
          <button type="button" onClick={onClose} className="btn btn-sm btn-ghost rounded-xl font-bold">
            Cancel
          </button>
          <button type="submit" disabled={pending} className="btn btn-sm btn-primary rounded-xl font-bold gap-1.5">
            {pending && <span className="loading loading-spinner loading-xs" />}
            {editing ? "Save upload spec" : "Add upload spec"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
