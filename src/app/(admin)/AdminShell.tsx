"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShieldCheck,
  Tv,
  FileCheck,
  Sparkles,
  Receipt,
  Users,
  SlidersHorizontal,
  X,
  LogOut,
  Inbox,
  Briefcase,
  ShieldAlert,
  Megaphone,
  RefreshCw,
  Flag,
  Radio,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { logoutAction } from "@/server/actions/auth";
import type { AuthSessionUser } from "@/lib/types/dto";

interface SidebarItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default function AdminShell({
  user,
  unreadInboxCount,
  children,
}: {
  user: AuthSessionUser;
  unreadInboxCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navigation: SidebarItem[] = [
    { name: "Operations Cockpit", href: "/admin", icon: LayoutDashboard },
    {
      name: "Inbox",
      href: "/admin/inbox",
      icon: Inbox,
      badge: unreadInboxCount > 0 ? unreadInboxCount : undefined,
    },
    {
      name: "ADVERS Posts",
      href: "/admin/posts",
      icon: Megaphone,
    },
    {
      name: "Campaign Moderation",
      href: "/admin/moderation",
      icon: ShieldCheck,
      badge: "3 New",
    },
    { name: "Media Inventory", href: "/admin/inventory", icon: Tv },
    { name: "Radio Adverts", href: "/admin/radio", icon: Radio },
    { name: "Channel Specs", href: "/admin/channel-specs", icon: SlidersHorizontal },
    { name: "Booster Jobs", href: "/admin/boosters/jobs", icon: Briefcase },
    { name: "Influencer Hub", href: "/admin/influencers", icon: Users },
    { name: "Trust & Disputes", href: "/admin/trust", icon: ShieldAlert },
    { name: "Proof of Performance", href: "/admin/pop", icon: FileCheck },
    { name: "AdBoosters Network", href: "/admin/adboosters", icon: Sparkles },
    { name: "Marketplace Moderation", href: "/admin/marketplace", icon: Flag },
    { name: "Escrow & Settlements", href: "/admin/finance", icon: Receipt },
    { name: "Reconciliation", href: "/admin/reconciliation", icon: RefreshCw },
    { name: "Users & Advertisers", href: "/admin/users", icon: Users },
  ];

  const mobileDockTabs = [
    { name: "Cockpit", href: "/admin", icon: LayoutDashboard },
    { name: "Inbox", href: "/admin/inbox", icon: Inbox, badge: unreadInboxCount },
    { name: "Moderation", href: "/admin/moderation", icon: ShieldCheck, badge: 3 },
    { name: "Inventory", href: "/admin/inventory", icon: Tv },
    { name: "Finance", href: "/admin/finance", icon: Receipt },
  ];

  const roleLabel = user.role === "ADMIN" ? "Administrator" : "Staff member";

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[var(--surface-page)] text-[var(--text-primary)] flex flex-col lg:flex-row transition-colors duration-300">
      {/* Mobile Top Header Bar */}
      <div className="lg:hidden flex items-center justify-between p-4 bg-[var(--surface-card)] border-b border-[var(--border-default)] sticky top-0 z-40">
        <Link href="/admin" className="flex items-center gap-2.5">
          <img src="/logo.png" alt="Advers Logo" className="h-7 w-auto object-contain" />
          <span className="font-extrabold text-base tracking-tight text-[var(--text-primary)]">
            Advers Media Operations
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle preference={user.themePreference} persist />
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="btn btn-square btn-ghost btn-sm text-[var(--text-primary)]"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <SlidersHorizontal className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Sidebar Navigation (Desktop & Mobile Drawer) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[var(--surface-sidebar)] border-r border-[var(--border-default)] flex flex-col justify-between transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:z-auto lg:h-screen ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-5 space-y-6 overflow-y-auto">
          {/* Logo & Brand Header */}
          <div className="flex items-center justify-between">
            <Link href="/admin" className="flex items-center gap-2.5 group">
              <img
                src="/logo.png"
                alt="Advers Logo"
                className="h-8 w-auto object-contain group-hover:scale-105 transition-transform drop-shadow-sm"
              />
              <div>
                <span className="text-lg font-extrabold tracking-tight text-[var(--text-primary)] block leading-tight">
                  ADVERS
                </span>
                <span className="text-[10px] font-bold text-primary uppercase tracking-wider block">
                  Media Operations Desk
                </span>
              </div>
            </Link>
            <button
              onClick={() => setMobileOpen(false)}
              className="lg:hidden text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* User Profile Badge */}
          <div className="p-3 bg-[var(--surface-hover)] rounded-2xl border border-[var(--border-default)] flex items-center justify-between">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-extrabold text-xs shrink-0">
                {initials(user.name)}
              </div>
              <div className="truncate">
                <div className="text-xs font-bold text-[var(--text-primary)] truncate">{user.name}</div>
                <div className="text-[10px] text-[var(--text-secondary)]">{roleLabel}</div>
              </div>
            </div>
            <span className="w-2 h-2 rounded-full bg-success ring-4 ring-success/20 shrink-0" />
          </div>

          {/* Nav List */}
          <div className="space-y-1">
            <div className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider px-3 mb-2">
              Operations Control
            </div>
            {navigation.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl font-medium text-xs transition-all ${
                    active
                      ? "bg-[var(--surface-active-nav)] text-[var(--advers-orange)] font-bold"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? "text-[var(--advers-orange)]" : "text-[var(--text-secondary)]"
                      }`}
                    />
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`badge badge-xs font-bold ${
                        active ? "bg-[var(--surface-card)] text-[var(--advers-orange)] border-none" : "badge-warning badge-soft"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="p-5 border-t border-[var(--border-default)] space-y-3">

          <form action={logoutAction}>
            <button
              type="submit"
              className="btn btn-ghost btn-sm w-full justify-start text-xs font-bold text-[var(--text-secondary)] hover:text-error rounded-xl gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          </form>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-[var(--text-muted)] font-mono">ADVERS BACKOFFICE</span>
            <ThemeToggle preference={user.themePreference} persist placement="top" />
          </div>
        </div>
      </aside>

      {/* Main Backoffice Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0 lg:h-screen lg:overflow-y-auto">
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Admin Bottom Dock (< lg) */}
      <nav
        aria-label="Admin Navigation"
        className="dock dock-md lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--surface-card)] border-t border-[var(--border-default)] shadow-md py-1 pb-[max(6px,env(safe-area-inset-bottom))]"
      >
        {mobileDockTabs.map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.name}
              href={tab.href}
              className={`flex flex-col items-center justify-center ${
                active ? "dock-active text-[var(--advers-orange)] font-bold" : "text-[var(--text-secondary)]"
              }`}
            >
              <span className="indicator">
                <Icon className="w-5 h-5" />
                {tab.badge ? (
                  <span className="badge badge-xs badge-warning indicator-item">
                    {tab.badge}
                  </span>
                ) : null}
              </span>
              <span className="dock-label text-[10px]">{tab.name}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
