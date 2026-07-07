import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Book an Appointment — NearUNow",
  description: "Book a last-minute hair, nail or beauty appointment with a local business near you.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
