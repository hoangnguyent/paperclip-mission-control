# Paperclip Mission Control (AMC)

Màn hình theo dõi và chỉ đạo một nhóm AI agent, chạy trên [Paperclip](https://github.com/paperclipai/paperclip) giữ nguyên mã gốc.
Mỗi dự án phức tạp dùng một bộ container riêng. Repo này là khung dùng chung, **không chứa dự án nào**.

Tên cũ là Agent Mission Control; tài liệu vẫn viết tắt là AMC.

## Hiện có gì

| Phần | Trạng thái |
|---|---|
| [Plugin Org Flow](plugins/org-flow/README.md) 1.3.0: sơ đồ ai đang làm gì, dải "Waiting for you" (việc đang chờ bạn), mục Flow trong menu | Chạy được trên Paperclip v2026.1221.0 |
| [Bộ container thử](poc/phase0/README.md): Paperclip và database, ghim phiên bản | Chạy được trên một máy, chỉ mở ở `127.0.0.1` |
| Chỉ dẫn agent để sơ đồ có đường đi Planning → Dev → QA | Chưa làm |
| Lớp hạ tầng, khung trao đổi với Planning | Chưa làm |

## Tài liệu

| Đọc | Để |
|---|---|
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
