# Kết quả PoC giai đoạn 0

## 2026-12-25: khởi động và cô lập (chưa có agent)

| Kiểm | Kết quả |
|---|---|
| Khởi động lần đầu trên thư mục mount Windows | Đạt; sẵn sàng sau 31 giây, trong đó 29 giây là database |
| Khởi động lại | Đạt, health 200 |
| Cổng | Chỉ `127.0.0.1:3100`; gọi qua IP mạng LAN không được; database không mở cổng |
| Quyền | uid 1000, không capability, `no-new-privileges` |
| Host lạ (DNS rebinding) | 403 |
| API khi chưa đăng nhập | 403 |
| Quyền file secret trên mount | 0600, thư mục 0700 |
| Database ra Internet | Bị chặn |
| Server ra Internet | Mở (cần cho Claude) |
| Server gọi dịch vụ trên máy | **Mở**: cổng 5432 và 3000 |
| Secret của server với tiến trình cùng user | **Đọc được** |
| Kết nối tự phát ra ngoài | Không thấy trong 50 giây lúc khởi động và 45 giây lúc rảnh, trừ database và các lần thử của chính tôi |
| RAM lúc rảnh | 530 MB + 135 MB |

## Đối chiếu tiêu chí

| | Trạng thái |
|---|---|
| K1 RAM, chạy ổn | **Đạt**: khoảng 940 MB sau khi chạy; chưa đo đỉnh khi agent đang chạy |
| K2 gói thuê bao | Claude đạt: 2 lượt chạy bằng gói, không API key. Codex chưa thử |
| K3 tắt bỏ-qua-quyền | **Đạt**: cả ba agent xong việc, không kẹt chờ xác nhận |
| K4 token | **Chưa chấm được**: có số của Paperclip, chưa có lượt chạy cùng yêu cầu trên hub để so |
| K5 loopback, telemetry | Đạt lúc rảnh; **chưa đo** kết nối ra ngoài khi agent chạy |
| K6 secret của server | **Chưa đạt**. Agent còn thừa kế thẳng `BETTER_AUTH_SECRET` và `DATABASE_URL` trong môi trường; cấu hình PoC ghi đè thành rỗng và cấm đọc `/proc`. QA chạy code do Coding viết nên vẫn còn đường đọc. Sửa tận gốc: chạy agent ở môi trường tách riêng |

Claude Code trong image là 2.1.346. Theo tài liệu của Paperclip, Opus 5.6 và Sonnet 5.6 cần 2.1.354 trở lên, nên PoC dùng
Sonnet 5.5 hoặc Haiku 5.5.

## 2026-12-25: Planning, 2 lượt chạy

| | Lượt 1 | Lượt 2 |
|---|---:|---:|
| Thời gian | 17 giây | 13 giây |
| Token mới (gồm ghi cache) | 70.867 | 16.946 |
| Token đọc cache | 137.474 | 192.711 |
| Token ra | 1.261 | 924 |
| Giá quy đổi | 0,31 USD | 0,10 USD |

- Quyền đúng như cấu hình: `dontAsk`, chỉ có Read, Glob, Grep và MCP; công cụ tự duyệt và gọi API tuỳ ý không xuất hiện.
  Chưa có lần nào agent thử vượt quyền, nên phần **từ chối** chưa được kiểm.
- Planning dừng ở thẻ xin duyệt, không tạo task con trước. Hai tin nhắn của người dùng (tiêu đề, mô tả) thành hai lượt chạy.
- **Tiếp tục phiên không hoạt động**: lượt 2 báo `No conversation found with session ID` rồi mở phiên mới. Mỗi lượt có `HOME` là
  thư mục tạm riêng, có thể là nguyên nhân. Hệ quả: mỗi lần đánh thức phải nạp lại ngữ cảnh.
- Sổ chi phí ghi 0 USD cho gói thuê bao, nên ngân sách của Paperclip không chặn được việc dùng quá hạn mức.
- Paperclip tự gắn thêm hai MCP (`Paperclip projects`, `Paperclip connections`) ngoài danh sách cho phép.
- Kế hoạch lần 1 lệch: thêm `delete` và README ngoài yêu cầu; giao QA viết test trong khi QA không có quyền sửa file.

### Lượt 3: sau khi người dùng duyệt

- 13 giây, 25.817 token mới, 203.447 đọc cache, 806 token ra, 0,13 USD quy đổi.
- **Việc từ chối quyền hoạt động**: `list_projects` ngoài danh sách cho phép bị chặn; agent ghi lý do vào comment rồi dừng,
  không tìm đường khác. Chưa tạo task nào.
- Nguyên nhân là cấu hình PoC thiếu: task tạo từ chat bắt buộc thuộc một project, mà Planning không có công cụ xem hay tạo
  project. Cách xử lý ít quyền nhất: người dùng tạo project và đưa ID cho Planning.

## 2026-12-25: trọn mission Todo CLI

Từ lúc duyệt xong với chỉ dẫn cuối tới lúc QA báo xong: dưới một phút, không ai chép tay giữa các agent.

| Agent | Lượt | Token mới | Đọc cache | Token ra | USD quy đổi |
|---|---:|---:|---:|---:|---:|
| Planning | 6 | 172.073 | 841.396 | 4.938 | 0.82 |
| Coding | 1 | 65.761 | 122.336 | 2.391 | 0.30 |
| QA | 1 | 64.411 | 122.076 | 374 | 0.27 |
| **Tổng** | **8** | **302.245** | **1.085.808** | **7.703** | **1.40** |

- Hai lượt Planning cuối chỉ để báo "task con đã xong": 35.800 token mới cho hai câu thông báo.
- Lỗi mất phiên lặp lại ở 4 trên 5 lần Planning được đánh thức lại đã xem log; lần nào cũng mở phiên mới.

### Kiểm độc lập (container riêng, không mạng)

- 5 trên 5 test qua, khớp lời QA. `add`, `list`, `done` chạy đúng; id sai trả mã lỗi; `delete` đã bị bỏ.
- **Lỗi mất dữ liệu mà QA không phát hiện**: `todos.json` hỏng thì `load` trả về danh sách rỗng, lần `add` kế tiếp ghi đè toàn bộ.
- Lỗi nhỏ: `add ""` tạo việc không có nội dung.
- QA chạy `ls; python3 -m unittest discover 2>&1`, tức có thêm `ls`. Claude Code tự cho qua lệnh chỉ đọc. **Chưa thử** nó có cho đọc
  `/proc` theo đường này không.

### Đối chiếu kịch bản

| | Kết quả |
|---|---|
| T1 đăng ký agent | Đạt |
| T2 tạo mission từ chat | Đạt sau khi người dùng tạo project tay và đưa ID |
| T3 phê duyệt | Đạt: không task nào chạy trước khi duyệt |
| T4 chuyển giao | Đạt: Coding xong thì QA tự chạy |
| T5, T6 Inspector | Thuộc giai đoạn 1 |
| T7 chi phí | Token từng lượt có đủ; sổ chi phí ghi 0 USD với gói thuê bao |
| T8 nhận kết quả ở một ô chat | Đạt một phần: Planning báo xong nhưng không trích được kết quả test, phải mở task |
| T9 liên thông | Chưa làm; mới có Claude |

Nhận xét của người dùng: không phải chạy qua lại nhiều ô chat là điểm tốt.
