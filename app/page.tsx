"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { MathError, parseLine } from "@/lib/algebra";
import { diagnose } from "@/lib/diagnose";
import { Root } from "@/components/ui";

const PROBLEM = "(x + 3)² = x² + 4x + 13";
const START = ["x² + 9 = x² + 4x + 13", "9 = 4x + 13", "x = −1"];
const TRY: [string, string[]][] = [
  ["Quên tích giữa", START],
  ["Quên nhân đôi", ["x² + 3x + 9 = x² + 4x + 13", "−x = 4", "x = −4"]],
  ["Chuyển vế không đổi dấu", ["x² + 6x + 9 = x² + 4x + 13", "2x = 22", "x = 11"]],
  ["Làm đúng", ["x² + 6x + 9 = x² + 4x + 13", "2x = 4", "x = 2"]],
];
export default function Home() {
  const [lines, setLines] = useState(START);
  const d = useMemo(() => { try { parseLine(PROBLEM); return diagnose(PROBLEM, lines.filter((l) => l.trim())); } catch (e) { if (e instanceof MathError) return null; throw e; } }, [lines]);
  let k = -1;
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>Tìm gốc của lỗi sai, rồi để học sinh tự nhổ</h1>
          <p className="lead">Thầy cô chụp bài làm trên giấy. ROOTING tìm dòng sai đầu tiên, đoán trước em sẽ sai thế nào ở câu mới, rồi cho em làm để biết đoán có đúng không.</p>
          <div className="row"><Link className="btn" href="/lop">Mở lớp 8A</Link><Link className="btn ghost" href="/em?id=HS-07">Xem trang của học sinh</Link></div>
          <p className="fine">Lớp 8A là dữ liệu mẫu do nhóm tự viết, không có học sinh thật.</p>
        </div>
        <div className="hero-paper">
          <figure className="paper live">
            <p className="paper-problem"><span className="hand-label">Đề:</span> <span className="hand-inline">{PROBLEM}</span></p>
            <ol className="hand">
              {lines.map((l, i) => { if (l.trim()) k++; const s = l.trim() ? d?.checks[k]?.status : undefined; return (
                <li key={i} data-s={s}><input aria-label={`Dòng ${i + 1}`} value={l} spellCheck={false} onChange={(e) => setLines(lines.map((x, j) => (j === i ? e.target.value.replace(/\^2/g, "²") : x)))} /></li>
              ); })}
            </ol>
          </figure>
          <div className="live-out" aria-live="polite">
            {!d ? null : d.unreadAt >= 0 ? <p className="ok-note muted">{d.checks[d.unreadAt].note}. Viết nốt dòng này để chấm tiếp.</p>
              : d.wrongAt >= 0 ? <Root rules={d.hypotheses} /> : <p className="ok-note">{d.finished ? "Mọi dòng đều tương đương với đề. Bài làm đúng." : "Các dòng đến đây đều đúng."}</p>}
          </div>
          <div className="try"><span>Sửa thẳng trên giấy, hoặc thử:</span>{TRY.map(([n, l]) => <button key={n} onClick={() => setLines(l)}>{n}</button>)}</div>
        </div>
      </section>
      <section className="loops">
        <h2>Hai vòng lặp nối với nhau qua học sinh</h2>
        <div className="loop-row">
          <div data-c="teal"><h3>Tự sửa cùng AI</h3><p>Mỗi lượt là một câu hỏi gợi mở. Bộ đại số kiểm tra từng tin nhắn của AI trước khi em đọc được.</p><p className="stop">Dừng khi sửa đúng, hoặc sau 3 gợi ý.</p></div>
          <div data-c="blue"><h3>Học sinh</h3><p>Làm trên giấy như mọi ngày, quét mã QR khi cần sửa bài. Không cần tài khoản.</p></div>
          <div data-c="amber"><h3>Quiz và kiểm tra</h3><p>Đề mới, làm khi không có AI. Thầy cô nhập kết quả, máy chấm ngay.</p><p className="stop">Dừng khi đúng 2 câu liên tiếp. Sau 3 vòng thì thầy cô kèm trực tiếp.</p></div>
        </div>
      </section>
    </>
  );
}
