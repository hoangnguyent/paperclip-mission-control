# Org Flow (bản của AMC)

Plugin Paperclip vẽ ai đang làm gì, cộng thêm dải **Việc chờ bạn**: mọi việc đang chờ con người trả lời.

Từ bản 1.7.0 giao diện có **tiếng Anh và tiếng Việt**, xem mục [Ngôn ngữ](#ngôn-ngữ). Mặc định là tiếng Anh.
Tài liệu này gọi tên các mục theo bản tiếng Việt.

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
| `src/ui/picture.ts`, `src/ui/components/Menu.tsx`, `PicturePicker.tsx` | 1.8.0: mọi agent là gấu trúc trên toàn app, xem mục [Ảnh gấu trúc](#ảnh-gấu-trúc); bỏ nút trở về ảnh gốc |
| `src/ui/layout.ts` | 1.8.1: hai góc ngoài của đường nối mỗi hàng bo tròn (bán kính 10px); đã chạy trên bản của dự án hoạt hình 2026-12-27 (`RUN`) |
| `src/ui/components/WaitingStrip.tsx` | Sửa 2026-12-28: mọi dòng của dải **Việc chờ bạn** (cả "Bị chặn", "Lỗi chạy") mở khung bên phải; dải không còn link nào rời Flow. Việc không trả lời được tại chỗ có nút "Mở trang đầu việc" trong khung (`RUN` trên dự án hoạt hình) |
| `src/ui/hover.ts`, `src/ui/components/OrgChart.tsx` | Mới 2026-12-28: tooltip của mỗi người nói **Vừa xong / Đang làm / Tiếp theo** thay cho tên và chức danh (đã có sẵn trên hình) |
| `src/ui/hostText.ts`, `src/ui/components/Menu.tsx`, `src/ui/styles.ts` | Mới 2026-12-28: khối code trên **mọi trang Paperclip**: nút xuống dòng nói "Nhiều dòng" / "Một dòng" khi Language là Vietnamese; chữ bắt đầu dưới hai nút nên không bị che; nút Copy chỉ còn biểu tượng (rê chuột vẫn hiện Copy). Đây là thành phần của Paperclip (`MarkdownBody.tsx`, `CodeBlock`), Org Flow chỉ đổi chữ và CSS; Paperclip đổi tên lớp thì trở về như gốc (`RUN` trên dự án hoạt hình) |
| `src/ui/waiting.ts`, `src/ui/presence.ts` | 1.5.0: ô của người dùng luôn hiện, kèm số việc đang chờ |
| `src/ui`, `src/worker` (nhãn trạng thái, tên nhóm, phần thiết lập), `src/manifest.ts` | 1.6.0: dịch toàn bộ chữ hiện ra sang tiếng Việt |
| `src/shared/i18n/`, `src/ui/i18n.tsx`, `src/worker/settings.ts` | Mới (1.7.0): hai từ điển `en`, `vi` và mục **Language** trong phần thiết lập; chữ của trang lấy từ từ điển |
| `src/worker/presence.ts`, `departments.ts`, `snapshot.ts` | 1.7.0: gửi khoá kèm giá trị thay cho câu viết sẵn, để trang tự nói theo ngôn ngữ đã chọn |
| `src/manifest.ts`, `src/worker/settings.ts` | 1.7.0: mô tả plugin và chữ trong phần thiết lập trở lại tiếng Anh, vì Paperclip chỉ nhận một chuỗi |
| `src/manifest.ts` | Thêm hai chỗ hiện mục Flow và quyền `ui.action.register` |
| `src/ui/components/Panels.tsx` | Đổi nhãn "Aspettano te" thành "Đầu việc bạn đang giữ" (bản tiếng Việt), vì ô đó chỉ đếm task giao cho bạn |
| `package.json`, `tsconfig.json` | Bỏ vitest và các gói không cần; esbuild 0.28.2 (0.27.x có cảnh báo bảo mật) |

`src/worker` chỉ đổi chữ hiển thị (1.6.0), rồi gửi khoá thay câu và thêm mục Language (1.7.0). Quyền duy nhất thêm vào là `ui.action.register` (đặt nút lên giao diện), người dùng đồng ý ngày 2026-12-25.

## Ngôn ngữ

- Chọn ở **Settings → System plugins → Org Flow**, mục **Language**: `English` (mặc định) hoặc `Vietnamese`, rồi bấm **Save Configuration**.
  Áp dụng cho trang Org Flow, ô Dashboard và mục "Flow" ở menu trái, cho mọi người xem trên bản Paperclip đó.
- Đã chạy 2026-12-27 trên bản thử `amc-poc` (Paperclip v2026.1221.0, `RUN`): danh sách chỉ có hai lựa chọn, không có dòng "None"; lưu xong
  mở lại trang Org Flow là thấy tiếng Việt, kể cả trạng thái do worker gửi ("Tạm dừng", "Ngủ 1 ngày 23 giờ"). Ảnh:
  [English](../../docs/screenshots/org-flow-en.png), [tiếng Việt](../../docs/screenshots/org-flow-vi.png). Chưa xem ô Dashboard và mục ở menu trái.
- Trang và ô Dashboard đổi ở lần đọc dữ liệu kế tiếp, vài giây sau khi lưu (`SRC`: lưu thiết lập thì worker xoá bản nhớ tạm). Mục ở
  menu trái đổi trong vòng một phút, vì từ 1.8.0 nó đọc lại dữ liệu mỗi 60 giây (`SRC`).
- Giữ nguyên ở mọi ngôn ngữ: tên agent, nội dung agent viết, tên nhóm tự đặt trong **Department names**, chữ và thông báo lỗi do Paperclip
  gửi sang, tên "Org Flow" và "Flow". Các trang khác của Paperclip (Inbox, trang task...) và chính trang thiết lập của plugin luôn là tiếng Anh:
  Paperclip chỉ nhận một chuỗi cho tên, mô tả và từng mục thiết lập (`SRC`).
- Paperclip không cho plugin biết ngôn ngữ của người xem (`SRC`), nên không tự chọn theo trình duyệt.
- Worker gửi trạng thái từng người, tên nhóm tự suy ra và tên nhóm "Đầu việc riêng" dưới dạng khoá kèm giá trị (`stateText`, `nameText`,
  `titleText`), cùng câu đã viết sẵn theo ngôn ngữ trong thiết lập. Trang dịch lại bằng khoá ngay khi nhận.
- Trong bản tiếng Việt, "task" là "đầu việc"; động từ "làm việc", "chuyển việc", "giao việc" giữ nguyên. Dải "Việc chờ bạn" giữ chữ
  "việc" vì ở đó là thẻ hỏi và thẻ duyệt, không phải task.
- Thêm một ngôn ngữ: chép `src/shared/i18n/en.ts` thành file mới, dịch, rồi thêm vào `DICTIONARIES`, `INTL_TAG` và `LANGUAGE_OPTIONS` trong
  `src/shared/i18n/index.ts`. Test báo lỗi nếu thiếu khoá hoặc lệch chỗ điền giá trị (`{name}`). Test cũng báo lỗi nếu trong `src`, ngoài
  từ điển, còn chữ tiếng Việt, hoặc còn chữ viết thẳng vào giao diện thay vì lấy từ từ điển.

## Ảnh gấu trúc

Người dùng chọn ngày 2026-12-27: **mọi agent là gấu trúc trên toàn app**, không có mục bật tắt.

- Agent chưa có ảnh trong Paperclip được lưu đúng con gấu trúc Flow đang vẽ cho nó (mỗi agent một màu theo thứ tự id; vai trò General
  mặc áo bạc). Ảnh lưu bằng `PUT /api/companies/:id/agents/:id/avatar` của Paperclip, nên Dashboard, Chat và mọi trang khác đều thấy.
- Việc lưu chạy trong mục "Flow" của menu trái, phần có mặt trên mọi trang. Agent mới thành gấu trúc trong vòng một phút sau khi có
  người mở một trang bất kỳ của Paperclip.
- Lưu bằng phiên đăng nhập của người đang mở trang. Người không có quyền sửa agent thì Paperclip từ chối; plugin bỏ qua lặng lẽ và không
  hỏi lại agent đó cho tới lần tải trang sau. Mỗi lần đổi ảnh được Paperclip ghi vào nhật ký hoạt động dưới tên người đó.
- Phần chạy nền của plugin không làm thay được: SDK 2026.1023.0 không cho plugin đổi ảnh agent (`SRC`).
- Vẫn đổi được màu trong khung chi tiết của từng agent. Không còn nút trở về ảnh gốc của Paperclip, vì agent sẽ thành gấu trúc lại ngay.
- Có 6 màu, cộng áo bạc cho vai trò General: từ agent thứ 7 màu sẽ lặp.
- Agent đã có ảnh riêng thì giữ nguyên.
- Đã chạy 2026-12-27 trên bản của dự án hoạt hình (`RUN`): cài 1.8.0, tải lại trang, cả 4 agent chưa có ảnh được lưu gấu trúc
  trong cùng một giây.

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
