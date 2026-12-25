# Việc thật 01: bỏ nút "Nạp FEN" ở tab FEN cờ tướng

Dự án: `offline-xiangqi-chinese-chess`, nhánh `develop`, commit `685ea65`. Agent làm trên **bản sao** từ git ở
`D:\docker_volume\amc-poc\paperclip\poc-work\todo-cli`; bản gốc không bị đụng.

## Tiêu chí chấm, viết trước khi agent chạy

Agent không được đưa danh sách này. Phần lớn suy ra được từ yêu cầu và từ tài liệu bên cờ vua.

| | Tiêu chí |
|---|---|
| A1 | Dán FEN hợp lệ thì bàn cờ đổi ngay, không cần bấm |
| A2 | Nút "Nạp FEN" và hằng `LOAD_FEN` không còn |
| A3 | FEN sai: bàn cờ giữ nguyên, hiện lý do |
| A4 | Xoá trống ô nhập: không báo lỗi khó chịu, bàn cờ giữ nguyên |
| A5 | Sửa phần đuôi FEN không đổi thế cờ thì giữ nguyên các nước đã đi |
| A6 | Nạp thế mới vẫn xoá mũi tên và đặt lại lỗi engine như cũ |
| A7 | `docs/business.md` cập nhật theo |
| A8 | Không sửa ngoài phạm vi, không thêm dependency |
| A9 | `cargo test`, `cargo clippy`, `cargo fmt --check` qua trên máy thật (người giám sát chạy, vì container không có Rust) |

Đo thêm: số lượt, token, số lần người dùng phải can thiệp, và người dùng thấy thiếu gì khi theo dõi.

## Kết quả, 2026-12-25

Kiểm trên bản sao riêng trên máy thật, từ commit `685ea65` cộng ba file agent sửa. Giao diện **chưa mở thử**.

| | Kết quả | Căn cứ |
|---|---|---|
| A1 | Đạt | đọc code |
| A2 | Đạt | tìm trong `src`, `docs` |
| A3 | Đạt | đọc code; unit test phần nhận ra FEN sai |
| A4 | Đạt | đọc code; unit test phần ô trống |
| A5 | Đạt | đọc code; unit test phần so thế cờ |
| A6 | Đạt | đọc code |
| A7 | **Đạt một phần** | tài liệu ghi lý do lỗi hiện "under the input"; thật ra nó ở cuối bảng bên phải, dưới phần engine |
| A8 | Đạt | chỉ `src/main.rs`, `src/text.rs`, `docs/business.md` |
| A9 | **Chưa đạt** | clippy sạch, 212 test qua, 3 test bỏ qua sẵn; `cargo fmt --check` báo lỗi ở unit test mới, nên hook pre-commit của dự án sẽ chặn |

Hành vi khác trước: đi vài nước rồi dán lại đúng FEN cũ thì các nước đi được giữ, bàn cờ không về thế đã dán. Bên cờ vua cũng
vậy. Muốn quay về thì bấm "Về đầu".

| Agent | Lượt | Token mới | Đọc cache | Token ra | USD quy đổi |
|---|---:|---:|---:|---:|---:|
| Planning | 4 | 142.360 | 1.037.321 | 11.372 | 0.79 |
| Coding | 1 | 82.533 | 720.138 | 6.433 | 0.47 |
| QA | 1 | 77.921 | 336.520 | 3.109 | 0.38 |
| **Tổng** | **6** | **302.814** | **2.093.979** | **20.914** | **1.63** |

- Lập kế hoạch 52 giây. Từ lúc duyệt tới lúc Planning báo xong: dưới hai phút.
- QA nói "không chạy lệnh" nhưng đã chạy `ls`, `grep`, `sed -n` qua Bash, dù danh sách cho phép chỉ có lệnh unittest. Vậy giới hạn Bash
  hiện tại **không chặn được lệnh đọc file**. Chưa thử đọc `/proc`.
- QA báo "đạt toàn bộ", nhưng có ghi rõ là chưa build. Hai lỗi ở A7 và A9 đều lọt qua QA.
- Planning lần này có tóm tắt kết quả QA ngay trong chat, tốt hơn lần Todo CLI.
