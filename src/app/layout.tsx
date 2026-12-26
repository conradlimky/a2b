import type { Metadata, Viewport } from "next";
import { SUN_BOOT_SCRIPT } from "@/design/sun-theme";
import { DevNotes } from "@/dev/DevNotes";
import { serverT } from "@/i18n";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "A2B trip planner", template: "%s · A2B" },
  description: serverT("app.description"),
  applicationName: "A2B",
  appleWebApp: { capable: true, title: "A2B", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }], apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1230" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // the boot script sets data-theme and the sun's colours before first paint
    <html lang="en" suppressHydrationWarning className="h-full antialiased">
      <head>
        <script dangerouslySetInnerHTML={{ __html: SUN_BOOT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-bg text-ink">
        <Providers>{children}</Providers>
        <DevNotes />
      </body>
    </html>
  );
}
