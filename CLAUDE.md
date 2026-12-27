# CLAUDE.md — Paperclip Mission Control (AMC)

@AGENTS.md

Màn hình theo dõi và chỉ đạo một nhóm agent, làm bằng plugin trên Paperclip giữ nguyên mã gốc. Repo là khung dùng chung, không
chứa dự án nào. Trạng thái (2026-12-27): đã chốt nền tảng, plugin `plugins/org-flow` 1.8.1 (giao diện tiếng Anh và tiếng Việt, mặc định tiếng Anh; mọi agent là gấu trúc) chạy được trên bản của dự án hoạt hình (2026-12-27); 1.7.0 chạy trên bản thử `amc-poc`.

- Bắt đầu đọc: `docs/research/11_MO_HINH_VAN_HANH.md` (hướng đã chốt), rồi `01_EXECUTIVE_SUMMARY.md`. Bằng chứng thô: `notes/`.
- Hệ thống đang chạy thật mà AMC phải hơn được: hub và bộ chạy xưởng ở `../ai-study-and-classify` (chỉ đọc).
- Nguyên tắc: REUSE > CONFIGURE > EXTEND > FORK > BUILD NEW.
