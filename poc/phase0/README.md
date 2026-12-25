# PoC giai đoạn 0: Paperclip nguyên bản trong container

**Trạng thái 2026-12-25:** đang chạy, đã qua kiểm cô lập ([kết quả](RESULTS.md)). Đã có tài khoản, đã khoá đăng ký, đã nối gói
Claude. Đã tạo Planning, Coding, QA từ [agents/build.py](agents/build.py); đã tạm dừng `Coworker`; khoá quản trị tạm đã thu hồi.
Mission mẫu và [việc thật 01](VIEC-THAT-01.md) đã chạy trọn. Còn K6 chưa đạt; K4 và K5 chưa chấm xong.

 Mục tiêu và tiêu chí K1–K6: [kế hoạch PoC](../../docs/research/08_POC_PLAN.md).

## Dữ liệu nằm ở đâu

| Thứ | Vị trí |
|---|---|
| Mount của PoC | `D:\docker_volume\amc-poc\{postgres,paperclip}` |
| Secret | `D:\docker_volume\amc-poc\.env`, ngoài repo |
| Image | Ổ đĩa ảo của Docker, đang ở `D:\docker_volume\wsl` |

Đổi chỗ mount: sửa `AMC_DATA`. Compose không tự tạo thư mục; sai đường dẫn thì báo lỗi.

## Đã siết so với compose mẫu của Paperclip

- Cổng 3100 chỉ mở ở `127.0.0.1`; database không mở cổng nào.
- Chạy bằng user thường, bỏ mọi capability, giới hạn RAM (6 GB và 1 GB) và số tiến trình.
- Bắt đăng nhập (`authenticated` + `private`): chế độ này có kiểm Host, chặn lỗi DNS rebinding GHSA-x8hx-rhr2-9rf7.
- Tắt telemetry. Không truyền API key nào. Không mount thư mục dự án thật.

## Các bước

1. Tạo hai thư mục mount và `.env` với ba secret ngẫu nhiên.
2. Tải image: khoảng 5 GB nén. Chạy `docker compose --env-file D:/docker_volume/amc-poc/.env -f compose.yml up -d`.
3. **Bạn** mở `http://localhost:3100`, tạo tài khoản, chọn `Claim this instance`.
4. Đặt `DISABLE_SIGN_UP=true` rồi chạy lại lệnh trên.
5. **Bạn** đăng nhập gói Claude ở **Apps → Connections**.
6. Tạo ba agent theo cấu hình dưới, chạy kịch bản, đo K1–K6.

Dừng: `docker compose ... down`. Dữ liệu vẫn còn trong thư mục mount.

## Cấu hình agent bắt buộc

Cả Claude lẫn Codex đều **bỏ qua xác nhận theo mặc định**. Phải đặt khi tạo agent, trước lần chạy đầu:

| Adapter | Đặt |
|---|---|
| `claude_local` | Theo `agents/build.py`: `engine: "cli"`, tắt bỏ qua quyền, `dontAsk` + danh sách công cụ cho phép, gọi API qua MCP có sẵn trong image thay cho `curl` |
| `codex_local` | `engine: "cli"`, `dangerouslyBypassApprovalsAndSandbox: false`, `extraArgs: ["--sandbox", "workspace-write"]` |

Có đủ để agent làm xong việc hay không là câu hỏi K3. Nếu thiếu quyền thì cho phép từng lệnh cụ thể, không bật lại bỏ qua.

Paperclip tự tạo agent `Coworker` khi bạn thiết lập, với `dangerouslySkipPermissions: true` và quyền tạo agent. Phải tắt hoặc
tạm dừng nó trước khi dùng. Lựa chọn "Interview me about my goals" của nó tìm thông tin công khai theo tên và email của bạn.

## Cổng riêng cho Codex

GHSA-gqqj-85qm-8qhf: Codex chạy qua Paperclip đã dùng Gmail nối sẵn trong ChatGPT và gửi thư thật. Advisory không ghi bản
vá. Vì vậy chạy ba agent bằng Claude trước. Chỉ đăng nhập Codex sau khi bạn đã ngắt mọi app (Gmail, Drive...) trong ChatGPT.

## Rủi ro còn lại

- Container vẫn ra được Internet, và gọi được dịch vụ trên máy qua IP `192.168.65.254`, gồm `postgres` ở cổng 5432 và
  Remotion ở cổng 3000 (đã thử, cả hai đều mở).
- **Agent chạy cùng user với server**, nên lệnh shell của agent đọc được `BETTER_AUTH_SECRET` và mật khẩu database. Agent có
  shell tự do thì có thể giả danh người dùng để tự duyệt. Vì vậy không cho agent quyền Bash chung, chỉ cho từng lệnh cụ thể.
- Agent đọc được thông tin đăng nhập Claude trong `/paperclip`. Chỉ giao dự án mẫu, không giao mã lạ.
- Mount thư mục Windows chậm hơn volume của Docker, và quyền file kiểu Linux có thể không đúng. Nếu Postgres hay Paperclip
  không khởi động vì quyền file thì dừng và báo, không tự chuyển chỗ khác.
