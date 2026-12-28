# Trạm render

Cho agent trong container nhờ Windows chạy Blender (cần card đồ hoạ, container không với tới) và Remotion. Là một máy chủ MCP qua
HTTP, chỉ dùng thư viện chuẩn của Python.

```
agent trong container ──MCP, có mật khẩu──► station.py (127.0.0.1) ──► Blender, mức tin cậy thấp, card đồ hoạ
                                                │ hàng đợi, 1 việc nặng/lúc
                                                └──► docker run Remotion, không mạng
```

## Vì sao tự viết

| Lựa chọn | Vì sao không dùng |
|---|---|
| Blender MCP (bản chính thức và cộng đồng) | Theo kết quả tìm kiếm 2026-12-25 (`DOC`, chưa đọc được trang gốc): cho AI chạy Python tuỳ ý, thiên về phiên có giao diện; không có Remotion, hàng đợi |
| Môi trường SSH của Paperclip | Cần `sh`, `tar` phía máy đích (`SRC`); Windows không có, và mở cả shell |
| Cổng MCP của Paperclip | Dùng được với dịch vụ riêng, nhưng mặc định cắt sau 10 giây, tối đa 60 giây (`SRC`), nên hiện nối thẳng vào cấu hình agent |

## Ba lớp chặn cho script Blender do agent viết

1. `scene_check.py`: danh sách cho phép về import, thuộc tính, thao tác. Không kín tuyệt đối.
2. `lowbox.py`: tiến trình ở mức Low của Windows, chỉ ghi được vào thư mục tạm của lượt chạy; không mở được chương trình con.
3. Trạm tự chép kết quả ra `out/`, chỉ file media, không theo liên kết.

Đã thử 2026-12-25 (`RUN`): script cố ý phá, không qua lớp 1, bị từ chối khi ghi đè, xoá, đổi tên file, ghi vào thư mục người dùng và ổ D,
mở chương trình, sửa registry. Blender vẫn dùng Vulkan trên Radeon 780M.

**Còn hở:** tiến trình mức thấp vẫn **đọc** được file của người dùng và chưa bị Windows chặn mạng; hai việc này chỉ có lớp 1 chặn.

## Cài và chạy (Windows, PowerShell)

`$D` là thư mục dữ liệu của dự án. Tạo mật khẩu và chép phần Blender tin cậy:

```powershell
$D = 'D:\docker_volume\paperclip-example'
$studio = "$D\work\remotion-animation"
New-Item -ItemType Directory -Force "$D\station" | Out-Null
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
[IO.File]::WriteAllText("$D\station\token", -join ($b | ForEach-Object { $_.ToString('x2') }))
icacls "$D\station\token" /inheritance:r /grant:r "${env:USERNAME}:F" "SYSTEM:F"
Copy-Item -Recurse "$studio\skills\blender-3d\vendor" "$D\station\vendor"
```

Tạo `$D\station\station.json`, dùng dấu `/` trong đường dẫn:

```json
{
  "name": "paperclip-example",
  "studio": "D:/docker_volume/paperclip-example/work/remotion-animation",
  "state": "D:/docker_volume/paperclip-example/station",
  "vendor": "D:/docker_volume/paperclip-example/station/vendor",
  "token_file": "D:/docker_volume/paperclip-example/station/token",
  "blender": "D:/work/tools/blender-5.3.1-windows-x64/blender.exe",
  "sources": "D:/docker_volume/paperclip-example/sources"
}
```

`sources` (không bắt buộc) là thư mục tài nguyên chung của dự án. Trạm chỉ đọc nó, không chép vào studio: Blender nhận ảnh
`sources/<đường dẫn>` trong `images`, Remotion thấy nó ở `public/sources` (gắn chỉ đọc) và đọc bằng `staticFile('sources/<đường dẫn>')`.
Có khoá này thì trạm tạo sẵn thư mục trống `public\sources` trong studio để làm chỗ gắn; đừng đặt file vào đó.

Mặc định khác (cổng 38917, trần RAM, thời gian) ở `DEFAULTS` trong `station.py`; hai dự án cùng dùng trạm thì mỗi bên một `port`.

Chạy nền và tự bật khi đăng nhập Windows; thêm `-Remove` để gỡ:

```powershell
powershell -ExecutionPolicy Bypass -File tools\render-station\autostart.ps1 -Config "$D\station\station.json"
```

Sửa `station.py` xong phải chạy lại trạm. Chỉ làm khi thư mục `station\run` trống, vì việc đang render sẽ mất:

```powershell
$t = 'render-station paperclip-example'; Stop-ScheduledTask -TaskName $t; Start-Sleep 2; Start-ScheduledTask -TaskName $t
```

Test, đứng trong `tools\render-station`:

```powershell
python -B -m unittest test_station
```
