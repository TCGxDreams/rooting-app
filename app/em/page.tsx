"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { type FixResult, checkFix, diagnose } from "@/lib/diagnose";
import { type ChatMsg, type Rec, unpackLink, useStore } from "@/lib/store";
import { MAX_TIER, bracket, template } from "@/lib/tutor";
import { MathInput, MultGrid, Paper } from "@/components/ui";

export default function Page() { return <Suspense><Em /></Suspense>; }
function Em() {
  const q = useSearchParams(), s = useStore();
  const c = q.get("c"), incoming = useMemo(() => (c ? unpackLink(c) : null), [c]);
  const id = q.get("id") ?? incoming?.id;
  useEffect(() => {
    if (!s.ready || !incoming) return;
    const old = s.get(incoming.id);
    if (!old || old.problem !== incoming.problem || old.lines.join("|") !== incoming.lines.join("|")) s.put(incoming);
    // chỉ nạp một lần cho mỗi liên kết
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.ready, incoming]);
  if (c && !incoming) return <div className="page narrow"><h1>Mã này không mở được</h1><p>Em quét lại mã QR trên phiếu, hoặc nhờ thầy cô in phiếu mới.</p></div>;
  const r = id ? s.get(id) : undefined;
  if (r && s.ready) return <Fix key={r.id} r={r} />;
  if (!s.ready) return <div className="page narrow"><p>Đang mở trang của em</p></div>;
  return <Pick />;
}
function Pick() {
  const { recs } = useStore();
  const list = recs.filter((r) => diagnose(r.problem, r.lines).wrongAt >= 0);
  return <div className="page narrow"><h1>Mã của em là gì?</h1><p>Em quét mã QR trên phiếu, hoặc chọn mã của mình.</p><ul className="pick">{list.map((r) => <li key={r.id}><Link href={`/em?id=${r.id}`}>{r.id}</Link></li>)}</ul></div>;
}
/** Không cho công thức trong ngoặc bị ngắt dòng. */
const keep = (s: string) => s.replace(/\([^()]*\)²?/g, (m) => m.replace(/ /g, "\u00a0"));
const looksMath = (s: string) => /^[0-9x()+\-−–=·*×/:²³^.,;±√\s]+$/i.test(s.replace(/hoặc|hay|vô nghiệm/gi, "")) && /[0-9x]/i.test(s);

function Fix({ r }: { r: Rec }) {
  const { update } = useStore();
  const d = useMemo(() => diagnose(r.problem, r.lines), [r.problem, r.lines]);
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [asking, setAsking] = useState(false), [why, setWhy] = useState(r.dispute ?? "");
  const [attempt, setAttempt] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const { chat, tier, good, done } = r.fix;
  useEffect(() => { if (chat.length > 1) end.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [chat.length, busy]);
  const at = d.wrongAt;
  if (at < 0) return <div className="page narrow"><h1>Trang của em, mã {r.id}</h1><Paper tone="student" problem={r.problem} lines={d.checks} /><p className="ok-note">Mọi dòng của em đều đúng.</p></div>;
  const before = [...r.lines.slice(0, at), ...good];
  const lastGood = before[before.length - 1] ?? r.problem;
  const wrongLine = good.length ? attempt ?? "" : attempt ?? r.lines[at];
  const after = r.lines.slice(at + 1);
  let tail = false;
  try { const t = diagnose(r.lines[at], after); tail = after.length > 0 && t.wrongAt < 0 && t.unreadAt < 0; } catch { /* dòng sai ngoài phạm vi */ }
  const praise = [at > 0 ? `${at} dòng đầu em biến đổi đúng.` : "Em chép đúng đề và đi đúng hướng.", tail ? "Các bước sau dòng cần xem lại cũng làm đúng cách." : ""].filter(Boolean).join(" ");

  const push = (m: ChatMsg[], f: Partial<Rec["fix"]> = {}) => update(r.id, (x) => ({ ...x, fix: { ...x.fix, ...f, chat: [...x.fix.chat, ...m] } }));
  const hint = async (message: string, wrong: string) => {
    if (tier >= MAX_TIER) { push([{ who: "ai", text: "Em đã dùng hết 3 gợi ý. Em vẫn có thể viết lại dòng này, hoặc bấm “Em nghĩ khác?” để nhờ thầy cô." }]); return; }
    const t = tier + 1; setBusy(true);
    let out: ChatMsg;
    try {
      const res = await fetch("/api/hint", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ problem: r.problem, lines: [...before, wrong], tier: t, history: chat.slice(-6), message }) });
      const j = await res.json(); if (!res.ok) throw 0;
      out = { who: "ai", text: j.text, src: j.source, blocked: j.blocked };
    } catch { out = { who: "ai", text: template({ problem: r.problem, lastGood, wrongLine: wrong, rule: diagnose(r.problem, [...before, wrong]).hypotheses[0] ?? null }, t), src: "template" }; }
    push([out], { tier: t }); setBusy(false);
  };
  const send = async () => {
    const s = text.trim(); if (!s || busy) return;
    setText("");
    if (!looksMath(s)) { push([{ who: "em", text: s }]); await hint(s, wrongLine || r.lines[at]); return; }
    const f: FixResult = checkFix(lastGood, wrongLine, s);
    const say = (t: string, x: Partial<Rec["fix"]> = {}) => push([{ who: "em", text: s }, { who: "ai", text: t }], x);
    if (f.kind === "right") { setAttempt(null); say(f.done ? "Đúng rồi. Em đã tự sửa xong bài này." : "Đúng, dòng này tương đương với dòng trên. Dòng tiếp theo là gì?", { good: [...good, s], done: f.done }); }
    else if (f.kind === "identity") say("Đúng, hai vế này bằng nhau với mọi x. Em thay vào phương trình thì được dòng nào?");
    else if (f.kind === "repeat") say("Đây vẫn là dòng trên. Em thử biến đổi thêm một bước nhé?");
    else if (f.kind === "unread") say(`${f.note}. Em viết lại giúp nhé?`);
    else { push([{ who: "em", text: s }]); setAttempt(s); await hint(`Em viết lại thành: ${s}`, s); }
  };
  const rule = diagnose(r.problem, [...before, wrongLine || r.lines[at]]).hypotheses[0] ?? null;
  const b = bracket(lastGood);
  return (
    <div className="page student">
      <h1>Trang của em, mã {r.id}</h1>
      <div className="split even">
        <div>
          <h2>Em làm đúng</h2><p>{praise}</p>
          <h2>{done ? "Bài em vừa sửa" : "Dòng cần xem lại"}</h2>
          <Paper tone="student" problem={r.problem} lines={good.length ? [...r.lines.slice(0, at).map((t) => ({ text: t, status: "ok" as const })), ...good.map((t) => ({ text: t, status: "fixed" as const }))] : d.checks} />
        </div>
        <div className="chat">
          <div className="msgs" aria-live="polite">
            {!chat.length && <p className="empty">Mỗi lượt em nhận một câu hỏi gợi mở, tối đa 3 lượt. Đáp án thì em tự tìm.</p>}
            {chat.map((c, i) => <p key={i} data-w={c.who}>{keep(c.text)}</p>)}
            {busy && <p data-w="ai" className="typing"><span /><span /><span /><em>Đang nghĩ câu hỏi</em></p>}
            {!done && tier >= 2 && b && rule?.startsWith("S") && <MultGrid base={b} rule={rule} />}
            <div ref={end} />
          </div>
          {done ? <div className="done"><strong>Em đã nhổ được lỗi này.</strong><p>Tiếp theo thầy cô phát quiz mới trên giấy, em làm khi không có AI.</p><Link className="btn" href={`/quiz?id=${r.id}`}>Làm quiz mới</Link></div>
            : !chat.length ? <button className="btn wide" disabled={busy} onClick={() => hint("", r.lines[at])}>Bắt đầu tự sửa</button>
            : <>
              <p className="tier">Gợi ý {tier}/{MAX_TIER}</p>
              <div className="send"><MathInput label="Viết lại dòng này" placeholder="Viết lại dòng này, hoặc trả lời câu hỏi" value={text} onChange={setText} onEnter={send} /><button className="btn" disabled={!text.trim() || busy} onClick={send}>Gửi</button></div>
            </>}
          {!done && <div className="row"><button className="btn ghost" onClick={() => setAsking(!asking)} aria-expanded={asking}>Em nghĩ khác?</button>{chat.length > 0 && tier < MAX_TIER && <button className="btn ghost" disabled={busy} onClick={() => hint("Em xin thêm một gợi ý.", wrongLine || r.lines[at])}>Xin thêm gợi ý</button>}</div>}
          {asking && !done && <div className="dispute"><label>Nói cho thầy cô biết em nghĩ gì<textarea rows={3} maxLength={300} value={why} onChange={(e) => setWhy(e.target.value)} /></label><button className="btn" disabled={!why.trim()} onClick={() => { update(r.id, (x) => ({ ...x, dispute: why.trim() })); setAsking(false); }}>Gửi thầy cô</button></div>}
          {r.dispute && !asking && <p className="fine">Đã ghi lại ý kiến của em cho thầy cô.</p>}
        </div>
      </div>
    </div>
  );
}
