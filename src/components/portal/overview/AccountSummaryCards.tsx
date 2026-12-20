"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowUpRight, Minus, Wallet } from "lucide-react";
import { formatMoney, fromMoneyDTO } from "@/lib/money";
import type { WalletSummary } from "@/server/data/wallet";

function format(dto: WalletSummary["usdcAvailable"]): string {
  return formatMoney(fromMoneyDTO(dto));
}

export default function AccountSummaryCards({
  walletSummary,
}: {
  walletSummary: WalletSummary;
}) {
  const totalBalance = useMemo(() => {
    let totalMinor =
      BigInt(walletSummary.usdcAvailable.amountMinor) +
      BigInt(walletSummary.usdcEscrow.amountMinor);

    if (walletSummary.ngnAvailable && walletSummary.fxRate > 0) {
      const ngnMajor = Number(walletSummary.ngnAvailable.amountMinor) / 100;
      const usdcMajor = ngnMajor / walletSummary.fxRate;
      totalMinor += BigInt(Math.max(0, Math.round(usdcMajor * 1_000_000)));
    }

    return formatMoney({
      amountMinor: totalMinor,
      currency: "USDC",
    });
  }, [walletSummary]);

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="card bg-[var(--advers-navy)] text-[var(--advers-white)] rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--advers-white)]/70">
            Total Balance
          </span>
          <div className="w-7 h-7 rounded-lg bg-[var(--advers-white)]/10 flex items-center justify-center">
            <Wallet className="w-3.5 h-3.5" aria-hidden />
          </div>
        </div>
        <div className="mt-2.5 text-lg sm:text-xl font-black tracking-tight break-words">
          {totalBalance}
        </div>
        <div className="mt-1.5 flex items-center gap-1 text-[10px] font-bold text-[var(--advers-white)]/60">
          <Minus className="w-3 h-3" aria-hidden />
          <span>— vs last month</span>
        </div>
      </div>

      <div className="card bg-[var(--surface-card)] border border-[var(--border-default)] rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            USDC Wallet
          </span>
          <div className="w-7 h-7 rounded-full bg-[var(--surface-hover)] text-[var(--accent-wallet)] flex items-center justify-center text-[10px] font-black">
            $
          </div>
        </div>
        <div className="mt-2.5 text-lg sm:text-xl font-black tracking-tight text-[var(--text-primary)] break-words">
          {format(walletSummary.usdcAvailable)}
        </div>
        <Link
          href="/portal/wallet"
          className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-[var(--advers-orange)] hover:underline"
        >
          Fund Wallet
          <ArrowUpRight className="w-3 h-3" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
