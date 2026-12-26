/** Làm sạch kết quả đọc ảnh của model. Chỉ đổi cách viết ký hiệu, không sửa nội dung. */
const MAX_LINES = 14;
const str = (v: unknown) => String(v ?? "").replace(/[$\\]/g, "").replace(/\^\{?2\}?/g, "²").replace(/\^\{?3\}?/g, "³").replace(/-/g, "−").slice(0, 160).trim();

export function cleanRead(j: { problem?: unknown; lines?: unknown; unsure?: unknown }): { problem: string; lines: string[]; unsure: number[] } {
  const marked = new Set<unknown>(Array.isArray(j.unsure) ? j.unsure : []);
  // Gắn dấu "không chắc" vào từng dòng trước khi bỏ dòng trống, để số thứ tự không bị lệch.
  // Dòng trống mà model không chắc là dòng nó thấy nhưng không đọc nổi, nên phải giữ lại.
  const rows = (Array.isArray(j.lines) ? j.lines : []).map((l, i) => ({ text: str(l), unsure: marked.has(i) })).filter((r) => r.text || r.unsure).slice(0, MAX_LINES);
  return { problem: str(j.problem), lines: rows.map((r) => r.text), unsure: rows.flatMap((r, i) => (r.unsure ? [i] : [])) };
}
