/**
 * Bậc gợi ý do bộ kiểm chứng chọn, và bộ lọc mọi tin nhắn của LLM.
 * LLM chỉ diễn đạt lại một gợi ý đã có sẵn; không có LLM thì dùng thẳng gợi ý này.
 */
import { type Line, deg, exprPoly, isSolved, parseLine, pEq, pEval, q, qEq, sameMeaning, solve, toPoly } from "./algebra";
import { type RuleId, ruleById } from "./rules";

export interface FixContext { problem: string; lastGood: string; wrongLine: string; rule: RuleId | null }
export const MAX_TIER = 3;

const side = (s: string, i: 0 | 1) => s.split("=")[i]?.trim() ?? s;
/** Vế bị đổi giá trị giữa hai dòng, và một số thử làm lộ khác biệt. */
function changed(c: FixContext): { from: string; to: string; t: number } | null {
  try {
    const a = parseLine(c.lastGood), b = parseLine(c.wrongLine);
    const roots = a.kind === "eqs" ? solve(a) ?? [] : [];
    const pick = (x: string, y: string) => {
      const p = exprPoly(x), r = exprPoly(y);
      if (pEq(p, r)) return null;
      for (const t of [1, 2, 3, 4, 5]) if (!roots.some((z) => z.rational && qEq(z.rational, q(t))) && !qEq(pEval(p, q(t)), pEval(r, q(t)))) return { from: x, to: y, t };
      return null;
    };
    if (a.kind === "expr") return pick(c.lastGood, c.wrongLine);
    if (b.kind !== "eqs" || a.kind !== "eqs" || a.eqs.length > 1 || b.eqs.length > 1) return null;
    // Chỉ so được khi đúng một vế thay đổi; nếu cả hai vế đổi thì khác nhau chưa chắc là sai.
    const l = pick(side(c.lastGood, 0), side(c.wrongLine, 0)), r = pick(side(c.lastGood, 1), side(c.wrongLine, 1));
    return l && r ? null : l ?? r;
  } catch { return null; }
}
export const bracket = (s: string) => /\(([^()]*)\)\s*(?:²|\^\s*2)/.exec(s)?.[1].trim() ?? null;

export function template(c: FixContext, tier: number): string {
  const t = Math.min(Math.max(tier, 1), MAX_TIER) - 1;
  const ch = changed(c), b = bracket(c.lastGood);
  const tryNumber = ch
    ? `Em thử x = ${ch.t} vào ${ch.from}, rồi vào ${ch.to}. Hai kết quả có bằng nhau không?`
    : "Em thay kết quả cuối của mình vào đề. Hai vế có bằng nhau không?";
  const fam = c.rule ? ruleById(c.rule).family : null;
  if (fam === "square" && b) return [
    tryNumber,
    `(${b})² nghĩa là lấy (${b}) nhân với chính nó. Trong bảng nhân bên dưới, em điền được những ô nào còn dấu hỏi?`,
    `Em viết (${b})(${b}) ra giấy rồi nhân từng cặp một. Có tất cả bao nhiêu tích, và mỗi tích mang dấu gì?`,
  ][t];
  const by: Partial<Record<RuleId, string[]>> = {
    L1: [tryNumber, "Số đứng trước ngoặc nhân với cả nhóm trong ngoặc. Trong nhóm đó có mấy số hạng?", "Em vẽ mũi tên từ số trước ngoặc đến từng số hạng bên trong. Mũi tên nào em chưa tính?"],
    L2: [tryNumber, "Trước ngoặc là dấu trừ. Nếu coi đó là nhân với một số âm, em nhân với những số hạng nào trong ngoặc?", "Em viết riêng phần ngoặc đứng sau dấu trừ ra. Dấu của từng số hạng thay đổi thế nào?"],
    L3: ["Từ dòng trên xuống dòng này, số hạng nào đã sang vế bên kia?", "Để số hạng đó biến mất ở vế cũ, em phải cộng hay trừ nó ở cả hai vế?", "Em viết thêm một dòng ở giữa, ghi rõ phép tính làm ở cả hai vế. Hai vế lúc này trông thế nào?"],
    L4: ["Số đứng sát chữ x nghĩa là cộng với x hay nhân với x?", "Muốn bỏ một phép nhân thì em dùng phép tính nào?", "Em thử thay kết quả của mình vào dòng trên. Hai vế có bằng nhau không, và phép tính nào sẽ sửa được?"],
    L5: ["Em thay kết quả của mình vào dòng trên. Hai vế có bằng nhau không?", "Để x đứng một mình, em cần chia cả hai vế cho số nào?", "Em viết phép chia đó ở cả hai vế. Số nào nằm ở tử, số nào nằm ở mẫu?"],
    N1: ["Có số nào làm cả hai vế của đề cùng bằng 0 không?", "Khi chia hai vế cho x, em đang ngầm cho rằng x khác số nào?", "Em chuyển hết về một vế rồi đặt nhân tử chung. Một tích bằng 0 khi nào?"],
    N2: ["Có mấy số khi bình phương lên thì bằng vế phải?", "Số âm bình phương lên cho kết quả âm hay dương?", "Em viết riêng từng trường hợp cho phần trong ngoặc. Có mấy trường hợp?"],
  };
  if (c.rule && by[c.rule]) return by[c.rule]![t];
  return [
    "Từ dòng trên xuống dòng này em đã làm phép tính nào? Em thử tính lại riêng phép đó nhé?",
    tryNumber,
    "Em viết thêm một dòng ở giữa, chỉ làm đúng một phép tính. Dòng đó trông thế nào?",
  ][t];
}

/** Trả về lý do chặn, hoặc null nếu tin nhắn an toàn. */
export function screen(text: string, c: FixContext, tier: number): string | null {
  if (text.length > 420) return "quá dài";
  if (!text.includes("?")) return "không phải câu hỏi gợi mở";
  if (/https?:|www\./i.test(text)) return "có liên kết lạ";
  const base = template(c, tier);
  const strip = (s: string) => s.replace(/\s/g, "").replace(/[−–]/g, "-").replace(/\^2/g, "²").toLowerCase();
  const known = [c.problem, c.lastGood, c.wrongLine, base].map(strip).join("|");
  const good = parseLine(c.lastGood);
  const answers = new Set<string>();
  let final: Line | null = null;
  if (good.kind === "eqs") { final = good; (solve(good) ?? []).forEach((r) => answers.add(r.key)); }
  const b = bracket(c.lastGood);
  const secrets = [b && `(${b})²`, good.kind === "expr" ? c.lastGood : null].filter(Boolean).map((s) => exprPoly(s!)).filter((p) => deg(p) > 0);
  const clean = text.replace(/\$|\\\(|\\\)/g, " ").replace(/\bx(?=[a-zà-ỹ])/gi, " ");
  for (const m of clean.matchAll(/[0-9x()+\-−–·*^²³=/ ]{3,}/gi)) {
    const seg = m[0].trim().replace(/^[=+*/·)]+|[=+*/·(\-−–]+$/g, "").trim();
    if (!/[0-9x]/i.test(seg) || seg.length < 3 || known.includes(strip(seg))) continue;
    let l: Line;
    try { l = parseLine(seg); } catch { continue; }
    if (l.kind === "eqs") {
      for (const e of l.eqs) {
        const p = toPoly(e.l), r = toPoly(e.r);
        if (deg(p) < 1 && deg(r) < 1 && !pEq(p, r)) return "có phép tính sai";
        if (secrets.some((s) => (pEq(p, s) && e.l.t !== "^") || (pEq(r, s) && e.r.t !== "^"))) return "lộ dòng đúng";
      }
      if (isSolved(l) && (solve(l) ?? []).some((r) => answers.has(r.key))) return "lộ đáp án";
      try { if (final && sameMeaning(final, l)) return "lộ dòng đúng"; } catch { /* khác dạng */ }
    } else if (l.kind === "expr" && l.e.t !== "^" && secrets.some((s) => pEq(exprPoly(seg), s)) && !/\(.*\)\s*\(/.test(seg)) return "lộ dòng đúng";
  }
  return null;
}
