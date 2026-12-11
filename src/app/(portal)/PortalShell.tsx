"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Layers,
  Compass,
  Sparkles,
  Users,
  Wallet,
  Headphones,
  Bell,
  Plus,
  LogOut,
  Settings,
  Building2,
  UserCog,
  Briefcase,
  BarChart3,
  MessageSquare,
  MoreHorizontal,
  Menu,
  X,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import MobileMoreDrawer from "@/components/portal/MobileMoreDrawer";
import { useCampaign } from "@/context/CampaignContext";
import CampaignCreateModal from "@/components/portal/CampaignCreateModal";
import { logoutAction } from "@/server/actions/auth";
import type { AuthSessionUser } from "@/lib/types/dto";

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default function PortalShell({
  user,
  unreadNotifications = 0,
  children,
}: {
  user: AuthSessionUser;
  unreadNotifications?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { openCreateModal, toastMessage } = useCampaign();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const notificationBadge = unreadNotifications > 9 ? "9+" : unreadNotifications;

  useEffect(() => {
    try {
      setSidebarCollapsed(
        localStorage.getItem("advers-portal-sidebar-collapsed") === "true"
      );
    } catch {
      // localStorage can be unavailable in private modes.
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        "advers-portal-sidebar-collapsed",
        String(sidebarCollapsed)
      );
    } catch {
      // Ignore persistence failures.
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMobileNavOpen(false);
      setMoreOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileNavOpen]);

  const workspaceNav = [
    { label: "Overview", href: "/portal/dashboard", icon: Home },
    { label: "My campaigns", href: "/portal/campaigns", icon: Layers },
    { label: "Reports", href: "/portal/reports", icon: BarChart3 },
    { label: "Explore advertising", href: "/portal/explore", icon: Compass },
    { label: "AdBoosters", href: "/portal/adboosters", icon: Sparkles },
    { label: "Influencer Hub", href: "/portal/influencers", icon: Users },
    { label: "Booster jobs", href: "/portal/booster-jobs", icon: Briefcase },
    { label: "Booster requests", href: "/portal/booster-requests", icon: MessageSquare },
    { label: "Business profiles", href: "/portal/business-profiles", icon: Building2 },
  ];

  const manageNav = [
    { label: "Notifications", href: "/portal/notifications", icon: Bell },
    { label: "Wallet & payments", href: "/portal/wallet", icon: Wallet },
    { label: "Team & access", href: "/portal/team", icon: UserCog },
    { label: "Account settings", href: "/portal/settings", icon: Settings },
    { label: "Help & support", href: "/portal/support", icon: Headphones },
  ];

  const mobileDockTabs = [
    { label: "Home", href: "/portal/dashboard", icon: Home },
    { label: "Campaigns", href: "/portal/campaigns", icon: Layers },
    {
      label: "Create",
      href: "#create",
      icon: Plus,
      isAction: true,
    },
    { label: "Explore", href: "/portal/explore", icon: Compass },
    { label: "More", href: "#more", icon: MoreHorizontal, isMore: true },
  ];

  return (
    <div className="min-h-screen bg-[var(--portal-bg)] text-[var(--portal-ink)] flex flex-col lg:flex-row antialiased transition-colors duration-300">
      {/* Toast Notification Container */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-[var(--portal-obsidian)] text-[var(--color-neutral-content)] text-xs sm:text-sm font-bold px-5 py-3 rounded-2xl shadow-2xl border border-[var(--color-neutral-content)]/10 flex items-center gap-2 animate-fadeIn">
          <Sparkles className="w-4 h-4 text-warning" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Mobile side-menu backdrop */}
      {mobileNavOpen && (
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          aria-label="Close side menu"
        />
      )}

      {/* SIDEBAR (desktop) / slide-in side menu (mobile) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[var(--surface-sidebar)] text-[var(--text-primary)] shrink-0 justify-between p-5 border-r border-[var(--border-default)] transition-transform duration-300 ease-in-out lg:sticky lg:top-0 lg:bottom-auto lg:left-auto lg:z-30 lg:h-screen lg:translate-x-0 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        } ${sidebarCollapsed ? "lg:hidden" : ""}`}
      >
        <div className="space-y-6 overflow-y-auto pr-1">
          {/* Brand Header */}
          <div className="flex items-center justify-between">
            <Link
              href="/portal/dashboard"
              onClick={() => setMobileNavOpen(false)}
              className="flex items-center gap-3 px-2 py-1 group"
            >
              <img
                src="/logo.png"
                alt="Advers Logo"
                className="h-9 w-auto object-contain group-hover:scale-105 transition-transform drop-shadow-sm"
              />
              <div>
                <span className="font-extrabold text-base tracking-widest text-[var(--text-primary)] block">
                  ADVERS
                </span>
                <span className="text-[9px] font-bold text-[var(--text-secondary)] tracking-wider block">
                  UNLIMITED VISIBILITY
                </span>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden btn btn-ghost btn-circle btn-sm text-[var(--text-secondary)]"
              aria-label="Close side menu"
            >
              <X className="w-4 h-4" aria-hidden />
            </button>
          </div>

          {/* Workspace Nav Section */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider px-3 mb-2">
              Workspace
            </div>
            {workspaceNav.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-xs transition-all ${
                    active
                      ? "bg-[var(--surface-active-nav)] text-[var(--advers-orange)] font-bold shadow-xs"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-[var(--advers-orange)]" : "text-[var(--text-secondary)]"
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Manage Nav Section */}
          <div className="space-y-1.5 pt-2">
            <div className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider px-3 mb-2">
              Manage
            </div>
            {manageNav.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-xs transition-all ${
                    active
                      ? "bg-[var(--surface-active-nav)] text-[var(--advers-orange)] font-bold"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-[var(--advers-orange)]" : "text-[var(--text-secondary)]"
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="pt-4 space-y-3">
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex items-center gap-2 px-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-bold transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </form>

          <div className="flex items-center justify-between px-2 pt-2 text-[var(--text-secondary)] text-[11px]">
            <span>ADVERS v2.4</span>
            <ThemeToggle preference={user.themePreference} persist placement="top" />
          </div>

          <div className="flex items-center gap-2 px-2 text-[10px] font-semibold text-[var(--text-secondary)]">
            <Link
              href="/legal/terms"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--text-primary)] hover:underline"
            >
              Terms
            </Link>
            <span aria-hidden>·</span>
            <Link
              href="/legal/privacy"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--text-primary)] hover:underline"
            >
              Privacy
            </Link>
          </div>
        </div>
      </aside>

      {/* MAIN CONTAINER AREA */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 lg:pb-8">
        {/* DESKTOP TOPBAR (>= lg) */}
        <header className="hidden lg:flex items-center justify-end h-[72px] bg-[var(--portal-surface)] border-b border-[var(--portal-line)] px-8 sticky top-0 z-20">
          {/* User Profile & Actions */}
          <div className="flex items-center gap-3.5">
            <Link
              href="/portal/notifications"
              className="btn btn-ghost btn-circle btn-sm text-[var(--portal-body)] bg-[var(--portal-soft)] border border-[var(--portal-line)]"
              aria-label="Notifications"
            >
              <span className="indicator">
                <Bell className="w-4 h-4" />
                {unreadNotifications > 0 && (
                  <span className="badge badge-xs bg-[var(--portal-gold)] text-[var(--portal-obsidian)] border-none indicator-item font-bold">
                    {notificationBadge}
                  </span>
                )}
              </span>
            </Link>

            <div className="flex items-center gap-3 pl-2 border-l border-[var(--portal-line)]">
              <div className="w-9 h-9 rounded-xl bg-[var(--portal-avatar-bg)] text-[var(--portal-avatar-ink)] font-black text-xs flex items-center justify-center">
                {initials(user.name)}
              </div>
              <div className="text-left">
                <div className="text-xs font-bold text-[var(--portal-ink)] leading-tight">
                  {user.name}
                </div>
                <div className="text-[10px] text-[var(--portal-muted)] font-medium">
                  {user.role === "CLIENT" ? "Advertiser account" : "Advers team"}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((current) => !current)}
              className="btn btn-ghost btn-circle btn-sm text-[var(--text-secondary)] shrink-0"
              aria-label={sidebarCollapsed ? "Show sidebar" : "Hide sidebar"}
              aria-expanded={!sidebarCollapsed}
            >
              <Menu className="w-5 h-5" aria-hidden />
            </button>
          </div>
        </header>

        {/* MOBILE/TABLET TOPBAR (< lg) - Clean, Clutter-Free */}
        <header className="lg:hidden flex items-center justify-between px-4 h-16 bg-[var(--portal-surface)] border-b border-[var(--portal-line)] sticky top-0 z-20">
          <div className="flex items-center gap-1">
            <Link href="/portal/dashboard" className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="Advers Logo"
                className="h-7 w-auto object-contain"
              />
              <div>
                <span className="font-black text-sm tracking-widest text-[var(--text-primary)] block leading-none">
                  ADVERS
                </span>
                <span className="text-[8px] font-bold text-[var(--portal-muted)] tracking-wider block mt-0.5">
                  UNLIMITED VISIBILITY
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/portal/notifications"
              className="btn btn-ghost btn-circle btn-sm bg-[var(--portal-soft)] text-[var(--portal-body)]"
              aria-label="Notifications"
            >
              <span className="indicator">
                <Bell className="w-4 h-4" />
                {unreadNotifications > 0 && (
                  <span className="badge badge-xs bg-[var(--portal-gold)] text-[var(--portal-obsidian)] border-none indicator-item font-bold">
                    {notificationBadge}
                  </span>
                )}
              </span>
            </Link>
            <Link
              href="/portal/settings"
              className="w-8 h-8 rounded-lg bg-[var(--portal-avatar-bg)] text-[var(--portal-avatar-ink)] font-bold text-xs flex items-center justify-center"
              aria-label="Open profile and account settings"
            >
              {initials(user.name)}
            </Link>
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="btn btn-ghost btn-circle btn-sm text-[var(--portal-body)]"
              aria-label="Open side menu"
              aria-expanded={mobileNavOpen}
            >
              <Menu className="w-5 h-5" aria-hidden />
            </button>
          </div>
        </header>

        {/* PAGE CONTENT WRAPPER */}
        <main className="flex-1 max-w-[1440px] w-full mx-auto p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>

      {/* MOBILE BOTTOM DOCK (daisyUI 5 dock component) */}
      <nav
        aria-label="Mobile Navigation"
        className="dock dock-md lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--portal-surface)] backdrop-blur-xl border-t border-[var(--portal-line)] shadow-2xl py-1 pb-[max(6px,env(safe-area-inset-bottom))]"
      >
        {mobileDockTabs.map((tab) => {
          const Icon = tab.icon;
          const active = !tab.isAction && !tab.isMore && pathname === tab.href;

          if (tab.isMore) {
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => setMoreOpen(true)}
                className="flex flex-col items-center justify-center text-[var(--text-secondary)]"
                aria-label="Open more navigation"
              >
                <Icon className="w-5 h-5" aria-hidden />
                <span className="dock-label text-[10px]">{tab.label}</span>
              </button>
            );
          }

          if (tab.isAction) {
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => openCreateModal()}
                className="flex flex-col items-center justify-center text-[var(--portal-obsidian)]"
              >
                <div className="w-10 h-10 -mt-3.5 rounded-full bg-[var(--portal-gold)] text-[var(--portal-obsidian)] flex items-center justify-center shadow-lg">
                  <Plus className="w-6 h-6 stroke-[2.5]" />
                </div>
                <span className="dock-label text-[10px] font-black text-[var(--portal-obsidian)] mt-0.5">
                  Create
                </span>
              </button>
            );
          }

          return (
            <Link
              key={tab.label}
              href={tab.href}
              className={`flex flex-col items-center justify-center ${
                active ? "dock-active text-[var(--portal-gold-ink)] font-bold" : "text-[var(--portal-muted)]"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="dock-label text-[10px]">{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      <MobileMoreDrawer open={moreOpen} onClose={() => setMoreOpen(false)} />

      {/* GLOBAL CAMPAIGN CREATION MODAL */}
      <CampaignCreateModal />
    </div>
  );
}
