import { ImageResponse } from "next/og";
import { formatDate } from "@/lib/format";
import { boosterJobConditionLabel } from "@/lib/booster-job-share";
import { getPublicBoosterJob } from "@/server/data/booster";

export const runtime = "nodejs";
export const alt = "Advers Booster job";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const job = await getPublicBoosterJob(id);

  if (!job) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "80px",
            background: "#17243a",
            color: "#ffffff",
          }}
        >
          <div style={{ fontSize: 80, fontWeight: 800, color: "#f26a3d" }}>
            Advers
          </div>
          <div style={{ fontSize: 48, fontWeight: 700, marginTop: 24 }}>
            Booster job not found
          </div>
        </div>
      ),
      size
    );
  }

  const condition = boosterJobConditionLabel(job);
  const budget = `NGN ${job.budget.toLocaleString("en-NG")}`;
  const deadline = job.deadline
    ? `Deadline ${formatDate(job.deadline)}`
    : "Flexible deadline";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "#17243a",
          color: "#ffffff",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ fontSize: 42, fontWeight: 800, color: "#f26a3d" }}>
            Advers
          </div>
          <div style={{ fontSize: 24, color: "#c9d2e0" }}>
            Booster Job
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "10px 22px",
                borderRadius: 999,
                background: "#f26a3d",
                color: "#ffffff",
                fontSize: 26,
                fontWeight: 700,
                marginRight: 18,
              }}
            >
              {condition}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "10px 22px",
                borderRadius: 999,
                background: "#2b3d5c",
                color: "#e2e8f0",
                fontSize: 26,
                fontWeight: 600,
              }}
            >
              {job.categoryLabel}
            </div>
          </div>

          <div
            style={{
              fontSize: 56,
              fontWeight: 800,
              lineHeight: 1.15,
              marginTop: 26,
              maxWidth: 1050,
            }}
          >
            {job.title}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 28,
            color: "#e2e8f0",
          }}
        >
          <div style={{ display: "flex", fontWeight: 700 }}>
            {budget} · {job.paymentModelLabel}
          </div>
          <div style={{ display: "flex", color: "#c9d2e0" }}>{deadline}</div>
        </div>
      </div>
    ),
    size
  );
}
