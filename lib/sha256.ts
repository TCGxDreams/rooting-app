/** SHA-256 đồng bộ, đủ cho mã khóa dự đoán. Có kiểm thử đối chiếu với node:crypto. */
export function sha256(s: string): string {
  const K: number[] = [], H: number[] = [];
  for (let n = 2, c = 0; c < 64; n++) {
    let prime = true;
    for (let i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break; }
    if (!prime) continue;
    const f = (x: number) => ((x - Math.floor(x)) * 2 ** 32) | 0;
    if (c < 8) H[c] = f(Math.sqrt(n));
    K[c++] = f(Math.cbrt(n));
  }
  const b = [...new TextEncoder().encode(s)], L = b.length * 8;
  b.push(0x80); while (b.length % 64 !== 56) b.push(0);
  for (let i = 7; i >= 0; i--) b.push(Math.floor(L / 2 ** (8 * i)) & 255);
  const r = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < b.length; o += 64) {
    const w: number[] = [];
    for (let i = 0; i < 64; i++) w[i] = i < 16 ? (b[o + i * 4] << 24) | (b[o + i * 4 + 1] << 16) | (b[o + i * 4 + 2] << 8) | b[o + i * 4 + 3]
      : ((r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10)) + w[i - 7] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 16]) | 0;
    let [A, B, C, D, E, F, G, I] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (I + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + w[i]) | 0;
      const t2 = ((r(A, 2) ^ r(A, 13) ^ r(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) | 0;
      I = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0;
    }
    [A, B, C, D, E, F, G, I].forEach((v, i) => { H[i] = (H[i] + v) | 0; });
  }
  return H.map((h) => (h >>> 0).toString(16).padStart(8, "0")).join("");
}
