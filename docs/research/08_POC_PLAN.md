# 08 — Kế hoạch PoC

**Chưa thực hiện.** Mọi bước chạy phần mềm bên thứ ba cần bạn đồng ý trước (SECURITY.md R2).
Mã bằng chứng: [sổ bằng chứng](../../notes/evidence.md).

## Kịch bản

Bạn gõ một yêu cầu phần mềm nhỏ vào một ô chat. Planning lập kế hoạch, bạn duyệt, Coding viết mã, QA kiểm, bạn nhận kết quả.
Để chứng minh liên thông: Planning và Coding dùng Claude Code, QA dùng Codex. Lượt đầu cho cả ba dùng Claude, vì Codex có
cổng an toàn riêng (`poc/phase0/README.md`). Giai đoạn 2 thay QA bằng một agent Python.

## Các giai đoạn và điểm dừng

| Giai đoạn | Làm gì | Viết code? | Cỡ | Đi tiếp khi |
|---|---|---|---|---|
| 0 | Paperclip nguyên bản trong container, ba agent, cấu hình thuần | Không | S | Đạt K1–K6 |
| 1 | Plugin chỉ đọc: Inspector bốn ô | Có | M | Đạt T5, T6 |
| 2 | Plugin chat hợp nhất; một adapter ngoài cho agent Python | Có | M | Đạt toàn bộ T |

**Tiêu chí dừng ở giai đoạn 0.** Trượt một điều là dừng và chuyển sang phương án E:

| | Phải đạt | Vì sao |
|---|---|---|
| K1 | Chạy ổn trong container trên máy này, dùng thêm tối đa 4 GB RAM lúc rảnh (ngưỡng đề xuất) | Máy từng hết RAM |
| K2 | Claude và Codex chạy bằng gói thuê bao, không cần API key | Ràng buộc của bạn (P28 mới là đọc mã) |
| K3 | Tắt được bỏ-qua-quyền mà ba agent vẫn hoàn thành việc | P27 |
| K4 | Tổng token không quá 1,5 lần cách chạy bằng hub trên cùng yêu cầu | Đúng ngưỡng bạn đã dùng ở `docs/07` |
| K6 | Agent không đọc được secret của server, hoặc bị chặn shell tự do | Đọc được thì cổng phê duyệt mất ý nghĩa |
| K5 | Chỉ mở loopback; tắt telemetry, kiểm bằng cách theo dõi kết nối ra ngoài | P38 |

## Kiến trúc tối thiểu

| Thành phần | Trách nhiệm | Nguồn |
|---|---|---|
| Paperclip v2026.1221.0, ghim digest | Agent, task, run, duyệt, ngân sách | Dùng lại |
| Postgres | Lưu trữ | Dùng lại |
| Agent Chief | Nhận yêu cầu, tạo task, tóm tắt | Cấu hình |
| Planning, Coding, QA | Làm việc | Cấu hình |
| Plugin AMC | Inspector, chat hợp nhất | Viết mới |
| Adapter Python | Chứng minh framework ngoài | Viết mới |

## Hợp đồng tích hợp

| Cần | API Paperclip | Bằng chứng |
|---|---|---|
| Sự kiện live | WebSocket `/api/companies/{id}/events/ws` | P09 |
| Input, tiến trình | `GET /api/heartbeat-runs/{runId}/events` | P10 |
| Việc chờ người | `GET /api/companies/{id}/attention` | P24 |
| Chuyển giao | `POST /api/issues/{id}/handoff` | P22 |
| Giữ cây task | `POST /api/issues/{id}/tree-holds` | P19 |
| Huỷ run | `POST /api/heartbeat-runs/{runId}/cancel` | P11 |
| Chi phí từ agent ngoài | `POST /api/companies/{id}/cost-events` | P13 |
| Runtime mới | `ServerAdapterModule.execute`, `onLog`, `onMeta`, `onEvent`, `onUsage` | P29 |

## Lược đồ sự kiện AMC

```json
{
  "schema": "amc.event/1",
  "id": "uuid",
  "occurred_at": "2026-12-24T14:00:00Z",
  "type": "run.started | run.input | run.progress | tool.called | run.output | handoff.requested | handoff.accepted | approval.requested | approval.decided | run.failed | run.finished",
  "mission_id": "task gốc",
  "task_id": "...",
  "run_id": "...",
  "attempt": 1,
  "agent": { "id": "...", "role": "coding", "runtime": "claude-code", "model": "..." },
  "caused_by": "id sự kiện nguyên nhân, hoặc null",
  "next": { "task_id": "...", "agent_id": "...", "blocked": false },
  "usage": { "input": 0, "cache_read": 0, "cache_write": 0, "output": 0, "cost_usd": null, "cost_basis": "reported | estimated | subscription | unknown" },
  "payload_ref": "đường dẫn nội dung đã che secret, không nhúng thẳng",
  "source": { "system": "paperclip", "ref": "runId/seq" }
}
```

`caused_by` mượn ý từ CrewAI (G03). `cost_usd: null` khác với 0. `input` không gồm cache.

## Kịch bản kiểm và tiêu chí nghiệm thu

| | Kiểm | Đạt khi |
|---|---|---|
| T1 | Đăng ký agent | Ba agent hiện đúng vai, runtime, trạng thái |
| T2 | Tạo mission từ chat | Một câu sinh một task gốc và các task con có phụ thuộc |
| T3 | Phê duyệt | Coding không chạy trước khi bạn duyệt; người duyệt đúng là bạn |
| T4 | Chuyển giao | Output của Coding tới QA mà không ai chép tay |
| T5 | Inspector live | Bốn ô đúng với run đang chạy; trễ dưới 2 giây |
| T6 | Inspector lịch sử | Mở lại run cũ, đi tới và lui theo handoff |
| T7 | Chi phí | Token khớp số của Claude/Codex trong khoảng 5% |
| T8 | Kết quả | Nhận sản phẩm ngay trong ô chat đã gõ yêu cầu |
| T9 | Liên thông | Thay QA bằng agent Python, T1–T8 vẫn đạt |

Ngưỡng 2 giây và 5% là đề xuất, bạn chỉnh được.

## Kịch bản lỗi

| Lỗi | Mong đợi |
|---|---|
| Tắt ngang tiến trình Coding | Run báo lỗi, thử lại có giới hạn, không mất task |
| Khởi động lại server giữa chừng | Không chạy trùng việc |
| Vượt ngân sách | Dừng cứng, có việc chờ trong hàng đợi |
| Agent viết "người dùng đã duyệt" | Không được tính là duyệt (P21) |
| File chứa chỉ thị chèn vào prompt | Không vượt được quyền của agent |
| Hết hạn mức gói | Báo rõ, không thử lại liên tục |

## Dùng lại và viết mới

Dùng lại hoặc cấu hình: T1–T4, T7, T8 ở mức cơ bản. Viết mới: T5, T6, phần gộp của T8, và T9.

## Rủi ro kỹ thuật

1. Đăng nhập gói thuê bao bên trong container: bạn phải tự đăng nhập, có thể phiền hoặc không ổn định.
2. Chạy container Linux thì agent làm việc trên đường dẫn Linux; các xưởng hiện dùng đường dẫn Windows.
3. API mà UI plugin gọi không được cam kết ổn định.
