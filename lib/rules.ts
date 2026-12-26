/**
 * Thư viện quy tắc sai (malrule) do nhóm tự viết.
 * Mỗi quy tắc chạy được: nhận dòng đúng, trả về đúng dòng mà học sinh hiểu sai sẽ viết.
 */
import {
  type Equation, type Line, type Node, type Poly, type Roots,
  deg, diff, pAdd, pConst, pEq, pMono, pMul, pNeg, pScale, pStr, pSub, parseLine, proportional,
  q, qDiv, qEq, qNeg, qSqrt, qZero, rootsKey, rootsOf, rootsStr, solve, toPoly,
} from "./algebra";

export type RuleId =
  | "S1" | "S2" | "S3" | "S4" | "S5" | "S6" | "S7" | "S8"
  | "L1" | "L2" | "L3" | "L4" | "L5" | "N1" | "N2";
export type Family = "square" | "linear" | "roots";

export interface Rule {
  id: RuleId; family: Family;
  /** Tên ngắn cho giáo viên */ name: string;
  /** Quy tắc sai viết bằng ký hiệu */ formula: string;
  /** Ý học sinh có thể đang nghĩ */ belief: string;
  /** Kế hoạch dạy lại 10 phút */ reteach: string;
}

export const RULES: Rule[] = [
  { id: "S1", family: "square", name: "Bình phương từng số hạng", formula: "(a ± b)² = a² + b²", belief: "Bình phương một tổng là bình phương từng phần rồi cộng lại.", reteach: "Vẽ hình vuông cạnh a + b, cho học sinh tô bốn phần và đếm số phần bị bỏ quên." },
  { id: "S2", family: "square", name: "Hiệu bình phương thành hiệu hai bình phương", formula: "(a − b)² = a² − b²", belief: "Dấu trừ trong ngoặc giữ nguyên giữa hai bình phương.", reteach: "Đặt (a − b)² cạnh (a − b)(a + b), thay a = 5, b = 2 để thấy 9 khác 21." },
  { id: "S3", family: "square", name: "Quên nhân đôi tích", formula: "(a ± b)² = a² ± ab + b²", belief: "Số hạng giữa chỉ là a nhân b, một lần.", reteach: "Nhân hai ngoặc từng bước, khoanh hai tích ab giống nhau rồi mới gộp." },
  { id: "S4", family: "square", name: "Quên bình phương hệ số của x", formula: "(kx ± b)² = kx² ± 2kbx + b²", belief: "Chỉ x được bình phương, hệ số giữ nguyên.", reteach: "Viết (3x)² thành 3x · 3x, tách riêng phần số và phần chữ." },
  { id: "S5", family: "square", name: "Sai dấu số hạng cuối", formula: "(a − b)² = a² − 2ab − b²", belief: "Có dấu trừ trong ngoặc nên số hạng cuối cũng trừ.", reteach: "Hỏi (−b) · (−b) mang dấu gì, rồi điền dấu vào bảng nhân 2 × 2." },
  { id: "S6", family: "square", name: "Sai dấu số hạng giữa", formula: "(a − b)² = a² + 2ab + b²", belief: "Bình phương thì mọi số hạng đều dương.", reteach: "Điền dấu vào bảng nhân 2 × 2: hai ô nào mang dấu trừ?" },
  { id: "S7", family: "square", name: "Nhân đôi thay vì bình phương số cuối", formula: "(a ± b)² = a² ± 2ab + 2b", belief: "Mũ 2 nghĩa là nhân 2.", reteach: "So sánh 5² với 5 · 2, sau đó quay lại số hạng cuối." },
  { id: "S8", family: "square", name: "Mũ chỉ tác động số hạng đầu", formula: "(a ± b)² = a² ± b", belief: "Số mũ chỉ thuộc về số hạng đứng đầu.", reteach: "Viết (a + b)² thành (a + b)(a + b) trước khi tính bất cứ thứ gì." },
  { id: "L1", family: "linear", name: "Chỉ nhân vào số hạng đầu", formula: "k(a + b) = ka + b", belief: "Số trước ngoặc chỉ nhân với số hạng đứng cạnh nó.", reteach: "Đọc k(a + b) là “k nhóm, mỗi nhóm có a và b”, vẽ 3 nhóm cụ thể." },
  { id: "L2", family: "linear", name: "Bỏ ngoặc sau dấu trừ mà không đổi dấu", formula: "−(a − b) = −a − b", belief: "Dấu trừ trước ngoặc chỉ áp cho số hạng đầu.", reteach: "Viết −(a − b) thành (−1) · (a − b) rồi nhân lần lượt từng số hạng." },
  { id: "L3", family: "linear", name: "Chuyển vế không đổi dấu", formula: "x + b = c thành x = c + b", belief: "Chuyển vế là mang nguyên số sang bên kia.", reteach: "Dùng cân thăng bằng: trừ cùng một lượng ở cả hai vế, viết đủ bước." },
  { id: "L4", family: "linear", name: "Trừ hệ số thay vì chia", formula: "kx = c thành x = c − k", belief: "Muốn bỏ hệ số thì chuyển nó sang vế kia như số hạng.", reteach: "Hỏi 3x nghĩa là 3 cộng x hay 3 nhân x, rồi chọn phép tính ngược." },
  { id: "L5", family: "linear", name: "Chia ngược", formula: "kx = c thành x = k : c", belief: "Lấy số bên trái chia số bên phải.", reteach: "Cho học sinh thử lại nghiệm vào kx = c để tự thấy vế nào chia vế nào." },
  { id: "N1", family: "roots", name: "Chia hai vế cho x, mất nghiệm 0", formula: "x² = kx thành x = k", belief: "Chia hai vế cho x lúc nào cũng được.", reteach: "Thử x = 0 vào đề, rồi chuyển hết về một vế và đặt x làm nhân tử chung." },
  { id: "N2", family: "roots", name: "Khai căn quên nghiệm âm", formula: "A² = c² thành A = c", belief: "Khai căn chỉ cho một giá trị dương.", reteach: "Hỏi những số nào bình phương lên bằng 9, đánh dấu cả hai trên trục số." },
];
export const ruleById = (id: RuleId) => RULES.find((r) => r.id === id)!;

// ---------- Viết lại biểu thức theo quy tắc sai ----------
type Rewrite = (e: Node) => Poly | null;
const TWO = q(2);

function binomial(e: Node): { u: Poly; v: Poly; s: 1 | -1 } | null {
  if (e.t !== "^" || e.n !== 2 || e.a.t !== "+" || e.a.a.length !== 2) return null;
  const [U, V] = e.a.a;
  const s = V.t === "neg" ? -1 : 1;
  const u = toPoly(U), v = toPoly(V.t === "neg" ? V.a : V);
  return u.length && v.length ? { u, v, s } : null;
}
const sq = (p: Poly) => pMul(p, p);
const mid = (u: Poly, v: Poly, k: number) => pScale(pMul(u, v), q(k));
const coef = (p: Poly) => p[deg(p)];
const halfSquare = (p: Poly) => (deg(p) > 0 ? pMono(coef(p), deg(p) * 2) : sq(p));

const SQUARE: Record<string, (b: { u: Poly; v: Poly; s: 1 | -1 }) => Poly | null> = {
  S1: ({ u, v }) => pAdd(sq(u), sq(v)),
  S2: ({ u, v, s }) => (s < 0 ? pSub(sq(u), sq(v)) : null),
  S3: ({ u, v, s }) => pAdd(pAdd(sq(u), mid(u, v, s)), sq(v)),
  S4: ({ u, v, s }) => {
    const x = deg(u) > 0 ? u : v;
    if (deg(x) < 1 || qEq(coef(x), q(1))) return null;
    return pAdd(pAdd(halfSquare(u), mid(u, v, 2 * s)), halfSquare(v));
  },
  S5: ({ u, v, s }) => (s < 0 ? pSub(pAdd(sq(u), mid(u, v, -2)), sq(v)) : null),
  S6: ({ u, v, s }) => (s < 0 ? pAdd(pAdd(sq(u), mid(u, v, 2)), sq(v)) : null),
  S7: ({ u, v, s }) => pAdd(pAdd(sq(u), mid(u, v, 2 * s)), pScale(v, TWO)),
  S8: ({ u, v, s }) => pAdd(sq(u), pScale(v, q(s))),
};
/** Tách k(a + b + …): hệ số và các số hạng trong ngoặc, có dấu. */
function group(e: Node): { k: ReturnType<typeof q>; terms: Poly[] } | null {
  if (e.t === "neg") { const g = group(e.a); return g ? { k: qNeg(g.k), terms: g.terms } : null; }
  if (e.t === "+") return { k: q(1), terms: e.a.map(toPoly) };
  if (e.t === "*") {
    for (const [a, b] of [[e.a, e.b], [e.b, e.a]] as const) {
      const p = toPoly(a);
      if (deg(p) === 0 && b.t === "+") return { k: p[0], terms: b.a.map(toPoly) };
    }
  }
  return null;
}
const LINEAR: Record<string, Rewrite> = {
  L1: (e) => {
    if (e.t !== "*") return null;
    const g = group(e);
    if (!g || qEq(g.k, q(1)) || qEq(g.k, q(-1))) return null;
    return [pScale(g.terms[0], g.k), ...g.terms.slice(1)].reduce(pAdd, []);
  },
  L2: (e) => {
    if (e.t !== "neg" && e.t !== "*") return null;
    const g = group(e);
    if (!g || g.k.n >= 0n) return null;
    const m = qNeg(g.k);
    return [pScale(g.terms[0], g.k), ...g.terms.slice(1).map((t) => pScale(t, m))].reduce(pAdd, []);
  },
};
const rewriteOf = (id: RuleId): Rewrite | null =>
  SQUARE[id] ? (e) => { const b = binomial(e); return b && SQUARE[id](b); } : LINEAR[id] ?? null;

/** Mọi cách áp quy tắc: tại từng chỗ riêng, và tại tất cả các chỗ cùng lúc. */
function variants(e: Node, f: Rewrite): Node[] {
  const sites: Node[] = [];
  const walk = (n: Node) => {
    if (f(n)) { sites.push(n); return; }
    if (n.t === "+") n.a.forEach(walk);
    else if (n.t === "neg" || n.t === "^") walk(n.a);
    else if (n.t === "*" || n.t === "/") { walk(n.a); walk(n.b); }
  };
  walk(e);
  const rebuild = (n: Node, on: Set<Node>): Node => {
    if (on.has(n)) return { t: "p", p: f(n)! };
    if (n.t === "+") return { t: "+", a: n.a.map((c) => rebuild(c, on)) };
    if (n.t === "neg") return { t: "neg", a: rebuild(n.a, on) };
    if (n.t === "^") return { ...n, a: rebuild(n.a, on) };
    if (n.t === "*" || n.t === "/") return { ...n, a: rebuild(n.a, on), b: rebuild(n.b, on) };
    return n;
  };
  if (!sites.length) return [];
  const sets = sites.length > 1 ? [new Set(sites), ...sites.map((s) => new Set([s]))] : [new Set(sites)];
  return sets.map((s) => rebuild(e, s));
}
const P = (p: Poly): Node => ({ t: "p", p });
const X: Node = { t: "x" };
const monos = (p: Poly) => p.map((c, i) => pMono(c, i)).filter((m) => m.length);

/** Các dòng mà một học sinh theo quy tắc sai `id` có thể viết ngay sau `prev`. */
export function replay(id: RuleId, prev: Line): Line[] {
  const f = rewriteOf(id);
  if (prev.kind === "expr") return f ? variants(prev.e, f).map((e) => ({ kind: "expr", e })) : [];
  if (prev.kind !== "eqs" || prev.eqs.length !== 1) return [];
  const { l, r } = prev.eqs[0];
  const eq = (a: Node, b: Node): Line => ({ kind: "eqs", eqs: [{ l: a, r: b }] });
  if (f) {
    const L = variants(l, f), R = variants(r, f), out: Line[] = [];
    L.forEach((a) => out.push(eq(a, r)));
    R.forEach((b) => out.push(eq(l, b)));
    if (L.length && R.length) out.push(eq(L[0], R[0]));
    return out;
  }
  const pl = toPoly(l), pr = toPoly(r);
  if (id === "L3") {
    const D = pSub(pl, pr);
    const ms = [...monos(pr), ...monos(pl).map(pNeg)];
    const out: Line[] = [];
    ms.forEach((m, i) => {
      out.push(eq(P(pAdd(D, pScale(m, TWO))), P([])));
      ms.slice(i + 1).forEach((n) => out.push(eq(P(pAdd(D, pScale(pAdd(m, n), TWO))), P([]))));
    });
    return out;
  }
  if (id === "L4" || id === "L5") {
    if (deg(pl) !== 1 || !qZero(pl[0]) || deg(pr) > 0 || qEq(pl[1], q(1))) return [];
    const c = pr[0] ?? q(0);
    if (id === "L4") return [eq(X, P(pSub(pConst(c), pConst(pl[1]))))];
    return qZero(c) ? [] : [eq(X, P(pConst(qDiv(pl[1], c))))];
  }
  if (id === "N1") {
    const divisible = (p: Poly) => !p.length || qZero(p[0]);
    if (!divisible(pl) || !divisible(pr) || deg(pSub(pl, pr)) < 2) return [];
    return [eq(P(pl.slice(1)), P(pr.slice(1)))];
  }
  if (id === "N2") {
    const c = deg(pr) <= 0 ? qSqrt(pr[0] ?? q(0)) : null;
    if (!c || qZero(c)) return [];
    if (l.t === "^" && l.n === 2) return [eq(l.a, P(pConst(c)))];
    const k = deg(pl) === 2 && qZero(pl[0]) && qZero(pl[1]) ? qSqrt(pl[2]) : null;
    return k ? [eq(P(pMono(k, 1)), P(pConst(c)))] : [];
  }
  return [];
}

/** Quy tắc sai nào tạo ra đúng dòng học sinh viết. */
export function explain(prev: Line, wrong: Line): { id: RuleId; exact: boolean }[] {
  const hits: { id: RuleId; exact: boolean }[] = [];
  for (const rule of RULES) {
    let best = 0;
    for (const cand of replay(rule.id, prev)) {
      if (cand.kind === "expr" && wrong.kind === "expr" && pEq(toPoly(cand.e), toPoly(wrong.e))) best = 2;
      if (cand.kind === "eqs" && wrong.kind === "eqs") {
        const a = cand.eqs[0];
        if (wrong.eqs.length === 1) {
          const b = wrong.eqs[0];
          if (pEq(toPoly(a.l), toPoly(b.l)) && pEq(toPoly(a.r), toPoly(b.r))) best = 2;
          else if (proportional(diff(a), diff(b))) best = Math.max(best, 1);
        }
        if (best < 1) try { if (rootsKey(solve(cand)) === rootsKey(solve(wrong)) && solve(wrong)?.length) best = 1; } catch { /* ngoài phạm vi */ }
      }
    }
    if (best) hits.push({ id: rule.id, exact: best === 2 });
  }
  return hits.some((h) => h.exact) ? hits.filter((h) => h.exact) : hits;
}

// ---------- Dự đoán đáp án cho câu hỏi mới ----------
export type Answer = { kind: "expr"; p: Poly } | { kind: "roots"; r: Roots };
export const answerKey = (a: Answer) => (a.kind === "expr" ? "E" + a.p.map((c) => `${c.n}/${c.d}`).join(",") : "R" + rootsKey(a.r));
export const answerStr = (a: Answer) => (a.kind === "expr" ? pStr(a.p) : rootsStr(a.r));
export function correctAnswer(line: Line): Answer {
  return line.kind === "expr" ? { kind: "expr", p: toPoly(line.e) } : { kind: "roots", r: solve(line) };
}
/** Đáp án cuối của học sinh chỉ mắc quy tắc `id`, các bước còn lại đều đúng. */
export function predict(id: RuleId, line: Line): Answer | null {
  if (id === "L3" || id === "L4" || id === "L5") {
    if (line.kind !== "eqs" || line.eqs.length !== 1) return null;
    const l = toPoly(line.eqs[0].l), r = toPoly(line.eqs[0].r);
    if (deg(l) > 1 || deg(r) > 1) return null;
    const [b, a] = [l[0] ?? q(0), l[1] ?? q(0)], [d, c] = [r[0] ?? q(0), r[1] ?? q(0)];
    const lhs = pSub(pMono(a, 1), pMono(c, 1)), rhs = pSub(pConst(d), pConst(b));
    if (id === "L3") {
      if (qZero(b) && qZero(c)) return null;
      return { kind: "roots", r: rootsOf(pSub(pMono(a, 1).length || c ? pAdd(pMono(a, 1), pMono(c, 1)) : [], pAdd(pConst(d), pConst(b)))) };
    }
    const out = replay(id, { kind: "eqs", eqs: [{ l: P(lhs), r: P(rhs) }] });
    return out.length ? { kind: "roots", r: solve(out[0]) } : null;
  }
  const out = replay(id, line);
  if (!out.length) return null;
  return correctAnswer(out[0]);
}

// ---------- Chọn câu hỏi kiểm chứng ----------
export interface Question {
  /** "Khai triển" | "Rút gọn" | "Giải phương trình" */ verb: string;
  text: string;
  correct: string;
  /** Dự đoán cho từng quy tắc áp dụng được */ predictions: Partial<Record<RuleId, string>>;
}
export function buildQuestion(verb: string, text: string, family: Family): Question | null {
  const line = parseLine(text);
  const good = correctAnswer(line);
  const seen = new Set([answerKey(good)]);
  const predictions: Question["predictions"] = {};
  for (const r of RULES.filter((x) => x.family === family)) {
    const a = predict(r.id, line);
    if (!a) continue;
    const k = answerKey(a);
    if (seen.has(k)) return null; // hai quy tắc cho cùng đáp án, hoặc trùng đáp án đúng: loại câu này
    seen.add(k);
    predictions[r.id] = answerStr(a);
  }
  return { verb, text, correct: answerStr(good), predictions };
}

export function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h |= 0; h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const nice = (s: string) => /^x = −?\d+$/.test(s);
const lin = (a: number, b: number) => pStr(pAdd(pMono(a, 1), pConst(b)));

/** Hai câu mới, tương đương về kỹ năng với quy tắc nghi ngờ. Cùng seed cho cùng câu. */
export function makePair(id: RuleId | null, seed: string, avoid: string[] = [], hint: Family = "square"): [Question, Question] {
  const R = rng(`${seed}/${id}`);
  const int = (a: number, b: number) => a + Math.floor(R() * (b - a + 1));
  const family: Family = id ? ruleById(id).family : hint;
  const used = new Set(avoid);
  const find = (gen: () => [string, string], ok: (x: Question) => boolean): Question => {
    for (let i = 0; i < 6000; i++) {
      const [verb, text] = gen();
      if (used.has(text)) continue;
      const x = buildQuestion(verb, text, family);
      if (!x || (id && !x.predictions[id]) || !ok(x)) continue;
      used.add(text);
      return x;
    }
    throw new Error(`Không tìm được câu hỏi cho ${id}`);
  };
  if (family === "square") {
    const bin = (): [number, number] => [int(2, 3), int(3, 9)];
    const a = find(() => { const [k, b] = bin(); return ["Khai triển", `(${k}x − ${b})²`]; }, () => true);
    // Với S4, x² không triệt tiêu nên hiếm có nghiệm đẹp: dùng thêm một câu khai triển.
    if (id === "S4") return [a, find(() => { const [k, b] = bin(); return ["Khai triển", `(${k}x − ${b})²`]; }, () => true)];
    const b = find(() => {
      const [k, c] = bin();
      return ["Giải phương trình", `(${k}x − ${c})² = ${pStr([q(int(-30, 40)), q(int(-12, 12)), q(k * k)])}`];
    }, (x) => nice(x.correct) && (!id || nice(x.predictions[id]!)));
    return [a, b];
  }
  if (family === "linear" && (id === null || id === "L1" || id === "L2")) {
    const lhs = () => { const m = int(2, 3); return `${int(4, 6)}(x ${R() < 0.5 ? "+" : "−"} ${int(2, 6)}) − ${m === 3 ? "3" : "2"}(x − ${int(2, 7)})`; };
    return [
      find(() => ["Rút gọn", lhs()], () => true),
      find(() => ["Giải phương trình", `${lhs()} = ${int(1, 30)}`], (x) => nice(x.correct) && (!id || nice(x.predictions[id]!))),
    ];
  }
  if (family === "linear") {
    const g = (): [string, string] => { const c = int(2, 4); return ["Giải phương trình", `${lin(c + int(2, 5), int(1, 9) * (R() < 0.5 ? -1 : 1))} = ${lin(c, int(2, 25))}`]; };
    const ok = (x: Question) => nice(x.correct) && x.correct !== "x = 0" && (id === "L5" || nice(x.predictions[id!]!));
    return [find(g, ok), find(g, ok)];
  }
  if (id === "N1" || id === null) {
    const g1 = (): [string, string] => ["Giải phương trình", `x² = ${int(2, 9)}x`];
    const g2 = (): [string, string] => { const k = int(2, 4); return ["Giải phương trình", `${k}x² = ${k * int(2, 6)}x`]; };
    return [find(g1, () => true), find(g2, () => true)];
  }
  const g = (): [string, string] => ["Giải phương trình", `(x ${R() < 0.5 ? "+" : "−"} ${int(1, 9)})² = ${int(2, 9) ** 2}`];
  return [find(g, () => true), find(g, () => true)];
}

/** Nhóm kỹ năng của một đề, dùng khi chưa có quy tắc nào khớp. */
export function familyOf(problem: string): Family {
  if (/\)\s*(²|\^\s*2)/.test(problem)) return "square";
  return /²|\^\s*2/.test(problem) ? "roots" : "linear";
}

/** Rà mọi câu (kx ± b)², k = 1…3, b = 1…9: câu nào tách được cả 8 quy tắc bình phương. */
export function squareGrid() {
  const out: { text: string; k: number; ok: boolean }[] = [];
  for (const s of ["+", "−"]) for (let k = 1; k <= 3; k++) for (let b = 1; b <= 9; b++) {
    const text = `(${k === 1 ? "" : k}x ${s} ${b})²`;
    const x = buildQuestion("Khai triển", text, "square");
    out.push({ text, k, ok: !!x && Object.keys(x.predictions).length === 8 });
  }
  return out;
}
