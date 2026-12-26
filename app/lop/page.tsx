"use client";
import Link from "next/link";
import { useMemo } from "react";
import { diagnose } from "@/lib/diagnose";
import { type Rec, quizState, ruleById, useStore, verdictOf } from "@/lib/store";
import { Badge, M } from "@/components/ui";

export default function Lop() {
  const { recs, reset, saveFailed } = useStore();
  const g = useMemo(() => {
    const rows = recs.map((r) => { const d = diagnose(r.problem, r.lines); return { r, d, v: verdictOf(r, d) }; });
    const rules = new Map<string, Rec[]>();
    rows.forEach(({ r, v }) => { if (v?.kind === "supported") rules.set(v.rule, [...(rules.get(v.rule) ?? []), r]); });
    return {
      rows, rules: [...rules].sort((a, b) => b[1].length - a[1].length),
      clean: rows.filter((x) => x.d.wrongAt < 0 && x.d.unreadAt < 0 && x.r.confirmed).map((x) => x.r),
      slip: rows.filter((x) => x.v?.kind === "slip").map((x) => x.r),
      unclear: rows.filter((x) => x.v?.kind === "unclear").map((x) => x.r),
      waiting: rows.filter((x) => !x.v && (!x.r.confirmed || x.d.wrongAt >= 0)),
      disputes: recs.filter((r) => r.dispute),
      passed: recs.filter((r) => quizState(r) === "passed").length,
      help: recs.filter((r) => quizState(r) === "teacher"),
      sureWrong: rows.filter((x) => x.v?.kind === "supported" && x.r.probe?.sure === 3 && quizState(x.r) !== "passed").map((x) => x.r),
    };
  }, [recs]);
  const Codes = ({ list }: { list: Rec[] }) => <span className="codes">{list.map((r) => <Link key={r.id} href={`/bai/${r.id}`}>{r.id}</Link>)}</span>;
  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Lớp 8A, bình phương một tổng</h1><p>{recs.length} bài, {g.clean.length} em không có dòng sai. Dữ liệu mẫu do nhóm tự viết.</p></div>
        <div className="row"><Link className="btn" href="/moi">Thêm bài làm</Link><Link className="btn ghost" href="/phieu">In phiếu cho cả lớp</Link></div>
      </div>
      {saveFailed && <p className="alert">Trình duyệt hết chỗ lưu. Thay đổi mới sẽ mất khi tải lại trang.</p>}
      {g.waiting.length > 0 && (
        <section className="todo"><h2>Chờ thầy cô</h2>
          <ul>{g.waiting.map(({ r, d }) => <li key={r.id}><Link href={`/bai/${r.id}`}><strong>{r.id}</strong><span>{!r.confirmed ? "Xác nhận dòng máy đọc" : r.probe ? "Nhập đáp án hai câu kiểm chứng" : "Khóa dự đoán và phát phiếu"}</span>{d.wrongAt >= 0 && <M>{r.lines[d.wrongAt]}</M>}</Link></li>)}</ul>
        </section>
      )}
      <section>
        <h2>Lỗi gốc của lớp</h2>
        <div className="table-wrap"><table className="tbl">
          <thead><tr><th>Lỗi gốc</th><th>Số em</th><th>Kết luận</th><th>Dạy lại 10 phút</th></tr></thead>
          <tbody>
            {g.rules.map(([id, list]) => { const r = ruleById(id as never); return <tr key={id}><td><M className="big">{r.formula}</M><small>{r.name}</small><Codes list={list} /></td><td className="num">{list.length}</td><td><Badge v={{ kind: "supported", rule: r.id }} /></td><td>{r.reteach}</td></tr>; })}
            {g.slip.length > 0 && <tr><td><strong>Sơ ý khi tính</strong><Codes list={g.slip} /></td><td className="num">{g.slip.length}</td><td><Badge v={{ kind: "slip" }} /></td><td>Em tự soát lại bài, không cần dạy lại.</td></tr>}
            {g.unclear.length > 0 && <tr><td><strong>Chưa rõ</strong><Codes list={g.unclear} /></td><td className="num">{g.unclear.length}</td><td><Badge v={{ kind: "unclear" }} /></td><td>Mở bài làm. Dòng sai và các giả thuyết còn lại đã được giữ sẵn.</td></tr>}
          </tbody>
        </table></div>
      </section>
      <section className="strip">
        <p><strong>Quiz mới.</strong> {g.passed ? `${g.passed} em đã đạt` : "Chưa có em nào đạt"}{g.help.length > 0 && <>, {g.help.length} em cần kèm trực tiếp: <Codes list={g.help} /></>}.{g.sureWrong.length > 0 && <> Nên ưu tiên em rất chắc chắn vào quy tắc sai: <Codes list={g.sureWrong} /></>}</p>
        {g.disputes.map((r) => <p key={r.id}><Link href={`/bai/${r.id}`}>{r.id}</Link> nghĩ khác: “{r.dispute}”</p>)}
      </section>
      <details className="all"><summary>Tất cả {recs.length} bài</summary>
        <ul className="mini">{g.rows.map(({ r, d, v }) => <li key={r.id}><Link href={`/bai/${r.id}`}><strong>{r.id}</strong><M>{d.wrongAt >= 0 ? r.lines[d.wrongAt] : r.lines[r.lines.length - 1] ?? r.problem}</M>{d.wrongAt < 0 && d.unreadAt < 0 ? <span className="badge" data-v="clean">Không có dòng sai</span> : <Badge v={v} />}</Link></li>)}</ul>
      </details>
      <button className="link" onClick={reset}>Đặt lại dữ liệu mẫu</button>
    </div>
  );
}
