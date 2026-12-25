# Hệ thống đang chạy trên máy này: mốc so sánh cho AMC

Nguồn: đọc `../ai-study-and-classify` (`docs/03`, `06`, `07`, `08`, `notes/15`), lướt danh sách hàm của `scripts/hub.py`
(1.054 dòng) và `scripts/studio_runner.py` (264 dòng). Không sửa gì ở repo đó.

## Đã có và đã chạy thật

| Nhu cầu của AMC | Hiện có | Bằng chứng |
|---|---|---|
| Một ô chat | Người dùng chỉ nói với `animation-company` | Lệnh Sĩ 2026-12-24: 7 lần gõ, 1 cửa sổ, so với 31 lần, 3 cửa sổ ở lệnh Tốt (`docs/07` §4) |
| Chuyển tin không tốn LLM | `hub.py` định tuyến bằng script, 0 token | `docs/06` §1 |
| Giao việc nền | `studio_runner.py` gọi `claude -p`, `--resume` ở cổng duyệt | `docs/07` §3 |
| Xác nhận nhận việc | Giao ước thư G1–G7; xưởng xác nhận sau 36 giây | `docs/08`, `docs/07` §4 |
| Trần chi tiêu | 85% hạn mức; 25 USD quy đổi mỗi lượt xưởng | `docs/06` §3, `docs/07` |
| Phê duyệt | H0, cổng 1–3, H1 | `docs/03`, `docs/05` |

## Chưa có

1. **Không nhìn được bên trong khi đang chạy.** Bộ chạy lấy kết quả JSON khi phiên kết thúc.
2. **Không biết khi nào mình bị cần** nếu không nhìn cửa sổ (`docs/07` §4, kết luận 3).
3. Trạng thái nằm rải ở file; không có bảng tổng quan.
4. Danh tính bên gửi không chứng minh được (`docs/06` §5).

## Ràng buộc rút ra

- Chỉ dùng gói thuê bao, không dùng API trả phí theo token. Chi phí tính bằng USD là **quy đổi**, nên ngân sách của AMC
  phải tính được theo hạn mức gói.
- Máy Windows 11, 27,8 GB RAM. Ngày 2026-12-24 máy đã hết RAM trong 3 giờ 20 phút khi dựng hình. Nền tảng nặng là
  rủi ro thật.
- Phiên nền gần như rỗng vẫn tốn khoảng 45 nghìn token. Mỗi lần đánh thức agent đều có giá.
- Phản ví dụ KN-015: bộ não chuyển một quyết định duyệt sai so với lời người dùng. **Phê duyệt không được đi qua
  một LLM trung gian.**
- Trước đây bạn đã loại Paperclip (`docs/01` mục D) vì khi đó bài toán là một dây chuyền sáu vai trên một máy. Brief AMC
  là bài toán khác, nên được xét lại, nhưng lý do cũ vẫn đúng nếu AMC chỉ phục vụ dây chuyền đó.
