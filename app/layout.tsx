import type { Metadata } from "next";
import { Gabarito } from "next/font/google";
import "./globals.css";

const gabarito = Gabarito({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Marshall 2027",
  description: "A 2027 calendar starring Marshall the cat.",
  // Family pictures: keep the site out of search results.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // page.tsx restores the saved layout onto this element before hydration.
    <html lang="en" className={gabarito.className} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
