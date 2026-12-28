# Cài một dự án mới trên Windows

1 bộ container = 1 nhóm agent = 1 dự án. Tên đầy đủ `paperclip-<dự án>`, mỗi dự án một cổng. Hướng dẫn này **chỉ cho Windows**;
mọi lệnh chạy trong PowerShell thường (không cần quyền quản trị), đứng ở thư mục gốc của repo này.

> **Đã kiểm 2026-12-26** trên Windows 11, PowerShell 5.1 (`RUN`): `paperclip-animation-company` cài xong và chạy trọn một task (ANI-1), từ giao việc tới
> ký bản cuối. Các khối lệnh ở bước 1–4, 6, 9 và phần tạo mật khẩu trạm đã chạy riêng trên thư mục tạm. Chưa thử trên một máy Windows khác.

| Thứ | Ở đâu |
|---|---|
| Khung chung | `deploy\compose.yml` |
| Secret, cổng, tên | `D:\docker_volume\paperclip-<dự án>\.env` (mẫu: `.env.example`) |
| Mount mã nguồn của dự án | `D:\docker_volume\paperclip-<dự án>\compose.project.yml` |
| Dữ liệu | `...\postgres`, `...\paperclip`, `...\plugins`, `...\work` |
| Tài nguyên dùng chung | `...\sources`, trong container là `/sources` (chỉ đọc) |

## Một nơi chung cho tài nguyên

Hình, mẫu, tài liệu mà nhiều agent, plugin hay công cụ cùng cần thì đặt **một lần** ở `D:\docker_volume\paperclip-<dự án>\sources`.
Mọi thứ đọc từ đó: agent và plugin trong container ở `/sources`, công cụ chạy trên máy (như trạm render) ở đường dẫn trên máy.

- Không chép cùng một tài nguyên vào từng agent, từng plugin, từng công cụ: các bản chép sẽ lệch nhau.
- `/sources` chỉ đọc trong container (`deploy\compose.yml`). Thêm hay sửa tài nguyên thì làm trên máy, không nhờ agent ghi vào đó.
- Khi thêm một agent, plugin hay công cụ mới, chỉ nó tới `/sources` (hoặc đường dẫn trên máy) thay vì gói tài nguyên kèm theo.

Quyền, ai được làm gì (đã kiểm 2026-12-28 trên `paperclip-animation-company`, `RUN`):

| Ai | `sources` | Cách cấp |
|---|---|---|
| Container (agent, plugin) | Đọc, không ghi | `read_only: true` trong `deploy\compose.yml` |
| Agent (Claude Code trong container) | Đọc | Thêm `Read(//sources/**)` vào `--allowedTools` trong `agents\build.py`. Thiếu dòng này thì agent bị từ chối dù thư mục đã gắn |
| Trạm render | Đọc tại chỗ | Khoá `"sources"` trong `station.json`. Blender nhận ảnh `sources/<đường dẫn>` qua `images`, Remotion đọc `staticFile('sources/<đường dẫn>')` |
| Bạn, trên máy | Đọc, ghi | Thêm, sửa, xoá tài nguyên chỉ làm ở đây |

Thư mục chung **chỉ cho đọc**. Agent ghi được vào đó thì một agent có thể sửa hay xoá thứ mà mọi tool khác đang dùng. Kết quả của agent
nằm ở chỗ riêng của nó (ví dụ `out\`). Khi nào cần agent nộp tài nguyên mới cho cả nhóm dùng, thêm một thư mục nhận riêng có quyền ghi
(giống hộp `inbox` của kho kiến thức), bạn xem rồi mới chuyển vào `sources`. Hiện chưa có thư mục nhận này.

## Cần có trước

- Windows 11, Docker Desktop đang mở, Git.
- Gói thuê bao Claude.
- Chỉ khi dự án làm video: Python 3 (lệnh `python` chạy được), Blender, image `remotion-animation:local`.

## Bước 1. Tạo thư mục và secret

Sửa hai dòng đầu, rồi dán cả khối. Mỗi lần mở cửa sổ PowerShell mới thì chạy lại ba dòng đầu.

```powershell
$Name = 'paperclip-example'
$Port = 3102
$D = "D:\docker_volume\$Name"
if (Test-Path "$D\.env") { throw "$D da co san, dung lai" }
New-Item -ItemType Directory -Force "$D\postgres", "$D\paperclip", "$D\plugins", "$D\work", "$D\sources" | Out-Null
function New-Secret([int]$n) { $b = New-Object byte[] $n; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') }) }
$lines = @("PROJECT=$Name", "PORT=$Port", "AMC_DATA=$($D -replace '\\','/')", "POSTGRES_PASSWORD=$(New-Secret 24)", "BETTER_AUTH_SECRET=$(New-Secret 32)", "TOOL_SIGNING_SECRET=$(New-Secret 32)", "DISABLE_SIGN_UP=false")
[IO.File]::WriteAllText("$D\.env", ($lines -join "`n") + "`n")
icacls "$D\.env" /inheritance:r /grant:r "${env:USERNAME}:F" "SYSTEM:F"
```

Không gửi, không chụp, không commit file `.env`. Không tạo lại `.env` khi đã có dữ liệu: mật khẩu database sẽ không khớp nữa.

## Bước 2. Khai báo mã nguồn của dự án

Tạo `compose.project.yml` trong thư mục dữ liệu. Mẫu tối thiểu, thêm `read_only: true` cho mọi thứ agent chỉ cần đọc:

```yaml
services:
  server:
    volumes:
      - { type: bind, source: "${AMC_DATA}/work", target: /work, bind: { create_host_path: false } }
```

Dùng bản clone riêng trong `work\`, không mount thư mục đang làm dở. File bị Git bỏ qua không theo bản clone: phải chép tay nếu mã cần đến.

## Bước 3. Chạy

```powershell
docker compose --env-file "$D\.env" -f deploy\compose.yml -f "$D\compose.project.yml" up -d
```

Sau khi khởi động lại máy mà trang không mở được: mở Docker Desktop, rồi chạy lại đúng lệnh này. Dữ liệu còn nguyên.

## Bước 4. Kiểm tra trước khi tạo tài khoản

Chờ khoảng nửa phút. Lệnh này cố ý đăng nhập sai, không tạo tài khoản:

```powershell
$u = "http://localhost:$Port"
try { Invoke-WebRequest "$u/api/auth/sign-in/email" -UseBasicParsing -Method Post -Headers @{ Origin = $u } -ContentType 'application/json' -Body '{"email":"nobody@local.test","password":"wrong-pass-1"}' } catch { "Ma tra ve: $([int]$_.Exception.Response.StatusCode)" }
```

| Mã | Nghĩa |
|---|---|
| 401 | Đúng, làm tiếp |
| 403 | `Invalid origin`: xem bảng lỗi |
| 429 | Thử quá nhiều, chờ một phút |
| 0 | Server chưa lên, chờ thêm |

Trang mở được **chưa** đủ để kết luận là dùng được.

## Bước 5. Tài khoản và gói Claude

1. Mở `http://localhost:<cổng>` (không dùng `127.0.0.1`), tạo tài khoản, chọn **Claim this instance**. Đây là tài khoản trên máy bạn,
   không phải đăng ký với hãng; Paperclip miễn phí (giấy phép MIT).
2. Nối gói Claude. Màn hình có thể báo đỏ dù đã lưu xong: xem bảng lỗi.
3. Agent do Paperclip tự tạo (`Chief` hoặc `Coworker`, tuỳ lần): để tạm dừng.
4. Chỉ cho người duyệt thẻ: mở `http://localhost:<cổng>/<mã công ty>/company/settings`, bảng có cột **Default policy** và **Cap**, chọn **Cap** là
   **Human only** cho **Confirmations** và **Ask user questions**. Bảng tự lưu; tải lại trang phải còn thấy **Human only**. Chỉ áp dụng cho thẻ tạo sau đó.
   Đừng dựa vào việc agent tự ghi `resolverPolicy`: lượt đầu tiên agent đã quên (`RUN`).

## Bước 6. Khoá đăng ký

Làm ngay sau khi có tài khoản:

```powershell
$t = [IO.File]::ReadAllText("$D\.env") -replace 'DISABLE_SIGN_UP=false', 'DISABLE_SIGN_UP=true'
[IO.File]::WriteAllText("$D\.env", $t)
docker compose --env-file "$D\.env" -f deploy\compose.yml -f "$D\compose.project.yml" up -d
```

## Bước 7. Trạm render (chỉ dự án làm video)

Chuẩn bị `station.json` và mật khẩu theo [README của trạm](../tools/render-station/README.md), rồi:

```powershell
powershell -ExecutionPolicy Bypass -File tools\render-station\autostart.ps1 -Config "$D\station\station.json"
```

Thử từ trong container. Đúng là `401` (trạm sống và đang đòi mật khẩu):

```powershell
docker exec "$Name-server-1" curl -s -o /dev/null -w "%{http_code}" -X POST http://host.docker.internal:38917/mcp
```

## Bước 8. Tạo agent

Trước khi tạo agent, chép [luật chung](agent-rules.md) vào tài liệu quy trình của dự án: hỏi rõ Vào/Ra, dùng lại trước, phản biện tự kiểm.

Hiện Claude Code làm giúp bước này, bạn chỉ bấm duyệt:

1. Soạn cấu hình trong `<thư mục dữ liệu>\agents\build.py`, bắt buộc `engine: cli`, không bỏ qua xin quyền. `--allowedTools` có `Read(//sources/**)`.
2. Gọi `POST /api/cli-auth/challenges`; bạn mở link và bấm duyệt trong 10 phút.
3. Tạo agent, so cấu hình với dữ liệu trong database (API che mật khẩu nên trông như bị lệch).
4. Gọi `POST /api/cli-auth/revoke-current`, thử lại phải bị 401. Không thu hồi thì khoá sống 30 ngày.

## Bước 9. Plugin Flow và chạy thử

Repo không chứa bản đã build. Lệnh này build và chạy test trong một container tạm (cần mạng để tải đúng các gói đã khoá trong
`package-lock.json`), rồi đặt kết quả vào thư mục dữ liệu:

```powershell
New-Item -ItemType Directory -Force "$D\plugins\org-flow" | Out-Null
$build = 'cp -r /src /tmp/b && cd /tmp/b && npm ci --include=dev --ignore-scripts --legacy-peer-deps && npm test && npm run build && mkdir -p /out/dist/ui && cp package.json LICENSE /out/ && cp dist/manifest.js dist/worker.js /out/dist/ && cp dist/ui/index.js /out/dist/ui/'
docker run --rm --user 1000:1000 -e HOME=/tmp --cap-drop ALL -v "${PWD}\plugins\org-flow:/src:ro" -v "$D\plugins\org-flow:/out" --entrypoint sh ghcr.io/paperclipai/paperclip@sha256:770e236a70e1281c3609627ed713f10e5e1049855c6c4b89b91523f2c5ebf59f -c $build
Get-ChildItem -Recurse -File "$D\plugins\org-flow" | Select-Object Length, FullName
```

Phải thấy đủ 5 file: `package.json`, `LICENSE`, `manifest.js`, `worker.js`, `index.js`.

Mở trang Paperclip, F12, tab **Console**, dán dòng dưới. Đúng là `<phiên bản> ready`; tải lại trang sẽ thấy **Flow** ở menu trái.
Trang Flow mặc định bằng tiếng Anh. Muốn tiếng Việt: **Settings → System plugins → Org Flow**, mục **Language**, chọn `Vietnamese`,
bấm **Save Configuration**, rồi mở lại trang Flow (`RUN` 2026-12-27 trên `amc-poc`). Các trang khác của Paperclip và chính trang thiết lập
vẫn là tiếng Anh.

```js
await (async () => { const r = await fetch("/api/plugins/install", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ packageName: "/plugins/org-flow", isLocalPath: true }) }); const p = await r.json(); return r.ok ? p.version + " " + p.status : "Cài lỗi: " + p.error; })()
```

Tạo một project, rồi giao một task nhỏ cho agent điều phối. Chỉ coi là cài xong khi task đó chạy trọn.

## Lỗi đã gặp

| Dấu hiệu | Nguyên nhân | Cách xử lý |
|---|---|---|
| `Invalid origin` khi tạo tài khoản hoặc đăng nhập | Paperclip đổi cổng của địa chỉ localhost về cổng nó nghe trong container; cổng trong khác cổng ngoài là lệch (`RUN`) | Cổng trong bằng cổng ngoài: biến `PORT` và dòng `ports` trong `compose.yml` đã làm sẵn. Chỉ đặt `PAPERCLIP_AUTH_BASE_URL_MODE` thì không hết |
| `Invalid origin` khi mở bằng `127.0.0.1` | Chỉ nhận `localhost` | Mở bằng `localhost` |
| `Too many requests` | Giới hạn số lần thử đăng nhập | Chờ khoảng một phút |
| `ACPX provider package ... resolves outside the selected provider root` ở màn hình `Connect a model` | Bước chạy thử dùng chế độ mặc định `acp` và từ chối vị trí gói có sẵn trong image. Chưa rõ vì sao. Kết nối đã lưu trước bước này (`RUN`) | Không đăng nhập lại. Mở `http://localhost:<cổng>/<mã công ty>/dashboard`. Agent phải đặt `engine: cli` (`SRC`: không đi qua `acp`) |
| Cổng đã có chương trình khác dùng khi `up -d` | Trùng `PORT` | Đổi `PORT` trong `.env` sang số khác, chạy lại bước 3 |
| Agent không gọi được `host.docker.internal` | Container không tự biết tên này | `extra_hosts` trong `compose.yml` đã có |
| `extraArgs` đọc qua API khác bản đã gửi | API che chuỗi `Bearer ...`; dữ liệu lưu vẫn đúng (`RUN`) | Không sửa rồi lưu `extraArgs` trên giao diện: có thể ghi đè bằng chuỗi đã che (chưa thử). Sửa trong `agents/build.py` rồi cập nhật lại |
| Agent nhận task của agent khác rồi báo không tìm thấy script | Paperclip chạy agent trong thư mục của người giữ task trước, không theo `cwd` đã khai (`RUN`) | Chỉ dẫn agent dùng đường dẫn đầy đủ, lệnh luôn bắt đầu bằng `cd <thư mục> &&` |
| Lượt chạy hiện `cancelled`, công cụ báo `Connection closed` khi chuyển task | Paperclip dừng lượt ngay khi đổi người giữ task (`RUN`) | Bình thường. Chỉ dẫn agent để việc chuyển task ở cuối lượt |
| Build plugin báo `esbuild: not found` | Image đặt `NODE_ENV=production`, npm bỏ qua công cụ build (`RUN`) | Lệnh ở bước 9 đã có `--include=dev` |
| Agent báo bị từ chối đọc `/sources` dù thư mục đã gắn | `--allowedTools` của agent chỉ có `Read(//work/**)` (`RUN`) | Thêm `Read(//sources/**)` vào `agents\build.py`, áp lại theo Bước 8 |
| `up -d` báo `bind source path does not exist` với `...\sources` | Dự án tạo trước khi có thư mục chung | Tạo thư mục `sources` trống trong thư mục dữ liệu, chạy lại bước 3 |
| Cảnh báo `unrecognized_model` | Claude trong image cũ hơn tên model | Dùng model image nhận ra; bản này: `claude-opus-5-5`, `claude-sonnet-5-5` |

Đang có: `amc-poc` (3100, để thử tính năng và nâng cấp), `paperclip-animation-company` (3101, trạm render 38917).
