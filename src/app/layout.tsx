import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KigNet · Kigurumi 影像与交流社区",
  description: "清爽、精致、低争议的 Kigurumi 垂直交流与美照分享论坛",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-[#F5F7FA] text-[#18181B]">
        {children}
      </body>
    </html>
  );
}
