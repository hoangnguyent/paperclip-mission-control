# 12 — Plugin làm được trang UI đến đâu

Đọc ngày 2026-12-25 từ mã nằm trong container `amc-poc-server-1` đang chạy (v2026.1221.0), không phải từ bản mã mới hơn đã
dùng ở báo cáo 03. **Mới đọc mã, chưa chạy plugin nào.** Đường dẫn dưới đây tính từ `/app` trong container.

## Kết luận

Plugin đủ để làm trang này. Không thấy chỗ nào buộc phải fork.

## Đối chiếu từng phần

| Cần | Có gì | Nguồn |
|---|---|---|
| Một trang riêng, có đường dẫn trong menu | Slot `page` với `routePath`, và `sidebar` | `packages/plugins/sdk/README.md` (UI slots), `packages/shared/src/types/plugin.ts:495` |
| Cây task, thứ tự, người làm, lượt đang chạy | `ctx.issues.getSubtree()` trả cả task, quan hệ chặn, người được giao, run đang chạy | `packages/plugins/sdk/src/types.ts:1493` |
| Mọi lượt chạy, phê duyệt, token của cả việc | `ctx.issues.summaries.getOrchestration()` | `packages/plugins/sdk/src/types.ts:1481` |
| Đã bao lâu | `startedAt`, `finishedAt` của từng run | `packages/plugins/sdk/src/types.ts:1425` |
| Cập nhật trực tiếp | Sự kiện `issue.*`, `agent.run.*`, `approval.*`; `usePluginStream` đẩy lên giao diện | SDK README (Events, streams) |
| Việc đang chờ bạn | `GET /api/companies/:id/attention` | `server/src/routes/attention.ts:143` |
| Dòng tin chung | Quyền `issue.comments.read`, `issue.interactions.read`; gộp comment của các task trong cây | `packages/shared/src/constants.ts:1552` |
| Bạn gõ tin | `POST /api/issues/:id/comments` bằng phiên đăng nhập của bạn | `server/src/routes/issues.ts:20629` |
| Nút duyệt | `POST /api/issues/:id/interactions/:id/accept` hoặc `reject`; `POST /api/approvals/:id/approve` | `server/src/routes/issues.ts:19323`, `approvals.ts:461` |
| Thư mục, file đã sửa | Plugin Workspace Changes có sẵn đã tính git diff trong worker; có thể theo cách đó | `packages/plugins/plugin-workspace-diff/src/` |
| Tên container, database | Không có. Khai trong cấu hình plugin | — |

Bước 1 và 2 (chỉ đọc) không cần quyền ghi. Nút duyệt nên gọi API bằng phiên của bạn, **không** xin quyền
`approvals.respond` hay `issue.interactions.respond`: hai quyền đó cho plugin duyệt thay người dùng.

## Số lần QA trả về

Không có trường nào ghi sẵn. Suy ra được từ lịch sử đổi trạng thái task (`GET /api/issues/:id/activity` có trạng thái trước
đó, `server/src/routes/issues.ts:16943`) và số run của từng agent. Có đếm đúng hay không phải thử với dữ liệu thật.

## Cài plugin

- Cài từ thư mục trong container: `POST /api/plugins/install` với `isLocalPath`, chỉ admin gọi được
  (`server/src/routes/plugins.ts:1199`). Không cần đưa lên npm.
- Cài kiểu này có thể tự chạy lệnh build của plugin. Đưa bản đã build sẵn và đặt `PAPERCLIP_DISABLE_PLUGIN_AUTOBUILD=1`.
- README của SDK tự nhận cách triển khai plugin còn ở giai đoạn sớm (mục Current deployment caveats).
  Mỗi lần nâng phiên bản phải thử lại plugin.

## Rủi ro mới tìm thấy

1. **Agent có thể sửa mã của plugin, và của cả Paperclip.** Agent chạy cùng tài khoản `node` với server, và `/app` cho tài
   khoản đó ghi. Đã kiểm trong container. Plugin chạy trong trình duyệt bằng phiên của bạn, nên mã bị sửa có thể tự bấm duyệt.
   Cách giảm: đặt plugin và `/app` ở chế độ agent không ghi được (chủ sở hữu root trong image, hoặc mount chỉ đọc).
2. **Nội dung agent viết là dữ liệu lạ.** Hiện dưới dạng văn bản hoặc qua `MarkdownBlock` của SDK, không chèn HTML thẳng.

## Chưa kiểm

- Plugin thật sự nạp và hiện được trên bản này.
- `MarkdownBlock` lọc HTML nguy hiểm tới mức nào.
- Đọc git trong worker khi thư mục code là bản clone riêng.

## Một đầu mối và tự chủ: Paperclip đã có gì

Bổ sung ngày 2026-12-25. Nguồn `skills/...`, `server/...` là mã trong container đang chạy; còn lại là trang web, đã đọc.

| Cần | Có sẵn | Nguồn |
|---|---|---|
| Một agent làm đầu mối | Vai "chief of staff": "the user's main point of contact" | `server/src/onboarding-assets/first-task/chief-of-staff/AGENTS.md` |
| Chia việc, giao đúng người | Task con, giao agent, chặn nhau; hướng dẫn sẵn cho vai trưởng | `server/src/onboarding-assets/ceo/HEARTBEAT.md` |
| Đơn vị hỏi trưởng nhóm, không hỏi bạn | Câu hỏi có `addresseeAgentId`: gọi agent đó dậy, **không hiện** trong danh sách chờ của bạn | `skills/paperclip/references/api-reference.md:1075` |
| Việc chỉ bạn được quyết | `resolverPolicy: human_only`, server từ chối nếu agent trả lời thay | `server/src/services/issue-thread-interaction-resolution.ts:301` |
| Xong thì tự chuyển bước | Gọi dậy khi mọi việc chặn đã xong | `skills/paperclip/SKILL.md:380` |
| Gom việc chờ bạn | Inbox, danh sách attention | `server/src/routes/attention.ts:143` |

**Phải đặt trong chỉ dẫn:** mặc định `resolverPolicy` là `anyone`, tức agent khác trả lời thay bạn được. Mọi câu thuộc quyền của bạn phải ghi
`human_only`.

### Phản hồi thực tế: ít, và lẫn khen chê

- [Bài tự dùng hai tuần](https://aineversleeps.substack.com/p/i-built-an-ai-company-in-60-minutes): giao qua agent trưởng chạy được; trưởng nhóm thỉnh thoảng rối, "not set and forget yet".
- [Issue 26918](https://github.com/paperclipai/paperclip/issues/26918), bản 2026.1214.0: việc bị chặn bị gọi dậy lặp lại, khoảng 4,55 triệu token trong 17 phút.
- [Bản tin cộng đồng](https://paperclip.community/newsletter/your-ceo-agent-is-running-too-often): một người để trưởng nhóm tự dậy mỗi 10 phút, tốn 346 USD, hầu hết không có gì mới.
- Các bài "review" khác phần lớn viết lại từ nguồn khác; không tính là bằng chứng.

### Plugin cộng đồng gần với sơ đồ AMC

Đọc ngày 2026-12-25, **chưa cài cái nào**. Org Flow đã đọc mã (mục cuối); hai cái còn lại mới đọc README và metadata.

| Plugin | Có gì | Tình trạng |
|---|---|---|
| [Org Flow](https://github.com/franciuto/paperclip-org-flow) | Ai đang làm gì, đường đi của việc kèm thời gian, số lần trả về, việc chờ bạn, chuyển giao động; chỉ đọc | MIT, 0 sao, cập nhật 2026-11-26, cần Paperclip 2026.1023 trở lên |
| [Dependency Graph](https://github.com/Nevysha/paperclip-plugins) | Việc nào chặn việc nào, chuỗi đang kẹt | MIT, 2 sao, cập nhật 2026-12-03 |
| [Task Graph](https://github.com/Yuri-Gabriel/paperclip-task-graph) | Cây dự án, task, chặn nhau | Không thấy license: không dùng lại mã |

## Rà soát mã Org Flow

Commit `17f840f08aae922e65c82903471e40ccd93939e4`, bản 1.2.0. Mức bằng chứng: **SRC** (đọc mã trong `src/`), chưa build, chưa chạy.
Kết luận chỉ đúng cho commit này.

### An toàn: không thấy mã xấu

| Kiểm | Kết quả |
|---|---|
| Quyền xin trong manifest | Đọc agent, task, tài liệu task; ghi trạng thái riêng của plugin; một công cụ cho agent. Không xin quyền sửa task, duyệt, gọi mạng ngoài hay đọc secret |
| Gọi mạng, chạy lệnh, đọc file, `eval` | Không có trong `src/` |
| Giao diện gọi API bằng phiên của bạn | Chỉ qua SDK tới worker của chính nó, và tải ảnh đại diện từ chính Paperclip. Không có lệnh ghi hay duyệt |
| Chữ do agent viết | Hiện dưới dạng văn bản qua React; không chèn HTML |
| Công cụ `report_progress` | Agent chỉ báo được % cho task của mình hoặc cấp dưới; không đổi trạng thái task |
| Lưu trong trình duyệt | Chỉ trạng thái đóng/mở các mục |
| Secret trong lịch sử (gitleaks), quét mã (semgrep, 32 file) | 0 và 0 |
| Thư viện | 114 gói, đều từ npm, đều có mã kiểm; không gói nào nằm trong plugin lúc cài trừ SDK được đóng gói vào |
| `npm audit` | 4 cảnh báo (2 nghiêm trọng), ở vitest, tinypool và esbuild: công cụ test và máy chủ dev, không phải mã của plugin |

Giới hạn: SDK và `@paperclipai/shared` 2026.1023.0 được đóng gói vào plugin, chưa đọc riêng. Tác giả là một người, 0 sao, nên ghim
commit và đọc lại phần thay đổi mỗi lần nâng.

### Tương thích với v2026.1221.0

Đủ 11 quyền và 13 sự kiện plugin dùng; sự kiện đổi task có trường `changes` mà plugin cần
(`server/src/routes/issues.ts:16936`, `17366`). Đường đẩy trực tiếp chưa được nối trong `server/src/app.ts:1174`, nên plugin hỏi lại mỗi 3 giây.

### Hợp với AMC: ít hơn README gợi ý

| Cần | Org Flow | Vì sao |
|---|---|---|
| Đường đi Planning → Dev → QA | **Không hiện với cách làm hiện tại** | Nó vẽ theo việc đổi người giữ *cùng một task*. Dữ liệu thật: SEL-1 đến SEL-4 là bốn task rời, 0 lần đổi người, không có task cha |
| Số lần QA trả về | **Sẽ luôn là 0 với cách làm hiện tại** | Đếm khi task lùi từ `in_review` về `in_progress`, hoặc được mở lại |
| Việc chờ bạn | **Thiếu** | Chỉ đếm task giao cho người dùng; mã không đọc câu hỏi hay phê duyệt. Câu hỏi đang chờ trong bản thử sẽ không hiện |
| Ai đang làm gì, bao lâu | Có | Theo run và trạng thái agent |
| Trao đổi với Planning | Không hiện | Bỏ qua các cuộc chat |
| Bước tiếp theo, lớp hạ tầng, khung chat | Không có | |
| Lịch sử trước khi cài | Không có | Chỉ ghi từ lúc cài, giữ 300 mục |

Hai dòng đầu có thể sửa bằng chỉ dẫn, không cần mã (suy ra từ mã, chưa thử): Planning tạo một task cha, và mỗi phần việc là một task chuyển tay Dev → QA rồi trả về
nếu lỗi. Ba dòng thiếu còn lại phải viết thêm.

### Nếu cài

- Chỉ dùng bản build từ commit trên, mount chỉ đọc; đặt `PAPERCLIP_DISABLE_PLUGIN_AUTOBUILD=1`. Paperclip theo dõi thư mục plugin và nạp lại
  khi file đổi, nên agent không được ghi vào đó.
- Build chỉ cần 5 gói, đều MIT: `@paperclipai/plugin-sdk`, `@paperclipai/shared`, `esbuild`, `three`, `zod`; không cần vitest. Dùng `npm ci --ignore-scripts` trong container riêng, không phải trên máy.
- Chưa nhắc agent dùng `report_progress` ở lần đầu: % do agent tự khai không phải bằng chứng.

### Đã làm ngày 2026-12-25

- Build trong container tạm (đã xoá), tắt mạng lúc build, không chạy script cài đặt. Tải 6 gói: 5 gói trên và tệp chạy `@esbuild/linux-x64`.
- Bản build ở `D:\docker_volume\amc-poc\plugins\org-flow`, kèm `SHA256SUMS`; gắn vào `/plugins`, đã thử ghi từ trong container và bị từ chối.
- Chưa đăng nhập mà gọi cài đặt thì bị từ chối (403). Màn hình Plugins chỉ nhận tên gói npm, nên cài từ thư mục phải gọi API bằng phiên admin.
- Người dùng đã cài: worker chạy trên v2026.1221.0 (RUN). Lần đầu giao diện báo "failed to render" vì bản build thiếu `tsconfig.json`
  (`jsx: react-jsx`), không phải lỗi của plugin. Đã build lại và dựng thử ba màn hình ngoài trình duyệt; `worker.js` không đổi.
- Người dùng xem thử và chốt dùng Org Flow làm nền. Mã nằm ở `plugins/org-flow`, đã thêm dải "Chờ bạn" (xem README ở đó).
- Link Open trong ô Dashboard thiếu mã công ty vì Paperclip không đưa mã đó cho ô plugin (`ui/src/pages/Dashboard.tsx:500`). Đã sửa ở bản của AMC.
- Dải "Chờ bạn" đã thử trong trình duyệt với Paperclip giả (3 loại việc, trả lời xong, đọc lỗi, trống, chữ chứa HTML, link lạ).
  Người dùng đã thấy dải này trên Paperclip thật.
- Menu trái kiểu mới (`ui/src/components/CoordinatorSidebar.tsx`) không hiện mục của plugin và chỉ ghim được trang có sẵn [SRC].
  Mục "Flow" vì vậy được chèn cạnh "New task", có nút dự phòng ở thanh trên.
  Người dùng đã cài lại (`1.3.0 ready`), thấy mục Flow và bấm ra đúng trang (RUN). Nút dự phòng mới thử trên menu dựng lại.
- Upgrade plugin có quyền mới: `plugin-lifecycle.ts` dừng plugin trước, rồi `plugin-loader.ts` báo lỗi [SRC]. Phải gỡ và cài lại; cách này đã chạy được (RUN).
