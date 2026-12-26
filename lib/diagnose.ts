import { type Line, MathError, isSolved, parseLine, rootsKey, sameMeaning, solve } from "./algebra";
import { type Question, type RuleId, answerKey, correctAnswer, explain, predict, ruleById } from "./rules";

export interface LineCheck { text: string; status: "ok" | "wrong" | "after" | "unread"; note?: string }
export interface Diagnosis {
  checks: LineCheck[];
  /** Vị trí dòng sai đầu tiên trong `lines`, −1 nếu không có */ wrongAt: number;
  hypotheses: RuleId[];
  finished: boolean;
  /** Dòng chưa đọc được, −1 nếu không có */ unreadAt: number;
}

/** So từng dòng với dòng liền trước. Dừng ở dòng sai đầu tiên. */
export function diagnose(problem: string, lines: string[]): Diagnosis {
  const checks: LineCheck[] = [];
  let prev: Line = parseLine(problem), wrongAt = -1, unreadAt = -1, hypotheses: RuleId[] = [];
  lines.forEach((text, i) => {
    if (wrongAt >= 0 || unreadAt >= 0) { checks.push({ text, status: "after" }); return; }
    try {
      const cur = parseLine(text);
      if (sameMeaning(prev, cur)) { checks.push({ text, status: "ok" }); prev = cur; }
      else { wrongAt = i; hypotheses = explain(prev, cur).map((h) => h.id); checks.push({ text, status: "wrong" }); }
    } catch (e) {
      if (!(e instanceof MathError)) throw e;
      unreadAt = i;
      checks.push({ text, status: "unread", note: e.message });
    }
  });
  let finished = false;
  if (wrongAt < 0 && unreadAt < 0 && lines.length) {
    const p = parseLine(problem), last = parseLine(lines[lines.length - 1]);
    finished = p.kind === "expr" ? true : isSolved(last);
  }
  return { checks, wrongAt, hypotheses, finished, unreadAt };
}

export type Outcome = { kind: "correct" } | { kind: "match"; rule: RuleId } | { kind: "other" } | { kind: "unread"; note: string };
/** Đáp án của học sinh ở câu kiểm chứng: đúng, khớp dự đoán của quy tắc nào, hay khác. */
export function judge(question: string, answer: string, among: RuleId[]): Outcome {
  try {
    const ql = parseLine(question);
    let al = parseLine(ql.kind !== "expr" && !/[=∅]|vô nghiệm/i.test(answer) ? answer.split(/;|hoặc/).map((s) => "x=" + s).join(";") : answer);
    if (ql.kind === "expr" && al.kind === "eqs" && al.eqs.length === 1) al = { kind: "expr", e: al.eqs[0].r };
    if (ql.kind !== "expr" && al.kind === "expr") return { kind: "unread", note: "Câu này cần viết nghiệm, ví dụ x = 2" };
    const k = answerKey(correctAnswer(al));
    if (k === answerKey(correctAnswer(ql))) return { kind: "correct" };
    for (const rule of among) { const p = predict(rule, ql); if (p && answerKey(p) === k) return { kind: "match", rule }; }
    return { kind: "other" };
  } catch (e) {
    if (e instanceof MathError) return { kind: "unread", note: e.message };
    throw e;
  }
}

export type Verdict = { kind: "supported"; rule: RuleId } | { kind: "slip" } | { kind: "unclear" };
/** Luật quyết định ở Mục 4.2 của proposal. */
export function decide(qs: Question[], answers: string[], hypotheses: RuleId[]): Verdict {
  const o = qs.map((x, i) => judge(x.text, answers[i], hypotheses));
  if (o.every((x) => x.kind === "correct")) return { kind: "slip" };
  const [a] = o;
  if (a.kind === "match" && o.every((x) => x.kind === "match" && x.rule === a.rule)) return { kind: "supported", rule: a.rule };
  return { kind: "unclear" };
}

export type FixResult =
  | { kind: "right"; done: boolean }
  | { kind: "identity" }
  | { kind: "repeat"; } | { kind: "wrong"; rule: RuleId | null } | { kind: "unread"; note: string };
/** Kiểm tra dòng học sinh vừa sửa so với dòng đúng gần nhất. */
export function checkFix(lastGood: string, wrongLine: string, attempt: string): FixResult {
  try {
    const good = parseLine(lastGood), cur = parseLine(attempt);
    if (good.kind === "expr" && cur.kind === "eqs" && cur.eqs.length === 1 && rootsKey(solve(cur)) === "ALL") return { kind: "right", done: true };
    if (good.kind !== "expr" && cur.kind === "eqs" && cur.eqs.length === 1 && rootsKey(solve(cur)) === "ALL" && rootsKey(solve(good)) !== "ALL") return { kind: "identity" };
    if (sameMeaning(good, cur)) {
      if (norm(attempt) === norm(lastGood)) return { kind: "repeat" };
      return { kind: "right", done: good.kind === "expr" || isSolved(cur) };
    }
    const h = explain(good, cur);
    return { kind: "wrong", rule: h[0]?.id ?? null };
  } catch (e) {
    if (e instanceof MathError) return { kind: "unread", note: e.message };
    throw e;
  }
}
const norm = (s: string) => s.replace(/\s/g, "").replace(/[−–]/g, "-");

export { ruleById };
