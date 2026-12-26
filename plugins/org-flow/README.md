# Org Flow (bản của AMC)

Plugin Paperclip vẽ ai đang làm gì, cộng thêm dải **Việc chờ bạn**: mọi việc đang chờ con người trả lời.

Từ bản 1.6.0 giao diện **chỉ có tiếng Việt**. Giữ nguyên: tên agent, nội dung agent viết, chữ và thông báo lỗi do Paperclip gửi sang, tên "Flow".
Các trang khác của Paperclip (Inbox, trang task...) vẫn là tiếng Anh, plugin không đổi được.

## Nguồn gốc

- Gốc: <https://github.com/franciuto/paperclip-org-flow>, commit `17f840f08aae922e65c82903471e40ccd93939e4`, bản 1.2.0, giấy phép MIT (`LICENSE`).
- Đã rà soát mã trước khi chép: `docs/research/12_PLUGIN_KHA_THI.md`.
- Không chép test, tài liệu, ảnh và prototype của bản gốc.

## AMC đã sửa gì

| File | Sửa |
|---|---|
| `src/ui/waiting.ts`, `src/ui/useWaiting.ts`, `src/ui/components/WaitingStrip.tsx` | Mới: đọc và hiện danh sách chờ |
| `src/ui/components/Page.tsx`, `Widget.tsx`, `src/ui/styles.ts` | Gắn dải vào trang và ô Dashboard; link Mở có mã công ty |
| `src/ui/components/Menu.tsx` | Mới: mục "Flow" dưới "New task", kèm nút dự phòng ở thanh trên |
| `src/ui/components/Avatar.tsx` | Vẽ lại biểu tượng Org Flow (tự vẽ, không lấy của ai) |
| `src/ui/arrows.ts`, `src/ui/components/OrgChart.tsx` | Mới (1.4.0): mũi tên giữa hai người vừa chuyển việc |
| `src/ui/answer.ts`, `src/ui/usePasses.ts`, `src/ui/components/AnswerPanel.tsx` | Mới (1.5.0): khung trả lời bên phải, mũi tên hỏi đáp với bạn |
| `src/ui/tokens.ts`, `src/ui/useTokens.ts` | Mới (1.5.0): số token đã dùng ở góc trái dưới, cộng từ danh sách lượt chạy vì trang Costs bỏ sót lượt bị hủy khi chuyển việc |
| `src/ui/picture.ts`, `src/ui/pandas/`, `src/ui/components/PicturePicker.tsx` | Mới (1.5.0): agent chưa có ảnh thì Flow tự hiện gấu trúc, mỗi agent một màu (vai trò General mặc áo trắng bạc như ảnh gốc); bấm chọn thì gọi `PUT .../agents/:id/avatar` của Paperclip bằng phiên đăng nhập. Ảnh do người dùng cung cấp, đã cắt và đổi màu |
| `src/ui/waiting.ts`, `src/ui/presence.ts` | 1.5.0: ô của người dùng luôn hiện, kèm số việc đang chờ |
| `src/ui`, `src/worker` (nhãn trạng thái, tên nhóm, phần thiết lập), `src/manifest.ts` | 1.6.0: dịch toàn bộ chữ hiện ra sang tiếng Việt |
| `src/manifest.ts` | Thêm hai chỗ hiện mục Flow và quyền `ui.action.register` |
| `src/ui/components/Panels.tsx` | Đổi nhãn "Aspettano te" thành "Việc bạn đang giữ", vì ô đó chỉ đếm task giao cho bạn |
| `package.json`, `tsconfig.json` | Bỏ vitest và các gói không cần; esbuild 0.28.2 (0.27.x có cảnh báo bảo mật) |

`src/worker` chỉ đổi chữ hiển thị (1.6.0). Quyền duy nhất thêm vào là `ui.action.register` (đặt nút lên giao diện), người dùng đồng ý ngày 2026-12-25.

## Dải "Việc chờ bạn"

- Đọc `GET /api/companies/:id/attention?all=true&view=all` bằng phiên đăng nhập, mỗi 15 giây và khi quay lại tab.
- Bấm thẻ hỏi hoặc thẻ xác nhận thì mở khung trả lời bên phải. Loại khác (lượt chạy lỗi, phê duyệt...) mở trang của Paperclip.
- Đọc lỗi thì báo lỗi, không bao giờ hiện "Không có việc nào chờ bạn".
- Số có thể khác Inbox: dải tính cả việc Paperclip chưa gán cho ai.
- **Không bắt được** câu hỏi agent viết như bình luận thường. Chỉ dẫn agent phải bắt dùng thẻ hỏi.

## Ô "Bạn" và khung trả lời

- Ô "Bạn" luôn có trên sơ đồ. Có việc chờ thì hiện số màu đỏ; bấm vào là mở thẻ đầu tiên.
- Mũi tên giữa agent và bạn lấy từ nhật ký hoạt động của Paperclip (300 dòng gần nhất, đọc mỗi 30 giây): agent gửi thẻ, bạn trả lời.
- Câu trả lời gửi qua đúng API mà trang task dùng (`accept`, `reject`, `respond`), bằng phiên đăng nhập của bạn. Plugin **không** xin quyền
  trả lời, nên thiết lập "Human only" vẫn do Paperclip giữ.
- Không chọn sẵn đáp án, không có phím tắt để đồng ý. Gửi lỗi hay đóng khung thì chữ đã gõ vẫn còn, tới khi tải lại trang.
- Nút gửi luôn nằm ở đáy khung. Còn thiếu câu nào thì bấm gửi sẽ đưa tới đúng câu đó và viền đỏ.
- Chỉ báo đã gửi khi Paperclip trả về đúng trạng thái đã ghi nhận.
- Thẻ xác nhận kèm hành động công cụ, khoá bí mật, quyền git, đánh giá chất lượng hoặc tài liệu đính kèm thì phải trả lời ở trang task,
  vì khung này không hiện đủ nội dung.
- Chưa xem được video ngay trong khung.

## Mũi tên giữa các agent

- Mỗi cặp người **chỉ một đường**, dù trả đi trả lại bao nhiêu lần. Có đi có lại thì thành hai đầu, kèm số lần, ví dụ `ANI-3 ×7`.
- Đầu đặc là chiều của lần gần nhất, đầu rỗng là chiều ngược lại. Đường xanh chạy nét đứt là lần chuyển mới nhất trên cả sơ đồ.
- Tính cả đổi người giữ task lẫn tạo task mới giao cho người khác. Task còn mở thì giữ đường; đã đóng thì mất sau 30 phút.
- Chỉ dựa trên 100 sự kiện gần nhất Paperclip gửi cho plugin, nên số lần có thể thấp hơn thực tế khi việc kéo dài.

## Mục "Flow" trong menu trái

- Menu mới của Paperclip 2026.1221.0 không có chỗ cho plugin, nên mục này được **chèn** cạnh nút "New task", tìm theo tên class
  `design-sidebar-new-task`. Đây không phải cách Paperclip hỗ trợ: sau mỗi lần nâng cấp Paperclip phải kiểm tra lại.
- Không tìm thấy nút "New task" (Paperclip đổi class, hoặc trang có menu riêng) thì nút "Flow" hiện ở thanh trên cùng, là chỗ được hỗ trợ.
- Số trên mục đọc lại mỗi 60 giây, và cập nhật ngay khi trang Org Flow đọc danh sách.

## Build và test

Chạy trong container, không cài lên máy. Cần đủ `src/`, `tests/`, `tsconfig.json`; thiếu `tsconfig.json` thì giao diện hỏng khi mở.

```bash
npm ci --include=dev --ignore-scripts --legacy-peer-deps
npm test
npm run build
```

Chép `dist/manifest.js`, `dist/worker.js`, `dist/ui/index.js`, `package.json`, `LICENSE` vào `${AMC_DATA}/plugins/org-flow`.
Chỉ sửa `src/ui` thì tải lại trang là đủ. Sửa `src/worker` hoặc manifest thì phải gỡ rồi cài lại (dữ liệu plugin được giữ).
**Đừng dùng chức năng upgrade của Paperclip khi có quyền mới:** bản 2026.1221.0 dừng plugin rồi báo lỗi.

Admin mở Paperclip, chạy trong Console của trình duyệt:

```js
await (async () => { const u = "/api/plugins/"; const d = await fetch(u + "franciuto.org-flow", { method: "DELETE" }); if (!d.ok) return "Gỡ lỗi: " + await d.text(); const r = await fetch(u + "install", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ packageName: "/plugins/org-flow", isLocalPath: true }) }); const p = await r.json(); return r.ok ? p.version + " " + p.status : "Cài lỗi: " + p.error; })()
```
