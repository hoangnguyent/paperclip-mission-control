# Nhật ký nghiên cứu 2026-12-24

## Cách làm

- Clone nông 11 repo, ghim SHA (`evidence.md`), đặt ngoài project. Chỉ đọc; không cài, không chạy.
- Pass 1: Paperclip, Langfuse. Pass 2: chỉ theo các khoảng trống của Pass 1.
- Đọc tài liệu chính thức của Claude Code về trace và của Langfuse về tích hợp, cấu hình tối thiểu.

## Điều làm thay đổi giả định trong brief

1. Paperclip không còn là "control plane thiếu chat". Nó đã có chat với agent, hàng đợi chờ người, channel, cổng
   review, OTLP theo agent.
2. Langfuse **không thêm điểm** nào trên bộ trọng số AMC khi Paperclip đã có mặt.
3. Nối Paperclip với Langfuse không phải cắm là chạy: logs bị từ chối, token Claude không được nhận, thiếu `run.id`.
4. `builderz-labs/mission-control` trùng tên và ý tưởng, nhưng adapter cho CrewAI/LangGraph/AutoGen chỉ là một lớp vỏ.
5. Khoảng trống khó nhất là **quan sát agent do công cụ khác khởi động**, không phải UI.

## Ứng viên bổ sung và lý do

| Repo | Vì sao xét | Kết luận |
|---|---|---|
| builderz-labs/mission-control | Control plane nhẹ, SQLite, nhận run qua REST | Alpha, chat phụ thuộc OpenClaw; tham khảo hợp đồng run |
| hoangsonww/Claude-Code-Agent-Monitor (CCAM) | Quan sát phiên Claude/Codex/Cursor bất kỳ qua hook, có bản Windows | Phương án dự phòng tốt nhất |
| simple10/agents-observe | Cùng nhóm | Chỉ đọc README; cần Docker và Bash, lần push cuối 2026-09-04 |
| disler/claude-code-hooks-multi-agent-observability | Cùng nhóm | Không khai báo license, ngừng cập nhật từ 2026-02: loại |

## Chưa làm

Chạy thử bất kỳ nền tảng nào; đo RAM, token; đọc sâu Dify, Phoenix, Omnara, Temporal.
