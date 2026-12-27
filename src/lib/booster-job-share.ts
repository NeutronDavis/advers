import { formatDate, formatNaira } from "@/lib/format";

export interface BoosterJobShareInfo {
  id: string;
  title: string;
  description: string;
  categoryLabel: string;
  isRemote: boolean;
  location: string;
  budget: number;
  paymentModelLabel: string;
  deadline: string | null;
}

export function boosterJobSharePath(jobId: string): string {
  return `/jobs/${encodeURIComponent(jobId)}`;
}

export function boosterJobConditionLabel(job: {
  isRemote: boolean;
  location: string;
}): string {
  return job.isRemote ? "Remote" : `On-site · ${job.location}`;
}

export function boosterJobShareSummary(job: BoosterJobShareInfo): string {
  const deadlineLabel = job.deadline
    ? `Deadline ${formatDate(job.deadline)}`
    : "Flexible deadline";
  return [
    job.categoryLabel,
    boosterJobConditionLabel(job),
    `${formatNaira(job.budget)} (${job.paymentModelLabel})`,
    deadlineLabel,
  ].join(" · ");
}

export function boosterJobShareText(job: BoosterJobShareInfo): string {
  return `${job.title} — ${boosterJobShareSummary(job)}`;
}

export function boosterJobMetaDescription(
  job: BoosterJobShareInfo,
  maxLength = 220
): string {
  const summary = boosterJobShareSummary(job);
  const description = job.description.replace(/\s+/g, " ").trim();
  if (!description) return summary;
  const combined = `${summary} — ${description}`;
  if (combined.length <= maxLength) return combined;
  return `${combined.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}
