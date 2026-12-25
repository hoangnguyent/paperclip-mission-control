# 04 — Audit tích hợp Langfuse

Commit `d2e93c55`. Mã bằng chứng: [sổ bằng chứng](../../notes/evidence.md).

## Trả lời ngắn

Langfuse là kho trace tốt. Nó ghép được với Paperclip **không cần sửa mã của bên nào**, nhưng cần một OpenTelemetry
Collector ở giữa để sửa dữ liệu. Với AMC ở giai đoạn này, lợi ích chưa bù được chi phí vận hành.

## Năng lực

| | |
|---|---|
| Nhận trace | OTLP (L01) và API riêng |
| Span lồng nhau, input/output, session | Có (L03) |
| Token, chi phí | Có (L03), với điều kiện thuộc tính đúng chuẩn (L04) |
| Truy vấn | API công khai, MCP |
| Thời gian thực | Không tìm thấy luồng đẩy cho trace; bảng tự làm mới nhanh nhất 30 giây (L07) |
| Chạy lại | Không: chỉ xem lại |

## Bốn chỗ gãy khi nối thẳng Paperclip vào Langfuse

| # | Chỗ gãy | Bằng chứng | Hậu quả | Sửa ở Collector |
|---|---|---|---|---|
| 1 | Paperclip gửi logs, Langfuse không có endpoint logs | P37, L02 | Mất log event | Bỏ hoặc chuyển logs đi nơi khác |
| 2 | Span Claude Code ghi `input_tokens`, `output_tokens` trần; Langfuse chỉ đọc `gen_ai.usage.*` | L04, [tài liệu Claude Code](https://code.claude.com/docs/en/monitoring-usage) | Token và chi phí trống | Đổi tên thuộc tính |
| 3 | Claude báo input **không gồm** cache; Langfuse trừ cache khỏi input | L05, tài liệu trên | Đổi tên đơn thuần thì **đếm thiếu input** | Đặt input = input + cache đọc + cache ghi |
| 4 | Trace Claude/Codex không có run id | P35, P36 | Không nối thẳng được trace với run | Ghép qua session id và thời gian |

Loại span cũng cần `gen_ai.operation.name` để Langfuse hiểu là lượt gọi model (L06).

Bốn điểm này suy ra từ mã và tài liệu. Chưa gửi trace thật để xác nhận.

## Cách tích hợp

| Cách | Khi nào hợp | Nhược điểm |
|---|---|---|
| Paperclip → Collector → Langfuse | Chạy qua Paperclip | Phải sửa bốn điểm trên |
| Plugin Langfuse chính thức cho Claude Code | Phiên chạy ngoài Paperclip | Dựa trên hook `Stop`: chỉ gửi sau khi hết lượt, không live |
| OTLP gốc của MAF | Agent tự viết | Ít việc nhất: đã đúng chuẩn (G04) |

## Tương quan dữ liệu đề xuất

Khoá chính là `amc.mission_id`, `amc.task_id`, `amc.run_id`, `amc.agent_id`. Với `claude -p`, Claude Code nhận
`TRACEPARENT` từ tiến trình cha, nên có thể nối trace qua agent. Paperclip có dùng
`traceparent`, nhưng chỉ cho span của server, plugin và nhà cung cấp sandbox; không tìm thấy chỗ nào truyền nó vào môi
trường của agent. Phiên Claude tương tác thì bỏ qua `TRACEPARENT` đầu vào.

## Rủi ro

- **Tài nguyên**: cấu hình tối thiểu Langfuse khuyến nghị cộng lại khoảng 25,5 GiB RAM, trong khi máy này có 27,8 GB.
  Bản dùng một người có thể chạy nhẹ hơn; chưa đo.
- **License**: nhật ký kiểm toán và thời hạn lưu dữ liệu chỉ có ở bản Enterprise tự host (L08).
- **Riêng tư**: trace chứa prompt và mã nguồn. Telemetry bật mặc định (L09).
- **Trùng nguồn sự thật**: chi phí có ở cả hai nơi. Phải chọn một; đề xuất Paperclip.

## Khi nào nên thêm Langfuse

Khi có ít nhất một điều: agent chạy bằng framework ngoài Paperclip cần trace sâu; cần đánh giá chất lượng prompt hàng
loạt; hoặc có máy chủ riêng để đặt nó. Vì đi qua OTLP nên thêm sau không phải làm lại.
