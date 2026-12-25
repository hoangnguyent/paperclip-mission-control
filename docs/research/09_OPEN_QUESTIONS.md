# 09 — Câu hỏi còn mở

Mã bằng chứng: [sổ bằng chứng](../../notes/evidence.md).

## Bạn quyết

1. ~~Phạm vi~~ **Đã chốt 2026-12-24: nhiều dự án.** Đi theo B1.
   **Làm rõ 2026-12-25:** không phải một ô chat ôm nhiều dự án. Mô hình chọn: 1 Docker / 1 nhóm agent / 1 dự án phức tạp.
   Về sau có thể là 1 Docker, một database giữ nhiều context, chuyển qua lại giữa nhiều nhóm agent.
   Chi tiết: [mô hình vận hành](11_MO_HINH_VAN_HANH.md).
2. AMC sẽ **thay** hub hiện tại, hay chạy song song? Đề xuất: song song tới hết PoC.
3. Có cần dùng từ máy khác hoặc điện thoại không? Nếu có thì phải bật đăng nhập và mạng riêng ngay từ đầu.

## Chỉ chạy thử mới biết

| Câu hỏi | Vì sao chưa biết |
|---|---|
| Paperclip chạy trên Windows thuần được không? | Bộ cài không nêu (P39); mã có xử lý `win32`, CI chỉ thấy lane Windows cho runner, và lane đó ghi Windows chưa có "verified process launch" |
| RAM thực tế của Paperclip và của Langfuse bản một người | Chưa chạy |
| Gói thuê bao có ổn khi nhiều agent chạy cùng lúc? | P28 chỉ cho thấy cách phân loại |
| Token nền mỗi lần đánh thức agent | Trên hub là khoảng 45 nghìn; với Paperclip chưa rõ |
| Tắt P27 thì phiên nền có kẹt chờ xác nhận không? | Tài liệu nêu lựa chọn, chưa thử |
| Bốn chỗ gãy với Langfuse có đúng như phân tích? | Suy ra từ mã, chưa gửi trace thật |
| Độ trễ của sự kiện live | Chưa đo |

## Giả định chưa kiểm

- Advisory: 10 trên 12 mục ghi đã vá ở 2026.416.0. Hai mục không ghi bản vá: DNS rebinding (chế độ `authenticated` +
  `private` có kiểm Host) và Codex dùng Gmail nối sẵn (chưa rõ đã vá; xem `poc/phase0/README.md`).
- API dùng cho Inspector ổn định qua vài bản phát hành.
- `session_id_after` của run khớp `session.id` trong trace Claude, đủ để ghép hai bên.
- CCAM bắt được phiên `claude -p` do bộ chạy xưởng khởi động. Hook thường chạy ở chế độ này, nhưng chưa thử.

## Chưa tìm hiểu đủ

- Màn hình giám sát và human-input của Dify; kế thừa của Flowise.
- Phoenix, Omnara, Temporal: chỉ lấy metadata.
- Điều khoản dùng gói thuê bao Claude và Codex cho agent chạy tự động liên tục. **Nên đọc trước khi mở rộng.**
