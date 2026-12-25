# 05 — Ma trận khoảng trống

Thang: 0 không hỗ trợ · 1 có nền móng · 2 đạt được qua cấu hình hoặc tích hợp · 3 hỗ trợ trực tiếp, kiểm được.
Điểm có trọng số = trọng số × điểm / 3. Mã bằng chứng: [sổ bằng chứng](../../notes/evidence.md).

## Ba đánh giá tách biệt cho Paperclip

| # | Yêu cầu | Trọng số | A. Tài liệu | B. Mã nguồn | C. Chạy thử | Bằng chứng |
|---|---|---:|:-:|:-:|:-:|---|
| 1 | Quản lý agent | 15 | 3 | 3 | UNKNOWN | P01, P18 |
| 2 | Mission và task | 15 | 3 | 3 | UNKNOWN | P02–P04, P19 |
| 3 | Chat người–agent hợp nhất | 15 | 3 | 2 | UNKNOWN | P24, P25; theo từng agent |
| 4 | Thấy agent nói với nhau | 15 | 3 | 2 | UNKNOWN | P20, P22; nằm rải theo task |
| 5 | Live Inspector | 15 | 2 | 2 | UNKNOWN | P06–P10; thiếu màn hình bốn ô |
| 6 | Token, chi phí | 10 | 3 | 3 | UNKNOWN | P12, P13 |
| 7 | Quản trị, phê duyệt | 8 | 3 | 3 | UNKNOWN | P14–P19 |
| 8 | Liên thông framework | 4 | 3 | 2 | UNKNOWN | P29–P31 |
| 9 | Lịch sử, replay, audit | 3 | 2 | 2 | UNKNOWN | P04, P05; không có replay thật |
| | **Tổng** | 100 | **94,0** | **82,7** | **UNKNOWN** | |

## Diễn giải theo mã nguồn

| Loại | Điểm | Gồm |
|---|---:|---|
| Đã kiểm, hỗ trợ trực tiếp | 48,0 | Hàng 1, 2, 6, 7 |
| Tiềm năng, cần cấu hình hoặc tích hợp | 34,7 | Hai phần ba của hàng 3, 4, 5, 8, 9 |
| Thiếu | 17,3 | Một phần ba còn lại của các hàng đó |
| UNKNOWN theo mã nguồn | 0 | Mọi hàng đều đọc được mã |
| UNKNOWN khi chạy | 100 | Chưa chạy gì |

**Độ nhạy.** Hàng 3, 4, 5 là chỗ phán đoán chủ quan nhất. Nếu chấm chặt cả ba xuống 1 thì tổng còn 67,7. Vì vậy nên
đọc kết quả là "khoảng 68–83%", không phải 82,7%.

## So với các phương án khác (mã nguồn)

| # | Trọng số | Paperclip | + Langfuse | Langfuse riêng | mission-control | CCAM | Hub + CCAM |
|---|---:|:-:|:-:|:-:|:-:|:-:|:-:|
| 1 | 15 | 3 | 3 | 0 | 3 | 1 | 1 |
| 2 | 15 | 3 | 3 | 0 | 2 | 1 | 1 |
| 3 | 15 | 2 | 2 | 0 | 1 | 1 | 2 |
| 4 | 15 | 2 | 2 | 1 | 2 | 1 | 2 |
| 5 | 15 | 2 | 2 | 1 | 1 | 2 | 2 |
| 6 | 10 | 3 | 3 | 3 | 2 | 3 | 3 |
| 7 | 8 | 3 | 3 | 0 | 2 | 1 | 2 |
| 8 | 4 | 2 | 2 | 2 | 2 | 1 | 1 |
| 9 | 3 | 2 | 2 | 2 | 1 | 2 | 2 |
| **Tổng** | 100 | **82,7** | **82,7** | **24,7** | **60,7** | **46,0** | **58,7** |

Mức độ kiểm không đều: Paperclip và Langfuse được đọc sâu; mission-control và CCAM chỉ đọc các file then chốt; phần hub
dựa vào tài liệu và số đo của chính bạn. Chênh lệch dưới khoảng 5 điểm không có ý nghĩa.

Langfuse không làm tăng tổng điểm. Nó tăng **chiều sâu** ở hàng 8 cho agent chạy ngoài, nhưng không đủ để lên mức 3.

## Khoảng trống, xếp theo giá trị

| Khoảng trống | Hàng | Cách lấp |
|---|---|---|
| Ô chat hợp nhất gồm chat, câu hỏi, phê duyệt | 3 | Plugin trên API attention và chat |
| Inspector bốn ô có điều hướng theo handoff | 5 | Plugin trên API run và WebSocket |
| Dòng thời gian liên lạc toàn mission | 4 | Plugin, gộp comment và handoff |
| Trace của agent chạy ngoài | 8 | Adapter; sau này Collector |
| Chạy lại thật | 9 | Không làm ở AMC |
