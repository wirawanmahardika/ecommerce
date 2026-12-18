import type { Metadata } from "next";
import localFont from "next/font/local";
import { StoreSettingsProvider } from "@/src/shared/ui/StoreSettingsProvider";
import "./globals.css";

const plusJakartaSans = localFont({
  src: [
    {
      path: "../public/fonts/PlusJakartaSans-VariableFont_wght.ttf",
      style: "normal",
      weight: "200 800",
    },
    {
      path: "../public/fonts/PlusJakartaSans-Italic-VariableFont_wght.ttf",
      style: "italic",
      weight: "200 800",
    },
  ],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TokoSedia - Fashion & E-Commerce",
  description: "Get Your Dream Fashion Style at TokoSedia",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      data-theme="tokosedia"
      className={`h-full antialiased ${plusJakartaSans.variable}`}
    >
      <body className="min-h-full flex flex-col bg-base-100 font-sans text-base-content">
        <StoreSettingsProvider>{children}</StoreSettingsProvider>
      </body>
    </html>
  );
}
