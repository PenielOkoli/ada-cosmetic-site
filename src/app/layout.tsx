import type { Metadata } from "next";
import "./globals.css";

// Request-specific CSP nonces require dynamic HTML, not a static cached page.
export const dynamic = "force-dynamic";

const title = "GARDIN Body Care | Body Butters & Body Oil";
const description = "Shop cocoa and pure shea butters, Baked Vanilla and Honey Milk body butters, and Rejuvenating Vanilla Body Oil.";
const preview = {
  url: "https://gardinbodycare.com/images/gardin-body-care-share.jpg",
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: "GARDIN Body Care wordmark beside two smiling campaign models",
};

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    type: "website",
    siteName: "GARDIN Body Care",
    url: "https://gardinbodycare.com/",
    title,
    description,
    images: [preview],
  },
  twitter: { card: "summary_large_image", title, description, images: [preview] },
  icons: {
    icon: "/icon.svg?v=gc-leaf-pink-ffa2b9",
    shortcut: "/icon.svg?v=gc-leaf-pink-ffa2b9",
    apple: "/icon.svg?v=gc-leaf-pink-ffa2b9",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- This App Router root layout loads fonts globally, not on a single page. */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&family=Playfair+Display:ital,wght@0,500;0,600;1,500;1,600&family=Parisienne&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
