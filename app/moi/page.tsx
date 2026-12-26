"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { diagnose } from "@/lib/diagnose";
import { useStore } from "@/lib/store";
import { MathInput } from "@/components/ui";
import { providerName, useStatus } from "@/components/Header";

export default function Moi() {
  const { add } = useStore(), go = useRouter(), st = useStatus();
  const [bmp, setBmp] = useState<ImageBitmap | null>(null), [mask, setMask] = useState(12), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [p, setP] = useState(""), [l, setL] = useState(["", ""]), [unsure, setUnsure] = useState<number[]>([]);
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current; if (!c || !bmp) return;
    const k = Math.min(1, 1500 / Math.max(bmp.width, bmp.height));
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const g = c.getContext("2d")!; g.drawImage(bmp, 0, 0, c.width, c.height);
    g.fillStyle = "#16313a"; g.fillRect(0, 0, c.width, (c.height * mask) / 100);
  }, [bmp, mask]);
  const pick = async (f?: File) => { if (!f) return; setErr(""); try { setBmp(await createImageBitmap(f, { imageOrientation: "from-image" })); } catch { setErr("Không mở được ảnh này. Dùng ảnh JPG hoặc PNG."); } };
  const small = () => { const c = cv.current!, o = document.createElement("canvas"), k = Math.min(1, 800 / c.width); o.width = c.width * k; o.height = c.height * k; o.getContext("2d")!.drawImage(c, 0, 0, o.width, o.height); return o.toDataURL("image/jpeg", 0.7); };
  const read = async () => {
    setBusy(true); setErr("");
    try {
      const res = await fetch("/api/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image: cv.current!.toDataURL("image/jpeg", 0.85) }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error === "no_provider" ? "Chưa nối model đọc ảnh. Nhập tay các dòng bên cạnh để chấm tiếp." : j.error);
      setP(j.problem); setL([...j.lines, ""]); setUnsure(j.unsure ?? []);
    } catch (e) { setErr((e as Error).message || "Mất kết nối. Thử lại."); }
    setBusy(false);
  };
  const lines = l.map((x) => x.trim()).filter(Boolean);
  const err2 = useMemo(() => { if (!p.trim()) return ""; try { diagnose(p, lines); return ""; } catch (e) { return `Đề: ${(e as Error).message}`; } }, [p, lines]);
  const save = () => go.push(`/bai/${add(p.trim(), lines, bmp ? "anh" : "go", bmp ? small() : undefined)}`);
  return (
    <div className="page">
      <p className="crumb"><Link href="/lop">Lớp 8A</Link></p><h1>Thêm bài làm</h1>
      <div className="split even">
        <section className="upload">
          <h2>Ảnh bài làm</h2>
          {!bmp ? <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}><input type="file" accept="image/*" capture="environment" onChange={(e) => pick(e.target.files?.[0])} /><strong>Chụp hoặc chọn ảnh</strong><span>Một bài, đủ sáng, chữ nằm ngang</span></label> : <>
            <canvas ref={cv} aria-label="Ảnh bài làm, phần tên đã che" />
            <label className="mask">Che tên học sinh ở đầu trang<input type="range" min={0} max={40} value={mask} onChange={(e) => setMask(+e.target.value)} /></label>
            <div className="row"><button className="btn" onClick={read} disabled={busy}>{busy ? "Đang đọc từng dòng" : "Đọc bài từ ảnh"}</button><button className="btn ghost" onClick={() => setBmp(null)}>Chọn ảnh khác</button></div>
          </>}
          {err && <p className="alert" role="alert">{err}</p>}
          <p className="fine">{st?.vision ? `Ảnh được gửi tới ${providerName(st.vision)} để đọc chữ. ` : ""}Bản demo chỉ dùng bài do nhóm hoặc người từ 18 tuổi tự viết. Không tải bài của học sinh thật.</p>
        </section>
        <section className="editor">
          <h2>Các dòng trong bài</h2>
          {unsure.length > 0 && <p className="alert" role="status">Máy đọc chưa chắc {unsure.map((i) => `dòng ${i + 1}`).join(", ")}. Thầy cô so lại với ảnh trước khi tìm dòng sai.</p>}
          <label>Đề<MathInput label="Đề" placeholder="(x + 3)² = x² + 4x + 13" value={p} onChange={setP} /></label>
          {l.map((x, i) => <label key={i} data-unsure={unsure.includes(i) || undefined}>Dòng {i + 1}<MathInput label={`Dòng ${i + 1}`} value={x} note={unsure.includes(i) ? "Máy chưa chắc dòng này. Sửa lại nếu khác ảnh, giữ nguyên lỗi của em." : undefined} onChange={(t) => { const c = l.map((y, j) => (j === i ? t : y)); if (i === l.length - 1 && t && c.length < 14) c.push(""); setL(c); }} /></label>)}
          {err2 && <p className="field-note">{err2}</p>}
          <p className="fine">Chép đúng những gì em viết, kể cả chỗ sai. Bản demo đọc được đại số một ẩn lớp 8–9: khai triển, rút gọn và phương trình.</p>
          <button className="btn" disabled={!p.trim() || !lines.length || !!err2} onClick={save}>Tìm dòng sai</button>
        </section>
      </div>
    </div>
  );
}
