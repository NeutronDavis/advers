"use client";

import React, { useState } from "react";
import { Check, Share2 } from "lucide-react";
import {
  boosterJobSharePath,
  boosterJobShareText,
  type BoosterJobShareInfo,
} from "@/lib/booster-job-share";

export default function BoosterJobShareButton({
  job,
  className,
  label = "Share job",
  onNotice,
}: {
  job: BoosterJobShareInfo;
  className?: string;
  label?: string;
  onNotice?: (message: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = `${window.location.origin}${boosterJobSharePath(job.id)}`;
    const text = boosterJobShareText(job);

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      try {
        await navigator.share({ title: job.title, text, url });
        return;
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
        // Fall through to clipboard copy when native share is unavailable.
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      onNotice?.("Job link copied. Paste it anywhere to share.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this job link:", url);
    }
  };

  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void share();
      }}
      className={
        className ??
        "btn btn-xs btn-ghost border border-base-300 rounded-lg font-bold gap-1"
      }
      aria-label={`Share job: ${job.title}`}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <Share2 className="h-3.5 w-3.5" />
      )}
      {copied ? "Link copied" : label}
    </button>
  );
}
