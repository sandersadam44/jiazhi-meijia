import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PandaJOJO热门商圈选址",
  description: "给 Panda JOJO 招商顾问谈楼上店，也可转发给意向加盟商。只展示高德实测、顾问实录和财务公式。",
  applicationName: "PandaJOJO热门商圈选址",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f3ebe4",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
