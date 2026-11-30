"use client";

import React from "react";
import {
  CHANNEL_CATALOG,
  type ChannelCatalogItem,
  type ChannelTypeValue,
} from "@/lib/channels";

const CHANNEL_ORDER: ChannelTypeValue[] = [
  "DIGITAL_BILLBOARD",
  "STATIC_BILLBOARD",
  "FM_RADIO",
  "TELEVISION",
  "NEWSPAPER",
  "PODCAST",
  "ADBOOSTERS",
  "INFLUENCER",
];

const ORDERED_CHANNELS: ChannelCatalogItem[] = CHANNEL_ORDER.map((type) =>
  CHANNEL_CATALOG.find((channel) => channel.channelType === type)
).filter((channel): channel is ChannelCatalogItem => Boolean(channel));

export default function CampaignChannelsGrid({
  onChannelSelect,
}: {
  onChannelSelect: (channelLabel: string) => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-2.5">
      {ORDERED_CHANNELS.map((channel) => (
        <button
          key={channel.slug}
          type="button"
          onClick={() => onChannelSelect(channel.label)}
          className="card bg-[var(--surface-card)] border border-[var(--border-default)] rounded-2xl p-3 flex flex-col items-center justify-center gap-1.5 min-h-[76px] active:scale-95 active:ring-2 active:ring-[var(--advers-orange)] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--advers-orange)]"
          aria-label={`Start a ${channel.label} campaign`}
        >
          <span className="text-xl leading-none text-[var(--text-primary)]" aria-hidden>
            {channel.icon}
          </span>
          <span className="text-[10px] font-bold text-center text-[var(--text-primary)] leading-tight">
            {channel.shortLabel}
          </span>
        </button>
      ))}
    </div>
  );
}
