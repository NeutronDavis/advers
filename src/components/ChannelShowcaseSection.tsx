"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { CHANNEL_CATALOG } from "@/lib/channels";

export default function ChannelShowcaseSection() {
  return (
    <section
      id="channels"
      className="py-16 sm:py-24 max-w-[1240px] mx-auto px-4 sm:px-6"
    >
      <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16 space-y-3 sm:space-y-4">
        <span className="badge badge-primary badge-lg gap-1.5 font-bold">
          <Sparkles className="w-3.5 h-3.5" />
          8 advertising channels
        </span>
        <h2 className="text-2xl sm:text-4xl font-extrabold text-base-content tracking-tight">
          One Platform.{" "}
          <span className="text-primary">Every Channel Your Brand Needs.</span>
        </h2>
        <p className="text-base sm:text-lg text-base-content/75 max-w-2xl mx-auto leading-relaxed font-normal">
          Plan, book and measure outdoor, broadcast, print, creator and
          community campaigns from a single advertiser workspace.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
        {CHANNEL_CATALOG.map((channel) => (
          <div
            key={channel.slug}
            className="card bg-base-100 border border-base-200 rounded-3xl p-5 sm:p-6 shadow-3d hover:border-primary/40 hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-lg">
                <span aria-hidden>{channel.icon}</span>
              </div>
              <span className="badge badge-outline badge-sm font-bold">
                {channel.tag}
              </span>
            </div>
            <h3 className="text-base font-extrabold text-base-content mt-4">
              {channel.label}
            </h3>
            <p className="text-xs text-base-content/70 leading-relaxed mt-1.5 flex-1">
              {channel.description}
            </p>
          </div>
        ))}
      </div>

      <div className="flex justify-center mt-10">
        <Link
          href="/portal/explore"
          className="btn btn-primary rounded-xl text-sm font-bold gap-2 shadow-md"
        >
          <span>Explore Channels</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  );
}
