import type { Metadata } from "next";
import { Gabarito } from "next/font/google";
import "./globals.css";

const gabarito = Gabarito({ subsets: ["latin"] });

const title = "Marshall 2027";
const description = "A calendar starring Marshall the cat. He lives on the page, too.";

export const metadata: Metadata = {
  metadataBase: new URL("https://marshall.akhileshdalvi.com"),
  title,
  description,
  // What people see when you send them the link.
  openGraph: { title, description, siteName: "Marshall", type: "website", url: "/" },
  twitter: { card: "summary_large_image" },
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
