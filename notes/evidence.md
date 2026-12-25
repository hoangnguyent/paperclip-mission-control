# Sổ bằng chứng

Mỗi mã (P01, L04...) là một khẳng định đã đọc trong **mã nguồn hoặc tài liệu nằm trong repo**, ghim theo commit SHA
ngày 2026-12-24. Đọc mã là phân tích tĩnh: **chưa dòng nào được chạy thử**. Mục trỏ tới `docs/`, `doc/` hay README là
mức `DOC`; còn lại là `SRC`.

| Mã | Mức | Bằng chứng | Cho thấy |
|---|---|---|---|
| P01 | SRC | [paperclip: agents.ts:18](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/db/src/schema/agents.ts#L18) | Bảng `agents`: vai trò, trạng thái, `reports_to`, `adapter_type`, cấu hình runtime |
| P02 | SRC | [paperclip: issues.ts:42](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/db/src/schema/issues.ts#L42) | Task có quan hệ cha con; cùng bảng `issues` chứa cả hội thoại (`conversation_agent_id`) |
| P03 | SRC | [paperclip: issue_relations.ts:13](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/db/src/schema/issue_relations.ts#L13) | Phụ thuộc giữa task: chỉ có kiểu `blocks` |
| P04 | SRC | [paperclip: heartbeat_runs.ts:119](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/db/src/schema/heartbeat_runs.ts#L119) | Mỗi lần chạy là một dòng riêng, nối với lần thử trước qua `retry_of_run_id`; có `usage_json`, `result_json`, `context_snapshot`, `next_action` |
| P05 | SRC | [paperclip: heartbeat_run_events.ts:34](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/db/src/schema/heartbeat_run_events.ts#L34) | Sự kiện của một run, đánh số `seq` |
| P06 | SRC | [paperclip: run-output.ts:386](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/server/src/services/heartbeat/run-output.ts#L386) | Ghi lại đầu vào thật (prompt, lệnh, cwd, context) thành event `adapter.invoke`, đã che secret đã biết |
| P07 | SRC | [paperclip: types.ts:183](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/adapter-utils/src/types.ts#L183) | Các trường đầu vào mà adapter báo lên |
| P08 | SRC | [paperclip: constants.ts:1160](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/shared/src/constants.ts#L1160) | Các loại sự kiện live: run status, event, log, tool_progress, agent.status... |
| P09 | SRC | [paperclip: live-events-ws.ts:237](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/server/src/realtime/live-events-ws.ts#L237) | WebSocket live theo company, có kiểm quyền khi upgrade |
| P10 | SRC | [paperclip: agents.ts:8709](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/server/src/routes/agents.ts#L8709) | API đọc event của run, có redaction và phân quyền |
| P11 | SRC | [paperclip: agents.ts:8232](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/server/src/routes/agents.ts#L8232) | Huỷ run. Đây và `watchdog-decisions` là hai route ghi duy nhất dưới `/heartbeat-runs/:runId`: **không có** route nhận event từ agent ngoài |
| P12 | SRC | [paperclip: cost_events.ts:34](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/db/src/schema/cost_events.ts#L34) | Chi phí theo agent, task, run, model; phân biệt giá báo cáo, ước lượng, chưa có giá |
| P13 | SRC | [paperclip: costs.ts:269](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/server/src/routes/costs.ts#L269) | Agent ngoài tự báo chi phí được, chỉ cho chính nó |
| P14 | SRC | [paperclip: budgets.ts:579](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/server/src/services/budgets.ts#L579) | Dừng cứng theo ngân sách |
| P15 | SRC | [paperclip: constants.ts:872](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/shared/src/constants.ts#L872) | Bốn loại phê duyệt cấp công ty |
| P16 | SRC | [paperclip: constants.ts:271](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/shared/src/constants.ts#L271) | Thẻ tương tác trong luồng: hỏi, xác nhận, đề xuất task |
| P17 | DOC | [paperclip: execution-policy.md:3](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/docs/guides/execution-policy.md#L3) | Cổng review và approval do runtime áp, không trông vào agent tự nhớ |
| P18 | SRC | [paperclip: agents.ts:6776](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/server/src/routes/agents.ts#L6776) | Tạm dừng agent; kèm resume, terminate |
| P19 | SRC | [paperclip: issue-tree-control.ts:158](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/server/src/routes/issue-tree-control.ts#L158) | Giữ hoặc dừng cả cây task |
| P20 | DOC | [paperclip: comments-and-communication.md:6](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/docs/guides/agent-developer/comments-and-communication.md#L6) | Comment trên task là kênh chính giữa các agent |
| P21 | DOC | [paperclip: comments-and-communication.md:64](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/docs/guides/agent-developer/comments-and-communication.md#L64) | Tin từ agent khác không bao giờ là phê duyệt của con người |
| P22 | DOC | [paperclip: headless.md:127](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/docs/api/headless.md#L127) | API chuyển giao task nguyên tử, phát `task.handed_off` |
| P23 | DOC | [paperclip: headless.md:107](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/docs/api/headless.md#L107) | Worker ngoài tự nhận việc qua lease có rào chắn |
| P24 | SRC | [paperclip: attention.ts:150](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/server/src/routes/attention.ts#L150) | Hàng đợi gộp những việc đang chờ con người |
| P25 | SRC | [paperclip: board-chat.ts:105](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/server/src/routes/board-chat.ts#L105) | Chat cấp công ty (Conference Room) là thử nghiệm, mặc định tắt |
| P26 | SRC | [paperclip: board-chat.ts:245](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/server/src/routes/board-chat.ts#L245) | Chat đó spawn `claude` với quyền bỏ qua xác nhận |
| P27 | SRC | [paperclip: index.ts:79](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/adapters/claude-local/src/index.ts#L79) | Adapter Claude: `dangerouslySkipPermissions` **mặc định true** |
| P28 | SRC | [paperclip: execute.ts:185](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/adapters/claude-local/src/server/execute.ts#L185) | Không có `ANTHROPIC_API_KEY` thì tính là dùng gói thuê bao |
| P29 | SRC | [paperclip: types.ts:509](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/adapter-utils/src/types.ts#L509) | Hợp đồng adapter: `execute`, `testEnvironment` và các hàm tuỳ chọn |
| P30 | SRC | [paperclip: plugin-loader.ts:2](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/server/src/adapters/plugin-loader.ts#L2) | Nạp adapter ngoài mà không sửa core |
| P31 | SRC | [paperclip: execute.ts:56](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/server/src/adapters/http/execute.ts#L56) | Adapter HTTP chỉ trả về thành công/thất bại: không log, không token, không output |
| P32 | SRC | [paperclip: constants.ts:1553](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/shared/src/constants.ts#L1553) | Danh sách quyền plugin: có issues, comments, costs, approvals, events, DB riêng, webhook; **không có quyền đọc run/transcript** |
| P33 | SRC | [paperclip: constants.ts:1753](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/shared/src/constants.ts#L1753) | Chỗ cắm UI: `page`, `detailTab`, `taskDetailView`, `dashboardWidget`, `sidebar`... |
| P34 | DOC | [paperclip: README.md:45](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/plugins/sdk/README.md#L45) | UI plugin chạy same-origin, gọi được API thường bằng phiên người dùng; không phải sandbox |
| P35 | SRC | [paperclip: agent-observability.ts:51](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/adapter-utils/src/agent-observability.ts#L51) | Trace Claude/Codex chỉ gắn company, agent, revision: **không có run id** |
| P36 | SRC | [paperclip: company-observability.ts:153](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/paperclip-runner/src/drivers/opencode/company-observability.ts#L153) | Riêng OpenCode có run id và turn id |
| P37 | SRC | [paperclip: agent-observability.ts:93](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/adapter-utils/src/agent-observability.ts#L93) | Xuất cả logs và traces qua OTLP |
| P38 | SRC | [paperclip: config.ts:85](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/shared/src/telemetry/config.ts#L85) | Telemetry của hãng **mặc định bật**; tắt bằng `PAPERCLIP_TELEMETRY_DISABLED=1` hoặc `DO_NOT_TRACK=1` |
| P39 | DOC | [paperclip: INSTALLING.md:10](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/doc/INSTALLING.md#L10) | Bộ cài chính thức nêu macOS, Linux, WSL2; không nêu Windows thuần |
| P40 | DOC | [paperclip: issues.md:370](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/docs/api/issues.md#L370) | @-mention giữa agent không đánh thức agent |
| P41 | DOC | [paperclip: CHANNELS-AND-QUEUES.md:44](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/doc/CHANNELS-AND-QUEUES.md#L44) | Bài đăng thụ động trong channel không đánh thức model nào |
| P42 | SRC | [paperclip: constants.ts:1257](https://github.com/paperclipai/paperclip/blob/d8b1879273122e437866b3210c830ff234648b7c/packages/shared/src/constants.ts#L1257) | `a2a` chỉ xuất hiện như một loại ứng dụng công cụ; không tìm thấy máy chủ A2A |
| L01 | SRC | [langfuse: index.ts:31](https://github.com/langfuse/langfuse/blob/d2e93c55d6b7fbe73f4e18a4be742ddc7fc0e0c1/web/src/pages/api/public/otel/v1/traces/index.ts#L31) | Endpoint OTLP traces |
| L02 | SRC | [langfuse: index.ts:18](https://github.com/langfuse/langfuse/blob/d2e93c55d6b7fbe73f4e18a4be742ddc7fc0e0c1/web/src/pages/api/public/otel/v1/metrics/index.ts#L18) | Endpoint OTLP metrics **không làm gì**; thư mục `otel/v1` không có `logs` |
| L03 | SRC | [langfuse: 0039_create_events_full.up.sql:6](https://github.com/langfuse/langfuse/blob/d2e93c55d6b7fbe73f4e18a4be742ddc7fc0e0c1/packages/shared/clickhouse/migrations/canonical/0039_create_events_full.up.sql#L6) | Một bảng sự kiện: span cha con, input/output, usage, cost, session |
| L04 | SRC | [langfuse: OtelIngestionProcessor.ts:3509](https://github.com/langfuse/langfuse/blob/d2e93c55d6b7fbe73f4e18a4be742ddc7fc0e0c1/packages/shared/src/server/otel/OtelIngestionProcessor.ts#L3509) | Nhánh chung chỉ đọc token ở `gen_ai.usage.*` hoặc `llm.token_count.*` |
| L05 | SRC | [langfuse: OtelIngestionProcessor.ts:3659](https://github.com/langfuse/langfuse/blob/d2e93c55d6b7fbe73f4e18a4be742ddc7fc0e0c1/packages/shared/src/server/otel/OtelIngestionProcessor.ts#L3659) | Trừ token cache khỏi input, tức giả định input đã gồm cache |
| L06 | SRC | [langfuse: ObservationTypeMapper.ts:261](https://github.com/langfuse/langfuse/blob/d2e93c55d6b7fbe73f4e18a4be742ddc7fc0e0c1/packages/shared/src/server/otel/ObservationTypeMapper.ts#L261) | Loại quan sát suy ra từ `gen_ai.operation.name` |
| L07 | SRC | [langfuse: refresh-intervals.ts:4](https://github.com/langfuse/langfuse/blob/d2e93c55d6b7fbe73f4e18a4be742ddc7fc0e0c1/web/src/components/table/utils/refresh-intervals.ts#L4) | Tự làm mới bảng nhanh nhất 30 giây |
| L08 | SRC | [langfuse: entitlements.ts:46](https://github.com/langfuse/langfuse/blob/d2e93c55d6b7fbe73f4e18a4be742ddc7fc0e0c1/packages/shared/src/features/entitlements/entitlements.ts#L46) | `audit-logs`, `data-retention`, RBAC theo project chỉ có ở bản Enterprise tự host |
| L09 | DOC | [langfuse: README.md:12](https://github.com/langfuse/langfuse/blob/d2e93c55d6b7fbe73f4e18a4be742ddc7fc0e0c1/web/src/features/telemetry/README.md#L12) | Telemetry mặc định bật, bản OSS tắt được |
| L10 | SRC | [langfuse: docker-compose.yml:216](https://github.com/langfuse/langfuse/blob/d2e93c55d6b7fbe73f4e18a4be742ddc7fc0e0c1/docker-compose.yml#L216) | Cần ClickHouse, Redis, S3/MinIO, Postgres, web, worker |
| G01 | SRC | [langgraph: main.py:1558](https://github.com/langchain-ai/langgraph/blob/2d0dc8c66c5b11e74e58dbe7fa01a09b28158d26/libs/langgraph/langgraph/pregel/main.py#L1558) | Lịch sử trạng thái theo checkpoint |
| G02 | SRC | [langgraph: types.py:991](https://github.com/langchain-ai/langgraph/blob/2d0dc8c66c5b11e74e58dbe7fa01a09b28158d26/libs/langgraph/langgraph/types.py#L991) | Resume **chạy lại** node từ đầu: đây là thực thi lại, không phải xem lại |
| G03 | SRC | [crewai: base_events.py:85](https://github.com/crewAIInc/crewAI/blob/80b769d746105c3d593f7cdc0c94446d626dbb5e/lib/crewai/src/crewai/events/base_events.py#L85) | Event có cha, liền trước, nguyên nhân: đủ dựng chuỗi nhân quả |
| G04 | SRC | [maf: observability.py:269](https://github.com/microsoft/agent-framework/blob/7e23e3f1c7e8ef2f19169da71cc72cba02974731/python/packages/core/agent_framework/observability.py#L269) | Phát `gen_ai.usage.*` chuẩn OTel, Langfuse đọc được ngay |
| G05 | SRC | [maf: _checkpoint.py:35](https://github.com/microsoft/agent-framework/blob/7e23e3f1c7e8ef2f19169da71cc72cba02974731/python/packages/core/agent_framework/_workflows/_checkpoint.py#L35) | Checkpoint workflow |
| G06 | SRC | [maf: _agent.py:284](https://github.com/microsoft/agent-framework/blob/7e23e3f1c7e8ef2f19169da71cc72cba02974731/python/packages/a2a/agent_framework_a2a/_agent.py#L284) | Client A2A có sẵn; thêm `ag-ui`, `claude` |
| G07 | DOC | [dify: LICENSE:7](https://github.com/langgenius/dify/blob/dd358ba20a213a652db611f6c96fdc1946f3403f/LICENSE#L7) | License Apache sửa đổi: cấm multi-tenant, cấm bỏ logo ở frontend |
| G08 | DOC | [flowise: README.md:20](https://github.com/FlowiseAI/Flowise/blob/9291856d1ea4a4ceea9f8fef8ce14f4f6c81e8eb/README.md#L20) | Flowise đã lưu trữ |
| G09 | SRC | [flowise: NodeExecutionDetails.jsx:1](https://github.com/FlowiseAI/Flowise/blob/9291856d1ea4a4ceea9f8fef8ce14f4f6c81e8eb/packages/ui/src/views/agentexecutions/NodeExecutionDetails.jsx#L1) | Có UI chi tiết một node, dùng tham khảo thiết kế |
| G10 | DOC | [autogen: README.md:19](https://github.com/microsoft/autogen/blob/8390985108cb1e3881f5f7297765758d8ad2540c/README.md#L19) | AutoGen đã lưu trữ, kế thừa là Microsoft Agent Framework |
| M01 | SRC | [mc: claude-sdk.ts:5](https://github.com/builderz-labs/mission-control/blob/dc10cc11235552f2aef80d5d4893bfe3a2980464/src/lib/adapters/claude-sdk.ts#L5) | Adapter autogen/crewai/langgraph/claude-sdk **giống hệt nhau** trừ tên: chỉ phát lại sự kiện, không tích hợp framework |
| M02 | SRC | [mc: route.ts:49](https://github.com/builderz-labs/mission-control/blob/dc10cc11235552f2aef80d5d4893bfe3a2980464/src/app/api/v1/runs/route.ts#L49) | Nhận run từ **mọi** runtime qua REST: đúng thứ Paperclip thiếu |
| M03 | SRC | [mc: runs.ts:54](https://github.com/builderz-labs/mission-control/blob/dc10cc11235552f2aef80d5d4893bfe3a2980464/src/lib/runs.ts#L54) | Bước chạy chỉ có `input_preview`/`output_preview`; có loại `handoff` |
| M04 | SRC | [mc: route.ts:493](https://github.com/builderz-labs/mission-control/blob/dc10cc11235552f2aef80d5d4893bfe3a2980464/src/app/api/chat/messages/route.ts#L493) | Chat tới agent cần phiên OpenClaw gateway |
| M05 | DOC | [mc: README.md:23](https://github.com/builderz-labs/mission-control/blob/dc10cc11235552f2aef80d5d4893bfe3a2980464/README.md#L23) | Tự nhận là phần mềm alpha |
| C01 | SRC | [monitor: db.js:196](https://github.com/hoangsonww/Claude-Code-Agent-Monitor/blob/d0af34a68472921bd7e1689a67d2e2a1702800aa/server/db.js#L196) | SQLite: phiên, agent cha con, event kèm dữ liệu, token |
| C02 | SRC | [monitor: hooks.js:1502](https://github.com/hoangsonww/Claude-Code-Agent-Monitor/blob/d0af34a68472921bd7e1689a67d2e2a1702800aa/server/routes/hooks.js#L1502) | Nhận hook của Claude Code, kể cả phiên không do nó khởi động |
| C03 | SRC | [monitor: run-spawner.js:122](https://github.com/hoangsonww/Claude-Code-Agent-Monitor/blob/d0af34a68472921bd7e1689a67d2e2a1702800aa/server/lib/run-spawner.js#L122) | Chạy `claude` với `acceptEdits` mặc định, không bỏ qua quyền; có `--resume` |
| C04 | SRC | [monitor: security.js:4](https://github.com/hoangsonww/Claude-Code-Agent-Monitor/blob/d0af34a68472921bd7e1689a67d2e2a1702800aa/server/lib/security.js#L4) | Từng mở `0.0.0.0` không đăng nhập; nay bind loopback, kiểm Host |

## Commit đã ghim

| Repo | Commit |
|---|---|
| paperclipai/paperclip | `d8b1879273122e437866b3210c830ff234648b7c` |
| langfuse/langfuse | `d2e93c55d6b7fbe73f4e18a4be742ddc7fc0e0c1` |
| crewAIInc/crewAI | `80b769d746105c3d593f7cdc0c94446d626dbb5e` |
| langchain-ai/langgraph | `2d0dc8c66c5b11e74e58dbe7fa01a09b28158d26` |
| microsoft/agent-framework | `7e23e3f1c7e8ef2f19169da71cc72cba02974731` |
| langgenius/dify | `dd358ba20a213a652db611f6c96fdc1946f3403f` |
| FlowiseAI/Flowise | `9291856d1ea4a4ceea9f8fef8ce14f4f6c81e8eb` |
| microsoft/autogen | `8390985108cb1e3881f5f7297765758d8ad2540c` |
| builderz-labs/mission-control | `dc10cc11235552f2aef80d5d4893bfe3a2980464` |
| hoangsonww/Claude-Code-Agent-Monitor | `d0af34a68472921bd7e1689a67d2e2a1702800aa` |
