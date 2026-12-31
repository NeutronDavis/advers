"use client";

import React, { useEffect, useState, useTransition } from "react";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Megaphone,
  Music,
  Paperclip,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import type { MediaAssetDTO } from "@/lib/media";
import { uploadMediaAssetAction } from "@/server/actions/media";
import { submitAdversPostRequestAction } from "@/server/actions/advers-post-requests";

const ATTACHMENT_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp4,audio/wav,audio/x-wav,audio/ogg,application/pdf";

const ALLOWED_ATTACHMENT_TYPES = new Set(
  ATTACHMENT_ACCEPT.split(",").map((value) => value.toLowerCase())
);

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
  const [attachmentAsset, setAttachmentAsset] = useState<MediaAssetDTO | null>(null);
  const [attachmentName, setAttachmentName] = useState("");
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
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
      setAttachmentError(null);
    }
  }, [open]);

  if (!open) return null;

  const update = (key: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleAttachmentUpload = async (file: File) => {
    setAttachmentError(null);
    if (!ALLOWED_ATTACHMENT_TYPES.has(file.type.toLowerCase())) {
      setAttachmentError(
        "Upload an image, video, audio or PDF file."
      );
      return;
    }
    setUploadingAttachment(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const upload = await uploadMediaAssetAction(data);
      if (!upload.success) {
        setAttachmentError(upload.error);
        return;
      }
      if (!["IMAGE", "VIDEO", "AUDIO", "DOCUMENT"].includes(upload.asset.kind)) {
        setAttachmentError("Unsupported attachment type.");
        return;
      }
      setAttachmentAsset(upload.asset);
      setAttachmentName(file.name);
    } catch (uploadError) {
      setAttachmentError(
        uploadError instanceof Error
          ? uploadError.message
          : "Could not upload attachment."
      );
    } finally {
      setUploadingAttachment(false);
    }
  };

  const removeAttachment = () => {
    setAttachmentAsset(null);
    setAttachmentName("");
    setAttachmentError(null);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await submitAdversPostRequestAction({
        ...form,
        attachmentAssetId: attachmentAsset?.id,
        attachmentName: attachmentAsset ? attachmentName : undefined,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setSent(true);
      setAttachmentAsset(null);
      setAttachmentName("");
      setAttachmentError(null);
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
            <div className="space-y-2">
              <label className="text-[11px] font-bold">Attachment (optional)</label>
              <p className="text-[10px] text-[var(--portal-muted)]">
                Upload an image, video, audio clip or PDF. The Admin Inbox will
                preview and allow download of the file.
              </p>
              {attachmentAsset ? (
                <div className="rounded-2xl border border-[var(--portal-line)] bg-[var(--surface-input)] p-3 flex items-center gap-3">
                  <div className="w-20 h-16 rounded-xl overflow-hidden border border-[var(--portal-line)] bg-[var(--portal-soft)] flex items-center justify-center shrink-0">
                    {attachmentAsset.kind === "IMAGE" ? (
                      <img
                        src={attachmentAsset.url}
                        alt="Attachment preview"
                        className="w-full h-full object-cover"
                      />
                    ) : attachmentAsset.kind === "VIDEO" ? (
                      <Video className="w-7 h-7 text-[var(--portal-muted)]" />
                    ) : attachmentAsset.kind === "AUDIO" ? (
                      <Music className="w-7 h-7 text-[var(--portal-muted)]" />
                    ) : (
                      <FileText className="w-7 h-7 text-[var(--portal-muted)]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[var(--portal-ink)] truncate flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 shrink-0 text-[var(--portal-gold-ink)]" />
                      <span className="truncate">{attachmentName || "Attachment"}</span>
                    </div>
                    <div className="text-[10px] text-[var(--portal-muted)] mt-0.5">
                      {attachmentAsset.mime} ·{" "}
                      {attachmentAsset.bytes >= 1024 * 1024
                        ? `${(attachmentAsset.bytes / (1024 * 1024)).toFixed(1)} MB`
                        : `${Math.max(1, Math.round(attachmentAsset.bytes / 1024))} KB`}
                    </div>
                    <button
                      type="button"
                      onClick={removeAttachment}
                      disabled={uploadingAttachment || isPending}
                      className="btn btn-ghost btn-xs text-error mt-1 gap-1 h-6 min-h-0 px-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <label
                  className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--portal-line)] bg-[var(--surface-input)] px-4 py-4 text-xs font-bold text-[var(--portal-muted)] hover:border-[var(--portal-gold-border)] hover:text-[var(--portal-ink)] ${
                    uploadingAttachment ? "pointer-events-none opacity-60" : ""
                  }`}
                >
                  {uploadingAttachment ? (
                    <span className="loading loading-spinner loading-xs" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  {uploadingAttachment ? "Uploading attachment..." : "Choose file"}
                  <input
                    type="file"
                    accept={ATTACHMENT_ACCEPT}
                    className="hidden"
                    disabled={uploadingAttachment}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void handleAttachmentUpload(file);
                      event.target.value = "";
                    }}
                  />
                </label>
              )}
              {attachmentError && (
                <p className="text-[10px] font-bold text-error">{attachmentError}</p>
              )}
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
                disabled={isPending || uploadingAttachment}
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
