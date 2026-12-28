"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  MapPin,
  Radio,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { formatNaira } from "@/lib/format";
import { isMp3Upload } from "@/lib/media";
import {
  selectEffectiveRadioRate,
  type RadioDayType,
  type RadioQuoteResult,
} from "@/lib/radio-pricing";
import type { ChannelCatalogItem } from "@/lib/channels";
import type { RadioClientStationDetail } from "@/server/data/radio";
import {
  createRadioBookingAction,
  uploadRadioBookingAudioAction,
} from "@/server/actions/radio-bookings";

function dateOnlyOffset(days: number): string {
  const now = new Date();
  const date = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days)
  );
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function isoDayOfDateString(dateStr: string): number {
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const dayOfWeek = date.getUTCDay();
  return dayOfWeek === 0 ? 7 : dayOfWeek;
}

function money(value: string): string {
  const numeric = Number(value);
  return formatNaira(Number.isFinite(numeric) ? numeric : 0);
}

export default function RadioStationBookingClient({
  channel,
  station,
  categoryCode,
}: {
  channel: ChannelCatalogItem;
  station: RadioClientStationDetail;
  categoryCode: string;
}) {
  const router = useRouter();
  const category =
    station.categories.find(
      (item) => item.code.toLowerCase() === categoryCode.toLowerCase()
    ) ?? null;
  const initialOption = category?.options[0] ?? null;

  const [optionId, setOptionId] = useState(
    initialOption ? String(initialOption.id) : ""
  );
  const [quantity, setQuantity] = useState("1");
  const [airDate, setAirDate] = useState(dateOnlyOffset(1));
  const [isAlcoholic, setIsAlcoholic] = useState(false);
  const [selectedSurcharges, setSelectedSurcharges] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [selectedDayType, setSelectedDayType] = useState<RadioDayType | null>(
    null
  );
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [uploadedAudio, setUploadedAudio] = useState<{
    id: string;
    url: string;
    name: string;
  } | null>(null);

  const [quote, setQuote] = useState<RadioQuoteResult | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const option = useMemo(
    () => category?.options.find((item) => String(item.id) === optionId) ?? null,
    [category, optionId]
  );
  const isNoSlot =
    category?.pricingMode === "FLAT" || category?.pricingMode === "FLAT_BY_DAY";
  const isFlatByDay = category?.pricingMode === "FLAT_BY_DAY";

  const availableSlots = useMemo(() => {
    if (!option || !category || isNoSlot || !airDate) return [];
    return station.timeSlots.filter((slot) =>
      station.rates.some(
        (rate) =>
          rate.optionId === option.id &&
          rate.timeSlotId === slot.id &&
          rate.effectiveFrom <= airDate &&
          (rate.effectiveTo === null || rate.effectiveTo >= airDate)
      )
    );
  }, [airDate, category, isNoSlot, option, station.rates, station.timeSlots]);

  const selectedSlot = availableSlots.find(
    (slot) => String(slot.id) === selectedSlotId
  );

  const dayTypeOptions = useMemo<
    Array<{ dayType: RadioDayType; label: string; price: string | null }>
  >(() => {
    if (!isFlatByDay || !option || !airDate) return [];
    const rates = station.rates.map((rate) => ({
      ...rate,
      stationId: station.station.id,
      isActive: true,
      currency: "NGN",
    }));
    return (["WEEKDAY", "WEEKEND"] as const).map((dayType) => {
      const rate = selectEffectiveRadioRate({
        stationId: station.station.id,
        optionId: option.id,
        timeSlotId: null,
        dayType,
        airDate,
        rates,
      });
      return {
        dayType,
        label:
          dayType === "WEEKEND"
            ? "Weekend (Sat–Sun)"
            : "Weekday (Mon–Fri)",
        price: rate ? rate.price.toString() : null,
      };
    });
  }, [airDate, isFlatByDay, option, station.rates, station.station.id]);

  useEffect(() => {
    if (!isFlatByDay) {
      setSelectedDayType(null);
      return;
    }
    if (
      selectedDayType &&
      dayTypeOptions.some(
        (item) => item.dayType === selectedDayType && item.price !== null
      )
    ) {
      return;
    }
    const dayTypeFromDate =
      isoDayOfDateString(airDate) >= 6 ? "WEEKEND" : "WEEKDAY";
    const preferred =
      dayTypeOptions.find(
        (item) => item.dayType === dayTypeFromDate && item.price !== null
      ) ?? dayTypeOptions.find((item) => item.price !== null);
    setSelectedDayType(preferred ? preferred.dayType : null);
  }, [airDate, dayTypeOptions, isFlatByDay, selectedDayType]);

  useEffect(() => {
    if (isNoSlot) {
      setSelectedSlotId("");
      return;
    }
    if (
      selectedSlotId &&
      availableSlots.some((slot) => String(slot.id) === selectedSlotId)
    ) {
      return;
    }
    const dayType =
      isoDayOfDateString(airDate) >= 6 ? "WEEKEND" : "WEEKDAY";
    const preferred =
      availableSlots.find((slot) => slot.dayType === dayType) ??
      availableSlots[0];
    setSelectedSlotId(preferred ? String(preferred.id) : "");
  }, [airDate, availableSlots, isNoSlot, selectedSlotId]);

  // Live quote request (debounced). The server recalculates again on submit.
  useEffect(() => {
    if (!option || !airDate || quantity === "" || Number(quantity) < 1) {
      setQuote(null);
      setQuoteError(null);
      return;
    }
    if (isFlatByDay && !selectedDayType) {
      setQuote(null);
      setQuoteError(null);
      return;
    }
    if (!isNoSlot && !selectedSlot) {
      setQuote(null);
      setQuoteError(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoadingQuote(true);
      try {
        const response = await fetch("/api/radio/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            station_id: station.station.id,
            option_id: option.id,
            quantity: Number(quantity),
            air_date: airDate,
            time_slot_id: isNoSlot ? undefined : selectedSlot?.id,
            day_type: isFlatByDay ? selectedDayType ?? undefined : undefined,
            is_alcoholic: isAlcoholic,
            surcharge_codes: selectedSurcharges,
          }),
        });
        const json = (await response.json()) as {
          success: boolean;
          data?: RadioQuoteResult;
          error?: string;
        };
        if (!response.ok || !json.success || !json.data) {
          setQuote(null);
          setQuoteError(json.error || "Could not calculate a quote.");
        } else {
          setQuote(json.data);
          setQuoteError(null);
        }
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        setQuote(null);
        setQuoteError("Could not contact the pricing service.");
      } finally {
        setLoadingQuote(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    airDate,
    isAlcoholic,
    isFlatByDay,
    isNoSlot,
    option,
    quantity,
    selectedDayType,
    selectedSlot,
    selectedSurcharges,
    station.station.id,
  ]);

  const handleAudioFileChange = (file: File | null) => {
    setFormError(null);
    setUploadedAudio(null);
    if (!file) {
      setAudioFile(null);
      return;
    }
    if (!isMp3Upload(file.name, file.type)) {
      setFormError("Only MP3 audio files (.mp3, audio/mpeg) are accepted.");
      setAudioFile(null);
      return;
    }
    setAudioFile(file);
  };

  const handleSlotSelect = (slotId: number) => {
    setSelectedSlotId(String(slotId));
    setFormError(null);
  };

  const toggleSurcharge = (code: string) => {
    setSelectedSurcharges((current) =>
      current.includes(code)
        ? current.filter((item) => item !== code)
        : [...current, code]
    );
  };

  const submitBooking = () => {
    setFormError(null);
    if (!option || !category) {
      setFormError("Choose an advert category and option.");
      return;
    }
    if (!quote) {
      setFormError(quoteError || "Wait for a valid quote before submitting.");
      return;
    }
    if (isFlatByDay && !selectedDayType) {
      setFormError("Choose weekday or weekend pricing.");
      return;
    }
    if (!isNoSlot && !selectedSlot) {
      setFormError("Choose a time slot.");
      return;
    }
    if (
      selectedSlot &&
      quote.resolvedSlot &&
      quote.resolvedSlot.id !== selectedSlot.id
    ) {
      setFormError(
        "The quote does not match the selected time slot. Wait for the quote to refresh or reselect the slot."
      );
      return;
    }

    startTransition(async () => {
      let mediaAssetId = uploadedAudio?.id;
      if (audioFile && !mediaAssetId) {
        const formData = new FormData();
        formData.append("file", audioFile);
        const upload = await uploadRadioBookingAudioAction(formData);
        if (!upload.success) {
          setFormError(upload.error);
          return;
        }
        mediaAssetId = upload.asset.id;
        setUploadedAudio({
          id: upload.asset.id,
          url: upload.asset.url,
          name: upload.asset.name,
        });
      }

      const result = await createRadioBookingAction({
        station_id: station.station.id,
        option_id: option.id,
        quantity: Number(quantity),
        air_date: airDate,
        time_slot_id: isNoSlot ? undefined : selectedSlot?.id,
        day_type: isFlatByDay ? selectedDayType ?? undefined : undefined,
        is_alcoholic: isAlcoholic,
        surcharge_codes: selectedSurcharges,
        notes: notes.trim() || undefined,
        media_asset_id: mediaAssetId,
      });
      if (!result.success) {
        setFormError(result.error);
        return;
      }
      if (result.campaignId) {
        router.push(`/portal/campaigns/${result.campaignId}`);
      }
    });
  };

  const busy = loadingQuote || isPending;

  return (
    <div className="space-y-6">
      <Link
        href={`/portal/channels/${channel.slug}/${station.station.id}`}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--portal-muted)] hover:text-[var(--portal-ink)]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to categories
      </Link>

      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-3 border-b border-[var(--portal-line)]">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--portal-gold-soft-2)] text-[var(--portal-gold-ink)] flex items-center justify-center text-xl shrink-0 overflow-hidden border border-[var(--portal-line)]">
            {station.station.logoUrl ? (
              <img
                src={station.station.logoUrl}
                alt={`${station.station.name} logo`}
                className="w-full h-full object-contain"
              />
            ) : (
              <Radio className="w-6 h-6" />
            )}
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--portal-ink)] tracking-tight">
              {station.station.name}
            </h1>
            <div className="text-[11px] text-[var(--portal-muted)] font-mono mt-1">
              {station.station.frequency ? `${station.station.frequency} FM` : "FM Radio"}
              {[station.station.city, station.station.state]
                .filter(Boolean)
                .length > 0
                ? ` · ${[station.station.city, station.station.state]
                    .filter(Boolean)
                    .join(", ")}`
                : ""}
            </div>
            {station.station.reachNote && (
              <div className="text-xs text-[var(--portal-body)] mt-1 flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[var(--portal-muted)] shrink-0 mt-0.5" />
                <span>{station.station.reachNote}</span>
              </div>
            )}
            {category && (
              <div className="text-[11px] font-bold text-[var(--portal-gold-ink)] mt-1">
                {category.name}
                {category.unitLabel ? ` · per ${category.unitLabel}` : ""}
              </div>
            )}
          </div>
        </div>
        <div className="text-left lg:text-right">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--portal-muted)]">
            Booking flow
          </div>
          <div className="text-xs font-bold text-[var(--portal-ink)]">
            Submit → In Review → Approved → Pay
          </div>
        </div>
      </div>

      {station.categories.length === 0 || !category || !option ? (
        <div className="card bg-[var(--portal-surface)] border border-[var(--portal-line)] rounded-3xl p-8 text-center space-y-2">
          <ShieldCheck className="w-7 h-7 text-[var(--portal-muted)] mx-auto" />
          <h2 className="text-base font-bold text-[var(--portal-ink)]">
            No advert options published for this station yet
          </h2>
          <p className="text-xs text-[var(--portal-muted)]">
            The media desk is still setting up categories and rates for this station.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 space-y-6">
            <div className="card bg-[var(--portal-surface)] border border-[var(--portal-line)] rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
              <div>
                <h2 className="text-base font-bold text-[var(--portal-ink)] flex items-center gap-2">
                  <SparkIcon />
                  Book {category.name}
                </h2>
                <p className="text-[11px] text-[var(--portal-muted)]">
                  Choose the option, schedule, any applicable surcharges and an
                  optional MP3 creative. Prices are calculated live from the
                  current rate card.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="form-control">
                  <span className="label-text text-[11px] font-bold text-[var(--portal-body)]">
                    Advert category
                  </span>
                  <div className="input input-bordered w-full bg-[var(--portal-soft)] border-[var(--portal-line)] text-xs h-11 min-h-0 rounded-xl flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--portal-ink)] truncate">
                      {category.name}
                    </span>
                    <span className="badge badge-xs badge-ghost font-bold shrink-0">
                      {category.pricingMode === "FLAT_BY_DAY"
                        ? "WEEKDAY / WEEKEND"
                        : category.pricingMode}
                    </span>
                  </div>
                </div>
                <label className="form-control">
                  <span className="label-text text-[11px] font-bold text-[var(--portal-body)]">
                    Option / size
                  </span>
                  <select
                    value={optionId}
                    onChange={(event) => {
                      setOptionId(event.target.value);
                      setSelectedSlotId("");
                    }}
                    className="select select-bordered w-full bg-[var(--surface-input)] border-[var(--portal-line)] text-xs h-11 min-h-0 rounded-xl"
                  >
                    {category.options.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label} ({item.code})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-control">
                  <span className="label-text text-[11px] font-bold text-[var(--portal-body)]">
                    Quantity
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    className="input input-bordered w-full bg-[var(--surface-input)] border-[var(--portal-line)] text-xs h-11 rounded-xl"
                  />
                </label>
                <label className="form-control">
                  <span className="label-text text-[11px] font-bold text-[var(--portal-body)]">
                    Air date
                  </span>
                  <input
                    type="date"
                    value={airDate}
                    onChange={(event) => setAirDate(event.target.value)}
                    className="input input-bordered w-full bg-[var(--surface-input)] border-[var(--portal-line)] text-xs h-11 rounded-xl"
                  />
                </label>
              </div>

              {isFlatByDay ? (
                <div className="space-y-3">
                  <div>
                    <div className="text-[11px] font-bold text-[var(--portal-body)] mb-2 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[var(--portal-gold-ink)]" />
                      Choose weekday or weekend flat price
                    </div>
                    <p className="text-[10px] text-[var(--portal-muted)] mb-2">
                      Weekday (Mon–Fri) and Weekend (Sat–Sun) each have their own
                      flat price. Choose the rate for this booking; the station
                      will confirm the exact air time later.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {dayTypeOptions.map((item) => {
                        const available = item.price !== null;
                        const selected = selectedDayType === item.dayType;
                        return (
                          <button
                            key={item.dayType}
                            type="button"
                            disabled={!available}
                            onClick={() => {
                              setSelectedDayType(item.dayType);
                              setFormError(null);
                            }}
                            className={`p-3 rounded-2xl border text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                              selected
                                ? "border-[var(--portal-gold)] bg-[var(--portal-gold-soft)]"
                                : "border-[var(--portal-line)] hover:border-[var(--portal-gold-border)] bg-[var(--portal-surface)]"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[var(--portal-ink)]">
                                {item.label}
                              </span>
                              <span className="text-[11px] font-mono font-bold text-[var(--portal-ink)]">
                                {item.price !== null
                                  ? money(item.price)
                                  : "Unavailable"}
                              </span>
                            </div>
                            <div className="text-[10px] text-[var(--portal-muted)] mt-0.5">
                              {item.dayType === "WEEKEND"
                                ? "Saturday & Sunday"
                                : "Monday to Friday"}{" "}
                              · Flat price
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {selectedDayType && (
                      <div className="text-[11px] text-[var(--portal-muted)] mt-2">
                        Selected rate:{" "}
                        {selectedDayType === "WEEKEND"
                          ? "Weekend (Sat–Sun)"
                          : "Weekday (Mon–Fri)"}{" "}
                        flat price
                      </div>
                    )}
                  </div>
                </div>
              ) : isNoSlot ? (
                <div className="p-3 rounded-2xl bg-[var(--portal-soft)] text-[11px] text-[var(--portal-body)]">
                  This category is priced as a flat item. No time slot is
                  required; the active flat rate for the selected air date is
                  used.
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <div className="text-[11px] font-bold text-[var(--portal-body)] mb-2 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[var(--portal-gold-ink)]" />
                      Available time slots (all slots with an active rate for this
                      option)
                    </div>
                    <p className="text-[10px] text-[var(--portal-muted)] mb-2">
                      Weekday and Weekend slots are both shown. Selecting a slot
                      prices that slot; the station will confirm the exact air
                      time later.
                    </p>
                    {availableSlots.length === 0 ? (
                      <div className="p-4 rounded-2xl bg-[var(--portal-soft)] text-xs text-[var(--portal-muted)]">
                        No time slots have an active rate for this option on the
                        selected air date. Try another option or date.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {availableSlots.map((slot) => {
                          const selected = selectedSlotId === String(slot.id);
                          const activeRate = station.rates
                            .filter(
                              (rate) =>
                                rate.optionId === option.id &&
                                rate.timeSlotId === slot.id &&
                                rate.effectiveFrom <= airDate &&
                                (rate.effectiveTo === null || rate.effectiveTo >= airDate)
                            )
                            .sort((a, b) =>
                              b.effectiveFrom.localeCompare(a.effectiveFrom) || b.id - a.id
                            )[0];
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() => handleSlotSelect(slot.id)}
                              className={`p-3 rounded-2xl border text-left transition-colors ${
                                selected
                                  ? "border-[var(--portal-gold)] bg-[var(--portal-gold-soft)]"
                                  : "border-[var(--portal-line)] hover:border-[var(--portal-gold-border)] bg-[var(--portal-surface)]"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-xs font-bold text-[var(--portal-ink)] truncate">
                                    {slot.name}
                                  </span>
                                  <span
                                    className={`badge badge-xs font-bold shrink-0 ${
                                      slot.dayType === "WEEKEND"
                                        ? "badge-secondary badge-soft"
                                        : "badge-ghost"
                                    }`}
                                  >
                                    {slot.dayType === "WEEKEND"
                                      ? "Weekend"
                                      : "Weekday"}
                                  </span>
                                </span>
                                {activeRate && (
                                  <span className="text-[11px] font-mono font-bold text-[var(--portal-ink)] shrink-0">
                                    {money(activeRate.price)}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-[var(--portal-muted)] mt-0.5">
                                {slot.startTime}–{slot.endTime}
                                {slot.tierLabel ? ` · ${slot.tierLabel}` : ""}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  {selectedSlot && (
                    <div className="text-[11px] text-[var(--portal-muted)]">
                      Selected slot: {selectedSlot.name} (
                      {selectedSlot.dayType === "WEEKEND" ? "Weekend" : "Weekday"},{" "}
                      {selectedSlot.startTime}–{selectedSlot.endTime})
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <label className="flex items-start gap-2.5 p-3 rounded-2xl border border-[var(--portal-line)] bg-[var(--portal-soft)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAlcoholic}
                    onChange={(event) => setIsAlcoholic(event.target.checked)}
                    className="checkbox checkbox-primary checkbox-sm mt-0.5"
                  />
                  <span className="text-xs text-[var(--portal-body)]">
                    <span className="font-bold text-[var(--portal-ink)]">
                      Alcoholic brand
                    </span>{" "}
                    — flag this booking for station compliance. The selected
                    time slot's rate applies; the station will confirm the exact
                    air time.
                  </span>
                </label>

                {station.surcharges.length > 0 && (
                  <div>
                    <div className="text-[11px] font-bold text-[var(--portal-body)] mb-1.5">
                      Optional surcharges
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {station.surcharges.map((surcharge) => (
                        <label
                          key={surcharge.code}
                          className="flex items-start gap-2 p-2.5 rounded-xl border border-[var(--portal-line)] bg-[var(--portal-surface)] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={selectedSurcharges.includes(surcharge.code)}
                            onChange={() => toggleSurcharge(surcharge.code)}
                            className="checkbox checkbox-primary checkbox-xs mt-0.5"
                          />
                          <span className="text-[11px] text-[var(--portal-body)]">
                            <span className="font-bold text-[var(--portal-ink)]">
                              {surcharge.name}
                            </span>{" "}
                            + {surcharge.percent}%
                            <span className="block text-[10px] text-[var(--portal-muted)] font-mono">
                              {surcharge.code}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <label className="form-control">
                  <span className="label-text text-[11px] font-bold text-[var(--portal-body)]">
                    Notes (optional)
                  </span>
                  <textarea
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    rows={2}
                    className="textarea textarea-bordered w-full bg-[var(--surface-input)] border-[var(--portal-line)] text-xs rounded-xl"
                    placeholder="Any extra brief for the media desk"
                  />
                </label>

                <label className="form-control">
                  <span className="label-text text-[11px] font-bold text-[var(--portal-body)]">
                    Media upload (optional — MP3 only)
                  </span>
                  <input
                    type="file"
                    accept=".mp3,audio/mpeg"
                    onChange={(event) =>
                      handleAudioFileChange(event.target.files?.[0] ?? null)
                    }
                    className="file-input file-input-bordered w-full bg-[var(--surface-input)] border-[var(--portal-line)] text-xs h-11 rounded-xl"
                  />
                  <span className="label-text-alt text-[10px] text-[var(--portal-muted)] mt-1 flex items-start gap-1.5">
                    <Upload className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    Submit your radio jingle or spot as an MP3 file. You can also
                    submit the booking without media.
                  </span>
                </label>

                {audioFile && (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--portal-line)] bg-[var(--portal-soft)] text-[11px]">
                    <span className="truncate text-[var(--portal-body)]">
                      {audioFile.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAudioFileChange(null)}
                      className="btn btn-xs btn-ghost border border-[var(--portal-line)] rounded-lg font-bold shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="card bg-[var(--portal-surface)] border border-[var(--portal-line)] rounded-3xl p-5 sm:p-6 shadow-xs space-y-3">
              <h2 className="text-base font-bold text-[var(--portal-ink)] flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[var(--portal-gold-ink)]" />
                What happens next
              </h2>
              <div className="space-y-2 text-[11px] text-[var(--portal-body)]">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--portal-success)] shrink-0 mt-0.5" />
                  <span>
                    Submitting creates a campaign booking with status{" "}
                    <strong>In Review</strong> for the admin team.
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--portal-success)] shrink-0 mt-0.5" />
                  <span>
                    When approved, the booking status changes to{" "}
                    <strong>Approved</strong> and an invoice is issued.
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--portal-success)] shrink-0 mt-0.5" />
                  <span>
                    The <strong>Pay</strong> button then becomes available on
                    your campaign page to pay for the scheduled campaign.
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4 xl:sticky xl:top-24 self-start">
            <div className="card bg-[var(--portal-surface)] border border-[var(--portal-line)] rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--portal-gold-ink)]">
                  Live quote
                </div>
                <div className="text-lg font-black text-[var(--portal-ink)] mt-0.5">
                  {quote ? money(quote.grandTotal) : loadingQuote ? "Calculating..." : "—"}
                </div>
                <div className="text-[10px] text-[var(--portal-muted)]">
                  {quote ? `${quote.currency} · Grand total` : "NGN"}
                </div>
              </div>

              {quoteError && (
                <div className="alert alert-error text-[11px] rounded-xl py-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{quoteError}</span>
                </div>
              )}

              {quote && (
                <div className="rounded-2xl border border-[var(--portal-line)] overflow-hidden text-[11px]">
                  <div className="divide-y divide-[var(--portal-line-soft)]">
                    <QuoteRow label="Option" value={`${option.label} × ${quote.quantity}`} />
                    <QuoteRow label="Unit price" value={money(quote.unitPrice)} />
                    <QuoteRow label="Subtotal" value={money(quote.subtotal)} />
                    <QuoteRow
                      label="Resolved slot"
                      value={
                        quote.resolvedSlot
                          ? `${quote.resolvedSlot.name} (${quote.resolvedSlot.startTime}–${quote.resolvedSlot.endTime})`
                          : "Flat / no slot"
                      }
                    />
                    {isFlatByDay && quote.dayType && (
                      <QuoteRow
                        label="Day type"
                        value={
                          quote.dayType === "WEEKEND"
                            ? "Weekend rate"
                            : "Weekday rate"
                        }
                      />
                    )}
                    {quote.resolvedSlot?.alcoholOverride && (
                      <div className="px-3 py-2 bg-warning/10 text-warning text-[10px] font-bold">
                        Alcohol rule applied: charged at the configured override slot.
                      </div>
                    )}
                    {quote.surcharges.length > 0 && (
                      <>
                        {quote.surcharges.map((line) => (
                          <QuoteRow
                            key={line.code}
                            label={`Surcharge · ${line.name} (${line.percent}%)`}
                            value={money(line.amount)}
                          />
                        ))}
                        <QuoteRow
                          label="Surcharge total"
                          value={money(quote.surchargeTotal)}
                        />
                      </>
                    )}
                    <QuoteRow
                      label={`Volume discount${quote.discount.percent !== "0.00" ? ` (${quote.discount.percent}%)` : ""}`}
                      value={`− ${money(quote.discount.amount)}`}
                    />
                    <QuoteRow
                      label={`VAT (${quote.vat.percent}%)`}
                      value={money(quote.vat.amount)}
                    />
                    <QuoteRow
                      label={`NBC levy (${quote.levy.percent}%)`}
                      value={money(quote.levy.amount)}
                    />
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[var(--portal-soft)] text-xs font-bold">
                      <span className="text-[var(--portal-ink)]">Grand total</span>
                      <span className="font-mono text-[var(--portal-ink)]">
                        {money(quote.grandTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {formError && (
                <div className="alert alert-error text-[11px] rounded-xl py-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="button"
                onClick={submitBooking}
                disabled={busy || !quote || Boolean(quoteError)}
                className="btn btn-primary w-full rounded-xl font-bold text-xs gap-2"
              >
                {isPending ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : (
                  <ArrowRight className="w-4 h-4" />
                )}
                Submit booking
              </button>
              <div className="text-[10px] text-[var(--portal-muted)] flex items-start gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--portal-success)] shrink-0 mt-0.5" />
                <span>
                  Final price is re-checked by the server on submission. Booking
                  is confirmed only after approval and payment.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function QuoteRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-2">
      <span className="text-[var(--portal-body)]">{label}</span>
      <span className="font-bold text-[var(--portal-ink)] text-right">{value}</span>
    </div>
  );
}

function SparkIcon() {
  return (
    <span className="text-[var(--portal-gold-ink)]" aria-hidden>
      ✦
    </span>
  );
}
