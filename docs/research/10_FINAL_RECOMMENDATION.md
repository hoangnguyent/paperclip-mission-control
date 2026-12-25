# 10 — Khuyến nghị cuối

Mã bằng chứng: [sổ bằng chứng](../../notes/evidence.md).

## Quyết định đề xuất

**Phương án B1: Paperclip nguyên bản, cộng một plugin AMC.** Có điều kiện: PoC giai đoạn 0 đạt K1–K6 (file 08).
Đường lui: **phương án E**, hub hiện có cộng CCAM.

Độ tin cậy: cao rằng không nên tự viết control plane hay fork; trung bình rằng Paperclip hợp với máy này, vì chưa chạy thử.

## Vì sao loại các phương án khác

| Phương án | Lý do |
|---|---|
| A, thêm Langfuse ngay | Không tăng độ phủ; bốn chỗ gãy (file 04); nặng cho máy này |
| B2, fork | Nền đổi quá nhanh để một người theo kịp |
| C, tự viết | Làm lại phần Paperclip đã có |
| D, mission-control | Alpha; adapter framework chỉ là vỏ (M01); chat cần OpenClaw (M04) |

## Trả lời 14 câu hỏi

1. **Bao nhiêu phần trăm đã có?** Khoảng 68–83% theo mã nguồn, trong đó 48% dùng được trực tiếp. Theo chạy thử: UNKNOWN.
2. **Nền tốt nhất?** Paperclip.
3. **Paperclip làm control plane chính được không?** Được theo mã nguồn; còn chờ K1–K6.
4. **Langfuse làm tầng quan sát được không?** Được cho trace lịch sử, cần Collector. Không cho Inspector live.
5. **Chat tập trung mà không sửa runtime?** Được. Tin tới agent ở ranh giới lượt chạy; chen vào giữa lượt thì tuỳ runtime.
6. **Quan sát agent nói với nhau qua nhiều framework?** Chỉ khi tin đi qua hub, hoặc framework phát sự kiện. Trao đổi bên
   trong một tiến trình CrewAI hay LangGraph thì cần bộ nghe riêng (G03, G04).
7. **Paperclip thiếu gì?** Ô chat hợp nhất, Inspector bốn ô, dòng thời gian liên lạc, trace của agent chạy ngoài, chạy lại thật.
8. **Thêm được qua API, adapter, plugin?** Bốn mục đầu; riêng trace agent ngoài thì qua adapter hoặc Collector.
9. **Phải sửa core?** Không mục nào bắt buộc.
10. **Phải viết từ đầu?** Lược đồ sự kiện AMC; phần giao diện của plugin.
11. **Kiến trúc tối thiểu?** Paperclip, Postgres, một plugin, agent Chief.
12. **Rủi ro nặng nhất?** Agent bỏ qua quyền theo mặc định (P27); lịch sử lỗ hổng RCE; tốc độ thay đổi; tài nguyên máy.
13. **Kiểm gì trước?** K2 và K3: gói thuê bao, và tắt bỏ-qua-quyền. Trượt là dừng ngay, chưa tốn công viết code.
14. **Bền nhất về lâu dài?** Giữ AMC mỏng: mô hình sự kiện riêng, một lớp client, mọi thứ khác thuê từ nền.

## Hai điều thách thức lại brief

- **Bộ trọng số ưu ái công cụ có nhiều tính năng.** Nó không có hàng nào cho độ nhẹ, an toàn, hay token nền. Với một người
  dùng trên một máy, ba thứ đó có thể quan trọng hơn hàng 8 và 9.
- **"Chief xử lý phê duyệt" là thiết kế sai.** Thử nghiệm Sĩ đã cho thấy LLM trung gian chuyển nhầm lời duyệt. Chief được
  tóm tắt, không được chuyển quyết định.

## Bước tiếp theo

1. Phạm vi đã chốt ngày 2026-12-24: **nhiều dự án**, nên đi theo B1.
2. Chạy [PoC giai đoạn 0](../../poc/phase0/README.md): cấu hình đã soạn, chờ bạn cho phép tải image và chạy.
3. Trượt K1–K6 thì chuyển sang E.
