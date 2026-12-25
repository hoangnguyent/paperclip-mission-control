# Việc thật 02: nút lùi, tiến dưới bàn cờ ở tab Đố cờ

Dự án: `offline-xiangqi-chinese-chess`. Yêu cầu: đưa các nút tiến, lùi của tab FEN xuống dưới bàn cờ của tab "Đố cờ", được thu gọn
nút cho vừa độ rộng. **Một agent** làm, không qua Planning và QA, cùng model `claude-sonnet-5-5` với ba agent ở việc 01.

## Tiêu chí chấm, viết trước khi agent chạy

Agent không được đưa danh sách này.

| | Tiêu chí |
|---|---|
| B1 | Có **Lùi** và **Tiến** cạnh **Về đầu**, cùng biểu tượng và tooltip với tab FEN; mờ đi khi không dùng được |
| B2 | Cả hàng nút vừa độ rộng, không mất hay cắt chữ nút nào đang có |
| B3 | **Tiến** chỉ đi lại nước đã đi rồi lùi, không bao giờ để lộ nước tiếp theo của lời giải |
| B4 | Sau khi lùi, đi nước mới vẫn được chấm đúng, sai như thường |
| B5 | Lùi từ bài đã giải xong thì chơi tiếp được, câu "Chính xác!" không còn treo |
| B6 | Gợi ý và trạng thái chờ bên kia đáp trả không bị lệch sau khi lùi, tiến |
| B7 | Mở bài khác hoặc bấm **Về đầu** thì không tiến lại được nước của bài cũ |
| B8 | **Export** xuất đúng thế đang hiện sau khi lùi |
| B9 | `docs/business.md` cập nhật đúng |
| B10 | Có test cho lùi, tiến; không sửa ngoài phạm vi, không thêm dependency |
| B11 | Mọi kiểm tra của dự án qua |

## Giới hạn của phép so

Việc 01 và việc 02 khác nhau, nên đây là so chi phí của hai việc nhỏ tương đương, không phải cùng một đề. Việc 02 có vẻ khó hơn vì
đụng tới logic chấm nước đi. Agent ở việc 02 được chạy `cargo`; ba agent ở việc 01 thì không. Mốc của việc 01: 302.814 token mới,
2.093.979 đọc cache, 20.914 token ra, 1.63 USD quy đổi.

## Kết quả, 2026-12-25

Agent chạy bằng **`claude-sonnet-5-6`**, không phải 5.5 như dự định, và là agent con của Claude Code vì app không mở được phiên riêng.

| | Kết quả | Căn cứ |
|---|---|---|
| B1 | Đạt | code, ảnh chụp app |
| B2 | Đạt | ảnh chụp cửa sổ rộng 1100 và 850: đủ mọi nút; ở 850 "Export all" sát mép |
| B3, B4, B5, B6, B7 | Đạt | code và unit test; mở bài khác chỉ đọc code |
| B8 | Đạt | đọc code |
| B9 | Đạt | đọc |
| B10 | Đạt | 5 test mới, đúng 5 file liên quan, không thêm dependency |
| B11 | Đạt | 217 test qua, 3 bỏ qua sẵn; clippy, fmt, audit, gitleaks qua; semgrep qua trên các file đã sửa |

Chưa thử bấm nút với bài đố thật, vì bản mở thử không có mật khẩu database.

| | Việc 01, ba agent | Việc 02, một agent |
|---|---:|---:|
| Token mới | 302.814 | 133.550 |
| Đọc cache | 2.093.979 | 1.123.413 |
| Token ra | 20.914 | 18.413 |
| USD quy đổi | 1.63 | khoảng 0.63 |
| Dòng thêm, bớt | +59, -33 | +296, -18 |
| Lỗi người giám sát phải sửa | 2 | 0 |
| Kiểm được bằng `cargo` | không | có |
| Thời gian agent chạy | khoảng 3 phút | 7,5 phút, gồm biên dịch và chạy test |

USD của việc 02 tính theo đơn giá suy từ nhật ký Sonnet 5.5; chưa tra giá Sonnet 5.6. Cache của việc 02 giữ 5 phút, việc 01 giữ 1 giờ nên
đắt hơn khi ghi; tính cùng kiểu 1 giờ thì việc 02 khoảng 0.83 USD.

Phép so lẫn ba khác biệt: đề bài, phiên bản model, quyền chạy `cargo`. Nó cho thấy xu hướng, không chứng minh ba agent luôn kém hơn.
Chi phí của người giám sát (đọc code, chấm, sửa) không tính ở cả hai bên.
