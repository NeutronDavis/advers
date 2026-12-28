"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  Radio,
  Save,
  Trash2,
} from "lucide-react";
import type { AdminRadioData } from "@/server/data/radio";
import {
  deleteRadioCategoryAction,
  deleteRadioCategoryOptionAction,
  deleteRadioStationAction,
  deleteRadioTimeSlotAction,
  deleteSurchargeAction,
  deleteTaxSettingAction,
  deleteVolumeDiscountAction,
  saveRadioCategoryAction,
  saveRadioCategoryOptionAction,
  saveRadioStationAction,
  saveRadioTimeSlotAction,
  saveSurchargeAction,
  saveTaxSettingAction,
  saveVolumeDiscountAction,
  setStationCategoryAvailabilityAction,
  uploadRadioStationLogoAction,
  type RadioAdminResult,
} from "@/server/actions/radio-admin";
import RateMatrix from "./RateMatrix";
import RadioBookingsPanel from "./RadioBookingsPanel";

type TabKey =
  | "stations"
  | "station-categories"
  | "categories"
  | "slots"
  | "surcharges"
  | "discounts"
  | "taxes"
  | "matrix"
  | "bookings";

const INPUT = "input input-bordered input-sm w-full text-xs rounded-lg bg-[var(--surface-input)]";
const SELECT = "select select-bordered select-sm w-full text-xs rounded-lg bg-[var(--surface-input)]";
const CARD = "card bg-base-200 border border-base-300 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3";

const EMPTY_STATION = {
  id: undefined as number | undefined,
  name: "",
  frequency: "",
  city: "",
  state: "",
  reachNote: "",
  logoUrl: "",
  isActive: true,
};

const EMPTY_CATEGORY = {
  id: undefined as number | undefined,
  code: "",
  name: "",
  description: "",
  unitLabel: "",
  pricingMode: "TIMED" as "TIMED" | "FLAT" | "FLAT_BY_DAY",
  sortOrder: "0",
  isActive: true,
};

const EMPTY_OPTION = {
  id: undefined as number | undefined,
  categoryId: 0,
  code: "",
  label: "",
  valueFrom: "",
  valueTo: "",
  sortOrder: "0",
};

const EMPTY_SLOT = {
  id: undefined as number | undefined,
  code: "",
  name: "",
  dayType: "WEEKDAY" as "WEEKDAY" | "WEEKEND",
  startTime: "05:00",
  endTime: "12:00",
  tierLabel: "",
  sortOrder: "0",
};

const EMPTY_SURCHARGE = {
  id: undefined as number | undefined,
  code: "",
  name: "",
  percent: "0",
  isActive: true,
};

const EMPTY_DISCOUNT = {
  id: undefined as number | undefined,
  minAmount: "",
  maxAmount: "",
  percent: "0",
};

export default function RadioAdminClient({
  initialData,
}: {
  initialData: AdminRadioData;
}) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [activeTab, setActiveTab] = useState<TabKey>("stations");
  const [isPending, startTransition] = useTransition();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  const [stationForm, setStationForm] = useState(EMPTY_STATION);
  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY);
  const [optionForm, setOptionForm] = useState(EMPTY_OPTION);
  const [slotForm, setSlotForm] = useState(EMPTY_SLOT);
  const [surchargeForm, setSurchargeForm] = useState(EMPTY_SURCHARGE);
  const [discountForm, setDiscountForm] = useState(EMPTY_DISCOUNT);
  const [taxForm, setTaxForm] = useState({ code: "", percent: "0" });
  const [availabilityStationId, setAvailabilityStationId] = useState(
    initialData.stations[0]?.id ?? 0
  );

  const tabs: Array<{ key: TabKey; label: string; count?: number }> = useMemo(
    () => [
      { key: "stations", label: "Stations", count: data.stations.length },
      {
        key: "station-categories",
        label: "Station Categories",
        count: data.stationCategories.filter((row) => row.isAvailable).length,
      },
      { key: "categories", label: "Categories & Options", count: data.categories.length },
      { key: "slots", label: "Time Slots", count: data.timeSlots.length },
      { key: "surcharges", label: "Surcharges", count: data.surcharges.length },
      { key: "discounts", label: "Volume Discounts", count: data.discounts.length },
      { key: "taxes", label: "Taxes", count: data.taxes.length },
      { key: "matrix", label: "Rate Matrix" },
      { key: "bookings", label: "Bookings", count: data.bookings.length },
    ],
    [data]
  );

  const runAction = (
    key: string,
    action: () => Promise<RadioAdminResult>,
    successMessage: string,
    onSuccess?: () => void
  ) => {
    setError(null);
    setNotice(null);
    setBusyKey(key);
    startTransition(async () => {
      const result = await action();
      setBusyKey(null);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setNotice(successMessage);
      onSuccess?.();
      router.refresh();
    });
  };

  const totalBusy = isPending || busyKey !== null || uploadingLogo;

  const handleStationLogoChange = async (file: File | null) => {
    setError(null);
    setNotice(null);
    if (!file) return;
    setUploadingLogo(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const result = await uploadRadioStationLogoAction(data);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setStationForm((current) => ({ ...current, logoUrl: result.asset.url }));
      setNotice("Station logo uploaded.");
    } finally {
      setUploadingLogo(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-base-300">
        <div>
          <div className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5" />
            Radio Adverts
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-base-content tracking-tight">
            Radio Stations &amp; Rate Matrix
          </h1>
          <p className="text-xs sm:text-sm text-base-content/70 mt-0.5">
            Manage stations, advert categories, options, time slots, prices,
            surcharges, discounts, taxes and client radio bookings.
          </p>
        </div>
        <span className="badge badge-primary badge-lg font-bold self-start sm:self-auto">
          {data.bookings.filter((booking) => booking.status === "IN_REVIEW").length} in review
        </span>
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

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setActiveTab(tab.key);
              setError(null);
              setNotice(null);
            }}
            className={`btn btn-xs sm:btn-sm rounded-xl text-xs font-bold whitespace-nowrap ${
              activeTab === tab.key
                ? "bg-[var(--surface-active-nav)] text-[var(--advers-orange)] border-none"
                : "btn-ghost border border-base-300"
            }`}
          >
            {tab.label}
            {typeof tab.count === "number" && (
              <span className="badge badge-xs badge-ghost">{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      {/* STATIONS */}
      {activeTab === "stations" && (
        <div className="space-y-4">
          <div className={CARD}>
            <h2 className="text-base font-bold text-base-content">
              {stationForm.id ? "Edit station" : "Register radio station"}
            </h2>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                runAction(
                  "station-save",
                  () =>
                    saveRadioStationAction({
                      id: stationForm.id,
                      name: stationForm.name,
                      frequency: stationForm.frequency || null,
                      city: stationForm.city || null,
                      state: stationForm.state || null,
                      reachNote: stationForm.reachNote || null,
                      logoUrl: stationForm.logoUrl || null,
                      isActive: stationForm.isActive,
                    }),
                  stationForm.id ? "Station updated." : "Station created.",
                  () => setStationForm(EMPTY_STATION)
                );
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Name *</span>
                <input
                  required
                  value={stationForm.name}
                  onChange={(e) => setStationForm({ ...stationForm, name: e.target.value })}
                  placeholder="Cool FM"
                  className={INPUT}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Frequency</span>
                <input
                  value={stationForm.frequency}
                  onChange={(e) => setStationForm({ ...stationForm, frequency: e.target.value })}
                  placeholder="95.9"
                  className={INPUT}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">City</span>
                <input
                  value={stationForm.city}
                  onChange={(e) => setStationForm({ ...stationForm, city: e.target.value })}
                  placeholder="Port Harcourt"
                  className={INPUT}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">State</span>
                <input
                  value={stationForm.state}
                  onChange={(e) => setStationForm({ ...stationForm, state: e.target.value })}
                  placeholder="Rivers State"
                  className={INPUT}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Reach note</span>
                <input
                  value={stationForm.reachNote}
                  onChange={(e) => setStationForm({ ...stationForm, reachNote: e.target.value })}
                  placeholder="Coverage note"
                  className={INPUT}
                />
              </label>
              <label className="label cursor-pointer justify-start gap-2">
                <input
                  type="checkbox"
                  checked={stationForm.isActive}
                  onChange={(e) => setStationForm({ ...stationForm, isActive: e.target.checked })}
                  className="checkbox checkbox-primary checkbox-sm"
                />
                <span className="label-text text-xs">Active</span>
              </label>
              <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl border border-base-300 bg-[var(--surface-hover)]">
                <div className="w-16 h-16 rounded-xl border border-base-300 bg-base-100 overflow-hidden flex items-center justify-center shrink-0">
                  {stationForm.logoUrl ? (
                    <img
                      src={stationForm.logoUrl}
                      alt="Station logo preview"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <Radio className="w-6 h-6 text-base-content/40" />
                  )}
                </div>
                <div className="flex-1 space-y-1">
                  <span className="label-text text-[11px] font-bold">
                    Station logo (optional)
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingLogo}
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      event.target.value = "";
                      void handleStationLogoChange(file);
                    }}
                    className="file-input file-input-bordered file-input-sm w-full text-xs rounded-lg bg-[var(--surface-input)]"
                  />
                  <p className="text-[10px] text-base-content/60">
                    JPEG, PNG or WebP up to 5 MB. Uploaded to Cloudinary.
                    {uploadingLogo ? " Uploading..." : ""}
                  </p>
                </div>
                {stationForm.logoUrl && (
                  <button
                    type="button"
                    disabled={uploadingLogo}
                    onClick={() =>
                      setStationForm((current) => ({ ...current, logoUrl: "" }))
                    }
                    className="btn btn-xs btn-ghost text-error border border-base-300 rounded-lg font-bold self-start sm:self-center"
                  >
                    Remove logo
                  </button>
                )}
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center justify-end gap-2">
                {stationForm.id && (
                  <button
                    type="button"
                    onClick={() => setStationForm(EMPTY_STATION)}
                    className="btn btn-sm btn-ghost border border-base-300 rounded-xl text-xs font-bold"
                  >
                    Cancel edit
                  </button>
                )}
                <button
                  type="submit"
                  disabled={totalBusy}
                  className="btn btn-sm btn-primary rounded-xl text-xs font-bold gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {stationForm.id ? "Save station" : "Add station"}
                </button>
              </div>
            </form>
          </div>

          <div className={CARD}>
            <h2 className="text-base font-bold text-base-content">Stations</h2>
            <div className="overflow-x-auto">
              <table className="table table-sm w-full">
                <thead>
                  <tr className="text-[10px] uppercase text-base-content/60 border-b border-base-300">
                    <th>Station</th>
                    <th>Frequency</th>
                    <th>City</th>
                    <th>State</th>
                    <th>Reach note</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-base-300/60 text-xs">
                  {data.stations.map((station) => (
                    <tr key={station.id}>
                      <td>
                        <div className="flex items-center gap-2">
                          {station.logoUrl ? (
                            <img
                              src={station.logoUrl}
                              alt=""
                              className="w-8 h-8 rounded-lg object-contain border border-base-300 bg-base-100 p-0.5 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-lg border border-base-300 bg-base-100 text-base-content/40 flex items-center justify-center shrink-0">
                              <Radio className="w-3.5 h-3.5" />
                            </div>
                          )}
                          <span className="font-bold">{station.name}</span>
                        </div>
                      </td>
                      <td>{station.frequency || "—"}</td>
                      <td>{station.city || "—"}</td>
                      <td>{station.state || "—"}</td>
                      <td className="max-w-[220px] truncate text-base-content/70">
                        {station.reachNote || "—"}
                      </td>
                      <td>
                        <span
                          className={`badge badge-xs font-bold ${
                            station.isActive ? "badge-success badge-soft" : "badge-neutral badge-soft"
                          }`}
                        >
                          {station.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setStationForm({
                                id: station.id,
                                name: station.name,
                                frequency: station.frequency || "",
                                city: station.city || "",
                                state: station.state || "",
                                reachNote: station.reachNote || "",
                                logoUrl: station.logoUrl || "",
                                isActive: station.isActive,
                              })
                            }
                            className="btn btn-xs btn-ghost border border-base-300 rounded-lg font-bold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={totalBusy}
                            onClick={() => {
                              if (!window.confirm(`Delete station ${station.name}?`)) return;
                              runAction(
                                `station-delete-${station.id}`,
                                () => deleteRadioStationAction(station.id),
                                "Station deleted."
                              );
                            }}
                            className="btn btn-xs btn-ghost text-error border border-base-300 rounded-lg"
                            aria-label={`Delete ${station.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-base-300 bg-base-200/60 text-xs">
            <span className="text-base-content/70">
              Manage which advert categories are available on each station in the
              Station Categories tab.
            </span>
            <button
              type="button"
              onClick={() => {
                setActiveTab("station-categories");
                setError(null);
                setNotice(null);
              }}
              className="btn btn-xs btn-primary rounded-lg font-bold self-start sm:self-auto"
            >
              Open Station Categories
            </button>
          </div>
        </div>
      )}

      {/* STATION CATEGORIES */}
      {activeTab === "station-categories" && (
        <div className="space-y-4">
          <div className={CARD}>
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-base-content">
                  Station category availability
                </h2>
                <p className="text-xs text-base-content/60">
                  Enable or disable advert categories per station. Only enabled
                  categories appear in the client portal and can be booked.
                </p>
              </div>
              <span className="badge badge-primary badge-soft font-bold self-start">
                {
                  data.categories.filter((category) =>
                    data.stationCategories.some(
                      (row) =>
                        row.stationId === availabilityStationId &&
                        row.categoryId === category.id &&
                        row.isAvailable
                    )
                  ).length
                }{" "}
                of {data.categories.length} enabled
              </span>
            </div>

            {data.stations.length === 0 ? (
              <div className="p-4 rounded-xl bg-[var(--surface-hover)] text-xs text-base-content/60">
                Add a radio station first in the Stations tab.
              </div>
            ) : (
              <label className="form-control max-w-sm">
                <span className="label-text text-[11px] font-bold">Station</span>
                <select
                  value={availabilityStationId}
                  onChange={(e) =>
                    setAvailabilityStationId(Number(e.target.value))
                  }
                  className={SELECT}
                >
                  {data.stations.map((station) => (
                    <option key={station.id} value={station.id}>
                      {station.name}
                      {station.frequency ? ` (${station.frequency})` : ""}
                      {station.city ? ` · ${station.city}` : ""}
                      {station.state ? `, ${station.state}` : ""}
                      {!station.isActive ? " — inactive" : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {data.stations.length > 0 && (
            <div className={CARD}>
              <div className="overflow-x-auto">
                <table className="table table-sm w-full">
                  <thead>
                    <tr className="text-[10px] uppercase text-base-content/60 border-b border-base-300">
                      <th>Category</th>
                      <th>Code</th>
                      <th>Pricing mode</th>
                      <th>Options</th>
                      <th>Status</th>
                      <th className="text-right">Available on this station</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-base-300/60 text-xs">
                    {data.categories.map((category) => {
                      const row = data.stationCategories.find(
                        (item) =>
                          item.stationId === availabilityStationId &&
                          item.categoryId === category.id
                      );
                      const checked = row?.isAvailable ?? false;
                      const busy =
                        isPending &&
                        busyKey ===
                          `availability-${availabilityStationId}-${category.id}`;
                      return (
                        <tr key={category.id}>
                          <td className="font-bold">{category.name}</td>
                          <td className="font-mono text-[10px]">
                            {category.code}
                          </td>
                          <td>
                            <span className="badge badge-xs badge-ghost font-bold">
                              {category.pricingMode === "FLAT_BY_DAY"
                                ? "FLAT_BY_DAY"
                                : category.pricingMode}
                            </span>
                          </td>
                          <td className="text-base-content/60">
                            {category.options.length}
                          </td>
                          <td>
                            <span
                              className={`badge badge-xs font-bold ${
                                category.isActive
                                  ? "badge-success badge-soft"
                                  : "badge-neutral badge-soft"
                              }`}
                            >
                              {category.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="text-right">
                            <label className="inline-flex items-center justify-end gap-2 cursor-pointer">
                              <span className="text-[11px] text-base-content/60">
                                {checked ? "Enabled" : "Disabled"}
                              </span>
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={totalBusy}
                                onChange={(event) => {
                                  const next = event.target.checked;
                                  setData((current) => ({
                                    ...current,
                                    stationCategories: [
                                      ...current.stationCategories.filter(
                                        (item) =>
                                          !(
                                            item.stationId ===
                                              availabilityStationId &&
                                            item.categoryId === category.id
                                          )
                                      ),
                                      {
                                        stationId: availabilityStationId,
                                        categoryId: category.id,
                                        isAvailable: next,
                                      },
                                    ],
                                  }));
                                  runAction(
                                    `availability-${availabilityStationId}-${category.id}`,
                                    () =>
                                      setStationCategoryAvailabilityAction({
                                        stationId: availabilityStationId,
                                        categoryId: category.id,
                                        isAvailable: next,
                                      }),
                                    `${category.name} availability updated.`
                                  );
                                }}
                                className="checkbox checkbox-primary checkbox-sm"
                              />
                              {busy && (
                                <span className="loading loading-spinner loading-xs" />
                              )}
                            </label>
                          </td>
                        </tr>
                      );
                    })}
                    {data.categories.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="text-center text-base-content/50 py-4"
                        >
                          No advert categories yet. Create categories in the
                          Categories &amp; Options tab.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CATEGORIES & OPTIONS */}
      {activeTab === "categories" && (
        <div className="space-y-4">
          <div className={CARD}>
            <h2 className="text-base font-bold text-base-content">
              {categoryForm.id ? "Edit category" : "Create advert category"}
            </h2>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                runAction(
                  "category-save",
                  () =>
                    saveRadioCategoryAction({
                      id: categoryForm.id,
                      code: categoryForm.code,
                      name: categoryForm.name,
                      description: categoryForm.description || null,
                      unitLabel: categoryForm.unitLabel || null,
                      pricingMode: categoryForm.pricingMode,
                      sortOrder: Number(categoryForm.sortOrder || 0),
                      isActive: categoryForm.isActive,
                    }),
                  categoryForm.id ? "Category updated." : "Category created.",
                  () => setCategoryForm(EMPTY_CATEGORY)
                );
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Code *</span>
                <input
                  required
                  value={categoryForm.code}
                  onChange={(e) => setCategoryForm({ ...categoryForm, code: e.target.value })}
                  placeholder="SPOT"
                  className={`${INPUT} font-mono uppercase`}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Name *</span>
                <input
                  required
                  value={categoryForm.name}
                  onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                  className={INPUT}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Unit label</span>
                <input
                  value={categoryForm.unitLabel}
                  onChange={(e) => setCategoryForm({ ...categoryForm, unitLabel: e.target.value })}
                  placeholder="secs / mins / words"
                  className={INPUT}
                />
              </label>
              <label className="form-control sm:col-span-3">
                <span className="label-text text-[11px] font-bold">Description</span>
                <textarea
                  value={categoryForm.description}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, description: e.target.value })
                  }
                  rows={2}
                  placeholder="Short description shown to clients on the station category card"
                  className="textarea textarea-bordered text-xs rounded-lg bg-[var(--surface-input)] w-full"
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Pricing mode *</span>
                <select
                  value={categoryForm.pricingMode}
                  onChange={(e) =>
                    setCategoryForm({
                      ...categoryForm,
                      pricingMode: e.target.value as
                        | "TIMED"
                        | "FLAT"
                        | "FLAT_BY_DAY",
                    })
                  }
                  className={SELECT}
                >
                  <option value="TIMED">TIMED (price depends on slot)</option>
                  <option value="FLAT">FLAT (one price, no slot)</option>
                  <option value="FLAT_BY_DAY">
                    FLAT_BY_DAY (separate weekday &amp; weekend prices, no slot)
                  </option>
                </select>
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Sort order</span>
                <input
                  type="number"
                  min={0}
                  value={categoryForm.sortOrder}
                  onChange={(e) => setCategoryForm({ ...categoryForm, sortOrder: e.target.value })}
                  className={INPUT}
                />
              </label>
              <label className="label cursor-pointer justify-start gap-2">
                <input
                  type="checkbox"
                  checked={categoryForm.isActive}
                  onChange={(e) => setCategoryForm({ ...categoryForm, isActive: e.target.checked })}
                  className="checkbox checkbox-primary checkbox-sm"
                />
                <span className="label-text text-xs">Active</span>
              </label>
              <div className="sm:col-span-3 flex justify-end gap-2">
                {categoryForm.id && (
                  <button
                    type="button"
                    onClick={() => setCategoryForm(EMPTY_CATEGORY)}
                    className="btn btn-sm btn-ghost border border-base-300 rounded-xl text-xs font-bold"
                  >
                    Cancel edit
                  </button>
                )}
                <button
                  type="submit"
                  disabled={totalBusy}
                  className="btn btn-sm btn-primary rounded-xl text-xs font-bold gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {categoryForm.id ? "Save category" : "Add category"}
                </button>
              </div>
            </form>
          </div>

          {data.categories.map((category) => (
            <div key={category.id} className={CARD}>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-base-300">
                <div>
                  <div className="text-sm font-bold text-base-content">
                    {category.name}{" "}
                    <span className="font-mono text-[10px] text-base-content/50">
                      {category.code}
                    </span>
                  </div>
                  <div className="text-[11px] text-base-content/60">
                    {category.pricingMode} · unit {category.unitLabel || "—"} · sort{" "}
                    {category.sortOrder} · {category.options.length} option
                    {category.options.length === 1 ? "" : "s"}
                  </div>
                  {category.description && (
                    <p className="text-[11px] text-base-content/70 mt-1 max-w-2xl">
                      {category.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`badge badge-xs font-bold ${
                      category.isActive ? "badge-success badge-soft" : "badge-neutral badge-soft"
                    }`}
                  >
                    {category.isActive ? "Active" : "Inactive"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCategoryForm({
                        id: category.id,
                        code: category.code,
                        name: category.name,
                        description: category.description || "",
                        unitLabel: category.unitLabel || "",
                        pricingMode: category.pricingMode,
                        sortOrder: String(category.sortOrder),
                        isActive: category.isActive,
                      })
                    }
                    className="btn btn-xs btn-ghost border border-base-300 rounded-lg font-bold"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={totalBusy}
                    onClick={() => {
                      if (!window.confirm(`Delete category ${category.name}?`)) return;
                      runAction(
                        `category-delete-${category.id}`,
                        () => deleteRadioCategoryAction(category.id),
                        "Category deleted."
                      );
                    }}
                    className="btn btn-xs btn-ghost text-error border border-base-300 rounded-lg"
                    aria-label={`Delete ${category.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="table table-sm w-full">
                  <thead>
                    <tr className="text-[10px] uppercase text-base-content/60 border-b border-base-300">
                      <th>Option code</th>
                      <th>Label</th>
                      <th>From</th>
                      <th>To</th>
                      <th>Sort</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-base-300/60 text-xs">
                    {category.options.map((option) => (
                      <tr key={option.id}>
                        <td className="font-mono font-bold">{option.code}</td>
                        <td>{option.label}</td>
                        <td>{option.valueFrom ?? "—"}</td>
                        <td>{option.valueTo ?? "—"}</td>
                        <td>{option.sortOrder}</td>
                        <td className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setOptionForm({
                                  id: option.id,
                                  categoryId: category.id,
                                  code: option.code,
                                  label: option.label,
                                  valueFrom:
                                    option.valueFrom === null ? "" : String(option.valueFrom),
                                  valueTo:
                                    option.valueTo === null ? "" : String(option.valueTo),
                                  sortOrder: String(option.sortOrder),
                                })
                              }
                              className="btn btn-xs btn-ghost border border-base-300 rounded-lg font-bold"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={totalBusy}
                              onClick={() => {
                                if (!window.confirm(`Delete option ${option.label}?`)) return;
                                runAction(
                                  `option-delete-${option.id}`,
                                  () => deleteRadioCategoryOptionAction(option.id),
                                  "Option deleted."
                                );
                              }}
                              className="btn btn-xs btn-ghost text-error border border-base-300 rounded-lg"
                              aria-label={`Delete option ${option.label}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {category.options.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-center text-base-content/50 py-4">
                          No options yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {optionForm.categoryId === category.id ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    runAction(
                      "option-save",
                      () =>
                        saveRadioCategoryOptionAction({
                          id: optionForm.id,
                          categoryId: category.id,
                          code: optionForm.code,
                          label: optionForm.label,
                          valueFrom:
                            optionForm.valueFrom.trim() === ""
                              ? null
                              : Number(optionForm.valueFrom),
                          valueTo:
                            optionForm.valueTo.trim() === ""
                              ? null
                              : Number(optionForm.valueTo),
                          sortOrder: Number(optionForm.sortOrder || 0),
                        }),
                      optionForm.id ? "Option updated." : "Option added.",
                      () => setOptionForm(EMPTY_OPTION)
                    );
                  }}
                  className="p-3 rounded-xl bg-[var(--surface-hover)] grid grid-cols-1 sm:grid-cols-6 gap-2 items-end"
                >
                  <label className="form-control">
                    <span className="label-text text-[10px] font-bold">Code</span>
                    <input
                      required
                      value={optionForm.code}
                      onChange={(e) => setOptionForm({ ...optionForm, code: e.target.value })}
                      className={`${INPUT} font-mono uppercase`}
                    />
                  </label>
                  <label className="form-control sm:col-span-2">
                    <span className="label-text text-[10px] font-bold">Label</span>
                    <input
                      required
                      value={optionForm.label}
                      onChange={(e) => setOptionForm({ ...optionForm, label: e.target.value })}
                      className={INPUT}
                    />
                  </label>
                  <label className="form-control">
                    <span className="label-text text-[10px] font-bold">From</span>
                    <input
                      type="number"
                      value={optionForm.valueFrom}
                      onChange={(e) => setOptionForm({ ...optionForm, valueFrom: e.target.value })}
                      className={INPUT}
                    />
                  </label>
                  <label className="form-control">
                    <span className="label-text text-[10px] font-bold">To</span>
                    <input
                      type="number"
                      value={optionForm.valueTo}
                      onChange={(e) => setOptionForm({ ...optionForm, valueTo: e.target.value })}
                      className={INPUT}
                    />
                  </label>
                  <div className="flex gap-1.5">
                    <button
                      type="submit"
                      disabled={totalBusy}
                      className="btn btn-xs btn-primary rounded-lg font-bold"
                    >
                      {optionForm.id ? "Save" : "Add"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOptionForm(EMPTY_OPTION)}
                      className="btn btn-xs btn-ghost border border-base-300 rounded-lg font-bold"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setOptionForm({ ...EMPTY_OPTION, categoryId: category.id })
                  }
                  className="btn btn-xs btn-ghost border border-base-300 rounded-lg font-bold gap-1 self-start"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add option
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TIME SLOTS */}
      {activeTab === "slots" && (
        <div className="space-y-4">
          <div className={CARD}>
            <h2 className="text-base font-bold text-base-content">
              {slotForm.id ? "Edit time slot" : "Create time slot"}
            </h2>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                runAction(
                  "slot-save",
                  () =>
                    saveRadioTimeSlotAction({
                      id: slotForm.id,
                      code: slotForm.code,
                      name: slotForm.name,
                      dayType: slotForm.dayType,
                      startTime: slotForm.startTime,
                      endTime: slotForm.endTime,
                      tierLabel: slotForm.tierLabel || null,
                      sortOrder: Number(slotForm.sortOrder || 0),
                    }),
                  slotForm.id ? "Time slot updated." : "Time slot created.",
                  () => setSlotForm(EMPTY_SLOT)
                );
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Code *</span>
                <input
                  required
                  value={slotForm.code}
                  onChange={(e) => setSlotForm({ ...slotForm, code: e.target.value })}
                  className={`${INPUT} font-mono uppercase`}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Name *</span>
                <input
                  required
                  value={slotForm.name}
                  onChange={(e) => setSlotForm({ ...slotForm, name: e.target.value })}
                  className={INPUT}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Day type *</span>
                <select
                  value={slotForm.dayType}
                  onChange={(e) =>
                    setSlotForm({
                      ...slotForm,
                      dayType: e.target.value as "WEEKDAY" | "WEEKEND",
                    })
                  }
                  className={SELECT}
                >
                  <option value="WEEKDAY">WEEKDAY</option>
                  <option value="WEEKEND">WEEKEND</option>
                </select>
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Tier label</span>
                <input
                  value={slotForm.tierLabel}
                  onChange={(e) => setSlotForm({ ...slotForm, tierLabel: e.target.value })}
                  placeholder="7*"
                  className={INPUT}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Start HH:MM *</span>
                <input
                  required
                  value={slotForm.startTime}
                  onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })}
                  placeholder="05:00"
                  className={INPUT}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">End HH:MM *</span>
                <input
                  required
                  value={slotForm.endTime}
                  onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })}
                  placeholder="12:00"
                  className={INPUT}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Sort order</span>
                <input
                  type="number"
                  min={0}
                  value={slotForm.sortOrder}
                  onChange={(e) => setSlotForm({ ...slotForm, sortOrder: e.target.value })}
                  className={INPUT}
                />
              </label>
              <div className="sm:col-span-4 flex justify-end gap-2">
                {slotForm.id && (
                  <button
                    type="button"
                    onClick={() => setSlotForm(EMPTY_SLOT)}
                    className="btn btn-sm btn-ghost border border-base-300 rounded-xl text-xs font-bold"
                  >
                    Cancel edit
                  </button>
                )}
                <button
                  type="submit"
                  disabled={totalBusy}
                  className="btn btn-sm btn-primary rounded-xl text-xs font-bold gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {slotForm.id ? "Save slot" : "Add slot"}
                </button>
              </div>
            </form>
            <p className="text-[11px] text-base-content/60">
              For a slot crossing midnight (e.g. Night 22:00–05:00), set start
              22:00 and end 05:00.
            </p>
          </div>

          <div className={CARD}>
            <h2 className="text-base font-bold text-base-content">Time slots</h2>
            <div className="overflow-x-auto">
              <table className="table table-sm w-full">
                <thead>
                  <tr className="text-[10px] uppercase text-base-content/60 border-b border-base-300">
                    <th>Code</th>
                    <th>Name</th>
                    <th>Day type</th>
                    <th>Window</th>
                    <th>Tier</th>
                    <th>Sort</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-base-300/60 text-xs">
                  {data.timeSlots.map((slot) => (
                    <tr key={slot.id}>
                      <td className="font-mono font-bold">{slot.code}</td>
                      <td>{slot.name}</td>
                      <td>{slot.dayType}</td>
                      <td>
                        {slot.startTime}–{slot.endTime}
                      </td>
                      <td>{slot.tierLabel || "—"}</td>
                      <td>{slot.sortOrder}</td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setSlotForm({
                                id: slot.id,
                                code: slot.code,
                                name: slot.name,
                                dayType: slot.dayType,
                                startTime: slot.startTime,
                                endTime: slot.endTime,
                                tierLabel: slot.tierLabel || "",
                                sortOrder: String(slot.sortOrder),
                              })
                            }
                            className="btn btn-xs btn-ghost border border-base-300 rounded-lg font-bold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={totalBusy}
                            onClick={() => {
                              if (!window.confirm(`Delete time slot ${slot.name}?`)) return;
                              runAction(
                                `slot-delete-${slot.id}`,
                                () => deleteRadioTimeSlotAction(slot.id),
                                "Time slot deleted."
                              );
                            }}
                            className="btn btn-xs btn-ghost text-error border border-base-300 rounded-lg"
                            aria-label={`Delete ${slot.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SURCHARGES */}
      {activeTab === "surcharges" && (
        <div className="space-y-4">
          <div className={CARD}>
            <h2 className="text-base font-bold text-base-content">
              {surchargeForm.id ? "Edit surcharge" : "Create surcharge"}
            </h2>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                runAction(
                  "surcharge-save",
                  () =>
                    saveSurchargeAction({
                      id: surchargeForm.id,
                      code: surchargeForm.code,
                      name: surchargeForm.name,
                      percent: Number(surchargeForm.percent),
                      isActive: surchargeForm.isActive,
                    }),
                  surchargeForm.id ? "Surcharge updated." : "Surcharge created.",
                  () => setSurchargeForm(EMPTY_SURCHARGE)
                );
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Code *</span>
                <input
                  required
                  value={surchargeForm.code}
                  onChange={(e) => setSurchargeForm({ ...surchargeForm, code: e.target.value })}
                  className={`${INPUT} font-mono uppercase`}
                />
              </label>
              <label className="form-control sm:col-span-2">
                <span className="label-text text-[11px] font-bold">Name *</span>
                <input
                  required
                  value={surchargeForm.name}
                  onChange={(e) => setSurchargeForm({ ...surchargeForm, name: e.target.value })}
                  className={INPUT}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Percent *</span>
                <input
                  required
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  value={surchargeForm.percent}
                  onChange={(e) => setSurchargeForm({ ...surchargeForm, percent: e.target.value })}
                  className={INPUT}
                />
              </label>
              <label className="label cursor-pointer justify-start gap-2">
                <input
                  type="checkbox"
                  checked={surchargeForm.isActive}
                  onChange={(e) =>
                    setSurchargeForm({ ...surchargeForm, isActive: e.target.checked })
                  }
                  className="checkbox checkbox-primary checkbox-sm"
                />
                <span className="label-text text-xs">Active</span>
              </label>
              <div className="sm:col-span-4 flex justify-end gap-2">
                {surchargeForm.id && (
                  <button
                    type="button"
                    onClick={() => setSurchargeForm(EMPTY_SURCHARGE)}
                    className="btn btn-sm btn-ghost border border-base-300 rounded-xl text-xs font-bold"
                  >
                    Cancel edit
                  </button>
                )}
                <button
                  type="submit"
                  disabled={totalBusy}
                  className="btn btn-sm btn-primary rounded-xl text-xs font-bold gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {surchargeForm.id ? "Save surcharge" : "Add surcharge"}
                </button>
              </div>
            </form>
          </div>
          <div className={CARD}>
            <h2 className="text-base font-bold text-base-content">Surcharges</h2>
            <div className="overflow-x-auto">
              <table className="table table-sm w-full">
                <thead>
                  <tr className="text-[10px] uppercase text-base-content/60 border-b border-base-300">
                    <th>Code</th>
                    <th>Name</th>
                    <th>Percent</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-base-300/60 text-xs">
                  {data.surcharges.map((surcharge) => (
                    <tr key={surcharge.id}>
                      <td className="font-mono font-bold">{surcharge.code}</td>
                      <td>{surcharge.name}</td>
                      <td>{surcharge.percent}%</td>
                      <td>
                        <span
                          className={`badge badge-xs font-bold ${
                            surcharge.isActive
                              ? "badge-success badge-soft"
                              : "badge-neutral badge-soft"
                          }`}
                        >
                          {surcharge.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setSurchargeForm({
                                id: surcharge.id,
                                code: surcharge.code,
                                name: surcharge.name,
                                percent: surcharge.percent,
                                isActive: surcharge.isActive,
                              })
                            }
                            className="btn btn-xs btn-ghost border border-base-300 rounded-lg font-bold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={totalBusy}
                            onClick={() => {
                              if (!window.confirm(`Delete surcharge ${surcharge.code}?`)) return;
                              runAction(
                                `surcharge-delete-${surcharge.id}`,
                                () => deleteSurchargeAction(surcharge.id),
                                "Surcharge deleted."
                              );
                            }}
                            className="btn btn-xs btn-ghost text-error border border-base-300 rounded-lg"
                            aria-label={`Delete ${surcharge.code}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* DISCOUNTS */}
      {activeTab === "discounts" && (
        <div className="space-y-4">
          <div className={CARD}>
            <h2 className="text-base font-bold text-base-content">
              {discountForm.id ? "Edit volume discount" : "Create volume discount"}
            </h2>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                runAction(
                  "discount-save",
                  () =>
                    saveVolumeDiscountAction({
                      id: discountForm.id,
                      minAmount: discountForm.minAmount,
                      maxAmount: discountForm.maxAmount.trim() === "" ? null : discountForm.maxAmount,
                      percent: Number(discountForm.percent),
                    }),
                  discountForm.id ? "Discount updated." : "Discount created.",
                  () => setDiscountForm(EMPTY_DISCOUNT)
                );
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Min amount (NGN) *</span>
                <input
                  required
                  value={discountForm.minAmount}
                  onChange={(e) => setDiscountForm({ ...discountForm, minAmount: e.target.value })}
                  className={INPUT}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">
                  Max amount (blank = and above)
                </span>
                <input
                  value={discountForm.maxAmount}
                  onChange={(e) => setDiscountForm({ ...discountForm, maxAmount: e.target.value })}
                  className={INPUT}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Percent *</span>
                <input
                  required
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  value={discountForm.percent}
                  onChange={(e) => setDiscountForm({ ...discountForm, percent: e.target.value })}
                  className={INPUT}
                />
              </label>
              <div className="flex items-end justify-end gap-2">
                {discountForm.id && (
                  <button
                    type="button"
                    onClick={() => setDiscountForm(EMPTY_DISCOUNT)}
                    className="btn btn-sm btn-ghost border border-base-300 rounded-xl text-xs font-bold"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={totalBusy}
                  className="btn btn-sm btn-primary rounded-xl text-xs font-bold gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {discountForm.id ? "Save discount" : "Add discount"}
                </button>
              </div>
            </form>
          </div>
          <div className={CARD}>
            <h2 className="text-base font-bold text-base-content">Volume discounts</h2>
            <div className="overflow-x-auto">
              <table className="table table-sm w-full">
                <thead>
                  <tr className="text-[10px] uppercase text-base-content/60 border-b border-base-300">
                    <th>Min amount</th>
                    <th>Max amount</th>
                    <th>Percent</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-base-300/60 text-xs">
                  {data.discounts.map((discount) => (
                    <tr key={discount.id}>
                      <td className="font-mono">₦{Number(discount.minAmount).toLocaleString("en-NG")}</td>
                      <td className="font-mono">
                        {discount.maxAmount === null
                          ? "and above"
                          : `₦${Number(discount.maxAmount).toLocaleString("en-NG")}`}
                      </td>
                      <td>{discount.percent}%</td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDiscountForm({
                                id: discount.id,
                                minAmount: discount.minAmount,
                                maxAmount: discount.maxAmount || "",
                                percent: discount.percent,
                              })
                            }
                            className="btn btn-xs btn-ghost border border-base-300 rounded-lg font-bold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={totalBusy}
                            onClick={() => {
                              if (!window.confirm("Delete this discount bracket?")) return;
                              runAction(
                                `discount-delete-${discount.id}`,
                                () => deleteVolumeDiscountAction(discount.id),
                                "Discount deleted."
                              );
                            }}
                            className="btn btn-xs btn-ghost text-error border border-base-300 rounded-lg"
                            aria-label="Delete discount"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAXES */}
      {activeTab === "taxes" && (
        <div className="space-y-4">
          <div className={CARD}>
            <h2 className="text-base font-bold text-base-content">Tax settings</h2>
            <p className="text-xs text-base-content/60">
              VAT and NBC_LEVY are read by the pricing engine; percentages are
              stored as data, never hardcoded.
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                runAction(
                  "tax-save",
                  () =>
                    saveTaxSettingAction({
                      code: taxForm.code,
                      percent: Number(taxForm.percent),
                    }),
                  "Tax setting saved.",
                  () => setTaxForm({ code: "", percent: "0" })
                );
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Code *</span>
                <input
                  required
                  value={taxForm.code}
                  onChange={(e) => setTaxForm({ ...taxForm, code: e.target.value })}
                  placeholder="VAT / NBC_LEVY"
                  className={`${INPUT} font-mono uppercase`}
                />
              </label>
              <label className="form-control">
                <span className="label-text text-[11px] font-bold">Percent *</span>
                <input
                  required
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  value={taxForm.percent}
                  onChange={(e) => setTaxForm({ ...taxForm, percent: e.target.value })}
                  className={INPUT}
                />
              </label>
              <div className="flex items-end justify-end">
                <button
                  type="submit"
                  disabled={totalBusy}
                  className="btn btn-sm btn-primary rounded-xl text-xs font-bold gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save tax setting
                </button>
              </div>
            </form>
          </div>
          <div className={CARD}>
            <div className="overflow-x-auto">
              <table className="table table-sm w-full">
                <thead>
                  <tr className="text-[10px] uppercase text-base-content/60 border-b border-base-300">
                    <th>Code</th>
                    <th>Percent</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-base-300/60 text-xs">
                  {data.taxes.map((tax) => (
                    <tr key={tax.code}>
                      <td className="font-mono font-bold">{tax.code}</td>
                      <td>{tax.percent}%</td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setTaxForm({ code: tax.code, percent: tax.percent })}
                            className="btn btn-xs btn-ghost border border-base-300 rounded-lg font-bold"
                          >
                            Edit
                          </button>
                          {!["VAT", "NBC_LEVY"].includes(tax.code) && (
                            <button
                              type="button"
                              disabled={totalBusy}
                              onClick={() => {
                                if (!window.confirm(`Delete tax setting ${tax.code}?`)) return;
                                runAction(
                                  `tax-delete-${tax.code}`,
                                  () => deleteTaxSettingAction(tax.code),
                                  "Tax setting deleted."
                                );
                              }}
                              className="btn btn-xs btn-ghost text-error border border-base-300 rounded-lg"
                              aria-label={`Delete ${tax.code}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === "matrix" && <RateMatrix data={data} />}
      {activeTab === "bookings" && <RadioBookingsPanel bookings={data.bookings} />}
    </div>
  );
}
