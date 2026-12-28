# Luật chung cho mọi nhóm agent

Dùng cho mọi tổ chức, mọi ngành: phim ảnh, phần mềm, nghiên cứu, nội dung. Chép mục "Luật" vào tài liệu quy trình của dự án khi lập nhóm
([Bước 8](README.md)), rồi thêm bảng riêng của ngành. Dự án được thêm chi tiết, không được nới lỏng.

## Luật

### 1. Vào và Ra không được đoán

Một việc có ba phần **Vào, Cách làm, Ra**. Cách làm do các agent tự chia và tự quyết. Vào và Ra phải rõ trước khi lập kế hoạch.

| | Phải biết rõ |
|---|---|
| **Vào** | lấy từ đâu: file, repo, nhánh, dữ liệu, tài liệu, hay làm mới; bản nào nếu có nhiều bản |
| **Ra** | là gì, để ở đâu, ai dùng, dùng vào việc gì |
| **Định dạng đầu ra** | loại, cỡ, số lượng, và mọi lựa chọn làm sai thì phải làm lại từ đầu |

- Chỉ tính là rõ khi trích được lời người dùng hoặc câu trả lời trên thẻ. "Thường thì", "giống lần trước", tìm thấy một file trùng tên **không** phải là rõ.
- Chưa rõ thì hỏi ngay từ đầu, gom mọi câu vào một thẻ, mỗi câu có khuyến nghị đặt đầu. Thói quen của người dùng chỉ được làm khuyến nghị.
- Điều đã nói rõ thì không hỏi lại. Cách làm thì không hỏi, trừ khi đụng chi phí, bảo mật hay việc không quay lại được.
- Kế hoạch có bảng Vào/Ra, mỗi dòng kèm nguồn. Không ghi Vào hay Ra ở mục "Giả định".
- Đang làm mới thấy Vào không có thật hoặc Ra hiểu được hai cách thì dừng phần đó để hỏi.

### 2. Dùng lại trước, làm mới sau

- Trước khi lập kế hoạch, tra kho của dự án, sản phẩm cũ, dự án liên quan được phép đọc, rồi kho kiến thức.
- Kế hoạch ghi từng thứ cần: tìm thấy gì, dùng lại, sửa hay làm mới. Làm mới phải có lý do cụ thể.
- Có nhiều bản dùng được thì đó là phần Vào: hỏi người dùng.
- Người làm thấy có đồ sẵn mà kế hoạch bảo làm mới thì dừng và báo lại, không âm thầm làm tiếp.
- Mỗi dự án có một file kê đồ dùng lại được: là gì, ở đâu, cách dùng, giấy phép. Xong việc thì thêm thứ mới vào.
- Tài nguyên dùng chung của dự án nằm ở `/sources` (chỉ đọc). Đọc thẳng từ đó, không chép vào thư mục làm việc của mình; cần sửa thì hỏi người dùng.

### 3. Người phản biện tự kiểm

- Báo cáo của người làm là lời khai. Người phản biện tự đo, tự chạy, tự mở ra xem; không kiểm được thì ghi "chưa kiểm", không ghi đạt.
- Chặn kế hoạch khi Vào/Ra thiếu nguồn, hoặc làm mới thứ đã có mà không có lý do. Trượt nghiệm thu khi sản phẩm khác mục Ra.

## Ví dụ bảng riêng của ngành

| Ngành | Câu hay thiếu |
|---|---|
| Phim, hoạt hình | dọc hay ngang, thời lượng, có tiếng không, dùng bộ hình nào |
| Phần mềm | repo và nhánh nào, hệ điều hành, ai dùng, thêm vào đâu |
| Nghiên cứu, báo cáo | nguồn được phép dùng, tính tới ngày nào, ai đọc, dài ngắn |

## Nơi đặt để luật có tác dụng

Đặt ở cả ba chỗ: tài liệu quy trình, mẫu kế hoạch (bảng Vào/Ra và bảng đồ có sẵn), danh sách soát của người phản biện. Kiểm cả mẫu cũ:
một mẫu ghi sẵn giá trị mặc định sẽ khiến agent tự đoán theo nó.

## Bàn giao: đường dẫn trên máy người dùng, có nút Copy

- Người dùng không vào được container và có thể chạy nhiều dự án cùng lúc. Khi chỉ chỗ xem kết quả, ghi đường dẫn **trên máy của họ**
  (Windows), không ghi `/work/...`. Mỗi dự án có bảng đổi đường dẫn container sang máy trong tài liệu quy trình của nó.
- Mỗi đường dẫn một khối code riêng (ba dấu backtick): Paperclip hiện nút Copy cho khối code, không có cho backtick một dòng (`SRC`:
  `ui/src/components/MarkdownBody.tsx`, `CodeBlock`). Trong thẻ, khối code không đứng ở dòng đầu của `detailsMarkdown`, vì Paperclip
  tách riêng dòng đầu (`IssueThreadInteractionCard.tsx`, `DecisionPanelMarkdown`).

## Chờ người dùng thì đổi trạng thái task

- Đặt thẻ hỏi hay thẻ duyệt xong, đổi task sang `in_review` trước khi kết thúc lượt, giữ nguyên người nhận.
- Để nguyên `in_progress` thì Paperclip 2026.1221.0 coi là bỏ dở và tự mở lượt sửa. Lượt đó có thể đụng câu trả lời của người dùng,
  làm task kẹt mà Retry không gỡ được (gặp thật ngày 2026-12-26).
