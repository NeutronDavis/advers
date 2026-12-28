"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  MapPin,
  Radio,
  ShieldCheck,
} from "lucide-react";
import type { ChannelCatalogItem } from "@/lib/channels";
import type { RadioClientStationDetail } from "@/server/data/radio";

export default function RadioStationCategoriesClient({
  channel,
  station,
}: {
  channel: ChannelCatalogItem;
  station: RadioClientStationDetail;
}) {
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
          <div className="w-12 h-12 rounded-2xl bg-[var(--portal-gold-soft-2)] text-[var(--portal-gold-ink)] flex items-center justify-center shrink-0 overflow-hidden border border-[var(--portal-line)]">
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
                <div className="space-y-2">
                  <h2 className="text-base font-black text-[var(--portal-ink)] group-hover:text-[var(--portal-gold-ink)] transition-colors">
                    {category.name}
                  </h2>
                  <p className="text-xs text-[var(--portal-body)] leading-relaxed">
                    {category.description ||
                      "Choose this category to view booking options and pricing."}
                  </p>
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
