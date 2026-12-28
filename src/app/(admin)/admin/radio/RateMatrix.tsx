"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import type { AdminRadioData } from "@/server/data/radio";
import { saveRadioRateMatrixAction } from "@/server/actions/radio-admin";

function tomorrowDateOnly(): string {
  const now = new Date();
  const tomorrow = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
  );
  return `${tomorrow.getUTCFullYear()}-${String(
    tomorrow.getUTCMonth() + 1
  ).padStart(2, "0")}-${String(tomorrow.getUTCDate()).padStart(2, "0")}`;
}

function displayPrice(value: string): string {
  if (!value) return "";
  const numeric = Number(value);
  return Number.isFinite(numeric) ? String(numeric) : value;
}

function samePrice(a: string, b: string): boolean {
  const left = a.trim();
  const right = b.trim();
  if (left === "" && right === "") return true;
  if (left === "" || right === "") return false;
  return Number(left) === Number(right);
}

type MatrixRow = {
  timeSlotId: number | null;
  dayType: "WEEKDAY" | "WEEKEND" | null;
  label: string;
};

function cellKey(
  optionId: number,
  timeSlotId: number | null,
  dayType: "WEEKDAY" | "WEEKEND" | null
): string {
  return `${optionId}:${timeSlotId === null ? "FLAT" : timeSlotId}:${dayType ?? "ALL"}`;
}

export default function RateMatrix({
  data,
}: {
  data: AdminRadioData;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [stationId, setStationId] = useState(data.stations[0]?.id ?? 0);
  const [categoryId, setCategoryId] = useState(data.categories[0]?.id ?? 0);
  const [effectiveFrom, setEffectiveFrom] = useState(tomorrowDateOnly());
  const [values, setValues] = useState<Record<string, string>>({});
  const [baseline, setBaseline] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const initialisedKey = useRef("");

  const category = useMemo(
    () => data.categories.find((item) => item.id === categoryId) ?? null,
    [data.categories, categoryId]
  );
  const rows = useMemo<MatrixRow[]>(() => {
    if (!category) return [];
    if (category.pricingMode === "FLAT") {
      return [{ timeSlotId: null, dayType: null, label: "Flat (all day)" }];
    }
    if (category.pricingMode === "FLAT_BY_DAY") {
      return [
        { timeSlotId: null, dayType: "WEEKDAY", label: "Weekday (Mon–Fri)" },
        { timeSlotId: null, dayType: "WEEKEND", label: "Weekend (Sat–Sun)" },
      ];
    }
    return data.timeSlots.map((slot) => ({
      timeSlotId: slot.id,
      dayType: null,
      label: `${slot.name} (${slot.startTime}–${slot.endTime})`,
    }));
  }, [category, data.timeSlots]);

  const currentActivePrice = (
    optionId: number,
    timeSlotId: number | null,
    dayType: "WEEKDAY" | "WEEKEND" | null,
    dateStr: string
  ): string => {
    const matching = data.rates
      .filter(
        (rate) =>
          rate.stationId === stationId &&
          rate.optionId === optionId &&
          rate.timeSlotId === timeSlotId &&
          rate.dayType === dayType &&
          rate.isActive &&
          rate.effectiveFrom <= dateStr &&
          (rate.effectiveTo === null || rate.effectiveTo >= dateStr)
      )
      .sort((a, b) =>
        b.effectiveFrom.localeCompare(a.effectiveFrom) || b.id - a.id
      );
    return matching[0] ? displayPrice(matching[0].price) : "";
  };

  useEffect(() => {
    if (!category) return;
    const key = `${stationId}:${categoryId}:${effectiveFrom}:${data.rates.length}`;
    if (initialisedKey.current === key) return;
    initialisedKey.current = key;
    const nextBaseline: Record<string, string> = {};
    const nextValues: Record<string, string> = {};
    for (const option of category.options) {
      for (const row of rows) {
        const k = cellKey(option.id, row.timeSlotId, row.dayType);
        const price = currentActivePrice(
          option.id,
          row.timeSlotId,
          row.dayType,
          effectiveFrom
        );
        nextBaseline[k] = price;
        nextValues[k] = price;
      }
    }
    setBaseline(nextBaseline);
    setValues(nextValues);
    setConfirmOpen(false);
  }, [stationId, categoryId, effectiveFrom, category, rows, data.rates]);

  const changes = useMemo(() => {
    if (!category) return [];
    const list: Array<{
      key: string;
      label: string;
      oldPrice: string;
      newPrice: string;
      type: "change" | "new" | "unavailable";
    }> = [];
    for (const option of category.options) {
      for (const row of rows) {
        const k = cellKey(option.id, row.timeSlotId, row.dayType);
        const oldPrice = baseline[k] ?? "";
        const newPrice = (values[k] ?? "").trim();
        if (samePrice(oldPrice, newPrice)) continue;
        list.push({
          key: k,
          label: `${option.label} · ${row.label}`,
          oldPrice,
          newPrice,
          type:
            newPrice === ""
              ? "unavailable"
              : oldPrice === ""
                ? "new"
                : "change",
        });
      }
    }
    return list;
  }, [baseline, category, rows, values]);

  const reviewSave = () => {
    setError(null);
    setNotice(null);
    if (!category) {
      setError("Choose a station and category.");
      return;
    }
    if (changes.length === 0) {
      setNotice("No price changes to save.");
      return;
    }
    const invalid = changes.find(
      (item) => item.newPrice !== "" && !/^\d{1,12}(?:\.\d{1,2})?$/.test(item.newPrice)
    );
    if (invalid) {
      setError(`Invalid price for ${invalid.label}. Use 0 or greater with at most 2 decimals.`);
      return;
    }
    setConfirmOpen(true);
  };

  const confirmSave = () => {
    if (!category) return;
    setError(null);
    setNotice(null);
    const cells = category.options.flatMap((option) =>
      rows.map((row) => {
        const raw = (
          values[cellKey(option.id, row.timeSlotId, row.dayType)] ?? ""
        ).trim();
        return {
          optionId: option.id,
          timeSlotId: row.timeSlotId,
          dayType: row.dayType,
          price: raw === "" ? null : raw,
        };
      })
    );

    startTransition(async () => {
      const result = await saveRadioRateMatrixAction({
        stationId,
        categoryId,
        effectiveFrom,
        cells,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setNotice(
        `Rate matrix saved for effective date ${effectiveFrom}. Previous rates were end-dated (history preserved).`
      );
      setConfirmOpen(false);
      initialisedKey.current = "";
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <div className="card bg-base-200 border border-base-300 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <div>
          <h2 className="text-base font-bold text-base-content">Rate Matrix</h2>
          <p className="text-xs text-base-content/60">
            Choose a station and category. Rows are time slots, weekday/weekend
            rows (for day-priced flat categories) or one flat row, and columns
            are category options. Blank cell = unavailable. Price changes never
            overwrite old rows: the old rate is end-dated on the day before the
            effective date and a new rate row is inserted.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="form-control">
            <span className="label-text text-[11px] font-bold text-base-content/70">Station</span>
            <select
              value={stationId}
              onChange={(event) => setStationId(Number(event.target.value))}
              className="select select-bordered select-sm w-full text-xs rounded-lg"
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
          <label className="form-control">
            <span className="label-text text-[11px] font-bold text-base-content/70">Category</span>
            <select
              value={categoryId}
              onChange={(event) => setCategoryId(Number(event.target.value))}
              className="select select-bordered select-sm w-full text-xs rounded-lg"
            >
              {data.categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.pricingMode})
                  {!item.isActive ? " — inactive" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="form-control">
            <span className="label-text text-[11px] font-bold text-base-content/70">
              Effective from
            </span>
            <input
              type="date"
              value={effectiveFrom}
              onChange={(event) => setEffectiveFrom(event.target.value)}
              className="input input-bordered input-sm w-full text-xs rounded-lg"
            />
          </label>
        </div>
        <p className="text-[11px] text-base-content/60">
          To change an existing price, use an effective date later than the old
          rate&apos;s start date (default is tomorrow). The old row gets an
          effective_to date and stays in history. The selected station&apos;s
          category availability is managed in the Stations tab.
        </p>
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

      {!category || category.options.length === 0 ? (
        <div className="card bg-base-200 border border-base-300 rounded-2xl p-8 text-center text-xs text-base-content/60">
          This category has no options yet. Add options in the Categories tab.
        </div>
      ) : (
        <div className="card bg-base-200 border border-base-300 rounded-2xl p-4 sm:p-5 shadow-xs overflow-x-auto space-y-4">
          <table className="table table-sm w-full">
            <thead>
              <tr className="text-[10px] uppercase text-base-content/60 border-b border-base-300">
                <th className="min-w-[180px]">
                  {category.pricingMode === "FLAT_BY_DAY"
                    ? "Day type"
                    : category.pricingMode === "FLAT"
                      ? "Flat item"
                      : "Time slot"}
                </th>
                {category.options.map((option) => (
                  <th key={option.id} className="min-w-[130px]">
                    {option.label}
                    <div className="text-[9px] font-mono text-base-content/50">
                      {option.code}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={`${row.timeSlotId ?? "FLAT"}:${row.dayType ?? "ALL"}`}
                  className="border-b border-base-300/60"
                >
                  <td className="text-xs font-bold text-base-content">
                    {row.label}
                  </td>
                  {category.options.map((option) => {
                    const k = cellKey(option.id, row.timeSlotId, row.dayType);
                    return (
                      <td key={option.id}>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={values[k] ?? ""}
                          onChange={(event) =>
                            setValues((current) => ({
                              ...current,
                              [k]: event.target.value,
                            }))
                          }
                          placeholder="Unavailable"
                          className="input input-bordered input-sm w-full text-xs rounded-lg font-mono"
                          aria-label={`${option.label} ${row.label} price`}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-base-content/60">
              {changes.length} change{changes.length === 1 ? "" : "s"} pending
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  initialisedKey.current = "";
                  router.refresh();
                }}
                className="btn btn-sm btn-ghost border border-base-300 rounded-xl text-xs font-bold gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reload matrix
              </button>
              <button
                type="button"
                onClick={reviewSave}
                disabled={isPending}
                className="btn btn-sm btn-primary rounded-xl text-xs font-bold"
              >
                Review &amp; save changes
              </button>
            </div>
          </div>

          {confirmOpen && changes.length > 0 && (
            <div className="p-4 rounded-2xl border border-warning/40 bg-warning/10 space-y-3">
              <div className="text-xs font-bold text-base-content">
                Confirm rate changes effective from {effectiveFrom}
              </div>
              <ul className="space-y-1.5 text-[11px] text-base-content/80">
                {changes.map((change) => (
                  <li key={change.key} className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{change.label}</span>
                    {change.type === "unavailable" ? (
                      <span className="text-error">
                        Currently ₦{change.oldPrice} → make unavailable (end-date old rate)
                      </span>
                    ) : change.type === "new" ? (
                      <span className="text-success">
                        New rate ₦{change.newPrice} (insert new row)
                      </span>
                    ) : (
                      <span className="text-warning">
                        ₦{change.oldPrice} → ₦{change.newPrice} (end-date old rate + insert new row)
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  disabled={isPending}
                  className="btn btn-sm btn-ghost border border-base-300 rounded-xl text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmSave}
                  disabled={isPending}
                  className="btn btn-sm btn-primary rounded-xl text-xs font-bold"
                >
                  {isPending ? (
                    <span className="loading loading-spinner loading-xs" />
                  ) : null}
                  Confirm &amp; save
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
