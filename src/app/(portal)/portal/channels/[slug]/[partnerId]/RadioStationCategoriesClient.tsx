"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  MapPin,
  Radio,
  ShieldCheck,
} from "lucide-react";
import { formatNaira } from "@/lib/format";
import {
  formatDateOnly,
  selectEffectiveRadioRate,
  type RadioDayType,
} from "@/lib/radio-pricing";
import type { ChannelCatalogItem } from "@/lib/channels";
import type {
  RadioClientCategoryView,
  RadioClientStationDetail,
} from "@/server/data/radio";

function todayDateOnly(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getUTCDate()).padStart(2, "0")}`;
}

function money(value: string | null): string {
  if (!value) return "—";
  const numeric = Number(value);
  return formatNaira(Number.isFinite(numeric) ? numeric : 0);
}

function pricingModeLabel(mode: RadioClientCategoryView["pricingMode"]): string {
  if (mode === "TIMED") return "Time-slot pricing";
  if (mode === "FLAT_BY_DAY") return "Weekday & weekend pricing";
  return "Flat pricing";
}

function activeFlatPrice(
  station: RadioClientStationDetail,
  optionId: number,
  dayType: RadioDayType | null,
  dateStr: string
): string | null {
  const rate = selectEffectiveRadioRate({
    stationId: station.station.id,
    optionId,
    timeSlotId: null,
    dayType,
    airDate: dateStr,
    rates: station.rates.map((rate) => ({
      ...rate,
      stationId: station.station.id,
      isActive: true,
      currency: "NGN",
    })),
  });
  return rate ? rate.price.toString() : null;
}

function activeMinTimedPrice(
  station: RadioClientStationDetail,
  optionId: number,
  dateStr: string
): string | null {
  const prices = station.rates
    .filter(
      (rate) =>
        rate.optionId === optionId &&
        rate.timeSlotId !== null &&
        rate.effectiveFrom <= dateStr &&
        (rate.effectiveTo === null || rate.effectiveTo >= dateStr)
    )
    .map((rate) => Number(rate.price))
    .filter((value) => Number.isFinite(value));
  if (prices.length === 0) return null;
  return String(Math.min(...prices));
}

export default function RadioStationCategoriesClient({
  channel,
  station,
}: {
  channel: ChannelCatalogItem;
  station: RadioClientStationDetail;
}) {
  const today = useMemo(() => formatDateOnly(todayDateOnly()), []);

  return (
    <div className="space-y-6">
      <Link
        href={`/portal/channels/${channel.slug}`}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--portal-muted)] hover:text-[var(--portal-ink)]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to radio stations
      </Link>

      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-3 border-b border-[var(--portal-line)]">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--portal-gold-soft-2)] text-[var(--portal-gold-ink)] flex items-center justify-center shrink-0">
            <Radio className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-[var(--portal-gold-ink-strong)]">
              Radio station
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--portal-ink)] tracking-tight">
              {station.station.name}
            </h1>
            <div className="text-[11px] text-[var(--portal-muted)] font-mono mt-1">
              {station.station.frequency
                ? `${station.station.frequency} FM`
                : "FM Radio"}
              {station.station.city ? ` · ${station.station.city}` : ""}
            </div>
            {station.station.reachNote && (
              <div className="text-xs text-[var(--portal-body)] mt-1 flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[var(--portal-muted)] shrink-0 mt-0.5" />
                <span>{station.station.reachNote}</span>
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="badge badge-lg bg-[var(--portal-soft)] border-[var(--portal-line)] text-[var(--portal-muted)] font-bold">
            {station.categories.length} categor
            {station.categories.length === 1 ? "y" : "ies"}
          </span>
        </div>
      </div>

      {station.categories.length === 0 ? (
        <div className="card bg-[var(--portal-surface)] border border-[var(--portal-line)] rounded-3xl p-8 text-center space-y-2">
          <ShieldCheck className="w-7 h-7 text-[var(--portal-muted)] mx-auto" />
          <h2 className="text-base font-bold text-[var(--portal-ink)]">
            No advert categories published for this station yet
          </h2>
          <p className="text-xs text-[var(--portal-muted)]">
            The media desk is still setting up categories and rates for this
            station.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {station.categories.map((category) => {
            const href = `/portal/channels/${channel.slug}/${station.station.id}/${category.code.toLowerCase()}`;
            return (
              <Link
                key={category.id}
                href={href}
                className="card bg-[var(--portal-surface)] border border-[var(--portal-line)] hover:border-[var(--portal-gold)] rounded-3xl p-5 shadow-xs transition-all space-y-4 group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-black text-[var(--portal-ink)] group-hover:text-[var(--portal-gold-ink)] transition-colors">
                      {category.name}
                    </h2>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--portal-muted)] mt-1">
                      {pricingModeLabel(category.pricingMode)}
                      {category.unitLabel ? ` · billed per ${category.unitLabel}` : ""}
                    </div>
                  </div>
                  <span className="badge badge-xs badge-success badge-soft font-bold">
                    {category.options.length} option
                    {category.options.length === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="space-y-2">
                  {category.options.map((option) => {
                    const optionPrices =
                      category.pricingMode === "FLAT"
                        ? [
                            {
                              label: "Flat",
                              price: activeFlatPrice(
                                station,
                                option.id,
                                null,
                                today
                              ),
                            },
                          ]
                        : category.pricingMode === "FLAT_BY_DAY"
                          ? [
                              {
                                label: "Weekday",
                                price: activeFlatPrice(
                                  station,
                                  option.id,
                                  "WEEKDAY",
                                  today
                                ),
                              },
                              {
                                label: "Weekend",
                                price: activeFlatPrice(
                                  station,
                                  option.id,
                                  "WEEKEND",
                                  today
                                ),
                              },
                            ]
                          : [
                              {
                                label: "From",
                                price: activeMinTimedPrice(
                                  station,
                                  option.id,
                                  today
                                ),
                              },
                            ];
                    return (
                      <div
                        key={option.id}
                        className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl bg-[var(--portal-soft)] text-[11px]"
                      >
                        <span className="font-bold text-[var(--portal-ink)]">
                          {option.label}
                        </span>
                        <span className="flex flex-wrap items-center justify-end gap-x-2 gap-y-0.5 font-mono text-[10px] text-[var(--portal-body)]">
                          {optionPrices.map((item) => (
                            <span key={item.label}>
                              <span className="text-[var(--portal-muted)]">
                                {item.label}:
                              </span>{" "}
                              <span className="font-bold text-[var(--portal-ink)]">
                                {money(item.price)}
                              </span>
                            </span>
                          ))}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--portal-line-soft)]">
                  <span className="text-[10px] text-[var(--portal-muted)] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    Choose parameters &amp; book
                  </span>
                  <span className="text-xs font-bold text-[var(--portal-gold-ink)] flex items-center gap-1">
                    Open category
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
