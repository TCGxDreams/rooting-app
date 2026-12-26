/**
 * Bộ đại số chính xác cho đa thức một ẩn với hệ số hữu tỉ.
 * Viết riêng cho ROOTING, không dùng LLM: mọi kết luận đúng/sai đều đi qua đây.
 */

// ---------- Số hữu tỉ ----------
export interface Q { n: bigint; d: bigint }
const abs = (a: bigint) => (a < 0n ? -a : a);
const gcd = (a: bigint, b: bigint): bigint => { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a; };
export function q(n: bigint | number, d: bigint | number = 1n): Q {
  let N = BigInt(n), D = BigInt(d);
  if (D === 0n) throw new MathError("Có phép chia cho 0");
  if (D < 0n) { N = -N; D = -D; }
  const g = gcd(N, D) || 1n;
  return { n: N / g, d: D / g };
}
export const qAdd = (a: Q, b: Q) => q(a.n * b.d + b.n * a.d, a.d * b.d);
export const qMul = (a: Q, b: Q) => q(a.n * b.n, a.d * b.d);
export const qNeg = (a: Q): Q => ({ n: -a.n, d: a.d });
export const qDiv = (a: Q, b: Q) => q(a.n * b.d, a.d * b.n);
export const qEq = (a: Q, b: Q) => a.n === b.n && a.d === b.d;
export const qZero = (a: Q) => a.n === 0n;
export const qStr = (a: Q) => (a.d === 1n ? `${a.n}` : `${a.n}/${a.d}`).replace("-", "−");
const isqrt = (v: bigint): bigint => {
  if (v < 2n) return v;
  let x = BigInt(Math.floor(Math.sqrt(Number(v))));
  while (x * x > v) x--;
  while ((x + 1n) * (x + 1n) <= v) x++;
  return x;
};
/** Căn bậc hai hữu tỉ, hoặc null nếu là số vô tỉ. */
export function qSqrt(a: Q): Q | null {
  if (a.n < 0n) return null;
  const n = isqrt(a.n), d = isqrt(a.d);
  return n * n === a.n && d * d === a.d ? q(n, d) : null;
}

// ---------- Đa thức: chỉ số = bậc ----------
export type Poly = Q[];
const trim = (p: Poly): Poly => { const r = p.slice(); while (r.length && qZero(r[r.length - 1])) r.pop(); return r; };
export const pConst = (v: Q | number): Poly => trim([typeof v === "number" ? q(v) : v]);
export const pMono = (c: Q | number, deg: number): Poly => trim([...Array(deg).fill(q(0)), typeof c === "number" ? q(c) : c]);
export const pAdd = (a: Poly, b: Poly): Poly => trim(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => qAdd(a[i] ?? q(0), b[i] ?? q(0))));
export const pScale = (a: Poly, k: Q): Poly => trim(a.map((c) => qMul(c, k)));
export const pNeg = (a: Poly) => pScale(a, q(-1));
export const pSub = (a: Poly, b: Poly) => pAdd(a, pNeg(b));
export function pMul(a: Poly, b: Poly): Poly {
  if (!a.length || !b.length) return [];
  const r: Poly = Array(a.length + b.length - 1).fill(q(0));
  a.forEach((x, i) => b.forEach((y, j) => { r[i + j] = qAdd(r[i + j], qMul(x, y)); }));
  if (r.length > 9) throw new MathError("Bậc quá cao so với phạm vi của bản demo");
  return trim(r);
}
export const pEq = (a: Poly, b: Poly) => a.length === b.length && a.every((c, i) => qEq(c, b[i]));
export const deg = (p: Poly) => p.length - 1;
export const pKey = (p: Poly) => p.map((c) => `${c.n}/${c.d}`).join(",");
/** a = k·b với k khác 0. */
export function proportional(a: Poly, b: Poly): boolean {
  if (a.length !== b.length) return false;
  if (!a.length) return true;
  return pEq(pScale(a, qDiv(b[b.length - 1], a[a.length - 1])), b);
}
export function pEval(p: Poly, v: Q): Q {
  let r = q(0);
  for (let i = p.length - 1; i >= 0; i--) r = qAdd(qMul(r, v), p[i]);
  return r;
}
const SUP = ["", "", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸"];
export function pStr(p: Poly, v = "x"): string {
  if (!p.length) return "0";
  let s = "";
  for (let i = p.length - 1; i >= 0; i--) {
    const c = p[i];
    if (qZero(c)) continue;
    const neg = c.n < 0n, a = neg ? qNeg(c) : c;
    s += s ? (neg ? " − " : " + ") : neg ? "−" : "";
    const one = a.n === 1n && a.d === 1n;
    const num = a.d === 1n || i === 0 ? qStr(a) : `(${qStr(a)})`;
    s += i === 0 ? num : (one ? "" : num) + v + SUP[i];
  }
  return s;
}

// ---------- Cây biểu thức ----------
export type Node =
  | { t: "n"; v: Q }
  | { t: "x" }
  | { t: "+"; a: Node[] }
  | { t: "neg"; a: Node }
  | { t: "*"; a: Node; b: Node }
  | { t: "/"; a: Node; b: Node }
  | { t: "^"; a: Node; n: number }
  | { t: "p"; p: Poly };

export class MathError extends Error {}

export function toPoly(e: Node): Poly {
  switch (e.t) {
    case "n": return pConst(e.v);
    case "x": return pMono(1, 1);
    case "p": return e.p;
    case "+": return e.a.map(toPoly).reduce(pAdd, []);
    case "neg": return pNeg(toPoly(e.a));
    case "*": return pMul(toPoly(e.a), toPoly(e.b));
    case "/": {
      const b = toPoly(e.b);
      if (!b.length) throw new MathError("Có phép chia cho 0");
      if (deg(b) > 0) throw new MathError("Bản demo chưa hỗ trợ ẩn ở mẫu");
      return pScale(toPoly(e.a), qDiv(q(1), b[0]));
    }
    case "^": { const a = toPoly(e.a); let r = pConst(1); for (let i = 0; i < e.n; i++) r = pMul(r, a); return r; }
  }
}

export interface Equation { l: Node; r: Node }
/** Một dòng bài làm: biểu thức, một hoặc nhiều phương trình nối bằng "hoặc", hay tập rỗng. */
export type Line =
  | { kind: "expr"; e: Node }
  | { kind: "eqs"; eqs: Equation[] }
  | { kind: "empty" };

const SUPMAP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9" };
function normalize(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[−–—‒]/g, "-")
    .replace(/[·×⋅*]/g, "*")
    .replace(/[÷:]/g, "/")
    .replace(/[⁰¹²³⁴-⁹]+/g, (m) => "^" + [...m].map((c) => SUPMAP[c]).join(""))
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/[\[{]/g, "(").replace(/[\]}]/g, ")")
    .trim();
}

class Parser {
  i = 0;
  constructor(private s: string, private v: string) {}
  private ws() { while (this.s[this.i] === " ") this.i++; }
  private peek() { this.ws(); return this.s[this.i]; }
  done() { return this.peek() === undefined; }
  expr(): Node {
    const a: Node[] = [];
    let c = this.peek();
    if (c === "+" || c === "-") { this.i++; const t = this.term(); a.push(c === "-" ? { t: "neg", a: t } : t); }
    else a.push(this.term());
    while ((c = this.peek()) === "+" || c === "-") {
      this.i++;
      const t = this.term();
      a.push(c === "-" ? { t: "neg", a: t } : t);
    }
    return a.length === 1 ? a[0] : { t: "+", a };
  }
  private term(): Node {
    let l = this.power();
    for (;;) {
      const c = this.peek();
      if (c === "*" || c === "/") {
        this.i++;
        const neg = this.peek() === "-" ? (this.i++, true) : false;
        let r = this.power();
        if (neg) r = { t: "neg", a: r };
        l = { t: c, a: l, b: r };
      } else if (c && /[0-9a-z(√]/.test(c)) l = { t: "*", a: l, b: this.power() };
      else return l;
    }
  }
  private power(): Node {
    const a = this.atom();
    if (this.peek() === "^") {
      this.i++;
      const m = /^\s*\(?\s*(\d)\s*\)?/.exec(this.s.slice(this.i));
      if (!m) throw new MathError("Số mũ phải là số tự nhiên");
      this.i += m[0].length;
      return { t: "^", a, n: +m[1] };
    }
    return a;
  }
  private atom(): Node {
    const c = this.peek();
    if (c === "(") {
      this.i++;
      const e = this.expr();
      if (this.peek() !== ")") throw new MathError("Thiếu dấu đóng ngoặc");
      this.i++;
      return e;
    }
    if (c === "√") {
      this.i++;
      const p = toPoly(this.atom());
      const r = deg(p) <= 0 ? qSqrt(p[0] ?? q(0)) : null;
      if (!r) throw new MathError("Bản demo chưa hỗ trợ căn này");
      return { t: "n", v: r };
    }
    const m = /^\d+(\.\d+)?/.exec(this.s.slice(this.i));
    if (m) {
      this.i += m[0].length;
      const [w, f = ""] = m[0].split(".");
      if (m[0].length > 9) throw new MathError("Số quá lớn");
      return { t: "n", v: q(BigInt(w + f), 10n ** BigInt(f.length)) };
    }
    if (c === this.v) { this.i++; return { t: "x" }; }
    throw new MathError(c === undefined ? "Dòng này chưa viết xong" : `Không đọc được ký tự “${c}”`);
  }
}

export function parseLine(raw: string, variable = "x"): Line {
  if (raw.length > 160) throw new MathError("Dòng này quá dài");
  let s = normalize(raw).toLowerCase().replace(/^(⇔|<=>|=>|⇒|suy ra|vậy|ta có)\s*:?/g, "").trim();
  if (/vô nghiệm|∅/.test(s)) return { kind: "empty" };
  const set = /^s\s*=\s*\(([^()]*)\)$/.exec(s);
  if (set) s = set[1].split(";").map((t) => `${variable}=${t}`).join(";");
  if (!s) throw new MathError("Dòng này đang trống");
  const parseE = (t: string) => { const p = new Parser(t, variable); const e = p.expr(); if (!p.done()) throw new MathError(`Không đọc được phần “${t.slice(p.i)}”`); toPoly(e); return e; };
  const parts = s.split(/\s*(?:hoặc|hay|;|∨)\s*/).filter(Boolean);
  const eqs: Equation[] = [];
  for (const part of parts) {
    for (const v of part.includes("±") ? [part.replace("±", "+"), part.replace("±", "-")] : [part]) {
      const sides = v.split("=");
      if (sides.length === 1 && parts.length === 1) return { kind: "expr", e: parseE(v) };
      if (sides.length !== 2) throw new MathError("Mỗi dòng chỉ viết một dấu “=”");
      eqs.push({ l: parseE(sides[0]), r: parseE(sides[1]) });
    }
  }
  return { kind: "eqs", eqs };
}

/** Đa thức của một biểu thức viết dưới dạng chữ. */
export function exprPoly(s: string): Poly {
  const l = parseLine(s);
  if (l.kind !== "expr") throw new MathError("Cần một biểu thức");
  return toPoly(l.e);
}

// ---------- Tập nghiệm ----------
/** null = mọi x đều là nghiệm. Mỗi nghiệm có khóa duy nhất p|dấu|D cho p ± √D. */
export type Roots = null | { key: string; text: string; rational: Q | null }[];
const rat = (v: Q) => ({ key: `${v.n}/${v.d}`, text: qStr(v), rational: v });

export function rootsOf(p0: Poly): Roots {
  let p = trim(p0);
  if (!p.length) return null;
  const out = new Map<string, { key: string; text: string; rational: Q | null }>();
  const put = (r: { key: string; text: string; rational: Q | null }) => out.set(r.key, r);
  while (p.length > 1 && qZero(p[0])) { put(rat(q(0))); p = p.slice(1); }
  while (deg(p) > 2) {
    const den = p.reduce((m, c) => (m * c.d) / gcd(m, c.d), 1n);
    const lead = abs(qMul(p[deg(p)], q(den)).n), last = abs(qMul(p[0], q(den)).n);
    if (last > 5000n || lead > 5000n) throw new MathError("Bậc quá cao so với phạm vi của bản demo");
    let hit: Q | null = null;
    outer: for (let a = 1n; a <= last; a++) if (last % a === 0n)
      for (let b = 1n; b <= lead; b++) if (lead % b === 0n)
        for (const sgn of [1n, -1n]) { const c = q(sgn * a, b); if (qZero(pEval(p, c))) { hit = c; break outer; } }
    if (!hit) throw new MathError("Bậc quá cao so với phạm vi của bản demo");
    put(rat(hit));
    const r: Poly = []; let carry = q(0);
    for (let i = deg(p); i > 0; i--) { carry = qAdd(p[i], qMul(carry, hit)); r[i - 1] = carry; }
    p = trim(r);
  }
  if (deg(p) === 1) put(rat(qDiv(qNeg(p[0]), p[1])));
  if (deg(p) === 2) {
    const [c, b, a] = p;
    const h = qDiv(qNeg(b), qMul(q(2), a));
    const D = qAdd(qMul(h, h), qNeg(qDiv(c, a)));
    if (D.n >= 0n) {
      const s = qSqrt(D);
      if (s) { put(rat(qAdd(h, s))); put(rat(qAdd(h, qNeg(s)))); }
      else for (const sg of ["+", "−"]) put({ key: `${h.n}/${h.d}${sg}√${D.n}/${D.d}`, text: `${qZero(h) ? "" : qStr(h) + " "}${sg === "+" && qZero(h) ? "" : sg}${qZero(h) ? "" : " "}√${D.d === 1n ? D.n : `(${qStr(D)})`}`, rational: null });
    }
  }
  return [...out.values()];
}
export const diff = (e: Equation) => pSub(toPoly(e.l), toPoly(e.r));
export function solve(line: Line): Roots {
  if (line.kind === "empty") return [];
  if (line.kind === "expr") throw new MathError("Dòng này không phải phương trình");
  const m = new Map<string, NonNullable<Roots>[number]>();
  for (const e of line.eqs) { const r = rootsOf(diff(e)); if (r === null) return null; r.forEach((x) => m.set(x.key, x)); }
  return [...m.values()];
}
export const rootsKey = (r: Roots) => (r === null ? "ALL" : r.map((x) => x.key).sort().join(";") || "NONE");
export function rootsStr(r: Roots, v = "x"): string {
  if (r === null) return "mọi x đều là nghiệm";
  if (!r.length) return "vô nghiệm";
  const s = [...r].sort((a, b) => (a.rational && b.rational ? Number(a.rational.n * b.rational.d - b.rational.n * a.rational.d) : 0));
  return s.map((x) => `${v} = ${x.text}`).join(" hoặc ");
}

/** Hai dòng liền nhau có tương đương không. */
export function sameMeaning(a: Line, b: Line): boolean {
  if (a.kind === "expr" || b.kind === "expr") {
    if (a.kind !== "expr" || b.kind !== "expr") throw new MathError("Dòng trên và dòng này không cùng dạng");
    return pEq(toPoly(a.e), toPoly(b.e));
  }
  if (a.kind === "eqs" && b.kind === "eqs" && a.eqs.length === 1 && b.eqs.length === 1 && proportional(diff(a.eqs[0]), diff(b.eqs[0]))) return true;
  return rootsKey(solve(a)) === rootsKey(solve(b));
}

/** Đã ở dạng kết quả cuối (x = số) chưa. */
export function isSolved(l: Line): boolean {
  if (l.kind === "empty") return true;
  return l.kind === "eqs" && l.eqs.every((e) => e.l.t === "x" && deg(toPoly(e.r)) <= 0 && isNumeral(e.r));
}
function isNumeral(e: Node): boolean {
  return e.t === "n" || (e.t === "neg" && isNumeral(e.a)) || (e.t === "/" && isNumeral(e.a) && isNumeral(e.b));
}
