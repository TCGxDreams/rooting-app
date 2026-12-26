/**
 * Gọi lần lượt nhiều dịch vụ và lấy câu trả lời dùng được đầu tiên.
 * Dịch vụ lỗi thì đổi ngay. Dịch vụ quá `gapMs` chưa trả lời thì gọi thêm dịch vụ kế tiếp, không bỏ cái đang chạy.
 */
export function hedge<T>(calls: ((signal: AbortSignal) => Promise<T | null>)[], o: { gapMs: number; budgetMs: number }): Promise<T | null> {
  return new Promise((resolve) => {
    const stop = new AbortController();
    let next = 0, running = 0, over = false, gap: ReturnType<typeof setTimeout> | undefined;
    const finish = (v: T | null) => { if (over) return; over = true; clearTimeout(gap); clearTimeout(end); resolve(v); stop.abort(); };
    const end = setTimeout(() => finish(null), o.budgetMs);
    const start = () => {
      clearTimeout(gap);
      if (over) return;
      if (next >= calls.length) { if (!running) finish(null); return; }
      const call = calls[next++]; running++;
      if (next < calls.length) gap = setTimeout(start, o.gapMs);
      call(stop.signal).catch(() => null).then((v) => { running--; if (v !== null) finish(v); else start(); });
    };
    start();
  });
}
