"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { type Verdict, diagnose, judge } from "@/lib/diagnose";
import { type Rec, SURE, lockProbe, lockText, packLink, quizState, ruleById, useStore, verdictOf } from "@/lib/store";
import { sha256 } from "@/lib/sha256";
import { Badge, M, MathInput, Paper, QR, Root, time, verdictLabel } from "@/components/ui";
import { providerName } from "@/components/Header";

export default function Bai() {
  const { id } = useParams<{ id: string }>();
  const s = useStore(), r = s.get(id);
  if (!r) return <div className="page"><h1>{s.ready ? `Không có bài ${id}` : "Đang mở bài"}</h1>{s.ready && <p><Link href="/lop">Về lớp 8A</Link></p>}</div>;
  return <Detail key={r.id} r={r} />;
}

function Detail({ r }: { r: Rec }) {
  const { update } = useStore();
  const d = useMemo(() => diagnose(r.problem, r.lines), [r.problem, r.lines]);
  const v = verdictOf(r, d), set = (f: (x: Rec) => Rec) => update(r.id, f);
  const [editing, setEditing] = useState(!r.confirmed && r.source !== "mau");
  const clean = d.wrongAt < 0 && d.unreadAt < 0;
  return (
    <div className="page">
      <p className="crumb"><Link href="/lop">Lớp 8A</Link></p>
      <div className="split">
        <aside><Paper code={r.id} problem={r.problem} image={r.image} lines={d.checks} />
          {r.image && <ol className="read-lines">{d.checks.map((l, i) => <li key={i} data-s={l.status}><M>{l.text}</M></li>)}</ol>}
          {r.source === "mau" && <p className="fine">Bài mẫu do nhóm tự viết, hiển thị bằng phông chữ viết tay.</p>}
        </aside>
        <div className="steps">
          <Step n={1} title="Đọc bài" done={r.confirmed}>
            {editing ? <Editor r={r} onDone={(p, l) => { set((x) => ({ ...x, problem: p, lines: l, confirmed: true, probe: undefined, override: undefined, proposal: undefined, rounds: [], fix: { chat: [], tier: 0, good: [], done: false } })); setEditing(false); }} /> : <>
              <p>{r.confirmed ? "Thầy cô đã xác nhận các dòng máy đọc." : "So các dòng máy đọc với bài trên giấy trước khi chẩn đoán."}</p>
              <div className="row">{!r.confirmed && <button className="btn" onClick={() => set((x) => ({ ...x, confirmed: true }))}>Đúng như em viết</button>}<button className="btn ghost" onClick={() => setEditing(true)}>Sửa dòng đọc sai</button></div>
            </>}
          </Step>
          {r.confirmed && !editing && (d.unreadAt >= 0
            ? <Step n={2} title="Có dòng chưa đọc được"><p><M>{r.lines[d.unreadAt]}</M></p><p>{d.checks[d.unreadAt].note}. Sửa dòng này ở bước 1 để chấm tiếp.</p></Step>
            : clean ? <Step n={2} title="Không có dòng sai" done><p>{d.finished ? "Mọi dòng đều tương đương với đề và em đã ra kết quả cuối." : "Các dòng đều đúng nhưng bài chưa ra kết quả cuối."} Em này nhận câu nâng cao khi cả lớp làm phiếu, nên không ai bị chú ý.</p></Step>
            : <>
              <Step n={2} title={`Dòng sai đầu tiên: dòng ${d.wrongAt + 1}`} done>
                <p className="compare"><span>Dòng đúng gần nhất</span><M>{d.wrongAt ? r.lines[d.wrongAt - 1] : r.problem}</M><span>Em viết</span><mark><M>{r.lines[d.wrongAt]}</M></mark></p>
                <Root rules={d.hypotheses} />
                {!d.hypotheses.length && <Propose r={r} set={set} />}
              </Step>
              <ProbeStep r={r} set={set} d={d} />
              {v && <VerdictStep r={r} set={set} v={v} hyp={d.hypotheses} />}
            </>)}
        </div>
      </div>
    </div>
  );
}
type SetRec = (f: (x: Rec) => Rec) => void;

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return <section className="step" data-done={done || undefined}><h2><span className="n">{n}</span>{title}</h2><div>{children}</div></section>;
}
function Editor({ r, onDone }: { r: Rec; onDone: (p: string, l: string[]) => void }) {
  const [p, setP] = useState(r.problem), [l, setL] = useState([...r.lines, ""]);
  const lines = l.map((x) => x.trim()).filter(Boolean);
  const err = useMemo(() => { try { const d = diagnose(p, lines); return d.unreadAt >= 0 ? `Dòng ${d.unreadAt + 1}: ${d.checks[d.unreadAt].note}` : ""; } catch (e) { return `Đề: ${(e as Error).message}`; } }, [p, lines]);
  return (
    <div className="editor">
      <label>Đề<MathInput label="Đề" value={p} onChange={setP} /></label>
      {l.map((x, i) => <label key={i}>Dòng {i + 1}<MathInput label={`Dòng ${i + 1}`} value={x} onChange={(t) => { const c = l.map((y, j) => (j === i ? t : y)); if (i === l.length - 1 && t && c.length < 14) c.push(""); setL(c); }} /></label>)}
      {err && <p className="field-note">{err}</p>}
      <button className="btn" disabled={!lines.length || err.startsWith("Đề")} onClick={() => onDone(p.trim(), lines)}>Xác nhận các dòng này</button>
    </div>
  );
}
function Propose({ r, set }: { r: Rec; set: SetRec }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const ask = async () => {
    setBusy(true); setErr("");
    try {
      const res = await fetch("/api/rule", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ problem: r.problem, lines: r.lines }) });
      const j = await res.json(); if (!res.ok) throw new Error(j.error);
      set((x) => ({ ...x, proposal: j }));
    } catch (e) { setErr((e as Error).message || "Mất kết nối. Thử lại."); }
    setBusy(false);
  };
  const p = r.proposal;
  if (p) return <div className="propose"><strong>{p.name}</strong><p>{p.belief}</p><p>Nên hỏi em: {p.check}</p><p className="fine">{providerName(p.source)} đề xuất. {p.approved ? "Thầy cô đã duyệt." : "Chưa được dùng cho đến khi thầy cô duyệt."}</p>{!p.approved && <button className="btn ghost" onClick={() => set((x) => ({ ...x, proposal: { ...p, approved: true } }))}>Duyệt nhận xét này</button>}</div>;
  return <div><button className="btn ghost" disabled={busy} onClick={ask}>{busy ? "Đang hỏi model" : "Nhờ AI đề xuất nguyên nhân"}</button>{err && <p className="field-note">{err}</p>}</div>;
}

function ProbeStep({ r, set, d }: { r: Rec; set: SetRec; d: ReturnType<typeof diagnose> }) {
  const p = r.probe, hyp = d.hypotheses, main = hyp[0];
  const [a, setA] = useState(["", ""]), [sure, setSure] = useState(0);
  if (!p) return (
    <Step n={3} title="Kiểm chứng"><p>Máy chọn hai câu mới và ghi lại trước đáp án mà em sẽ viết nếu đang dùng quy tắc sai. Dự đoán được khóa trước khi em nhận phiếu.</p>
      <button className="btn" onClick={() => set((x) => ({ ...x, probe: lockProbe(x, new Date().toISOString()) }))}>Khóa dự đoán</button></Step>
  );
  const intact = sha256(lockText(r, p.qs, hyp, p.lockedAt)) === p.hash;
  const res = p.answers?.map((t, i) => judge(p.qs[i].text, t, hyp));
  const draft = a.map((t, i) => (t.trim() ? judge(p.qs[i].text, t, hyp) : null));
  const bad = draft.map((x) => (x?.kind === "unread" ? x.note : ""));
  const fill = (k: "rule" | "good" | "mix") => setA(p.qs.map((x, i) => (k === "good" || (k === "mix" && i) || !main ? x.correct : x.predictions[main]!)));
  return (
    <Step n={3} title="Kiểm chứng" done={!!p.answers}>
      <div className="sealed" data-open={!!p.answers || undefined}>
        <div className="seal"><strong>Dự đoán đã khóa</strong><span>{time(p.lockedAt)}</span><code title={p.hash}>{p.hash.slice(0, 12)}</code></div>
        <div className="qs">{p.qs.map((x, i) => (
          <div key={x.text} className="q">
            <p className="q-text">{x.verb} <M className="big">{x.text}</M></p>
            <dl><dt>Đáp án đúng</dt><dd><M>{x.correct}</M></dd>
              {hyp.map((h) => <div key={h} className="pred"><dt>{hyp.length > 1 ? `Nếu là “${ruleById(h).name}”` : "Nếu em dùng quy tắc sai"}</dt><dd><M>{x.predictions[h] ?? "không áp dụng"}</M></dd></div>)}
              {res && <div className="ans" data-k={res[i].kind}><dt>Em viết</dt><dd><M>{p.answers![i]}</M> <span>{res[i].kind === "correct" ? "Đúng" : res[i].kind === "match" ? "Khớp dự đoán" : "Khác cả hai"}</span></dd></div>}</dl>
            {!res && <MathInput label={`Đáp án câu ${i + 1} của em`} placeholder="Đáp án em viết trên phiếu" value={a[i]} onChange={(t) => setA(a.map((y, j) => (j === i ? t : y)))} invalid={bad[i]} />}
          </div>
        ))}</div>
      </div>
      {!res ? <>
        <fieldset className="sure"><legend>Em ghi mức chắc chắn</legend>{[1, 2, 3].map((n) => <label key={n}><input type="radio" name="sure" checked={sure === n} onChange={() => setSure(n)} />{SURE[n]}</label>)}</fieldset>
        <div className="row"><button className="btn" disabled={a.some((x) => !x.trim()) || bad.some(Boolean)} onClick={() => set((x) => ({ ...x, probe: { ...p, answers: a.map((t) => t.trim()), sure: sure || undefined } }))}>So với dự đoán</button><Link className="btn ghost" href={`/phieu?id=${r.id}`}>In phiếu của em</Link></div>
        <p className="try"><span>Điền thử:</span>{main && <button onClick={() => fill("rule")}>Em lặp lại lỗi</button>}{main && <button onClick={() => fill("mix")}>Lúc đúng lúc sai</button>}<button onClick={() => fill("good")}>Em làm đúng cả hai</button></p>
      </> : <p className="fine">{intact ? "Mã khóa vẫn khớp: dự đoán không bị sửa sau khi khóa." : "Mã khóa không còn khớp với dự đoán."}{p.sure ? ` Mức chắc chắn em ghi: ${SURE[p.sure].toLowerCase()}.` : ""}</p>}
    </Step>
  );
}

function VerdictStep({ r, set, v, hyp }: { r: Rec; set: SetRec; v: Verdict; hyp: ReturnType<typeof diagnose>["hypotheses"] }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/em?c=${packLink(r)}`, q = quizState(r);
  const text = v.kind === "supported" ? "Cả hai câu đều khớp dự đoán. Đây là cơ sở để dạy lại, chưa phải bằng chứng chắc chắn." : v.kind === "slip" ? "Em làm đúng cả hai câu mới. Lỗi ban đầu có thể chỉ là sơ ý." : "Hai câu cho kết quả không thống nhất. Máy không kết luận và chuyển thầy cô, kèm dòng sai và giả thuyết ở trên.";
  return <>
    <Step n={4} title="Kết luận và tự sửa" done>
      <div className="verdict"><Badge v={v} /><p>{text}</p></div>
      {v.kind === "supported" && <p><strong>Dạy lại 10 phút:</strong> {ruleById(v.rule).reteach}</p>}
      <details className="override"><summary>{r.override ? "Thầy cô đã đổi kết luận" : "Thầy cô nghĩ khác?"}</summary><div className="row">{([...hyp.map((h) => ({ kind: "supported", rule: h }) as Verdict), { kind: "slip" }, { kind: "unclear" }] as Verdict[]).map((o, i) => <button key={i} className="btn ghost small" onClick={() => set((x) => ({ ...x, override: o }))}>{verdictLabel(o)}{o.kind === "supported" ? `: ${ruleById(o.rule).name}` : ""}</button>)}{r.override && <button className="link" onClick={() => set((x) => ({ ...x, override: undefined }))}>Dùng lại kết luận của máy</button>}</div></details>
      <div className="share">{origin && <QR url={url} />}<div><strong>Trang tự sửa của {r.id}</strong><p>Em quét mã để mở. Trang không hiện tên lỗi hay đáp án sai đã dự đoán.</p><Link className="btn ghost" href={`/em?id=${r.id}`}>Mở trang của em</Link></div></div>
      {r.dispute && <p className="alert">Em nghĩ khác: “{r.dispute}”</p>}
      {r.fix.chat.length > 0 && <details><summary>Nhật ký tự sửa, {r.fix.tier}/3 gợi ý{r.fix.done ? ", đã sửa xong" : ""}</summary><ul className="log">{r.fix.chat.map((c, i) => <li key={i} data-w={c.who}><span>{c.text}</span>{c.who === "ai" && c.src && <small>{providerName(c.src)}{c.blocked ? `, đã chặn một tin nhắn vì ${c.blocked}` : ""}</small>}</li>)}</ul></details>}
    </Step>
    <Step n={5} title="Quiz mới, không có AI" done={q === "passed"}>
      <p>{q === "none" ? "Đề tương đương với số mới. Em đạt khi làm đúng hai câu liên tiếp." : q === "passed" ? "Em đã đạt. Khi thí điểm, một câu cuối sau 7 ngày sẽ cho biết lỗi có quay lại không." : q === "teacher" ? "Sau 3 vòng em chưa đạt. Thầy cô nên kèm trực tiếp." : `Đang ở vòng ${r.rounds.length} trên 3.`}</p>
      <Link className="btn ghost" href={`/quiz?id=${r.id}`}>{q === "none" ? "Tạo quiz" : "Mở quiz"}</Link>
    </Step>
  </>;
}
