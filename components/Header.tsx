"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export type Status = { text: string | null; vision: string | null };
let cache: Promise<Status> | null = null;
export function useStatus(): Status | null {
  const [s, set] = useState<Status | null>(null);
  useEffect(() => { cache ??= fetch("/api/status").then((r) => r.json()).catch(() => ({ text: null, vision: null })); cache.then(set); }, []);
  return s;
}
export const providerName = (p: string | null | undefined) => (p === "vnpt" ? "VNPT AI" : p === "openrouter" ? "OpenRouter" : "Gợi ý có sẵn");

export function Mark() {
  return <svg className="mark" viewBox="0 0 32 32" aria-hidden><path d="M4 8h24M16 8v8M16 14c0 6-5 6-8 12M16 14c0 6 5 6 8 12M16 16v11" /></svg>;
}
export function Header() {
  const path = usePathname(), s = useStatus();
  const on = (p: string) => (path.startsWith(p) ? "page" : undefined);
  return (
    <header className="top no-print">
      <Link href="/" className="logo"><Mark />ROOTING</Link>
      <nav aria-label="Chính">
        <Link href="/lop" aria-current={on("/lop") ?? on("/bai") ?? on("/moi") ?? on("/quiz") ?? on("/phieu")}>Giáo viên</Link>
        <Link href="/em" aria-current={on("/em")}>Học sinh</Link>
        <Link href="/bo-kiem-chung" aria-current={on("/bo-kiem-chung")}>Bộ kiểm chứng</Link>
      </nav>
      <span className="provider" title="Dịch vụ đang diễn đạt gợi ý và đọc ảnh">{s ? (s.text ? `Đang dùng ${providerName(s.text)}` : "Chưa nối model AI") : ""}</span>
    </header>
  );
}
