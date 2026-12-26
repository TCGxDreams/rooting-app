import test from "node:test";
import assert from "node:assert/strict";
import { cleanRead } from "../lib/read";
test("giữ nguyên lỗi của học sinh, chỉ chuẩn hóa ký hiệu", () => {
  assert.deepEqual(cleanRead({ problem: "$(x+3)^2 = x^{2}+4x+13$", lines: ["x^2+9 = x^2+4x+13", "-4 = 4x"], unsure: [] }),
    { problem: "(x+3)² = x²+4x+13", lines: ["x²+9 = x²+4x+13", "−4 = 4x"], unsure: [] });
});
test("dòng không chắc vẫn trỏ đúng sau khi bỏ dòng trống", () => {
  const r = cleanRead({ problem: "2x = 4", lines: ["", "2x = 5", " ", "x = 3"], unsure: [3] });
  assert.deepEqual(r.lines, ["2x = 5", "x = 3"]);
  assert.deepEqual(r.unsure, [1]);
});
test("dòng trống mà model không chắc thì giữ lại để giáo viên điền", () => {
  assert.deepEqual(cleanRead({ problem: "2x = 4", lines: ["2x = 5", ""], unsure: [1] }), { problem: "2x = 4", lines: ["2x = 5", ""], unsure: [1] });
});
test("bỏ chỉ số vô lý từ model", () => {
  assert.deepEqual(cleanRead({ problem: "2x = 4", lines: ["x = 2"], unsure: [0, 0, 7, -1, 1.5, "a", null] }).unsure, [0]);
  assert.deepEqual(cleanRead({ problem: "2x = 4", lines: "x", unsure: 3 }), { problem: "2x = 4", lines: [], unsure: [] });
});
