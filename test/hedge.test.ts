import test from "node:test";
import assert from "node:assert/strict";
import { hedge } from "../lib/hedge";
const after = <T>(ms: number, v: T) => (s: AbortSignal) => new Promise<T>((ok, no) => { const t = setTimeout(() => ok(v), ms); s.addEventListener("abort", () => { clearTimeout(t); no(new Error("hủy")); }); });
test("model đầu treo thì model sau trả lời, và model treo bị hủy", async () => {
  let cancelled = false;
  const hang = (s: AbortSignal) => new Promise<string>((_, no) => s.addEventListener("abort", () => { cancelled = true; no(new Error("hủy")); }));
  const t = Date.now();
  assert.equal(await hedge([hang, after(10, "b")], { gapMs: 30, budgetMs: 2000 }), "b");
  assert.ok(Date.now() - t < 500); assert.ok(cancelled);
});
test("model đầu lỗi hoặc trả lời hỏng thì đổi ngay, không đợi", async () => {
  const t = Date.now();
  assert.equal(await hedge([async () => { throw new Error("429"); }, async () => null, after(5, "c")], { gapMs: 5000, budgetMs: 9000 }), "c");
  assert.ok(Date.now() - t < 500);
});
test("model đầu nhanh thì không gọi model sau", async () => {
  let n = 0;
  assert.equal(await hedge([after(5, "a"), async () => { n++; return "b"; }], { gapMs: 60, budgetMs: 1000 }), "a");
  await new Promise((r) => setTimeout(r, 90)); assert.equal(n, 0);
});
test("tất cả hỏng, hết giờ, hoặc không có model thì trả null", async () => {
  assert.equal(await hedge([async () => null, async () => { throw 0; }], { gapMs: 10, budgetMs: 500 }), null);
  assert.equal(await hedge([after(5000, "x")], { gapMs: 10, budgetMs: 40 }), null);
  assert.equal(await hedge([], { gapMs: 10, budgetMs: 40 }), null);
});
