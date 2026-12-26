# ROOTING, bản demo

Demo cho VNPT AI Hackathon 2026, Track 1 The Dreamer, đề Giáo dục. Đội Fantastic Three.

Luồng: bài làm → dòng sai đầu tiên → khóa dự đoán → hai câu kiểm chứng → kết luận → học sinh tự sửa cùng AI → quiz mới, tối đa 3 vòng.

## Đưa lên Vercel

Cách 1, từ máy tính (cần Node 20 trở lên):

```bash
npm install
npx vercel          # đăng nhập, bấm Enter để nhận các lựa chọn mặc định
npx vercel --prod   # lấy đường dẫn chính thức
```

Cách 2: đẩy thư mục này lên một repo GitHub, vào vercel.com, chọn Add New Project rồi chọn repo. Không cần chỉnh gì.

Thêm key ở Project Settings → Environment Variables, sau đó **deploy lại** thì key mới có hiệu lực. Không commit key vào repo.

## Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `VNPTAI_API_KEY`, `VNPTAI_BASE_URL`, `VNPTAI_MODEL` | Đủ cả ba thì ROOTING dùng VNPT AI trước. Dịch vụ phải theo chuẩn `chat/completions`; `VNPTAI_BASE_URL` là phần đứng trước `/chat/completions`. |
| `VNPTAI_VISION_MODEL` | Model VNPT đọc được ảnh, nếu có. |
| `OPENROUTER_API_KEY` | Dự phòng. Mặc định chỉ gọi model miễn phí. |
| `OPENROUTER_MODEL`, `OPENROUTER_VISION_MODEL` | Model gọi trước, cách nhau bằng dấu phẩy. Danh sách miễn phí mặc định vẫn là dự phòng. |

Không có key nào thì trang vẫn chạy: chẩn đoán, dự đoán, kết luận, quiz và gợi ý có sẵn đều do bộ kiểm chứng tính. Chỉ đọc ảnh và lời gợi ý tự nhiên của AI là cần model.

## Phần nào chạy thật, phần nào chưa

- **Chạy thật:** so từng dòng bằng số hữu tỉ chính xác, 15 quy tắc sai, sinh và chọn câu hỏi, mã khóa SHA-256, luật kết luận, bộ lọc tin nhắn AI, quiz 3 vòng, phiếu in, mã QR.
- **Dữ liệu mẫu:** 16 bài của lớp 8A do nhóm tự viết. Chữ viết tay là phông chữ.
- **Chưa nối:** VNPT SmartReader và SmartBot. Điểm nối là `lib/llm.ts`.
- **Khác với proposal:** bản demo viết bằng TypeScript để chạy trọn trên Vercel, chưa dùng FastAPI, SymPy và PostgreSQL. Dữ liệu lưu trong trình duyệt, nên hai máy không thấy bài của nhau; mã QR mang theo bài làm để điện thoại mở được. Kiểm tra lại sau 7 ngày chưa có.
- **Giới hạn:** đại số một ẩn; chưa hỗ trợ ẩn ở mẫu và căn thức.

## Kiểm thử

```bash
npm test
npm run dev
```

### Thử với model thật

Cần `OPENROUTER_API_KEY` trong `.env.local` và `npm run dev` đang chạy ở cửa sổ khác.

1. Đặt ảnh vào `thu-model/` (thư mục này không được commit): `bai1.jpg`, `bai2.jpg`… Chỉ dùng bài do người từ 18 tuổi viết, không ghi tên, vì ảnh được gửi tới dịch vụ model.
2. Mỗi ảnh kèm một file cùng tên đuôi `.txt`: dòng đầu là đề, các dòng sau chép đúng những gì viết trên giấy, kể cả lỗi.
3. Chạy trên macOS:

```bash
npm run thu -- anh     # so từng dòng máy đọc với giấy, báo nếu model sửa hộ lỗi
npm run thu -- goi-y   # 5 lượt gợi ý trên HS-07, có lượt xin đáp án
```
