import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "Advers | Nigeria's Multi-Channel Advertising Platform",
  description:
    "Advers connects advertisers to billboards, radio, TV, press, podcasts, creators and community promoters across Nigeria from one platform.",
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png" },
      { url: "/logo.png", type: "image/png" },
    ],
    shortcut: "/icon.png",
    apple: "/icon.png",
  },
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
        {children}
      </body>
    </html>
  );
}
