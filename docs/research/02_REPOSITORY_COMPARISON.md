# 02 — So sánh repo

Metadata lấy từ GitHub API ngày 2026-12-24. Mã bằng chứng: [sổ bằng chứng](../../notes/evidence.md).

## Hồ sơ

| Repo | License | Trạng thái | Bản mới nhất | Sao | Ngôn ngữ |
|---|---|---|---|---:|---|
| Paperclip | MIT | Rất tích cực, lập 2026-03 | v2026.1221.0 (22/12) | 124k | TypeScript |
| Langfuse | MIT, trừ thư mục `ee/` | Rất tích cực, thuộc ClickHouse | v4.105.0 (24/12) | 39k | TypeScript |
| CrewAI | MIT | Tích cực | 1.15.54 (19/12) | 62k | Python |
| LangGraph | MIT | Tích cực | 1.3.6 (22/12) | 47k | Python |
| Dify | Apache sửa đổi (G07) | Tích cực | 1.21.0 (11/12) | 164k | Python, TS |
| Microsoft Agent Framework (MAF) | MIT | Tích cực | python-1.29.0 (18/12) | 486 | Python, .NET, Go |
| AutoGen | CC-BY-4.0 (theo GitHub) | **Lưu trữ** (G10) | 0.7.5 (2025-09) | 62k | Python |
| Flowise | Apache 2.0, trừ phần enterprise | **Lưu trữ** (G08) | 3.1.4 (29/7) | 56k | TypeScript |
| mission-control | MIT | Tích cực, **alpha** (M05) | v2.4.1 (18/12) | 6,6k | TypeScript |
| CCAM | MIT | Tích cực | v2.5.1 (7/12) | 1,3k | TypeScript, JS |

AutoGen có kế thừa là MAF. Flowise: README dẫn tới một thảo luận về tương lai dự án; chưa đọc, nên kế thừa là UNKNOWN.

## Năng lực (theo mã nguồn, trừ ô ghi DOC)

| | Paperclip | Langfuse | mission-control | CCAM |
|---|---|---|---|---|
| Control plane | Có | Không | Có | Một phần: chạy, resume Claude/Codex |
| Agent registry | Có (P01) | Không | Có | Chỉ agent đã thấy qua hook |
| Task, phụ thuộc | Có (P02, P03) | Không | Task có; phụ thuộc chưa kiểm | Không |
| Chat với người | Có, theo từng agent | Không | Cần OpenClaw gateway (M04) | Theo từng phiên |
| Live | WebSocket (P09) | Làm mới 30 s (L07) | SSE, WebSocket (DOC) | WebSocket |
| Agent chạy ngoài | Không có trace (P11) | Có, qua OTLP (L01) | Có, qua REST (M02) | Có, qua hook (C02) |
| Phê duyệt, ngân sách | Có (P14–P17) | Không | Một phần | Quyền của Claude CLI |
| Chi phí | Có (P12) | Có (L03) | Có | Có (C01) |
| Lưu trữ | Postgres | Postgres, ClickHouse, Redis, S3 (L10) | SQLite | SQLite |
| Plugin | Rộng (P32, P33) | Không xét | Không xét | Không xét |

## Framework thực thi: đóng góp được gì

| Framework | Phần đáng dùng cho AMC | Vai trò |
|---|---|---|
| LangGraph | Checkpoint và chạy lại thật (G01, G02) | Runtime tuỳ chọn, không phải nền |
| CrewAI | Event có quan hệ nhân quả (G03) | Mẫu cho lược đồ sự kiện |
| MAF | `gen_ai.usage.*` chuẩn (G04), checkpoint (G05), A2A, AG-UI (G06) | Runtime dễ quan sát nhất |
| Dify | Có mã human-input; màn hình giám sát chưa kiểm | Loại: license và là nền tảng workflow riêng |
| Flowise | UI chi tiết node (G09) | Chỉ tham khảo thiết kế |

## Chất lượng và an toàn

| | Số file test | Advisory đã công bố | Phụ thuộc người đóng góp chính |
|---|---:|---|---|
| Paperclip | 5.553 | 12: 5 critical, 4 high, 3 medium | Người đứng đầu 7.220 commit, người thứ hai 1.312 |
| Langfuse | 1.783 | 4: 3 medium, 1 low | Có công ty đứng sau |
| mission-control | 277 | 9: 3 high, 6 medium, đều trong 12/2026 | Gần như một người (452 so với 14) |
| CCAM | 201 | API không trả mục nào; mã nhắc một GHSA (C04) | Một người 1.110, người thứ hai 106 |

Nhiều advisory không đồng nghĩa kém an toàn hơn: nó cũng phản ánh mức độ được soi. Nhưng loại lỗi của Paperclip
(RCE, chiếm khoá agent) đúng vào phần AMC cần tin nhất. Số file test không phải độ phủ test.

## Mức phù hợp và độ khó tích hợp

| | Phù hợp làm nền | Độ khó tích hợp |
|---|---|---|
| Paperclip | Cao | Trung bình (plugin) |
| Langfuse | Không phải nền; là kho trace | Trung bình đến cao (file 04) |
| mission-control | Trung bình | Trung bình, rủi ro alpha |
| CCAM | Thấp làm nền, cao làm bảng quan sát | Thấp |
