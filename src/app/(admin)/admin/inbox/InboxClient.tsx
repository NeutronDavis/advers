"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Inbox,
  Search,
  Mail,
  UserCheck,
  ArrowLeft,
  Sparkles,
  Phone,
  Building,
  Archive,
  ChevronRight,
  Bell,
  Paperclip,
  Download,
  FileText,
  Image as ImageIcon,
  Video,
  Music,
} from "lucide-react";
import { markAdminAlertsReadAction } from "@/server/actions/admin-alerts";

export interface DatabaseFeedbackDTO {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  company?: string | null;
  type: string;
  status: string;
  message: string;
  packageInterest?: string | null;
  source?: string | null;
  internalNote?: string | null;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentMime?: string | null;
  attachmentKind?: string | null;
  attachmentBytes?: number | null;
  attachmentAssetId?: string | null;
  createdAt: string;
}

function formatAttachmentSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "Unknown size";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface AdminAlertDTO {
  id: string;
  event: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export default function InboxClient({
  initialInquiries,
  adminAlerts = [],
}: {
  initialInquiries: DatabaseFeedbackDTO[];
  adminAlerts?: AdminAlertDTO[];
}) {
  const [filter, setFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedId, setSelectedId] = useState<string>(
    initialInquiries[0]?.id || ""
  );
  const [staffNote, setStaffNote] = useState<string>("");
  const [mobileDetailOpen, setMobileDetailOpen] = useState<boolean>(false);
  const router = useRouter();
  const [markingAlerts, startMarkingAlerts] = useTransition();

  const markAlertsRead = () => {
    startMarkingAlerts(async () => {
      await markAdminAlertsReadAction();
      router.refresh();
    });
  };

  // Filtering
  const filteredInquiries = initialInquiries.filter((item) => {
    const matchesFilter = filter === "ALL" || item.status === filter;
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.company || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.message.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const selectedInquiry =
    initialInquiries.find((item) => item.id === selectedId) ||
    filteredInquiries[0] ||
    initialInquiries[0];

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setMobileDetailOpen(true);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Main Inbox Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-base-content tracking-tight flex items-center gap-2">
            <Inbox className="w-7 h-7 text-primary" />
            <span>Lead &amp; Enquiry Inbox</span>
            <span className="badge badge-primary text-xs font-bold">
              {initialInquiries.filter((i) => i.status === "NEW").length} New
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-base-content/60 font-medium mt-1">
            Split-view message center for qualifying incoming client enquiries and sending account invitations.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full no-scrollbar">
          {["ALL", "NEW", "IN_REVIEW", "QUALIFIED", "RESOLVED"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                filter === f
                  ? "bg-[var(--surface-active-nav)] text-[var(--advers-orange)]"
                  : "bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:border-primary/40"
              }`}
            >
              {f.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>

      {adminAlerts.length > 0 && (
        <section className="card bg-base-200 border border-base-300 rounded-3xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-black uppercase tracking-wider text-base-content/70 flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-primary" />
              Placement alerts
            </h2>
            <div className="flex items-center gap-2">
              <span className="badge badge-xs badge-primary badge-soft font-bold">
                {adminAlerts.filter((alert) => !alert.readAt).length} unread
              </span>
              {adminAlerts.some((alert) => !alert.readAt) && (
                <button
                  type="button"
                  onClick={markAlertsRead}
                  disabled={markingAlerts}
                  className="btn btn-xs btn-ghost border border-base-300 rounded-lg font-bold"
                >
                  {markingAlerts ? "Marking..." : "Mark all read"}
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            {adminAlerts.slice(0, 8).map((alert) => (
              <Link
                key={alert.id}
                href={alert.link || "/admin/moderation"}
                className="p-3 rounded-2xl border border-base-300 bg-base-100/40 hover:border-primary/40 transition-colors block"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-base-content">
                    {alert.title}
                  </span>
                  {!alert.readAt && (
                    <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-base-content/60 mt-0.5 line-clamp-2">
                  {alert.body}
                </p>
                <div className="text-[10px] text-base-content/40 mt-1">
                  {new Date(alert.createdAt).toLocaleString("en-NG")}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Unified Single Panel Split-Screen View (Left List + Vertical Divider + Right Body) */}
      <div className="bg-base-200 rounded-3xl border border-base-300 shadow-3d overflow-hidden flex flex-col lg:flex-row min-h-[650px]">
        {/* Left Column: Messages List Container */}
        <div
          className={`w-full lg:w-5/12 xl:w-4/12 border-b lg:border-b-0 lg:border-r border-base-300 p-4 flex flex-col space-y-4 shrink-0 ${
            mobileDetailOpen ? "hidden lg:flex" : "flex"
          }`}
        >
          {/* Search Box */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search leads, names, or messages..."
              className="input input-bordered w-full pl-10 bg-[var(--surface-input)] text-xs h-10 rounded-xl focus:border-primary"
            />
            <Search className="w-4 h-4 text-base-content/40 absolute left-3.5 top-3" />
          </div>

          {/* List of Messages */}
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 max-h-[580px]">
            {filteredInquiries.length === 0 ? (
              <div className="p-8 text-center text-xs text-base-content/60">
                No enquiries matching specified filters.
              </div>
            ) : (
              filteredInquiries.map((item) => {
                const isSelected = selectedInquiry && item.id === selectedInquiry.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelect(item.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all duration-200 flex flex-col space-y-2 ${
                      isSelected
                        ? "bg-primary/10 border-primary shadow-sm"
                        : "bg-base-200 border-base-300 hover:border-primary/40 hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="badge badge-primary text-[10px] font-bold">
                          {item.id}
                        </span>
                        <h4 className="text-xs font-extrabold text-base-content truncate max-w-[140px]">
                          {item.name}
                        </h4>
                      </div>
                      <span className="text-[10px] font-semibold text-base-content/50">
                        {new Date(item.createdAt).toLocaleDateString("en-NG", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>

                    <div className="text-[11px] font-bold text-primary truncate">
                      {item.company || "Independent"} • {item.packageInterest || "General Inquiry"}
                    </div>

                    <p className="text-xs text-base-content/70 line-clamp-2 leading-relaxed font-normal">
                      &ldquo;{item.message}&rdquo;
                    </p>

                    {item.attachmentUrl && (
                      <div className="text-[10px] font-bold text-base-content/60 flex items-center gap-1 truncate">
                        <Paperclip className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {item.attachmentName || "Attachment"}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1">
                      <span
                        className={`badge text-[9px] font-extrabold ${
                          item.status === "NEW"
                            ? "badge-warning"
                            : item.status === "IN_REVIEW"
                            ? "badge-info text-[var(--color-neutral-content)]"
                            : item.status === "QUALIFIED"
                            ? "badge-success text-[var(--color-neutral-content)]"
                            : "badge-ghost"
                        }`}
                      >
                        {item.status}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-base-content/40" />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Message Content & Action Panel */}
        <div
          className={`flex-1 p-6 flex flex-col justify-between space-y-6 ${
            mobileDetailOpen ? "flex" : "hidden lg:flex"
          }`}
        >
          {selectedInquiry ? (
            <div className="space-y-6 flex-1 flex flex-col justify-between">
              <div>
                {/* Mobile Back Button */}
                <button
                  onClick={() => setMobileDetailOpen(false)}
                  className="lg:hidden btn btn-xs btn-outline border-base-300 mb-4 gap-1 rounded-lg"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Message List</span>
                </button>

                {/* Top Header Card */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-base-300">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-extrabold text-base shrink-0">
                      {selectedInquiry.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-extrabold text-base-content">
                          {selectedInquiry.name}
                        </h2>
                        {selectedInquiry.company && (
                          <span className="text-xs text-base-content/60 font-semibold">
                            ({selectedInquiry.company})
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-base-content/60">
                        Received: {new Date(selectedInquiry.createdAt).toLocaleString("en-NG")}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`badge text-xs font-bold py-2 ${
                        selectedInquiry.status === "NEW"
                          ? "badge-warning"
                          : selectedInquiry.status === "IN_REVIEW"
                          ? "badge-info text-[var(--color-neutral-content)]"
                          : selectedInquiry.status === "QUALIFIED"
                          ? "badge-success text-[var(--color-neutral-content)]"
                          : "badge-ghost"
                      }`}
                    >
                      {selectedInquiry.status}
                    </span>
                  </div>
                </div>

                {/* Contact Quick Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-4">
                  <div className="p-3.5 bg-[var(--surface-hover)] rounded-2xl border border-base-300 text-xs space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-base-content/60 block">
                      Email Address
                    </span>
                    <a
                      href={`mailto:${selectedInquiry.email}`}
                      className="font-bold text-base-content hover:text-primary transition-colors block truncate"
                    >
                      {selectedInquiry.email}
                    </a>
                  </div>

                  <div className="p-3.5 bg-[var(--surface-hover)] rounded-2xl border border-base-300 text-xs space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-base-content/60 block">
                      Phone Number
                    </span>
                    <a
                      href={`tel:${selectedInquiry.phone || ""}`}
                      className="font-bold text-base-content hover:text-primary transition-colors block"
                    >
                      {selectedInquiry.phone || "Not provided"}
                    </a>
                  </div>
                </div>

                {/* Package Interest Tag */}
                {selectedInquiry.packageInterest && (
                  <div className="p-3.5 bg-primary/10 rounded-2xl border border-primary/20 flex items-center justify-between text-xs font-bold text-primary mb-4">
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[var(--color-warning)]" />
                      <span>Package Interest: {selectedInquiry.packageInterest}</span>
                    </span>
                  </div>
                )}

                {/* Enquiry Message Body */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-base-content/70 block">
                    Message Body
                  </span>
                  <div className="p-5 rounded-2xl bg-[var(--surface-hover)] border border-base-300 text-xs leading-relaxed text-base-content/90 font-medium whitespace-pre-line">
                    &ldquo;{selectedInquiry.message}&rdquo;
                  </div>
                </div>

                {/* Attachment Preview & Download */}
                {selectedInquiry.attachmentUrl && (
                  <div className="mt-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-base-content/70 flex items-center gap-1.5">
                        <Paperclip className="w-3.5 h-3.5" />
                        Attachment
                      </span>
                      <a
                        href={selectedInquiry.attachmentUrl}
                        download={selectedInquiry.attachmentName || undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-xs btn-primary rounded-lg font-bold gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </a>
                    </div>
                    <div className="p-4 rounded-2xl bg-[var(--surface-hover)] border border-base-300 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-bold text-base-content">
                        <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                          {selectedInquiry.attachmentKind === "IMAGE" ? (
                            <ImageIcon className="w-4 h-4" />
                          ) : selectedInquiry.attachmentKind === "VIDEO" ? (
                            <Video className="w-4 h-4" />
                          ) : selectedInquiry.attachmentKind === "AUDIO" ? (
                            <Music className="w-4 h-4" />
                          ) : (
                            <FileText className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate">
                            {selectedInquiry.attachmentName || "Attachment"}
                          </div>
                          <div className="text-[10px] font-medium text-base-content/50">
                            {selectedInquiry.attachmentMime || "File"} ·{" "}
                            {formatAttachmentSize(selectedInquiry.attachmentBytes)}
                          </div>
                        </div>
                      </div>

                      {selectedInquiry.attachmentKind === "IMAGE" && (
                        <img
                          src={selectedInquiry.attachmentUrl}
                          alt={selectedInquiry.attachmentName || "Attachment preview"}
                          className="max-h-80 w-full rounded-xl border border-base-300 object-contain bg-base-100/40"
                        />
                      )}

                      {selectedInquiry.attachmentKind === "VIDEO" && (
                        <video
                          src={selectedInquiry.attachmentUrl}
                          controls
                          className="w-full max-h-80 rounded-xl border border-base-300 bg-black/20"
                        />
                      )}

                      {selectedInquiry.attachmentKind === "AUDIO" && (
                        <audio
                          src={selectedInquiry.attachmentUrl}
                          controls
                          className="w-full"
                        />
                      )}

                      {selectedInquiry.attachmentKind === "DOCUMENT" && (
                        <div className="space-y-2">
                          {selectedInquiry.attachmentMime === "application/pdf" && (
                            <iframe
                              src={selectedInquiry.attachmentUrl}
                              title={selectedInquiry.attachmentName || "PDF attachment"}
                              className="w-full h-96 rounded-xl border border-base-300 bg-white"
                            />
                          )}
                          <a
                            href={selectedInquiry.attachmentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="link link-primary text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            Open / download document
                          </a>
                        </div>
                      )}

                      {!["IMAGE", "VIDEO", "AUDIO", "DOCUMENT"].includes(
                        selectedInquiry.attachmentKind || ""
                      ) && (
                        <a
                          href={selectedInquiry.attachmentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="link link-primary text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          Open / download file
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Staff Internal Note Section */}
                <div className="mt-4 space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-base-content/70 block">
                    Staff Internal Note / Action Log
                  </span>
                  <textarea
                    value={staffNote || selectedInquiry.internalNote || ""}
                    onChange={(e) => setStaffNote(e.target.value)}
                    placeholder="Add internal notes for staff backoffice team..."
                    className="textarea textarea-bordered w-full text-xs bg-[var(--surface-input)] rounded-xl h-20"
                  />
                </div>
              </div>

              {/* Action Buttons Toolbar */}
              <div className="pt-4 border-t border-base-300 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button className="btn btn-outline border-base-300 text-xs font-bold rounded-xl h-10 px-3.5 gap-1.5 flex-1 sm:flex-none">
                    <Archive className="w-4 h-4 text-base-content/60" />
                    <span>Archive</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Link
                    href={`/accept-invite?token=${selectedInquiry.id}`}
                    className="btn bg-[var(--color-success)] hover:bg-[var(--color-success-strong)] text-[var(--color-success-content)] text-xs font-bold rounded-xl h-10 px-4 border-none shadow-md gap-2 w-full sm:w-auto flex items-center justify-center"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Send Account Invite</span>
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center flex-1 p-12 text-center text-base-content/50">
              <Mail className="w-12 h-12 mb-3 text-base-content/30" />
              <p className="text-xs font-bold">Select a message from the left list to view details</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
