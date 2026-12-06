import type { Metadata, Viewport } from "next";
import { Hind_Siliguri, Playfair_Display } from "next/font/google";
import "./globals.css";

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.rukucakeberry.com"),
  title: "RukuCakeBerry — প্রতিটি কামড়ে মিষ্টি ভালোবাসা | www.rukucakeberry.com",
  description:
    "RukuCakeBerry (www.rukucakeberry.com) by Rokeya Begum: Winter cakes, fresh pastry, hot singara & somocha, and homemade food processing items. Cash on Delivery across Web, PWA, Mobile App, and Facebook Page.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/cakeberry-logo.jpg?v=2",
    apple: "/cakeberry-logo.jpg?v=2",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "RukuCakeBerry",
  },
};

export const viewport: Viewport = {
  themeColor: "#9f1239",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn" className={`${hindSiliguri.variable} ${playfair.variable}`}>
      <body className="min-h-screen antialiased font-sans bg-[#fffbf5] text-[#2d1810]">
        {children}
      </body>
    </html>
  );
}
