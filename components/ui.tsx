"use client";
import { useEffect, useRef, useState } from "react";
import type { LineCheck, Verdict } from "@/lib/diagnose";
import { type Rule, type RuleId, ruleById } from "@/lib/rules";

/** Hiển thị công thức: chữ nghiêng, số đứng, mũ nâng lên. */
export function M({ children, className = "" }: { children: string; className?: string }) {
  const s = children.replace(/-/g, "−").replace(/\s*([=])\s*/g, " $1 ").trim();
  const out: React.ReactNode[] = [];
  const re = /\^(\d)|(hoặc|hay|thành|vô nghiệm|mọi x đều là nghiệm)|([a-zA-Z])/g;
  let i = 0, m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > i) out.push(s.slice(i, m.index));
    out.push(m[1] ? <sup key={m.index}>{m[1]}</sup> : m[2] ? <span key={m.index} className="word">{m[2]}</span> : <i key={m.index}>{m[3]}</i>);
    i = re.lastIndex;
  }
  out.push(s.slice(i));
  return <span className={`m ${className}`}>{out}</span>;
}

/** Tờ giấy ô ly với bài làm. Dòng cần xem lại được tô bút dạ. */
export function Paper({ code, problem, lines, image, tone = "teacher", children }: {
  code?: string; problem: string; lines: { text: string; status?: LineCheck["status"] | "fixed" }[]; image?: string; tone?: "teacher" | "student"; children?: React.ReactNode;
}) {
  return (
    <figure className="paper" data-tone={tone}>
      {code && <figcaption>{code}</figcaption>}
      <p className="paper-problem"><span className="hand-label">Đề:</span> <M>{problem}</M></p>
      {image
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={image} alt="Ảnh bài làm trên giấy" />
        : <ol className="hand">{lines.map((l, i) => <li key={i} data-s={l.status}><span>{l.text}</span></li>)}</ol>}
      {children}
    </figure>
  );
}

/** Rễ nối từ dòng sai xuống quy tắc gốc. */
export function Root({ rules }: { rules: RuleId[] }) {
  return (
    <div className="root">
      <svg viewBox="0 0 120 64" aria-hidden><path d="M60 0v24M60 18c0 22-26 14-34 42M60 18c0 22 26 14 34 42M60 22v40" /></svg>
      {rules.length ? (
        <div className="root-rules">
          {rules.map((id) => { const r = ruleById(id); return <div key={id}><M className="big">{r.formula}</M><strong>{r.name}</strong><span>{r.belief}</span></div>; })}
        </div>
      ) : <div className="root-rules"><div><strong>Chưa có quy tắc nào khớp</strong><span>Có thể là tính nhầm, hoặc một cách hiểu sai chưa có trong thư viện.</span></div></div>}
    </div>
  );
}

export const verdictLabel = (v: Verdict | null) => (!v ? "Chờ kiểm chứng" : v.kind === "supported" ? "Có cơ sở" : v.kind === "slip" ? "Có thể sơ ý" : "Giáo viên xem");
export function Badge({ v }: { v: Verdict | null }) { return <span className="badge" data-v={v?.kind ?? "none"}>{verdictLabel(v)}</span>; }

/** Ô nhập công thức với hàng ký hiệu hay dùng. */
export function MathInput({ value, onChange, onEnter, label, placeholder, invalid, note, autoFocus }: { value: string; onChange: (s: string) => void; onEnter?: () => void; label: string; placeholder?: string; invalid?: string; note?: string; autoFocus?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [focus, setFocus] = useState(false);
  // Thu hàng phím sau một nhịp, để cú bấm vào nút bên dưới không bị trượt khi bố cục dịch lên.
  const hide = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(hide.current), []);
  const put = (t: string) => {
    const e = ref.current!; const a = e.selectionStart ?? value.length, b = e.selectionEnd ?? a;
    onChange(value.slice(0, a) + t + value.slice(b));
    requestAnimationFrame(() => { e.focus(); e.setSelectionRange(a + t.length, a + t.length); });
  };
  return (
    <div className="mi" onFocus={() => { clearTimeout(hide.current); setFocus(true); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) hide.current = setTimeout(() => setFocus(false), 300); }}>
      <input ref={ref} aria-label={label} placeholder={placeholder} value={value} autoFocus={autoFocus} aria-invalid={!!invalid} autoComplete="off" autoCapitalize="off" spellCheck={false}
        onChange={(e) => onChange(e.target.value.replace(/\^2/g, "²").replace(/\^3/g, "³"))} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); onEnter?.(); } }} />
      {focus && <div className="keys">{["x", "²", "(", ")", "+", "−", "=", " hoặc "].map((k) => <button type="button" key={k} onMouseDown={(e) => e.preventDefault()} onClick={() => put(k)}>{k.trim()}</button>)}</div>}
      {invalid && <p className="field-note">{invalid}</p>}
      {note && <p className="field-note">{note}</p>}
    </div>
  );
}

export function QR({ url }: { url: string }) {
  const [svg, set] = useState("");
  useEffect(() => { import("qrcode").then((q) => q.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#16313a" } })).then(set).catch(() => set("")); }, [url]);
  return <div className="qr" role="img" aria-label="Mã QR mở trang của học sinh" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Bảng nhân 2 × 2 cho (u ± v)², che những ô học sinh cần tự tìm. */
export function MultGrid({ base, rule }: { base: string; rule: RuleId | null }) {
  const m = /^(.+?)\s*([+−-])\s*(.+)$/.exec(base.trim());
  if (!m) return null;
  const u = m[1].trim(), v = (m[2] === "+" ? "" : "−") + m[3].trim();
  const hide: Record<string, number[]> = { S4: [0, 1, 2], S5: [1, 2, 3], S6: [1, 2, 3], S7: [1, 2, 3], S8: [1, 2, 3] };
  const h = hide[rule ?? ""] ?? [1, 2];
  const sq = (s: string) => { const k = /^−?(\d*)(x?)$/.exec(s); return k ? `${k[1] ? Number(k[1]) ** 2 : k[2] ? "" : 1}${k[2] ? "x²" : ""}` : `(${s})²`; };
  const cell = [sq(u), "", "", sq(v)];
  return (
    <table className="grid2" aria-label={`Bảng nhân của (${base}) với chính nó`}>
      <tbody>
        <tr><td /><th scope="col"><M>{u}</M></th><th scope="col"><M>{v}</M></th></tr>
        {[u, v].map((a, r) => <tr key={r}><th scope="row"><M>{a}</M></th>{[0, 1].map((c) => { const i = r * 2 + c; return <td key={c} data-hide={h.includes(i) || undefined}>{h.includes(i) ? "?" : <M>{cell[i]}</M>}</td>; })}</tr>)}
      </tbody>
    </table>
  );
}
export type { Rule };
export const time = (iso: string) => new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", second: "2-digit", day: "2-digit", month: "2-digit" });
