"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { diagnose } from "@/lib/diagnose";
import { familyOf, makePair } from "@/lib/rules";
import { SURE, lockProbe, packLink, useStore } from "@/lib/store";
import { bracket, template } from "@/lib/tutor";
import { M, MultGrid, QR } from "@/components/ui";
export default function Page() { return <Suspense><Phieu /></Suspense>; }
function Phieu() {
  const id = useSearchParams().get("id"), s = useStore();
  const [kind, setKind] = useState<"kiem" | "goi">("kiem"), [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const rows = useMemo(() => s.recs.filter((r) => !id || r.id === id).map((r) => { const d = diagnose(r.problem, r.lines); return { r, d, qs: r.probe?.qs ?? (d.wrongAt >= 0 ? null : makePair(null, r.id + "nc", [r.problem], familyOf(r.problem))) }; }), [s.recs, id]);
  const missing = rows.filter((x) => !x.qs && x.r.confirmed), hint = rows.filter((x) => x.d.wrongAt >= 0);
  const lockAll = () => { const at = new Date().toISOString(); missing.forEach(({ r }) => s.update(r.id, (x) => ({ ...x, probe: lockProbe(x, at) }))); };
  return (
    <div className="page">
      <div className="no-print">
        <p className="crumb"><Link href="/lop">Lớp 8A</Link></p>
        <div className="page-head"><div><h1>Phiếu in {id ? `của ${id}` : "cho cả lớp"}</h1><p>Cả lớp đều nhận hai câu. Em không có dòng sai nhận câu luyện thêm, nên nhìn phiếu không biết ai mắc lỗi.</p></div><button className="btn" onClick={() => window.print()}>In phiếu</button></div>
        <div className="tabs" role="tablist"><button role="tab" aria-selected={kind === "kiem"} onClick={() => setKind("kiem")}>Phiếu kiểm chứng</button><button role="tab" aria-selected={kind === "goi"} onClick={() => setKind("goi")}>Phiếu gợi ý giấy</button></div>
        {kind === "kiem" && missing.length > 0 && <p className="alert">{missing.length} em chưa có dự đoán được khóa. <button className="link" onClick={lockAll}>Khóa dự đoán để in</button></p>}
        {rows.some((x) => !x.r.confirmed) && <p className="fine">Bài chưa được xác nhận sẽ không có trong phiếu: {rows.filter((x) => !x.r.confirmed).map((x) => x.r.id).join(", ")}.</p>}
      </div>
      <div className="slips">
        {kind === "kiem" ? rows.filter((x) => x.qs && x.r.confirmed).map(({ r, qs }) => (
          <article key={r.id} className="slip"><header><strong>{r.id}</strong><span>5 phút, làm trên giấy</span></header>
            {qs!.map((q, i) => <p key={i}>{i + 1}. {q.verb} <M className="big">{q.text}</M><i className="blank" /></p>)}
            <footer><span>Em chắc chắn đến đâu? {SURE.slice(1).map((x) => <b key={x}>{x}</b>)}</span></footer></article>
        )) : hint.filter((x) => x.r.confirmed).map(({ r, d }) => { const c = { problem: r.problem, lastGood: d.wrongAt ? r.lines[d.wrongAt - 1] : r.problem, wrongLine: r.lines[d.wrongAt], rule: d.hypotheses[0] ?? null }, b = bracket(c.lastGood); return (
          <article key={r.id} className="slip"><header><strong>{r.id}</strong><span>Đọc từng gợi ý, che phần dưới lại</span></header>
            <p>Dòng cần xem lại: <mark><M>{c.wrongLine}</M></mark></p>
            {[1, 2, 3].map((t) => <p key={t}>{t}. {template(c, t)}{t === 2 && b && c.rule?.startsWith("S") && <MultGrid base={b} rule={c.rule} />}</p>)}
            <p>Em viết lại dòng này:<i className="blank" /></p>{origin && <footer><span>Có điện thoại thì quét mã để tự sửa cùng AI.</span><QR url={`${origin}/em?c=${packLink(r)}`} /></footer>}</article>); })}
      </div>
    </div>
  );
}
