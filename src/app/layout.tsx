import type { Metadata } from "next";
import "./style.css";

export const metadata: Metadata = { icons: { icon: "/icon.svg" } };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk">
      <body>{children}</body>
    </html>
  );
}
