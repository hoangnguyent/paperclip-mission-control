# 06 — Các phương án kiến trúc

Mã bằng chứng: [sổ bằng chứng](../../notes/evidence.md). Độ phủ lấy từ file 05. Công sức dùng cỡ tương đối:
S = một thành phần nhỏ; M = vài thành phần, có tích hợp; L = một hệ thống con; XL = cả một sản phẩm.

## Các phương án

- **A.** Paperclip + Langfuse + Communication Hub riêng + Inspector riêng.
- **B.** Mở rộng Paperclip. Tách hai biến thể: **B1** chỉ dùng plugin và API; **B2** fork và sửa core.
- **C.** Control plane tự viết + LangGraph/CrewAI + Langfuse.
- **D.** Nền khác: mission-control.
- **E.** Giữ hub hiện có + bảng quan sát CCAM. Không có trong brief; thêm vì đây là hệ thống đang chạy thật.

## So sánh

| Tiêu chí | A | **B1** | B2 | C | D | E |
|---|---|---|---|---|---|---|
| Độ phủ có sẵn | 83% | 83% | 83% | Thấp, chưa chấm | 61% | 59% |
| Công sức | L | **M** | L | XL | L | S |
| Độ phức tạp tích hợp | Cao | Trung bình | Trung bình | Cao | Trung bình | Thấp |
| Rủi ro nâng cấp | Trung bình | Trung bình | **Rất cao** | Thấp | Cao (alpha) | Thấp |
| Bảo trì dài hạn | Cao | Trung bình | Rất cao | Rất cao | Cao | Thấp đến trung bình |
| Bảo mật | Bề mặt rộng nhất | Nền có lịch sử lỗi nặng | Phải tự vá | Tự chịu hết | 9 advisory trong tháng 12 | Bề mặt nhỏ nhất |
| Khả năng mở rộng | Cao | Cao | Cao | Cao | Trung bình | Thấp |
| Vận hành | 6 dịch vụ trở lên | App và Postgres | Như B1 | Nhiều dịch vụ | Một app | Hai tiến trình nhẹ |
| Khoá vào nền | Trung bình | Trung bình | Cao | Thấp | Cao | Thấp, nhưng khoá vào Claude Code |
| License | MIT, trừ phần `ee/` | MIT | MIT | MIT | MIT | MIT |
| Tổng chi phí sở hữu | Cao | **Trung bình** | Cao | Rất cao | Trung bình đến cao | **Thấp** |

## Vì sao B1

1. Cùng độ phủ với A nhưng bỏ được Langfuse và một hub mới. Paperclip đã chuyển tin không cần LLM (P41) và có handoff (P22).
2. Hai khoảng trống lớn đều là **phần hiển thị**: dữ liệu đã có (P04–P10), chỗ cắm đã có (P33).
3. B2 không khả thi với một người: 580 migration trong chưa đầy mười tháng.
4. C tự viết lại đúng 48 điểm mà Paperclip đã có.
5. D có hợp đồng nhận run rất hay (M02) nhưng phần liên thông framework chỉ là vỏ (M01), chat cần OpenClaw (M04).

## Khi nào chọn E thay vì B1

E thắng nếu cả ba điều đúng: chỉ một người dùng, chỉ Claude Code và Codex, và không cần quản lý task tập trung. Đó là mô tả
của dây chuyền phim hiện nay. E lấp đúng hai chỗ hở đã ghi nhận: không nhìn được phiên nền đang chạy, và không biết khi
nào mình bị cần.

## Kiến trúc đề xuất (B1)

```text
        Người dùng
            │  một ô chat
┌───────────▼───────────────────────────────┐
│ Plugin AMC (tự viết)                      │
│  Chat hợp nhất · Inspector · Dòng thời gian│
└───────────┬───────────────────────────────┘
            │ API và WebSocket công khai
┌───────────▼───────────────────────────────┐
│ Paperclip, không sửa                      │
│  agent · task · run · duyệt · ngân sách   │
└──┬─────────────┬──────────────┬───────────┘
   │ adapter sẵn │ adapter sẵn  │ adapter ngoài (tự viết)
Claude Code    Codex        LangGraph / CrewAI / MAF

Để sau: OTLP → Collector → Langfuse hoặc kho trace khác
```

Chief Orchestrator là **một agent Paperclip bình thường**, chỉ được đánh thức khi người dùng nhắn hoặc có việc leo thang.
Phê duyệt đi thẳng từ người dùng tới Paperclip, không qua Chief.

## Rủi ro của B1

| Rủi ro | Mức | Giảm |
|---|---|---|
| API nội bộ mà UI plugin dùng bị đổi | Cao | Gom mọi lời gọi vào một lớp client, test hợp đồng mỗi lần nâng cấp |
| Paperclip đổi hướng hoặc đóng dần | Trung bình | MIT; giữ mô hình sự kiện AMC độc lập (file 07) |
| Agent có quyền quá rộng | Cao | Container, tắt mặc định P27 |
| Quá nặng cho nhu cầu thật | Trung bình | Tiêu chí dừng của PoC; đường lui là E |
