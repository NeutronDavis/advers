import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Talk to the Advers team about billboard, radio, TV, press and creator campaigns in Nigeria. Offices in Port Harcourt and Abuja. Call +234 707 612 8264.",
  alternates: { canonical: "/contact" },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
