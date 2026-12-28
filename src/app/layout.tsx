import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

const SITE_URL = "https://advers.com.ng";
const GA_MEASUREMENT_ID = "G-9NHE3DCP81";
const DESCRIPTION =
  "Advers connects advertisers to billboards, radio, TV, press, podcasts, creators and community promoters across Nigeria from one platform.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Advers | Nigeria's Multi-Channel Advertising Platform",
    template: "%s | Advers",
  },
  description: DESCRIPTION,
  applicationName: "Advers",
  openGraph: {
    type: "website",
    locale: "en_NG",
    siteName: "Advers",
    title: "Advers | Nigeria's Multi-Channel Advertising Platform",
    description: DESCRIPTION,
    images: [
      {
        url: "/logo.png",
        width: 500,
        height: 500,
        alt: "Advers logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@ADVERS_ad",
    title: "Advers | Nigeria's Multi-Channel Advertising Platform",
    description: DESCRIPTION,
    images: ["/logo.png"],
  },
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png" },
      { url: "/logo.png", type: "image/png" },
    ],
    shortcut: "/icon.png",
    apple: "/icon.png",
  },
};

const ORGANIZATION_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Advers",
  url: SITE_URL,
  logo: `${SITE_URL}/logo.png`,
  description: DESCRIPTION,
  email: "support@advers.com.ng",
  telephone: "+234 707 612 8264",
  areaServed: { "@type": "Country", name: "Nigeria" },
  address: [
    {
      "@type": "PostalAddress",
      addressLocality: "Woji, Port Harcourt",
      addressRegion: "Rivers",
      addressCountry: "NG",
    },
    {
      "@type": "PostalAddress",
      addressLocality: "Central Business District, Abuja",
      addressRegion: "FCT",
      addressCountry: "NG",
    },
  ],
  sameAs: ["https://x.com/ADVERS_ad", "https://youtube.com/@advers_ad"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="light" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="antialiased min-h-screen flex flex-col bg-[var(--surface-page)] text-[var(--text-primary)] selection:bg-primary/20 selection:text-primary transition-colors duration-300"
      >
        <Script
          id="advers-theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  var saved = localStorage.getItem('advers-theme');
                  if (!saved) {
                    var match = document.cookie.match(/(?:^|; )advers-theme=(light|dark|system)/);
                    saved = match ? match[1] : 'light';
                  }
                  if (saved !== 'dark' && saved !== 'light' && saved !== 'system') {
                    saved = 'light';
                  }
                  var dark = saved === 'dark' || (saved === 'system' &&
                    window.matchMedia('(prefers-color-scheme: dark)').matches);
                  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
                  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
                } catch (e) {}
              })();
            `,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(ORGANIZATION_JSON_LD).replace(/</g, "\\u003c"),
          }}
        />
        {children}
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}');
          `}
        </Script>
      </body>
    </html>
  );
}
