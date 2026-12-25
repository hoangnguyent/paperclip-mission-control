# 01 — Tóm tắt điều hành

Ngày 2026-12-24. Mã như P32, L04 trỏ tới [sổ bằng chứng](../../notes/evidence.md). Đây là **phân tích tĩnh mã nguồn**;
chưa nền tảng nào được chạy thử.

## Kết luận

**Dùng Paperclip làm control plane, không sửa core. Viết một plugin AMC cho hai thứ còn thiếu: màn hình Inspector bốn ô
và ô chat hợp nhất. Chưa đưa Langfuse vào.** Chỉ chốt sau một PoC có tiêu chí dừng (file 08).

Điều kiện: AMC thật sự là nền tảng cho nhiều dự án, nhiều runtime. Nếu AMC chỉ phục vụ dây chuyền phim trên máy này,
hãy giữ hub hiện có và thêm một bảng quan sát nhẹ (phương án E); Paperclip khi đó quá nặng.

## Độ phủ yêu cầu

| Phương án | Theo tài liệu | Theo mã nguồn | Trong đó hỗ trợ trực tiếp | Đã chạy thử |
|---|---:|---:|---:|---:|
| Paperclip | 94% | **83%** (khoảng 68–83%) | 48% | 0%, UNKNOWN |
| Paperclip + Langfuse | không chấm | 83% | 48% | UNKNOWN |
| mission-control | không chấm | 61% | 15% | UNKNOWN |
| Hub hiện có + CCAM | không chấm | 59% | 10% | Hub đã chạy thật; CCAM UNKNOWN |

Con số đáng nhớ là **48%**: phần có sẵn và kiểm được trong mã. 35 điểm nữa cần cấu hình hoặc viết tích hợp.

## Phát hiện chính

1. **Paperclip đã có hơn giả định của brief**: chat với từng agent, hàng đợi chờ người (P24), cổng review do runtime áp
   (P17), chuyển giao nguyên tử (P22), lưu đầu vào thật của mỗi lần chạy (P06), sự kiện live (P08, P09).
2. **Langfuse không lấp khoảng trống nào của AMC lúc này.** Tự làm mới nhanh nhất 30 giây (L07), không nhận logs hay
   metrics (L02), và không đọc được token trong span gốc của Claude Code (L04).
3. **Paperclip mù với agent nó không khởi động.** Không có API nhận run event từ ngoài (P11); adapter HTTP chỉ trả về
   thành công hay thất bại (P31). Đây là khoảng trống thật so với nguyên tắc "framework agnostic".
4. **Inspector làm được bằng plugin**, nhưng quyền plugin không gồm đọc run (P32); phải gọi API từ phía UI (P34).

## Rủi ro lớn nhất

| Rủi ro | Vì sao | Cách giảm |
|---|---|---|
| Agent chạy bỏ qua xác nhận | Mặc định của adapter Claude (P27) | Container cô lập, đặt lại cấu hình, kiểm trong PoC |
| Lỗ hổng nền tảng | 5 advisory mức critical trong 2026, có RCE qua DNS rebinding | Chỉ loopback, ghim bản stable, cập nhật nhanh |
| Đổi quá nhanh | 580 migration từ tháng 3/2026; 12 bản phát hành từ 16/9 | Chỉ dùng API/plugin công khai, có test hợp đồng |
| Windows | Bộ cài chỉ nêu macOS, Linux, WSL2 (P39) | PoC trong container |

## Bước tiếp theo

1. Phạm vi đã chốt ngày 2026-12-24: nhiều dự án.
2. Cho phép chạy [PoC giai đoạn 0](../../poc/phase0/README.md) (cấu hình thuần, không viết code) trong container.
3. Chốt hoặc bỏ Paperclip theo tiêu chí ở file 08.
