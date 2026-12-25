"use client";

import React, { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LogIn,
  Mail,
  Lock,
  ArrowRight,
  AlertCircle,
  Loader2,
  ShieldCheck,
  UserCheck,
  Sparkles,
} from "lucide-react";
import { loginAction, loginWithCredentials } from "@/server/actions/auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [demoError, setDemoError] = useState<string | null>(null);
  const [isDemoPending, startDemoTransition] = useTransition();
  const [state, formAction, isPending] = useActionState(loginAction, undefined);

  const handleDemoLogin = (
    userEmail: string,
    role: "admin" | "active-client" | "new-client" | "booster"
  ) => {
    setDemoError(null);
    setEmail(userEmail);
    setPassword("password123");

    startDemoTransition(async () => {
      const result = await loginWithCredentials(userEmail, "password123");
      if (!result.success) {
        setDemoError(result.error);
        return;
      }
      router.push(result.redirectTo);
      router.refresh();
    });
  };

  const loading = isPending || isDemoPending;
  const error = state?.error || demoError;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold text-base-content tracking-tight">
          Welcome back
        </h1>
        <p className="text-sm text-base-content/70 font-medium">
          Sign in to your account or use a 1-click test profile below.
        </p>
      </div>

      {/* Quick 1-Click Demo Accounts */}
      {/* <div className="p-4 bg-base-200 rounded-2xl border border-base-300 space-y-2.5">
        <div className="text-[11px] font-bold text-base-content/70 uppercase tracking-wider flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[var(--color-warning)]" />
          <span>Quick Test Credentials</span>
        </div>

        <div className="grid grid-cols-1 gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => handleDemoLogin("admin@advers.com.ng", "admin")}
            className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-hover)] border border-base-300 hover:border-primary/50 transition-all text-xs font-bold text-base-content group disabled:opacity-60"
          >
            <span className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--color-primary)]" />
              <span>Admin / Staff Backoffice</span>
            </span>
            <span className="text-[11px] text-base-content/50 font-normal">admin@advers.com.ng</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => handleDemoLogin("client@advers.com.ng", "active-client")}
            className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-hover)] border border-base-300 hover:border-primary/50 transition-all text-xs font-bold text-base-content group disabled:opacity-60"
          >
            <span className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[var(--color-success)]" />
              <span>Active Client Dashboard</span>
            </span>
            <span className="text-[11px] text-base-content/50 font-normal">client@advers.com.ng</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => handleDemoLogin("newclient@advers.com.ng", "new-client")}
            className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-hover)] border border-base-300 hover:border-primary/50 transition-all text-xs font-bold text-base-content group disabled:opacity-60"
          >
            <span className="flex items-center gap-2">
              <LogIn className="w-4 h-4 text-primary" />
              <span>New Client Onboarding Flow</span>
            </span>
            <span className="text-[11px] text-base-content/50 font-normal">newclient@advers.com.ng</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => handleDemoLogin("booster@advers.com.ng", "booster")}
            className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-hover)] border border-base-300 hover:border-primary/50 transition-all text-xs font-bold text-base-content group disabled:opacity-60"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--color-warning)]" />
              <span>Booster Workspace</span>
            </span>
            <span className="text-[11px] text-base-content/50 font-normal">booster@advers.com.ng</span>
          </button>
        </div>
      </div>

      <div className="relative flex items-center justify-center my-2">
        <div className="border-t border-base-300 w-full" />
        <span className="bg-[var(--surface-page)] px-3 text-[10px] uppercase font-bold text-[var(--text-muted)] absolute">
          or sign in with email
        </span>
      </div> */}

      {error && (
        <div className="alert alert-error text-xs py-3 rounded-2xl">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Form */}
      <form action={formAction} className="space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="text-xs font-bold uppercase tracking-wider text-base-content/70 block mb-1.5"
          >
            Email Address
          </label>
          <div className="relative">
            <input
              id="login-email"
              type="email"
              name="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="client@advers.com.ng"
              className="input input-bordered w-full pl-10 bg-[var(--surface-input)] text-sm h-12 rounded-xl focus:border-primary"
            />
            <Mail className="w-4 h-4 text-base-content/40 absolute left-3.5 top-4" />
          </div>
        </div>

        <div>
          <div className="flex justify-between items-center mb-1.5">
            <label
              htmlFor="login-password"
              className="text-xs font-bold uppercase tracking-wider text-base-content/70"
            >
              Password
            </label>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type="password"
              name="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input input-bordered w-full pl-10 bg-[var(--surface-input)] text-sm h-12 rounded-xl focus:border-primary"
            />
            <Lock className="w-4 h-4 text-base-content/40 absolute left-3.5 top-4" />
          </div>
        </div>
            <a href="#" className="text-xs text-primary font-semibold hover:underline">
              Forgot password?
            </a>

        <button
          type="submit"
          disabled={loading}
          className="btn bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-[var(--color-primary-content)] w-full rounded-xl font-bold py-3.5 text-base shadow-md border-none flex items-center justify-center gap-2 mt-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <span>Sign In</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <div className="text-center text-sm text-base-content/70 font-medium">
        Don&apos;t have an account yet?{" "}
        <Link href="/signup" className="text-primary font-bold hover:underline">
          Create account
        </Link>
      </div>
    </div>
  );
}
