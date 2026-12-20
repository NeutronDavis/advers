export const RADIO_BOOKING_STATUS_LABELS: Record<string, string> = {
  IN_REVIEW: "In Review",
  APPROVED: "Approved",
  AWAITING_PAYMENT: "Approved — Awaiting payment",
  PAID: "Paid",
  CANCELLED: "Cancelled",
  REJECTED: "Rejected",
};

export const RADIO_BOOKING_STATUS_TONES: Record<
  string,
  "success" | "warning" | "info" | "error" | "neutral"
> = {
  IN_REVIEW: "warning",
  APPROVED: "info",
  AWAITING_PAYMENT: "info",
  PAID: "success",
  CANCELLED: "neutral",
  REJECTED: "error",
};

export function radioBookingStatusLabel(status: string): string {
  return RADIO_BOOKING_STATUS_LABELS[status] || status;
}

export function radioBookingStatusBadgeClass(status: string): string {
  const tone = RADIO_BOOKING_STATUS_TONES[status] || "neutral";
  switch (tone) {
    case "success":
      return "badge-success badge-soft";
    case "warning":
      return "badge-warning badge-soft";
    case "info":
      return "badge-info badge-soft";
    case "error":
      return "badge-error badge-soft";
    default:
      return "badge-neutral badge-soft";
  }
}

export const RADIO_BOOKING_TRANSITIONS: Record<string, string[]> = {
  IN_REVIEW: ["APPROVED", "REJECTED", "CANCELLED"],
  APPROVED: ["AWAITING_PAYMENT", "PAID", "CANCELLED"],
  AWAITING_PAYMENT: ["PAID", "CANCELLED"],
  PAID: [],
  CANCELLED: [],
  REJECTED: [],
};

export function canTransitionRadioBooking(from: string, to: string): boolean {
  return (RADIO_BOOKING_TRANSITIONS[from] || []).includes(to);
}
