"use client";

import React from "react";
import {
  ShieldCheck,
  BarChart3,
  Tv,
  Layers,
  MapPin,
  Wallet,
} from "lucide-react";

export default function WhyAdversSection() {
  const benefits = [
    {
      icon: <Layers className="w-6 h-6" />,
      title: "One multi-channel platform",
      description:
        "Outdoor, radio, TV, press, podcast, creator and community channels managed in one workspace.",
    },
    {
      icon: <BarChart3 className="w-6 h-6" />,
      title: "Proof of performance",
      description:
        "Campaign status, delivery evidence and performance reporting recorded against every booking.",
    },
    {
      icon: <Tv className="w-6 h-6" />,
      title: "Trusted local media",
      description:
        "Verified billboard, broadcast and press partners across Lagos, Abuja and Port Harcourt.",
    },
    {
      icon: <Wallet className="w-6 h-6" />,
      title: "Escrow-backed payments",
      description:
        "Fund campaigns securely and release payment only when milestones and proof are confirmed.",
    },
  ];

  return (
    <section
      id="why-advers"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 sm:py-24"
    >
      <div className="flex flex-col lg:flex-row items-center gap-10 lg:gap-16">
        <div className="w-full lg:w-2/5 space-y-6">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-base-content leading-tight tracking-tight">
            Why Advertisers Choose{" "}
            <span className="text-primary">ADVERS</span>
          </h2>

          <div className="space-y-4 text-base sm:text-lg text-base-content/80 leading-relaxed font-normal">
            <p>
              Running a campaign across billboards, radio, TV and creators
              usually means juggling disconnected vendors, opaque pricing and
              scattered reporting.
            </p>
            <p>
              ADVERS brings every advertising channel into one accountable
              platform — with verified media partners, transparent bookings and
              measurable delivery.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <span className="badge badge-lg bg-[var(--surface-hover)] border-[var(--border-default)] text-base-content font-bold gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-primary" />
              Escrow protected
            </span>
            <span className="badge badge-lg bg-[var(--surface-hover)] border-[var(--border-default)] text-base-content font-bold gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-primary" />
              Nigeria-wide
            </span>
          </div>
        </div>

        <div className="w-full lg:w-3/5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {benefits.map((benefit) => (
            <div
              key={benefit.title}
              className="card bg-base-100 p-5 sm:p-6 rounded-3xl border border-base-200 shadow-sm hover:shadow-md transition-all"
            >
              <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0 shadow-sm">
                {benefit.icon}
              </div>
              <h3 className="text-base font-bold text-base-content mt-4">
                {benefit.title}
              </h3>
              <p className="text-xs sm:text-sm text-base-content/70 mt-1.5 leading-relaxed">
                {benefit.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
