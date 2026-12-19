# Remaining Implementation Plan · SNSQB

Đề xuất để review sau audit commit `507b525`. Chỉ gồm phạm vi cần bổ sung cho Web và các điều kiện xác nhận liên quan. Giữ rail/dock, modal chung, giao diện X, light/dark và trải nghiệm mobile đã thống nhất. [Báo cáo chức năng](FUNCTIONAL_GAP_REPORT.md) · [Ma trận và contract](FULL_API_AUDIT.md).

## Thứ tự và điểm chặn

| Ưu tiên | Ý nghĩa | Điều kiện hoàn tất |
|---|---|---|
| P0 | Chặn nghiệm thu staging hoặc có rủi ro quyền/dữ liệu | Có quyết định phạm vi, đáp ứng quyền và kiểm thật trong staging hoặc fixture biệt lập. |
| P1 | Phần core thiếu hoặc lỗi ảnh hưởng trình bày đề tài | Có màn/luồng đúng role, request/response và test nghiệp vụ. |
| P2 | Hoàn thiện chức năng nâng cao, UX và contract mở rộng | Đáp ứng nhánh có giá trị sử dụng, có bằng chứng kiểm scope và trạng thái. |
| P3 | Tùy chọn hoặc phụ thuộc đề nghị của giảng viên | Chỉ mở khi rõ nhu cầu, tài liệu và fixture. |

## Phase A · Chốt phạm vi, sửa đường chặn trước staging

| Mã · Ưu tiên | Công việc, vị trí và API | Nghiệm thu |
|---|---|---|
| A1 · P0 · G01/G03/G13 | Xin xác nhận Admin Panel tối thiểu, danh sách operation bắt buộc, cách cấp tài khoản đầu kỳ, lớp IT4788 hay Web, và phiên bản yêu cầu cho public-only/LIKE-only/chat nhóm/comment edit/tự xóa. Chốt một phụ lục rubric mapping trước khi sửa UI. | Mỗi mục có owner, bằng chứng, trạng thái bắt buộc/tùy chọn, ca chấm và trường hợp loại phạm vi có căn cứ. |
| A2 · P0 · G02 | Sửa `UserPage`/ `UserContributions` và query keys theo quyền. Nếu cần đóng góp công khai, backend cần endpoint với danh sách session công khai, role, phân trang và quyền 403 rõ. Nếu chỉ được xem của mình, nối trang cá nhân vào `GET /sessions/my-submissions` và xử lý tab công khai theo rubric đã chốt. | Test hai context STUDENT/LECTURER, chủ phiên và người xem khác, dữ liệu PRIVATE/APPROVED, lỗi 403/404, cursor, desktop/mobile. Chỉ một endpoint được phép dùng cho nhánh này. |
| A3 · P0 · G04/G05 | Cài origin staging và bucket allowlist. Kiểm WEB auth và cookie phía proxy, FCM VAPID/env; tài liệu local chốt origin được phép và thông báo CORS thay vì lỗi role chung khi có bằng chứng. Chốt `GET /notifications/{id}` hỗ trợ type nào và lỗi nào. | Browser trên origin staging đăng nhập, 401 → single-flight refresh cookie → logout. API notification detail đạt trên fixture thuộc type được công bố; type không hỗ trợ và đích bị xóa dùng trạng thái rõ, không đánh dấu trên dữ liệu có sẵn khi test. |
| A4 · P0 · G14 | Chuẩn bị fixture hai sinh viên, giảng viên cùng/khác lớp, Admin với dữ liệu giới hạn, mailbox/Firebase staging, lớp/môn và lịch học kỳ có thể reset, hội thoại test với tombstone, ngân hàng test/đề và ví có reset. Đưa riêng bí mật runtime, tắt trace chứa dữ liệu thật. | Bộ fixture có owner và cleanup; test 401/403/409/412 có thể tái lập; tùy chọn chạy REST/STOMP thật không tác động bản ghi người dùng có sẵn. |

## Phase B · Admin Panel và core học thuật/cộng đồng

| Mã · Ưu tiên | Công việc, vị trí và API | Nghiệm thu |
|---|---|---|
| B1 · P1 · G01 | Tạo layout/route quản trị riêng có role guard và allowlist tách từ Web Student/Lecturer. Ưu tiên `/auth/admin/*` cấp tài khoản, `POST /admin/subjects`, `POST /admin/course-classes/import-excel`; nếu phạm vi cần chọn giảng viên, nối `GET /lecturer/course-classes`, `GET /lecturer/course-classes/lecturers` và nhánh `lecturer_id` của create. | Kiểm Admin/non-Admin, import lỗi từng dòng, trùng email và request DTO; dùng fixture folder/môn test, không kế thừa quyền Admin trên mọi URL. |
| B2 · P1 · G01 | Nếu rubric yêu cầu vận hành kiểm duyệt báo cáo, tạo hàng đợi, chi tiết, related, xem evidence URL thời hạn ngắn, resolve và reverse. Tôn trọng version, allowed_actions và quyền đối tượng từ API. Phân quyền tải lại khi 409. | Mock kiểm 403, 404, 409, reason/duration, thay đổi cạnh tranh và url evidence hết hạn; verify end-to-end bằng hai Admin fixture, tránh gửi thông báo đến người thật. |
| B3 · P1 · G03/G06/G07 | Đồng bộ `PostForm`, `PostCard`, `Comments`, `ReactionPicker`, `SearchPage` với rubric chốt. Validation số từ, tệp ảnh/video, type/biên theo purpose, UX Xem thêm, BADGE_AWARD nếu yêu cầu, tìm ALL/SUBJECT hoặc giữ phân tách có quyết định. | Test biên tại client và code lỗi backend, kích thước count, GIF, quyền privacy, sửa/xóa theo tác giả; test cursor, sort, loading, rỗng và lỗi. Đối chứng phép chặn trên hai role mà không xóa lịch sử trái yêu cầu. |
| B4 · P1 · G09 | Nghiệm thu chat 1-1 và typing/read/delete giữa hai fixture; nhóm/PIN chỉ làm hoàn thiện khi A1 chốt. Rà `ChatPage`, `GroupEditor`, `HiddenChats`, REST history và STOMP. | Kiểm block/unblock, unread, reconnect, pending/read, mạng rớt, không gửi trùng, role nhóm và PIN sai/khóa; dùng thread dành riêng. |
| B5 · P1 · G10 | Hoàn thiện workflow duyệt “Cần edit → giữ/loại” và bảo lưu điểm nếu rubric chốt. Cần backend model/thao tác trạng thái trước. Nối q/sort/cursor phù hợp ở hàng duyệt, q phiên đề xuất; giữ điều kiện không tự GET mở phiên. Kiểm ẩn nguồn LLM ở DTO/render/export. | Hai giảng viên thao tác cùng fixture, người ngoài lớp bị 403, 409/412 cập nhật đúng, chọn/loại đúng mã, chỉ explicit open chuyển trạng thái, không hiện nguồn LLM. |
| B6 · P1 · G10 | Nghiệm thu tạo đề và export sau khi có ngân hàng/đường dọn. Chốt có cần bốc chọn câu thủ công; ZIP chỉ thêm nếu có contract parse/scan và error model. Dùng `ExamPages`, `QuestionEditor` và `SubmissionPages` hiện tại. | Test distribution và phạm vi môn, không đủ câu, file export 403/hết hạn và đáp án đúng cấu hình. Với ZIP chỉ triển khai khi có đường nhập an toàn được server hỗ trợ. |

## Phase C · Nâng cao và nghiệm thu công bằng

| Mã · Ưu tiên | Công việc, vị trí và API | Nghiệm thu |
|---|---|---|
| C1 · P2 · G05 | Nghiệm thu FCM, trạng thái permission deny/revoke, token lifecycle, mark-all trên hộp test và matrix event/kênh. Bổ sung cài đặt audio nếu backend/browser và giảng viên chốt. | Kiểm event thực trong môi trường staging ở foreground/background, deep link một cách có quyền, unread đồng bộ; không thay cài đặt của người không dùng fixture. |
| C2 · P2 · G08 | Giữ modal đồng bộ làm đường hiện tại, chốt AI nhiều lượt và SSE nếu phù hợp. Xác nhận payload proposal/complete/error, cách hủy stream, edit_log_id và transport streaming. Thiết lập dataset pHash/text/vector/BTPROP đã đánh nhãn. | Mock/chạy thật proposal, complete, retry, disconnect, lỗi HTTP trước stream, resume đúng yêu cầu; chỉ apply một edit đã lưu và đọc audit. |
| C3 · P2 · G11 | Hoàn thiện theo rubric Game 1–6, ưu tiên Game 3 đúng 10 câu và cơ chế kết quả. Bổ sung dữ liệu/feedback cho eligibility, kỳ hạn, điểm, phát hiện lặp, scoring. Ưu tiên backend quản lý luật, Web render dữ liệu có contract. | Fixture theo ngày/học kỳ, chuẩn dung sai, người thắng, trạng thái trước/sau có state reset; kiểm cùng Student/Lecturer và quyết định của giảng viên. |
| C4 · P2 · G06/G13/G14 | Kiểm Staging CDN CORS và URL presign theo origin thực; xác minh di động, keyboard, lỗi mạng/empty/retry, pull-to-refresh/load-more theo yêu cầu đã chốt, font và CSS tokens. Kiểm cấu hình auth, loop hồi quy và các nhánh route động thiếu dữ liệu. | Chromium <700px/desktop, light/dark; thêm thiết bị thật nếu rubric yêu cầu; verify media thất bại không đính kèm, hủy phần lưu lỗi. |
| C5 · P3 · G01/G12 | Nối admin huy hiệu/học kỳ/quản trị xếp hạng theo scope đã duyệt; thêm filter `sort_by` shop, `rarity`/`only_unlocked` kho nếu cần. Gợi ý bạn, thuật toán feed phụ thuộc backend và kiểm quyền. | Test filter với cursor hợp lệ, mua/trang bị/xóa từ ví test, admin grant/revoke/rebuild chỉ trên staging. |
| C6 · P3 · G13 | Chốt repo Native riêng, thiết bị thật và bảng nhiệm vụ theo môn. Kết nối ba API Native bằng luồng DTO riêng trong repo đã được xác nhận, giữ client Web dùng login/refresh cookie. | Xác nhận backend về vòng đời RT JSON, máy thật, OTP/push/âm thanh riêng platform. Căn cứ bàn giao và thử nghiệm rõ. |

## Câu hỏi cho buổi review

1. Phạm vi Admin bắt buộc là các nghiệp vụ nào trong 28 operation? Tài khoản test Admin và cơ sở dữ liệu staging được cấp ở đâu? Các mục đóng học kỳ, cấp huy hiệu và rebuild rank thuộc nhóm làm Web hay công cụ vận hành của backend?
2. Đề tài được chấm theo lớp Web hay IT4788, và Native nằm trong repo nào? 70% ở tr.19 được tính theo nhóm chức năng, testcase hay bộ rubric riêng?
3. Ưu tiên JSON Swagger hay PDF cho visibility, reaction, chat nhóm, comment ảnh/edit, xóa tài khoản, mật khẩu đặc biệt và signup? Mục phát hiện phiên bản, gợi ý kết bạn, audio push, ZIP và pull gesture còn được chấm không?
4. Backend có API/DTO cho đóng góp công khai, `Cần edit`/bảo lưu điểm và Game 3 không? Nếu có, xin schema và fixture xác minh.
5. Type notification nào đọc qua endpoint detail, và khi ID thuộc type khác thì trả response gì? Ai cung cấp fixture recap/penalty/moderation, FCM và cookie/CORS staging?
6. Tiêu chí nghiệm thu AI là một lần tinh chỉnh hay chat nhiều lượt? SSE payload, chặn lỗi và edit log được chốt thế nào? Ai cung cấp dữ liệu pHash/text/vector và mẫu BTPROP để nghiệm thu?
