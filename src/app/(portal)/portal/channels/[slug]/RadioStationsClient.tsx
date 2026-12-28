"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Radio, Search } from "lucide-react";
import type { ChannelCatalogItem } from "@/lib/channels";
import type { RadioStationCardView } from "@/server/data/radio";

function stationState(station: RadioStationCardView): string {
  return station.state?.trim() || "Other / unspecified";
}

export default function RadioStationsClient({
  channel,
  stations,
}: {
  channel: ChannelCatalogItem;
  stations: RadioStationCardView[];
}) {
  const [search, setSearch] = useState("");
  const [selectedState, setSelectedState] = useState("ALL");
  const states = Array.from(new Set(stations.map(stationState))).sort();

  const query = search.toLowerCase().trim();
  const filtered = stations.filter((station) => {
    const matchesSearch =
      !query ||
      station.name.toLowerCase().includes(query) ||
      (station.city || "").toLowerCase().includes(query) ||
      (station.state || "").toLowerCase().includes(query) ||
      (station.frequency || "").toLowerCase().includes(query) ||
      (station.reachNote || "").toLowerCase().includes(query);
    const matchesState =
      selectedState === "ALL" || stationState(station) === selectedState;
    return matchesSearch && matchesState;
  });

  const grouped = Array.from(
    filtered.reduce((map, station) => {
      const key = stationState(station);
      const list = map.get(key) ?? [];
      list.push(station);
      map.set(key, list);
      return map;
    }, new Map<string, RadioStationCardView[]>())
  ).sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[var(--portal-line)]">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--portal-gold-soft-2)] text-[var(--portal-gold-ink)] flex items-center justify-center text-xl shrink-0">
            {channel.icon}
          </div>
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-[var(--portal-gold-ink-strong)]">
              Advertising channel
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--portal-ink)] tracking-tight">
              {channel.label} Stations
            </h1>
            <p className="text-xs sm:text-sm text-[var(--portal-muted)] mt-0.5 max-w-2xl">
              Choose a state and radio station to view advert categories and
              pricing, then submit a campaign booking.
            </p>
          </div>
        </div>
        <span className="badge badge-lg bg-[var(--portal-soft)] border-[var(--portal-line)] text-[var(--portal-muted)] font-bold self-start sm:self-auto">
          {stations.length} station{stations.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="card bg-[var(--portal-surface)] border border-[var(--portal-line)] rounded-3xl p-4 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search stations, frequencies, cities or states..."
              className="input input-bordered w-full pl-10 bg-[var(--surface-input)] border-[var(--portal-line)] text-xs h-10 rounded-xl"
            />
            <Search className="w-4 h-4 text-[var(--portal-muted)] absolute left-3.5 top-3" />
          </div>
          <select
            value={selectedState}
            onChange={(event) => setSelectedState(event.target.value)}
            className="select select-bordered w-full bg-[var(--surface-input)] border-[var(--portal-line)] text-xs h-10 min-h-0 rounded-xl"
            aria-label="Filter radio stations by state"
          >
            <option value="ALL">All states</option>
            {states.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card bg-[var(--portal-surface)] border border-[var(--portal-line)] rounded-3xl p-12 text-center space-y-2">
          <h2 className="text-base font-bold text-[var(--portal-ink)]">
            No radio stations available
          </h2>
          <p className="text-xs text-[var(--portal-muted)]">
            Try another search or state filter.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(([state, list]) => (
            <section key={state} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-[var(--portal-ink)]">
                  {state}
                </h2>
                <span className="badge badge-xs bg-[var(--portal-soft)] border border-[var(--portal-line)] text-[var(--portal-muted)] font-bold">
                  {list.length} station{list.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {list.map((station) => (
                  <Link
                    key={station.id}
                    href={`/portal/channels/${channel.slug}/${station.id}`}
                    className="card bg-[var(--portal-surface)] border border-[var(--portal-line)] hover:border-[var(--portal-gold)] rounded-3xl p-5 shadow-xs transition-all space-y-3 group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-[var(--portal-gold-soft-2)] text-[var(--portal-gold-ink)] flex items-center justify-center shrink-0 overflow-hidden border border-[var(--portal-line)]">
                          {station.logoUrl ? (
                            <img
                              src={station.logoUrl}
                              alt={`${station.name} logo`}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <Radio className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base font-black text-[var(--portal-ink)] group-hover:text-[var(--portal-gold-ink)] transition-colors truncate">
                            {station.name}
                          </h3>
                          <div className="text-[11px] font-bold text-[var(--portal-gold-ink)] font-mono">
                            {station.frequency
                              ? `${station.frequency} FM`
                              : "FM station"}
                            {[station.city, station.state]
                              .filter(Boolean)
                              .length > 0
                              ? ` · ${[station.city, station.state]
                                  .filter(Boolean)
                                  .join(", ")}`
                              : ""}
                          </div>
                        </div>
                      </div>
                      <span className="badge badge-xs badge-success badge-soft font-bold shrink-0">
                        {station.categoriesCount} categories
                      </span>
                    </div>

                    {station.reachNote && (
                      <div className="flex items-start gap-1.5 text-[11px] text-[var(--portal-body)]">
                        <MapPin className="w-3.5 h-3.5 text-[var(--portal-muted)] shrink-0 mt-0.5" />
                        <span>{station.reachNote}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--portal-line-soft)]">
                      <span className="text-[10px] text-[var(--portal-muted)]">
                        View rates &amp; book
                      </span>
                      <span className="text-xs font-bold text-[var(--portal-gold-ink)] flex items-center gap-1">
                        Open station
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
