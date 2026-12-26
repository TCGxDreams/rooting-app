import type { Metadata, Viewport } from "next";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/stix-two-text/400.css";
import "@fontsource/stix-two-text/400-italic.css";
import "@fontsource/patrick-hand/400.css";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { Header } from "@/components/Header";

export const metadata: Metadata = {
  title: { default: "ROOTING: tìm gốc của lỗi sai Toán", template: "%s | ROOTING" },
  description: "Tìm dòng sai đầu tiên trong bài đại số viết tay, kiểm chứng bằng hai câu hỏi mới, rồi để học sinh tự sửa.",
};
export const viewport: Viewport = { themeColor: "#0f6b6b", width: "device-width", initialScale: 1 };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <StoreProvider><Header /><main>{children}</main></StoreProvider>
      </body>
    </html>
  );
}
