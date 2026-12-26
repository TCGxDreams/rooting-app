"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { judge } from "@/lib/diagnose";
import { nextRound, quizState, useStore } from "@/lib/store";
import { M, MathInput } from "@/components/ui";
export default function Page() { return <Suspense><Quiz /></Suspense>; }
function Quiz() {
  const id = useSearchParams().get("id") ?? "", s = useStore(), r = s.get(id);
  const [a, setA] = useState(["", ""]);
  const n = r?.rounds.length ?? 0;
  useEffect(() => { if (s.ready && r && !r.rounds.length) s.update(id, (x) => (x.rounds.length ? x : { ...x, rounds: [nextRound(x)] })); }, [s, r, id]);
  useEffect(() => setA(["", ""]), [n]);
  if (!r) return <div className="page narrow"><h1>{s.ready ? "Chưa chọn bài" : "Đang mở quiz"}</h1><p><Link href="/lop">Về lớp 8A</Link></p></div>;
  const st = quizState(r), cur = r.rounds[n - 1];
  const notes = a.map((t, i) => { if (!t.trim() || !cur) return ""; const j = judge(cur.qs[i].text, t, []); return j.kind === "unread" ? j.note : ""; });
  const check = () => s.update(id, (x) => ({ ...x, rounds: x.rounds.map((y, i) => (i === n - 1 ? { ...y, answers: a, ok: a.map((t, k) => judge(y.qs[k].text, t, []).kind === "correct") } : y)) }));
  return (
    <div className="page narrow">
      <p className="crumb"><Link href={`/bai/${id}`}>Bài {id}</Link></p>
      <h1>Quiz của {id}</h1>
      <p>Em làm trên giấy, không có AI. Thầy cô nhập đáp án em viết để máy chấm.</p>
      <ol className="rounds" aria-label="Ba vòng quiz">{[1, 2, 3].map((k) => { const y = r.rounds[k - 1]; return <li key={k} data-s={y?.ok ? (y.ok.every(Boolean) ? "ok" : "no") : k === n ? "now" : ""}>Vòng {k}<span>{y?.ok ? `${y.ok.filter(Boolean).length}/2 câu đúng` : k === n ? "Đang làm" : ""}</span></li>; })}</ol>
      {cur && <div className="qs">{cur.qs.map((x, i) => (
        <div key={x.text} className="q"><p className="q-text">{x.verb} <M className="big">{x.text}</M></p>
          {cur.ok ? <p className="ans" data-k={cur.ok[i] ? "correct" : "other"}><M>{cur.answers![i]}</M> <span>{cur.ok[i] ? "Đúng" : "Chưa đúng"}</span></p>
            : <MathInput label={`Đáp án câu ${i + 1}`} placeholder="Đáp án em viết" value={a[i]} onChange={(t) => setA(a.map((y, j) => (j === i ? t : y)))} invalid={notes[i]} />}
        </div>))}</div>}
      {cur && !cur.ok && <div className="row"><button className="btn" disabled={a.some((t) => !t.trim()) || notes.some(Boolean)} onClick={check}>Chấm vòng {n}</button><button className="btn ghost" onClick={() => window.print()}>In đề</button></div>}
      {st === "passed" && <div className="done"><strong>{id} đã đạt.</strong><p>Đúng hai câu mới liên tiếp, không có AI hỗ trợ.</p><Link className="btn" href="/lop">Về lớp 8A</Link></div>}
      {st === "doing" && cur?.ok && <button className="btn" onClick={() => s.update(id, (x) => ({ ...x, rounds: [...x.rounds, nextRound(x)] }))}>Tạo đề mới cho vòng {n + 1}</button>}
      {st === "teacher" && <div className="done warn"><strong>Thầy cô kèm em trực tiếp.</strong><p>Ba vòng chưa đạt nghĩa là luyện thêm cùng kiểu khó có ích. Bài làm và nhật ký tự sửa đã sẵn trong hồ sơ của em.</p><Link className="btn" href={`/bai/${id}`}>Mở bài của em</Link></div>}
    </div>
  );
}
