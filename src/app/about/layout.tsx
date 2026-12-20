import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Advers is a Nigerian advertising platform that lets brands book billboards, radio, TV, press, podcasts and creators in Lagos, Abuja, Port Harcourt and beyond, with escrow payments and proof of display.",
  alternates: { canonical: "/about" },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
