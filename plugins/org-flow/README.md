# Org Flow (bản của AMC)

Plugin Paperclip vẽ ai đang làm gì, cộng thêm dải **Waiting for you** (chờ bạn): mọi việc đang chờ con người trả lời.

## Nguồn gốc

- Gốc: <https://github.com/franciuto/paperclip-org-flow>, commit `17f840f08aae922e65c82903471e40ccd93939e4`, bản 1.2.0, giấy phép MIT (`LICENSE`).
- Đã rà soát mã trước khi chép: `docs/research/12_PLUGIN_KHA_THI.md`.
- Không chép test, tài liệu, ảnh và prototype của bản gốc.

## AMC đã sửa gì

| File | Sửa |
|---|---|
| `src/ui/waiting.ts`, `src/ui/useWaiting.ts`, `src/ui/components/WaitingStrip.tsx` | Mới: đọc và hiện danh sách chờ |
| `src/ui/components/Page.tsx`, `Widget.tsx`, `src/ui/styles.ts` | Gắn dải vào trang và ô Dashboard; link Open có mã công ty |
| `src/ui/components/Menu.tsx` | Mới: mục "Flow" dưới "New task", kèm nút dự phòng ở thanh trên |
| `src/ui/components/Avatar.tsx` | Vẽ lại biểu tượng Org Flow (tự vẽ, không lấy của ai) |
| `src/manifest.ts` | Bản 1.3.0, thêm hai chỗ hiện mục Flow và quyền `ui.action.register` |
| `src/ui/components/Panels.tsx` | Đổi nhãn "Aspettano te" thành "Tasks you hold", vì ô đó chỉ đếm task giao cho bạn |
| `package.json`, `tsconfig.json` | Bỏ vitest và các gói không cần; esbuild 0.28.2 (0.27.x có cảnh báo bảo mật) |

`src/worker` giữ nguyên. Quyền duy nhất thêm vào là `ui.action.register` (đặt nút lên giao diện), người dùng đồng ý ngày 2026-12-25.

## Dải "Waiting for you"

- Đọc `GET /api/companies/:id/attention?all=true&view=all` bằng phiên đăng nhập, mỗi 15 giây và khi quay lại tab.
- Chỉ đọc. Bấm vào thì mở chỗ trả lời của Paperclip.
- Đọc lỗi thì báo lỗi, không bao giờ hiện "No messages waiting for approval".
- Số có thể khác Inbox: dải tính cả việc Paperclip chưa gán cho ai.
- **Không bắt được** câu hỏi agent viết như bình luận thường. Chỉ dẫn agent phải bắt dùng thẻ hỏi.

## Mục "Flow" trong menu trái

- Menu mới của Paperclip 2026.1221.0 không có chỗ cho plugin, nên mục này được **chèn** cạnh nút "New task", tìm theo tên class
  `design-sidebar-new-task`. Đây không phải cách Paperclip hỗ trợ: sau mỗi lần nâng cấp Paperclip phải kiểm tra lại.
- Không tìm thấy nút "New task" (Paperclip đổi class, hoặc trang có menu riêng) thì nút "Flow" hiện ở thanh trên cùng, là chỗ được hỗ trợ.
- Số trên mục đọc lại mỗi 60 giây, và cập nhật ngay khi trang Org Flow đọc danh sách.

## Build và test

Chạy trong container, không cài lên máy. Cần đủ `src/`, `tests/`, `tsconfig.json`; thiếu `tsconfig.json` thì giao diện hỏng khi mở.

```bash
npm ci --ignore-scripts --legacy-peer-deps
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
