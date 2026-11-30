"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Compass,
  CreditCard,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import BackgroundParallax from "@/components/BackgroundParallax";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CHANNEL_CATALOG } from "@/lib/channels";

const STEPS = [
  {
    icon: <Compass className="w-5 h-5" />,
    title: "Discover channels",
    description:
      "Compare verified billboard, broadcast, print, podcast, creator and community advertising options.",
  },
  {
    icon: <MapPin className="w-5 h-5" />,
    title: "Choose placements",
    description:
      "Filter by city, audience, budget and availability, then build a campaign across one or more channels.",
  },
  {
    icon: <CreditCard className="w-5 h-5" />,
    title: "Fund securely",
    description:
      "Pay into escrow so budget is protected until the booked placements and milestones are confirmed.",
  },
  {
    icon: <ShieldCheck className="w-5 h-5" />,
    title: "Track proof",
    description:
      "Follow campaign status, delivery evidence and proof-of-performance from your advertiser workspace.",
  },
];

export default function VisibilityJourneyPage() {
  return (
    <div className="relative min-h-screen bg-base-100 text-base-content flex flex-col transition-colors duration-300">
      <BackgroundParallax />
      <Navbar />

      <main className="relative z-10 flex-1">
        <section className="pt-10 sm:pt-12 pb-14 sm:pb-20 bg-gradient-to-b from-primary/10 via-base-100 to-base-100 relative overflow-hidden">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
            <span className="badge badge-primary badge-lg gap-1.5 font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              The ADVERS visibility journey
            </span>
            <h1 className="mt-4 text-3xl sm:text-5xl lg:text-6xl font-black text-base-content tracking-tight leading-[1.1]">
              Every Channel. One Journey.
            </h1>
            <p className="mt-4 sm:mt-6 text-base sm:text-xl text-base-content/80 max-w-2xl mx-auto leading-relaxed font-normal">
              From discovering the right placements to proving delivery, ADVERS
              keeps your entire multi-channel advertising campaign in one place.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/portal/explore"
                className="btn btn-primary rounded-xl text-sm font-bold gap-2 shadow-md"
              >
                <span>Explore advertising channels</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/contact"
                className="btn btn-outline border-base-300 text-base-content rounded-xl text-sm font-bold"
              >
                Talk to the media team
              </Link>
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-14">
              <h2 className="text-2xl sm:text-4xl font-extrabold text-base-content">
                How advertising works on ADVERS
              </h2>
              <p className="mt-2.5 text-base-content/70 text-sm sm:text-base font-normal">
                Four clear steps from brief to verified delivery.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {STEPS.map((step, index) => (
                <div
                  key={step.title}
                  className="card bg-base-100 border border-base-200 rounded-3xl p-5 sm:p-6 shadow-3d"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                      {step.icon}
                    </div>
                    <span className="badge badge-outline font-bold">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-base-content mt-4">
                    {step.title}
                  </h3>
                  <p className="text-xs text-base-content/70 leading-relaxed mt-1.5">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-20 bg-base-200/50 border-y border-base-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <h2 className="text-2xl sm:text-4xl font-extrabold text-base-content">
                Eight advertising channels
              </h2>
              <p className="mt-2.5 text-base-content/70 text-sm sm:text-base font-normal">
                Mix the channels that match your audience and budget.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {CHANNEL_CATALOG.map((channel) => (
                <div
                  key={channel.slug}
                  className="card bg-base-100 border border-base-200 rounded-3xl p-5 shadow-3d"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-lg text-primary" aria-hidden>
                      {channel.icon}
                    </span>
                    <span className="badge badge-outline badge-xs font-bold">
                      {channel.tag}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-base-content mt-3">
                    {channel.label}
                  </h3>
                  <p className="text-xs text-base-content/70 leading-relaxed mt-1">
                    {channel.description}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-4xl mx-auto">
              {[
                "Verified media partners",
                "Transparent pricing",
                "Proof-of-performance records",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 p-3.5 rounded-2xl bg-base-100 border border-base-200 text-xs font-semibold text-base-content"
                >
                  <Check className="w-4 h-4 text-success shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
          <div className="bg-primary p-6 sm:p-12 lg:p-16 rounded-3xl text-center text-primary-content relative overflow-hidden shadow-3d">
            <div className="relative z-10 space-y-4 max-w-2xl mx-auto">
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                Ready to plan your next campaign?
              </h2>
              <p className="text-primary-content/85 text-sm sm:text-base font-normal">
                Browse channels, compare placements and build an advertising plan
                inside the ADVERS workspace.
              </p>
              <Link
                href="/portal/explore"
                className="btn bg-base-100 text-primary hover:bg-base-200 border-none rounded-xl font-bold gap-2"
              >
                Start exploring
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
