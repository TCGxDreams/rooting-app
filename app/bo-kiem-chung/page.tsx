"use client";
import { useMemo, useState } from "react";
import { MathError } from "@/lib/algebra";
import { RULES, buildQuestion, familyOf, ruleById, squareGrid } from "@/lib/rules";
import { M, MathInput } from "@/components/ui";
const FAM = { square: "Hằng đẳng thức bình phương", linear: "Phương trình bậc nhất", roots: "Mất nghiệm" } as const;
export default function Engine() {
  const grid = useMemo(squareGrid, []), n = grid.filter((g) => g.ok).length;
  const [t, setT] = useState("(3x − 4)²");
  const res = useMemo(() => {
    if (!t.trim()) return null;
    try { const f = familyOf(t), q = buildQuestion("", t, f); return { q, f }; } catch (e) { if (e instanceof MathError) return { err: e.message }; throw e; }
  }, [t]);
  return (
    <div className="page">
      <h1>Bộ kiểm chứng</h1>
      <p className="lead">Đây là phần do nhóm viết và chạy không cần model AI. Mọi kết luận đúng hay sai đều được tính bằng số hữu tỉ chính xác, không đoán.</p>
      <section className="split even">
        <div><h2>Thử một câu hỏi</h2><p>Gõ một câu để xem từng quy tắc sai sẽ cho đáp án nào.</p>
          <MathInput label="Câu hỏi" value={t} onChange={setT} invalid={res && "err" in res ? res.err : undefined} />
          {res && "q" in res && (res.q ? <table className="tbl small"><tbody><tr><th scope="row">Đáp án đúng</th><td><M>{res.q.correct}</M></td></tr>{Object.entries(res.q.predictions).map(([id, a]) => <tr key={id}><td>{ruleById(id as never).name}</td><td><M>{a!}</M></td></tr>)}</tbody></table>
            : <p className="alert">Câu này bị loại: có ít nhất hai cách hiểu cho cùng một đáp án, nên không biết em đang nghĩ gì.</p>)}
        </div>
        <div><h2>{n} trên {grid.length} câu dùng được</h2><p>Trong các câu <M>(kx ± b)²</M> với k từ 1 đến 3, b từ 1 đến 9, chỉ những câu được tô mới tách được cả 8 quy tắc. Bấm vào một câu để xem lý do.</p>
          <div className="dots">{grid.map((g) => <button key={g.text} data-ok={g.ok || undefined} aria-label={`${g.text}: ${g.ok ? "dùng được" : "bị loại"}`} onClick={() => setT(g.text)}><M>{g.text}</M></button>)}</div></div>
      </section>
      <section><h2>{RULES.length} quy tắc sai</h2><p>Nhóm tự viết từ tài liệu nghiên cứu, cần giáo viên rà soát trước khi thí điểm.</p>
        <div className="table-wrap"><table className="tbl"><thead><tr><th>Quy tắc sai</th><th>Em có thể đang nghĩ</th><th>Dạy lại 10 phút</th></tr></thead>
          {(Object.keys(FAM) as (keyof typeof FAM)[]).map((f) => <tbody key={f}><tr className="fam"><th colSpan={3} scope="rowgroup">{FAM[f]}</th></tr>{RULES.filter((r) => r.family === f).map((r) => <tr key={r.id}><td><M className="big">{r.formula}</M><small>{r.name}</small></td><td>{r.belief}</td><td>{r.reteach}</td></tr>)}</tbody>)}</table></div>
      </section>
    </div>
  );
}
