import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Advertising Channels in Nigeria",
  description:
    "Compare and book advertising channels across Nigeria: digital and static billboards, FM radio, TV, newspapers, podcasts, influencers and community AdBoosters.",
  alternates: { canonical: "/visibility-journey" },
};

export default function VisibilityJourneyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
