# Paperclip Mission Control (AMC)

Màn hình theo dõi và chỉ đạo một nhóm AI agent, chạy trên [Paperclip](https://github.com/paperclipai/paperclip) giữ nguyên mã gốc.
Mỗi dự án phức tạp dùng một bộ container riêng. Repo này là khung dùng chung, **không chứa dự án nào**.

Tên cũ là Agent Mission Control; tài liệu vẫn viết tắt là AMC.

## Hiện có gì

| Phần | Trạng thái |
|---|---|
| [Plugin Org Flow](plugins/org-flow/README.md) 1.8.1, giao diện tiếng Anh hoặc tiếng Việt (chọn trong phần thiết lập): sơ đồ ai đang làm gì, mũi tên khi agent chuyển việc cho nhau, khung trả lời câu hỏi và duyệt ngay trên sơ đồ, số token đã dùng, mọi agent là gấu trúc trên toàn app | 1.8.1 chạy được trên Paperclip v2026.1221.0 (bản của dự án hoạt hình, 2026-12-27); 1.7.0 cũng chạy trên bản thử `amc-poc` |
| [Bộ cài cho từng dự án](deploy/README.md): container riêng cho mỗi dự án, hướng dẫn từng bước trên Windows | Đã cài và chạy trọn việc thật trên một máy, chưa thử máy khác |
| [Trạm render](tools/render-station/README.md): cho agent trong container nhờ Windows chạy Blender và Remotion | Chạy được trên một máy, chỉ cần khi làm video |
| [Luật chung cho nhóm agent](deploy/agent-rules.md): hỏi rõ Vào và Ra, dùng lại trước, phản biện tự kiểm | Đã dùng ở một nhóm |
| [Bộ container thử](poc/phase0/README.md): Paperclip và database, ghim phiên bản | Chạy được trên một máy, chỉ mở ở `127.0.0.1` |
| Chỉ dẫn mẫu cho từng agent (ai chuyển việc cho ai) | Chưa có trong repo; mỗi dự án tự viết. Mũi tên chỉ hiện khi agent thật sự chuyển việc |
| Lớp hạ tầng, khung trao đổi với Planning | Chưa làm |

## Tài liệu

| Đọc | Để |
|---|---|
| [Cài một dự án mới](deploy/README.md) | Cài trên Windows, từ đầu tới lúc chạy task đầu tiên |
| [Tóm tắt](docs/research/01_EXECUTIVE_SUMMARY.md) | Biết kết luận trong vài phút |
| [Khuyến nghị cuối](docs/research/10_FINAL_RECOMMENDATION.md) | Xem trả lời 14 câu hỏi |
| [Mô hình vận hành](docs/research/11_MO_HINH_VAN_HANH.md) | Xem hướng đã thống nhất ngày 2026-12-25 |
| [Plugin làm được đến đâu](docs/research/12_PLUGIN_KHA_THI.md) | Xem trang UI có cần fork Paperclip không |
| [Kế hoạch PoC](docs/research/08_POC_PLAN.md) | Biết bước kế tiếp và khi nào dừng |
| [PoC giai đoạn 0](poc/phase0/README.md) | Dựng bộ container thử |
| [Sổ bằng chứng](notes/evidence.md) | Kiểm từng khẳng định |
| [Hệ thống hiện có](notes/he-thong-hien-co.md) | Xem mốc so sánh |
| [Nhật ký nghiên cứu](notes/nhat-ky-nghien-cuu.md) | Xem cách làm và phần chưa làm |

Các báo cáo khác: [02](docs/research/02_REPOSITORY_COMPARISON.md) · [03](docs/research/03_PAPERCLIP_DEEP_AUDIT.md) ·
[04](docs/research/04_LANGFUSE_INTEGRATION_AUDIT.md) · [05](docs/research/05_FEATURE_GAP_MATRIX.md) ·
[06](docs/research/06_ARCHITECTURE_OPTIONS.md) · [07](docs/research/07_BUILD_VS_REUSE.md) ·
[09](docs/research/09_OPEN_QUESTIONS.md)

## Thiết lập máy dev (bắt buộc sau khi clone)

```bash
uv tool install pre-commit
pre-commit install
pre-commit run --all-files
```

Trên Windows, nếu semgrep báo `Invalid argument socketpair` khi chạy từ Claude desktop: trỏ `TMP` và `TEMP` tới một thư mục
ngoài `AppData` rồi chạy lại. Đừng bỏ qua hook.

Quy tắc: [SECURITY.md](SECURITY.md), [AGENTS.md](AGENTS.md).
