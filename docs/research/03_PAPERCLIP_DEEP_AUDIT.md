# 03 — Audit sâu Paperclip

Commit `d8b18792`, mới hơn bản phát hành v2026.1221.0 (`f5ed6c43`) 1.448 commit; cả 42 bằng chứng P đã được dò lại
và vẫn khớp trên bản phát hành. Mã bằng chứng: [sổ bằng chứng](../../notes/evidence.md).

## Kiến trúc

Server Node/Express và UI React, Postgres (có bản nhúng) qua Drizzle, 580 file migration. Runner riêng viết bằng Rust.
Trong `packages/adapters` có 12 thư mục adapter, gồm Claude, Codex, Cursor, Gemini, OpenCode, Kimi, Grok, Hermes,
OpenClaw, Pi; ngoài ra server có adapter `process` và `http`.

Mô hình thực thi: agent không chạy liên tục. Một sự kiện đánh thức sinh ra một **heartbeat run**; run gọi runtime gốc.
Cách này đúng với nguyên tắc tách control plane của AMC.

## Mô hình dữ liệu

| Khái niệm AMC | Bảng | Ghi chú |
|---|---|---|
| Agent | `agents` (P01) | Có sơ đồ tổ chức qua `reports_to` |
| Mission, Task | `goals`, `projects`, `issues` (P02) | Mission không phải thực thể riêng; ánh xạ vào task gốc |
| Phụ thuộc | `issue_relations` (P03) | Chỉ kiểu `blocks` |
| Lần chạy | `heartbeat_runs` (P04) | Có chuỗi thử lại |
| Sự kiện | `heartbeat_run_events` (P05) | Đánh số thứ tự |
| Tin nhắn | `issue_comments`; chat là một issue có `conversation_agent_id` | Không có bảng message riêng |
| Phê duyệt | `approvals` (P15), `issue_thread_interactions` (P16) | Hai cơ chế song song |
| Chi phí | `cost_events` (P12) | Gắn agent, task, run, model |
| Ngân sách | `budget_policies` (P14) | Dừng cứng |

## Liên lạc

- Kênh chính giữa agent là comment trên task (P20). Chuyển giao có API nguyên tử (P22).
- Tin từ agent **không bao giờ** là phê duyệt của người (P21). Đây đúng là điều KN-015 trên hub đã dạy.
- @-mention giữa agent không đánh thức ai (P40); bài đăng thụ động trong channel tốn 0 lượt model (P41). Tức là
  "Communication Hub không cần LLM" đã có sẵn.
- **Thiếu**: một ô chat duy nhất. Chat hiện theo từng cặp người và agent. Chat cấp công ty là thử nghiệm, tắt mặc định,
  chỉ chạy ở chế độ `local_trusted` (P25), và spawn `claude` bỏ qua quyền (P26): **không dùng**.

## Quản trị

Có: cổng review và approval do runtime áp (P17), tạm dừng agent (P18), giữ cả cây task (P19), huỷ run (P11), ngân sách
dừng cứng (P14), nhật ký hoạt động, API đọc hành động của agent.

Lưu ý: chính sách mỗi stage chỉ cần một người duyệt; tài liệu ghi chưa hỗ trợ nhiều người duyệt.

## Quan sát

| Câu hỏi của Inspector | Có dữ liệu? | Nguồn |
|---|---|---|
| Đầu vào | Có: prompt, context, cwd | P06, P07 |
| Đang làm gì | Có, live | P08, P09 |
| Token, chi phí, thời lượng | Có | P04, P12 |
| Đầu ra | Có: `result_json`, artifact | P04 |
| Đích kế tiếp | Có dữ liệu rời: `blocks`, task con, handoff | P03, P22 |
| Bốn ô trên một màn hình | **Không tìm thấy** | — |

## Bốn khả năng dễ nhầm

| Khả năng | Paperclip |
|---|---|
| Theo dõi trực tiếp | Có |
| Xem lại trace cũ | Có, theo từng run |
| Dựng lại trạng thái ở một thời điểm | Không tìm thấy API; dựng gần đúng được từ event |
| Chạy lại thật | Không. Thử lại tạo run mới, không tua về một bước |

## Điểm mở rộng

- **Adapter ngoài** (P29, P30): cách đúng để thêm runtime có log, token, output.
- **Plugin** (P32, P33): trang, tab chi tiết, widget, DB riêng, sự kiện, webhook, job.
- **Worker ngoài** nhận việc qua lease (P23) và tự báo chi phí (P13).

Giới hạn phải thiết kế quanh:

1. Worker plugin không có quyền đọc run (P32). UI plugin đọc được qua API thường (P34), dưới quyền người đang xem.
2. Vì same-origin, plugin là mã được tin hoàn toàn. Chỉ cài plugin tự viết.
3. Adapter HTTP có sẵn không đủ cho quan sát (P31).

## Bảo mật

- 12 advisory đã công bố, gồm RCE không cần đăng nhập, chiếm khoá agent chéo tenant, RCE qua DNS rebinding vào bản cục
  bộ (22/7/2026). Bản đang xét mới hơn ngày công bố; chưa tự kiểm từng bản vá.
- Bỏ qua quyền là **mặc định** với adapter Claude (P27), và cả với Codex (`DEFAULT_CODEX_LOCAL_BYPASS_APPROVALS_AND_SANDBOX`).
- Đã chạy thử 2026-12-25: trong container chuẩn, tiến trình cùng user với agent đọc được `BETTER_AUTH_SECRET` và
  `DATABASE_URL` của server qua `/proc`. Cổng phê duyệt vì vậy chỉ chắc khi agent bị hạn chế shell hoặc chạy tách riêng.
- Telemetry của hãng bật mặc định (P38).
- Khoá OTLP truyền vào môi trường của tiến trình Claude/Codex nên agent đọc được (tài liệu `agent-observability.md`).

## Còn thiếu so với AMC

| Thiếu | Bù bằng |
|---|---|
| Một ô chat hợp nhất | Plugin |
| Inspector bốn ô, đi theo handoff | Plugin |
| Luồng liên lạc agent trên một dòng thời gian | Plugin |
| Quan sát agent do công cụ khác khởi động | Collector riêng, hoặc chạy chúng qua adapter |
| Adapter CrewAI, LangGraph, MAF | Adapter ngoài |
| Chạy lại thật | Để runtime lo (LangGraph) |

Không khoảng trống nào **bắt buộc** sửa core. Việc duy nhất sẽ cần sửa core là cho agent ngoài ghi thẳng vào
`heartbeat_run_events`; nên tránh.
