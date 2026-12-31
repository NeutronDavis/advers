"use client";

import React, { useEffect, useState, useTransition } from "react";
import { ArrowRight, CheckCircle2, Megaphone, X } from "lucide-react";
import { submitAdversPostRequestAction } from "@/server/actions/advers-post-requests";

export default function AdversPostRequestModal({
  open,
  onClose,
  defaultName = "",
  defaultEmail = "",
}: {
  open: boolean;
  onClose: () => void;
  defaultName?: string;
  defaultEmail?: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({
    name: defaultName,
    email: defaultEmail,
    phone: "",
    company: "",
    product: "",
    message: "",
  });

  useEffect(() => {
    if (open) {
      setSent(false);
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const update = (key: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await submitAdversPostRequestAction(form);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setSent(true);
      setForm((current) => ({
        ...current,
        phone: "",
        company: "",
        product: "",
        message: "",
      }));
    });
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--portal-line)] bg-[var(--portal-surface)] text-[var(--portal-ink)] shadow-2xl p-5 sm:p-6 z-10 space-y-4">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--portal-line)]">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-[var(--portal-gold-ink)] flex items-center gap-1.5">
              <Megaphone className="w-3.5 h-3.5" />
              ADVERS Posts
            </div>
            <h2 className="text-lg font-black mt-0.5">Request to advertise your product</h2>
            <p className="text-[11px] text-[var(--portal-muted)] mt-1">
              Send your request to the Advers media desk. It will arrive as a mail
              in the Admin Inbox.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-xs btn-circle btn-ghost"
            aria-label="Close request form"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sent ? (
          <div className="space-y-4 py-3 text-center">
            <CheckCircle2 className="w-10 h-10 text-[var(--portal-success)] mx-auto" />
            <div>
              <div className="text-base font-black">Request sent</div>
              <p className="text-xs text-[var(--portal-muted)] mt-1">
                Your advertising request has been sent to the Advers Admin Inbox.
                The media desk will contact you soon.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-sm bg-[var(--portal-obsidian)] text-[var(--color-neutral-content)] border-none rounded-xl font-bold"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            {error && (
              <div className="alert alert-error text-xs rounded-xl py-2.5">
                <span>{error}</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold">Your name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(event) => update("name", event.target.value)}
                  className="input input-bordered input-sm w-full rounded-xl bg-[var(--surface-input)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold">Email *</label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(event) => update("email", event.target.value)}
                  className="input input-bordered input-sm w-full rounded-xl bg-[var(--surface-input)]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold">Company / business</label>
                <input
                  value={form.company}
                  onChange={(event) => update("company", event.target.value)}
                  className="input input-bordered input-sm w-full rounded-xl bg-[var(--surface-input)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold">Phone / WhatsApp</label>
                <input
                  value={form.phone}
                  onChange={(event) => update("phone", event.target.value)}
                  className="input input-bordered input-sm w-full rounded-xl bg-[var(--surface-input)]"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold">Product or service to advertise *</label>
              <input
                required
                value={form.product}
                onChange={(event) => update("product", event.target.value)}
                placeholder="e.g. Solar inverter installation"
                className="input input-bordered input-sm w-full rounded-xl bg-[var(--surface-input)]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold">Tell us about your request *</label>
              <textarea
                required
                rows={3}
                value={form.message}
                onChange={(event) => update("message", event.target.value)}
                placeholder="Target audience, preferred timing, budget, links..."
                className="textarea textarea-bordered w-full text-xs rounded-xl bg-[var(--surface-input)]"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--portal-line)]">
              <button
                type="button"
                onClick={onClose}
                className="btn btn-sm btn-ghost rounded-xl font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="btn btn-sm bg-[var(--portal-gold)] hover:bg-[var(--portal-gold-hover)] text-[var(--portal-obsidian)] border-none rounded-xl font-black gap-1.5"
              >
                {isPending ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : (
                  <ArrowRight className="w-4 h-4" />
                )}
                Send request
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
