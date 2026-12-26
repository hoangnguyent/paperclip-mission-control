# 11 — Mô hình vận hành

Thảo luận ngày 2026-12-25. Mới dựng phần đầu của [màn hình sơ đồ](#màn-hình-sơ-đồ-công-việc); nhóm agent và quyền git
bên dưới **chưa dựng**. Chỗ nào khác các báo cáo 01–10 thì theo file này.

## Mô hình

**1 bộ container / 1 nhóm agent / 1 dự án phức tạp.** Một bộ gồm Paperclip và database của nó.

- Không làm một ô chat ôm nhiều dự án.
- Về sau có thể là một Docker, một database giữ nhiều context, chuyển qua lại giữa nhiều nhóm agent. Chưa kiểm chứng
  "company" của Paperclip có đáp ứng được không.
- **Tên (chốt 2026-12-25): `paperclip-<tên dự án>`, viết đủ chữ, không viết tắt.** Ví dụ `paperclip-xiangqi`,
  `paperclip-animation-company`. Dùng chung cho `name:` trong compose và thư mục `D:\docker_volume\paperclip-<tên dự án>`.
  Container khi đó tên là `paperclip-xiangqi-server-1` và `paperclip-xiangqi-db-1`. Bộ thử `amc-poc` giữ tên cũ tới khi được thay.
- Dự án đề xuất làm trước: offline-xiangqi-chinese-chess. Bạn chưa chốt.

## Nền tảng: đã chốt 2026-12-25

**Phát triển trên Paperclip, giữ nguyên mã gốc. AMC gần như chỉ là một plugin cho trang UI mô tả bên dưới.**

- Đã cân nhắc và loại: tự viết app điều phối (không làm lại thứ đã có và đã được kiểm chứng); fork (khó theo kịp bản mới
  và bản vá). Chấp nhận Paperclip có thể tốn token hơn.
- Image của mỗi dự án = image Paperclip gốc + plugin AMC + công cụ của dự án.
- Chỉ xét lại fork khi plugin thật sự vướng, và khi đó hỏi bạn trước.

**Repo này là khung dùng chung, không chứa dự án nào** (chốt 2026-12-25). Trong repo chỉ có plugin, compose và Dockerfile ghim một
phiên bản Paperclip, chỉ dẫn agent mẫu, một cấu hình dự án mẫu. Cấu hình thật của từng dự án đặt ngoài repo, ở
`D:\docker_volume`, và không cho agent ghi vào: agent sửa được cấu hình thì tự nới được quyền của mình.

Người dùng tương lai: offline-xiangqi-chinese-chess, xưởng phim, và các dự án khác.

## Nhóm agent

| Agent | Việc | Push |
|---|---|---|
| Planning | Lập kế hoạch, chờ bạn duyệt | Không |
| Coding | Sửa code, commit trong container | Không |
| QA | Tự chạy toàn bộ test, không chỉ đọc mã | Không |
| Git | Pull, tạo nhánh, push, merge vào `develop` | Có |

**Đang bàn (2026-12-25):** bạn gọi Coding là Dev và nêu thêm Reviewer, không nhắc Git. Đề xuất: Reviewer đọc lại code rồi
kiêm luôn việc của Git, để nhóm vẫn là bốn agent.

Việc nhỏ có thể giao thẳng cho một agent: xem [việc thật 02](../../poc/phase0/VIEC-THAT-02.md).

## Một đầu mối: Planning

Bạn chỉ ra chỉ thị ở một nơi, cho Planning. Planning nghe, phân tích, chia việc, điều phối, thu kết quả và báo lại. Các đơn vị
tự chủ trong phần việc của mình; bạn không chỉ dẫn từng bước.

| Loại câu hỏi | Ai quyết |
|---|---|
| Cách làm, tên file, chi tiết kỹ thuật | Đơn vị tự quyết |
| Vướng giữa hai đơn vị, thiếu thông tin đã có trong yêu cầu hoặc tài liệu | Planning |
| Đổi mục tiêu hoặc phạm vi, gu, chi phí, bảo mật, việc không quay lại được, merge vào `main` | Bạn |

- Đơn vị hỏi Planning trước. Planning không trả lời được mới đưa lên bạn, gom nhiều câu vào một lần, kèm đề xuất.
- Câu hỏi đưa lên phải kèm **nguyên văn** của đơn vị hỏi. Planning được tóm tắt, không được duyệt thay hay chuyển lời duyệt:
  bạn bấm nút, đơn vị nhận thẳng quyết định (bài học KN-015).
- Đang chờ bạn thì phần việc không bị vướng vẫn chạy tiếp.
- Planning tự quyết điều gì thay bạn thì ghi vào báo cáo cuối.
- Hỏi đi hỏi lại hoặc trả về quá 3 vòng thì dừng và đưa lên bạn.
- Chỉ gọi Planning dậy ở mốc cần quyết: có câu hỏi, bị chặn, xong hết. Chuyển việc bình thường đi theo quan hệ `blocks`, không
  qua Planning, vì ở việc thật 01 Planning đã chiếm 47% token mới.

Luật chung cho mọi nhóm, mọi ngành (người dùng quyết 2026-12-26): không đoán đầu vào, đầu ra và định dạng, thiếu thì hỏi ngay từ đầu;
dùng lại đồ có sẵn trước khi làm mới; người phản biện tự kiểm. Toàn văn: [`deploy/agent-rules.md`](../../deploy/agent-rules.md).

## Thư mục và mount

| Thứ | Đặt ở đâu |
|---|---|
| Công cụ biên dịch và kiểm tra của dự án | Trong image |
| Code: bản clone riêng cho agent | Mount từ `D:\docker_volume` |
| Database, dữ liệu Paperclip | Mount từ `D:\docker_volume` |
| File biên dịch, cache | Đề xuất: volume của Docker, nằm trong ổ đĩa ảo ở `D:\docker_volume\wsl`. **Chưa chốt**, vì là ngoại lệ của quy tắc chỉ dùng mount |
| `.env`, khoá khác, thư mục làm việc của bạn | Không mount |

Trên Windows, đừng chạy git hay mở app từ bản clone của agent: agent ghi được vào `.git/hooks` ở đó.

## Quyền với git

| Việc | Quyền |
|---|---|
| Tạo, commit, push nhánh `feat/*`, `fix/*` | Tự do |
| Xoá nhánh do agent tạo, sau khi đã merge | Tự do |
| Merge vào `develop` | Khi QA chạy hết test và đạt |
| Force-push, viết lại lịch sử `develop` | Không |
| Push hoặc merge vào `main` | Không. Bạn quyết định; tự làm hoặc bảo Claude làm |
| Sửa CI, pre-commit hook, `SECURITY.md`; thêm thư viện | Hỏi bạn trước |

Giữ quy tắc ở ba lớp, không chỉ dặn trong chat:

1. Chỉ dẫn cố định của từng agent, và `AGENTS.md` trong repo của dự án.
2. Chỉ agent Git được giao việc push.
3. Hook `pre-push` trong container từ chối push lên `main`.

## Khoá GitHub

Dùng deploy key: khoá SSH có quyền ghi, gắn vào đúng một repo. Bạn tự tạo và tự đặt vào chỗ đã chuẩn bị, không gửi qua chat.
Chỉ cần tới khi QA đã chạy được hết test trong container.

## Rủi ro đã biết

- Deploy key ghi được vào **mọi nhánh**, kể cả `main`, và sửa được file CI. Repo private ở gói GitHub hiện tại không khoá
  nhánh được (API trả 403, kiểm ngày 2026-12-25), nên quy tắc về `main` không được GitHub cưỡng chế.
- Các agent chung container có thể đọc được khoá. K6 chưa đạt, nên chia vai không phải hàng rào bảo mật.
- Deploy key không tự hết hạn. Phải xoá khi ngừng dùng.
- Lộ khoá thì người khác đọc và ghi được repo đó tới khi khoá bị xoá. Repo khác không bị ảnh hưởng.
- Trước khi merge vào `main`: kiểm `main` trên GitHub có commit lạ không, và xem kỹ thay đổi trong `.github`.

## Màn hình sơ đồ công việc

Tính năng đầu tiên của AMC, thay cho Inspector bốn ô ở báo cáo 08. Là một plugin thêm một trang vào Paperclip,
không sửa Paperclip. Paperclip không có sẵn màn hình này, nhưng có plugin cộng đồng gần giống: xem báo cáo 12.

Mỗi việc một sơ đồ, cho biết: đang ở đâu, ai đang làm, đã bao lâu, đi tiếp thế nào. Chia ba lớp:

| Lớp | Hiện gì | Nguồn dữ liệu |
|---|---|---|
| User | Bạn; Claude (phiên hỗ trợ ngoài Paperclip) | Bạn: phê duyệt trong Paperclip. Claude: **chưa có nguồn**, Paperclip không thấy phiên này |
| Agents | Planning, Dev, QA, Reviewer | Lần chạy, trạng thái task, quan hệ `blocks` (P03) |
| Hạ tầng | Container, database, thư mục trên ổ D, file đã sửa; sau này thêm Git, cloud, Google Drive... | Tên container và mount: file cấu hình của dự án. File đã sửa: git |

Nguyên tắc:

- Bạn cũng là một ô; việc kẹt vì chờ bạn thì ô đó nổi bật nhất.
- Tối đa khoảng 5-8 phòng. Phòng không tham gia thì không hiện; agent con không tách ô.
- Hiện số lần bị trả về. Bấm vào ô để xem đầu vào, đầu ra, token.
- Lấy từ dữ liệu, không để agent tự khai tiến độ. Planning phải tạo đủ chuỗi task ngay từ đầu thì mới vẽ được bước sau.
- Không mount Docker socket vào container để lấy trạng thái: ai có socket thì gần như có toàn quyền trên máy.

**Giới hạn bản đầu:** lớp hạ tầng chỉ hiện tên container, database, thư mục và file đang sửa. Chưa theo dõi trạng thái
trực tiếp, chưa tô màu "đang dùng".

Lớp hạ tầng là danh sách khai trong cấu hình của từng dự án, nên thêm mục mới không phải sửa màn hình. Hiện tên một dịch vụ
khác với cho agent quyền vào nó: nối cloud hay Google Drive là quyết định riêng, vì kéo theo khoá và nội dung từ bên ngoài.

### Khung trao đổi bên phải

Thay cho UI chat hiện tại của Paperclip, vốn tách theo từng cặp người và agent.

- Dòng tin chính là cuộc trò chuyện giữa bạn và Planning. Tin giữa các agent thu gọn, mở ra xem được.
- Bạn gõ ngay tại đó. Mặc định gửi cho Planning. Bấm một ô trên sơ đồ để nhắn thẳng một agent khi cần, không phải cách dùng thường ngày.
- Chỉ hiện điều cần bạn biết hoặc trả lời; log chi tiết nằm sau khi bấm vào ô.
- Phê duyệt phải bấm nút, gọi thẳng cơ chế duyệt của Paperclip. Câu chữ trong khung chat không được tính là duyệt.
- Chọn model và các tuỳ chọn khác mà chat của Paperclip đã có: dùng lại, không làm mới.

**Đã có (2026-12-25), trong `plugins/org-flow`:** sơ đồ agent, dải "Waiting for you", mục Flow trong menu. Từ 2026-12-26 có thêm khung trả lời bên phải.
**Chưa có:** lớp hạ tầng (bạn cho là chưa quan trọng), khung trao đổi, và chỉ dẫn agent để sơ đồ có đường đi giữa các vai.

Thứ tự làm: (1) sơ đồ và dòng tin, chỉ đọc; (2) ô nhập và nút duyệt. Bước 1 dùng được rồi mới làm bước 2.

Plugin làm được đến đâu và còn gì chưa kiểm: [báo cáo 12](12_PLUGIN_KHA_THI.md).

## Việc phải làm khi dựng

1. Bạn chốt dự án đầu tiên và cách đặt file biên dịch.
2. Dựng container; QA chạy được toàn bộ test. Chưa cần khoá.
3. `AGENTS.md` của dự án cờ tướng chỉ cho commit, push, merge khi bạn yêu cầu. Soạn ngoại lệ cho `feat/*`, `fix/*`,
   `develop` để bạn duyệt.
4. Bạn tạo deploy key; thêm agent Git và hook `pre-push`, thử push lên `main` bị từ chối.
5. Giao một việc lớn, chạm ít nhất ba phần của dự án. Đo token, số lỗi lọt, số lần bạn phải can thiệp.

Container chạy Linux, nên bản Windows của app vẫn phải mở thử trên máy bạn.
