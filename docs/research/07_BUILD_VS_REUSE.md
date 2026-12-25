# 07 — Xây hay dùng lại

Mã bằng chứng: [sổ bằng chứng](../../notes/evidence.md).

| Thành phần | Năng lực cần | Ứng viên | Đã có gì | Còn thiếu | Độ khó | Phân loại |
|---|---|---|---|---|---|---|
| Agent registry | Vai trò, trạng thái, runtime | Paperclip | P01 | — | Thấp | REUSE AS-IS |
| Task và phụ thuộc | Cây, chặn, thử lại | Paperclip | P02–P04 | "Mission" chỉ là quy ước trên task gốc | Thấp | CONFIGURE |
| Chuyển tin | Lưu, định tuyến, 0 token | Paperclip | P20, P22, P41 | — | Thấp | CONFIGURE |
| Phê duyệt | Cổng, câu hỏi | Paperclip | P15–P17 | Nhiều người duyệt | Thấp | CONFIGURE |
| Ngân sách | Dừng cứng | Paperclip | P14 | Trần theo hạn mức gói thuê bao: tài liệu nói ngân sách không đọc cửa sổ hạn mức | Trung bình | CONFIGURE + plugin nhỏ |
| Dừng, tiếp, huỷ | Agent, cây task, run | Paperclip | P11, P18, P19 | — | Thấp | REUSE AS-IS |
| Audit | Ai làm gì | Paperclip | Nhật ký hoạt động | — | Thấp | REUSE AS-IS |
| Chi phí | Theo agent, task, model | Paperclip | P12 | — | Thấp | REUSE AS-IS |
| Adapter Claude, Codex | Chạy, stream, token | Paperclip | P27, P28 | Phải siết quyền | Thấp | CONFIGURE |
| Chief Orchestrator | Hiểu ý, tóm tắt | Agent Paperclip | Chat theo agent | Prompt và luật leo thang | Trung bình | CONFIGURE |
| **Ô chat hợp nhất** | Chat, câu hỏi, duyệt một chỗ | Plugin | P24, P33 | Giao diện gộp | Trung bình | EXTEND VIA PLUGIN |
| **Live Inspector** | Bốn ô, theo handoff | Plugin | P06–P10, P33, P34 | Giao diện và phép nối | Trung bình đến cao | EXTEND VIA PLUGIN |
| **Dòng thời gian liên lạc** | Mọi trao đổi của mission | Plugin | P20, P22 | Gộp theo mission | Trung bình | EXTEND VIA PLUGIN |
| Adapter LangGraph, CrewAI, MAF | Log, token, output | Adapter ngoài | P29, P30 | Mã adapter cho từng framework | Trung bình | EXTEND VIA API |
| Nhận trace của agent chạy ngoài | Phiên tương tác, công cụ khác | Collector, hoặc CCAM (C02) | L01, C02 | Nối với task | Cao | Hoãn |
| Kho trace dài hạn | Phân tích, đánh giá | Langfuse | L03 | Bốn chỗ gãy ở file 04 | Cao | Hoãn |
| Chạy lại thật | Tua và chạy từ checkpoint | LangGraph | G01, G02 | Chỉ cho agent LangGraph | Cao | Không làm |
| Mô hình sự kiện AMC | Tên và khoá chung | — | Mẫu: G03, M03 | Toàn bộ | Thấp | **BUILD NEW** |

Không có hàng nào ở mức **FORK/MODIFY CORE**.

## Phần giữ độc lập với Paperclip

1. **Mô hình sự kiện và khoá tương quan** (file 08): plugin dịch từ Paperclip sang, giao diện chỉ biết mô hình của AMC.
2. **Một lớp client** cho mọi lời gọi Paperclip. Đổi nền thì viết lại lớp này.
3. **Prompt, luật của Chief và chính sách tự chủ**: để dạng file trong repo AMC.
4. **Phép dịch OTLP**: đặt ở Collector, không đặt trong agent.

## Khối lượng phải tự viết

Một plugin có ba màn hình, một lớp client, một lược đồ sự kiện, và một adapter ngoài cho mỗi framework thêm vào.
