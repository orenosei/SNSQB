# Nghiệm thu frontend Swagger v2

**Kết luận: đủ điều kiện chuyển sang staging để nghiệm thu có điều kiện.** Phạm vi Web đã có 157/163 operation qua transport và có call site. Trước khi nghiệm thu production, cần xác nhận phạm vi API chi tiết thông báo, kiểm refresh cookie và CORS media từ origin phát hành, và chuẩn bị fixture cho các nghiệp vụ ghi chưa xác minh. Đợt này chỉ kiểm backend `https://snsqb.duckdns.org` và không triển khai production.

[Đối chiếu snapshot](API_CHANGE_REPORT.md) · [Kiểm kê từng operation](API_CHECKLIST.md) · [Sai lệch và bước tái hiện](BACKEND_ISSUES.md).

## Kết quả Phase 0–4

| Phase | Kết quả |
|---|---|
| 0 · `c08f306` | 183 → 191 operation và 160 → 168 path. Có 9 operation thêm, 1 bỏ, 2 sửa trực tiếp và 22 operation chung chịu ảnh hưởng qua DTO. 365 → 381 schema, gồm 16 mới và 17 thay đổi. |
| 1 · `ae1c34a` | Đồng bộ allowlist và DTO. Duyệt báo lỗi theo `report_key` từ API chi tiết. Game 1 giới hạn từ 1 đến 1.000.000. Xác minh host và đăng nhập 5/5 giảng viên. |
| 2 · `9a4b569` | Bộ đếm, lọc, phân trang, lịch sử báo lỗi và xử lý xung đột ngân hàng. Kiểm lớp được giao và quyền xem roster, chủ đề, đề thi. Mock kiểm xung đột và các quyết định có thay đổi trạng thái. |
| 3 · `5c30998` | Chi tiết thông báo, chuỗi bình luận, push DTO, bài hệ thống và bảng xếp hạng có tìm/định vị. Theo lần chạy toàn suite được ghi lúc đó: 282 PASS, 7 FAIL, 83 SKIP. Sáu lỗi điều hướng tái hiện trên baseline. Ca kết bạn còn lại PASS trong lần kiểm tập trung sau chỉnh sửa cuối. |
| 4 | Presign/verify cho video bài đăng và phục hồi multipart bài giảng. Refresh phiên WEB qua cookie. Sửa validation phiên đề xuất, contract trả `null` khi từ chối kết bạn và các ca kiểm thử liên quan. Kiểm rail/dock theo giao diện đã duyệt. |

## Phạm vi operation

Mẫu số 163 bằng 191 operation trừ 28 operation Admin. Ba operation Native vẫn nằm trong mẫu số để so sánh xuyên suốt các phase. Đếm theo HTTP method và path, với các tham số path được chuẩn hóa.

| Chỉ số | Trước Phase 1 | Sau Phase 1 | Sau Phase 2 | Sau Phase 3 | Sau Phase 4 |
|---|---:|---:|---:|---:|---:|
| Transport | 146 | 149 | 152 | 155 | **157/163 (96,3%)** |
| Call site từ UI hoặc tác vụ nền | 145 | 148 | 151 | 154 | **157/163 (96,3%)** |
| Khoảng trống UI thuộc phạm vi Phase 4 | — | — | — | 0/3 | **3/3** |
| Backend thật, tối thiểu có đường thành công trong đợt Phase 4 | — | — | — | — | **94/163 (57,7%)** |

94 operation có ít nhất một đường thành công ghi nhận trong Phase 4. Số này tách khỏi ca 401/403, notification detail FAIL, WebSocket và `9994` khi Game 1 đóng. Tính theo method và path khớp snapshot. Chỉ số chỉ tính kết quả có bằng chứng kiểm lại trong Phase 4.

157 call site gồm cả refresh, FCM và các bước upload. Con số 3/3 đếm operation được bổ sung trực tiếp vào luồng UI trong Phase 4. Ma trận bên dưới ghi phạm vi chức năng theo role, gồm những nhánh chỉ được kiểm bằng mock.

| Operation thiếu sau Phase 3 | Phân loại và kết quả Phase 4 |
|---|---|
| `POST /auth/native/login` | Chỉ dành cho Native. |
| `POST /auth/native/refresh` | Chỉ dành cho Native. |
| `POST /auth/native/logout` | Chỉ dành cho Native. |
| `GET /lecturer/course-classes` | Chưa có nhu cầu luồng Web. Điều hướng quản lý và roster dùng `my-classes` theo lớp được giao. Phase 2 xác minh endpoint theo học kỳ trả 200 khi gọi trực tiếp. |
| `GET /lecturer/course-classes/lecturers` | Chưa đủ điều kiện cho UI chọn người phụ trách. Swagger giới hạn trường `lecturer_id` khi tạo lớp cho Admin. Web giảng viên tạo lớp cho chính mình. Phase 2 xác minh operation tra cứu trả 200 khi gọi trực tiếp. |
| `POST /questions/{questionId}/ai-refine/stream` | Cần backend xác nhận payload SSE và thời điểm có mã đề xuất để áp dụng. Proxy hiện gom dữ liệu phản hồi trước khi trả. Web dùng `ai-refine` đồng bộ và bước xác nhận audit trước `ai-apply`. |
| `POST /medias/presign` | Đã tích hợp cho video bài social trên 4 MiB, tối đa 100 MiB. PUT tới URL ký do backend trả về. Tệp nhỏ tiếp tục dùng multipart thường. |
| `POST /medias/verify` | Đã tích hợp. UI chỉ cho đính kèm khi URL công khai được xác minh và danh sách URL thiếu rỗng. |
| `GET /lecturer/medias/lecture-uploads/{id}` | Đã có transport ở Phase 3. Call site Phase 4 đọc phần đã xác nhận khi người dùng chọn tải tiếp. PUT idempotent dùng khi chưa xác nhận phiên được khởi tạo. |

Sáu dòng đầu là toàn bộ operation còn thiếu trong mẫu số non-Admin. 28 operation Admin được đánh dấu riêng trong checklist. Phạm vi đợt này là frontend Web với STUDENT và LECTURER.

## Ma trận nghiệp vụ theo role

**PASS** là đường đã xác minh. **FAIL** là kết quả lỗi quan sát được. **BLOCKED** chỉ rõ điều kiện nghiệm thu còn thiếu. Cột Web dùng Chromium desktop và Pixel 7 với API mock. Cột backend ghi Phase 4 và chỉ sử dụng kết quả phase trước khi được ghi rõ.

| Nghiệp vụ | STUDENT · Web | LECTURER · Web | Backend thật và giới hạn |
|---|---|---|---|
| Đăng nhập, refresh, logout, hết phiên | PASS | PASS | PASS 6/6. Browser thật xác nhận refresh cookie khi có 401, rồi logout. |
| Hồ sơ, đổi mật khẩu, email OTP, xóa tài khoản, thiết bị | PASS · sửa hồ sơ, xác thực, thu hồi và hủy lịch xóa qua mock | PASS · các luồng chung | PASS đọc hồ sơ, thiết bị và trạng thái lịch xóa. BLOCKED đổi email/mật khẩu, thu hồi thiết bị có sẵn và lịch xóa trên tài khoản dùng chung. |
| Feed, bài, cảm xúc và bình luận | PASS | PASS · gồm tác giả SYSTEM và ghi chú theo cờ backend | PASS CRUD bài/bình luận fixture, reaction, phạm vi riêng tư, ngữ cảnh chuỗi và quyền chủ sở hữu giữa hai giảng viên. Ghi chú chuyên môn thật BLOCKED do thiếu bài thông báo duyệt fixture. |
| Hồ sơ công khai, theo dõi, kết bạn, chặn, tìm kiếm | PASS | PASS | PASS quan hệ giữa hai tài khoản fixture, đồng bộ visibility, từ chối theo `GlobalResponseVoid` và xóa mục tìm kiếm riêng. |
| Tin nhắn cá nhân và chat nhóm | PASS · danh sách, gửi, PIN, nhóm, mời/role | PASS · luồng chung | PASS đọc danh sách, lời mời, ứng viên, roster và presence của nhóm có sẵn theo quyền của LECTURER. Kho ẩn khi khóa trả 403. SockJS và STOMP CONNECTED/SUBSCRIBE đạt. BLOCKED gửi tin hoặc tạo nhóm trên backend khi thiếu hội thoại test biệt lập và API dọn. Đọc lịch sử có side effect đánh dấu đã đọc. |
| Thông báo, đánh dấu, cài đặt push | PASS · deep link, lỗi đích, trạng thái đã đọc và push | PASS · gồm đích phiếu báo lỗi | PASS danh sách/unread, GET push và đánh dấu thông báo fixture. FAIL chi tiết 404/1012 cho năm loại đã kiểm. BLOCKED PUT push, read-all và FCM thật do thiếu tài khoản/hộp thông báo biệt lập và cấu hình Firebase test. |
| Ngân hàng, luyện tập, thống kê, rate, đóng góp | PASS · danh mục, luyện tập, validation, CRUD phiên, lịch sử và rate | PASS · ngân hàng và xuất theo quyền | PASS tìm, đọc câu/bộ và thống kê, đọc ratings, CRUD phiên STUDENT PENDING. PASS thống kê ngân hàng theo môn và xuất tài liệu của môn do giảng viên phụ trách. BLOCKED ghi đáp án/rate do thiếu câu dành riêng và cơ chế reset. |
| Lớp, sinh viên, chủ đề | PASS · lớp ghi danh, giữ quyền vào route giảng viên | PASS · lớp được giao, tạo/ghi danh qua mock, quản lý chủ đề | PASS lớp của cả hai role, STUDENT nhận 403 ở route dành riêng. Hai giảng viên có lớp đọc được chi tiết, roster và chủ đề. Hai lần đọc roster lớp của tài khoản khác trả 403/1009. BLOCKED tạo/sửa lớp, roster hoặc chủ đề thật khi chưa có fixture dọn được. |
| Duyệt, chỉnh sửa và từ chối câu | PASS · trạng thái đề xuất | PASS · mở phiên, quyền sửa và quyết định qua mock | PASS đọc hàng đợi giảng viên và STUDENT nhận 403 khi gọi API sửa câu giảng viên bằng ID thuộc phiên fixture. BLOCKED ghi quyết định vì phiên REVIEWING/RESOLVED thiếu đường dọn. |
| Trùng lặp và xung đột | PASS · trạng thái câu được trả về | PASS · WITHDRAW/REQUEST_REVIEW theo cờ backend | BLOCKED tìm/xử lý trùng trên fixture riêng, gồm tranh chấp nhiều giảng viên. |
| Báo lỗi câu hỏi | PASS · gửi, trạng thái và lịch sử | PASS · bộ đếm, lọc, xem từng phiếu, 403/409 và tải lại | PASS đọc counts, danh sách, khóa từng phiếu và nhận 403 với STUDENT. Cả năm giảng viên đọc lại được lịch sử. Phase 2 đã kiểm thêm filter. BLOCKED quyết định và cạnh tranh thật do thiếu phiếu được phép thay đổi. |
| Đề thi và xuất đề | PASS · chặn route giảng viên | PASS · biểu mẫu tạo, chi tiết và xuất | PASS danh sách 5/5, chi tiết và xuất đề của hai giảng viên có đề riêng. BLOCKED tạo thật vì cần ngân hàng fixture và cách dọn đề. |
| Bài giảng và tệp đính kèm | PASS · xem video, upload bài social và giới hạn | PASS · đăng bài giảng, thử tiếp multipart | PASS private post dùng presign/verify, private lecture dùng multipart và GET status, hai bài đã được xóa. CORS đã kiểm cho localhost. |
| AI | Tinh chỉnh thuộc quyền giảng viên | PASS · refine đồng bộ, kiểm audit, áp dụng đúng mã đề xuất | BLOCKED gọi tinh chỉnh/thực thi thật do thiếu câu fixture phù hợp, SSE chờ contract. |
| Game, điểm danh, bảng xếp hạng | PASS · biên dự đoán, điểm danh, tìm và phân trang rank | PASS · luồng chung theo điều kiện lớp | PASS đọc trạng thái điểm danh, lớp đủ điều kiện và bảng xếp hạng, gồm tìm và định vị 5/5 tài khoản giảng viên. Một giảng viên có lớp đọc thêm bảng và tìm theo môn được giao. Có trạng thái phiên đóng `9994`. BLOCKED ghi dự đoán/điểm danh có thưởng vì thiếu lớp, phiên mở và cơ chế hoàn tác điểm. |
| Huy hiệu, thành tích và cosmetics | PASS · xem, mua, trang bị/gỡ trong mock | PASS · luồng chung | PASS đọc badge, shop và kho. BLOCKED giao dịch và trang bị thật khi thiếu ví/kho fixture được phép đổi. |

## Giao diện và hồi quy

- Desktop từ 700 px dùng rail theo thứ tự Trang chủ, Khám phá, Học tập, Thông báo, Tin nhắn, Kết nối, Thành tích, Giảng dạy với LECTURER, Hồ sơ. Mobile tới 699 px dùng dock với Trang chủ, Tìm kiếm, Học tập, Thông báo và Tin nhắn. Drawer nhóm phần còn lại theo nghiệp vụ và role. Các ca điều hướng kiểm thứ tự, route đang chọn, scroll nội bộ rail, Escape và trả focus. Kiểm tại 320, 699, 700, 1024 và 1440 px.
- Smoke Chromium kiểm 22 route social/cài đặt dùng chung, 7 route học thuật STUDENT và 13 route học thuật LECTURER. Mỗi route kiểm nội dung màn hình, chiều rộng và lỗi JavaScript ở light/dark trên desktop và Pixel 7. Các bài kiểm riêng tiếp tục kiểm loading, empty/error, modal, focus bàn phím, draft và phân trang. Đây là kiểm trình duyệt tự động trên viewport desktop/mobile.
- Mỗi lần thay đổi dữ liệu thật sử dụng fixture do đợt test tạo và dọn qua API tương ứng. Một số thông báo tạo ra bởi tương tác có thể còn trong lịch sử vì thiếu API xóa thông báo theo ID. Các tài khoản test được cấp qua runtime secret.

### Kết quả chạy

| Lần chạy | Kết quả |
|---|---|
| Tĩnh | Build trên Node 24.0.2, lint, typecheck, inventory 191 operation và DTO 56 type PASS. |
| Baseline Phase 3 | Sáu lỗi điều hướng tái hiện trên Chromium với cấu hình font và viewport tương đương. |
| Phase 4 vòng đầy đủ trước chỉnh locator cuối | 299 PASS, 2 FAIL, 83 SKIP. Cả hai lỗi là locator thông báo đăng xuất bắt thêm nội dung splash. |
| Phase 4 vòng đầy đủ trước cập nhật fixture từ chối kết bạn | 303 PASS, 0 FAIL, 83 SKIP. |
| Phase 4 sau cập nhật fixture từ chối kết bạn, trước đồng bộ test AI | 302 PASS, 1 FAIL, 83 SKIP. Modal còn hiển thị bản đề xuất trong lúc chờ request khiến assertion kiểm quá sớm. Ca sửa đợi modal đóng rồi kiểm nội dung ở câu hỏi và giữ nguyên kiểm tra payload. |
| Vòng trước sửa test chọn nút logout | 303 PASS, 0 FAIL, 83 SKIP. Khi chạy lặp, 39/40 PASS. Ca mobile còn lỗi do kiểm khả năng hiển thị trong lúc shell vừa tải và chọn nút desktop. Ca sửa chọn nút theo breakpoint được kiểm trong test điều hướng. |
| Phase 4 source cuối · mock và nhóm GET thiếu JWT | **303 PASS, 0 FAIL, 83 SKIP.** Gồm 280 ca UI mock trên hai viewport và 23 ca GET thật thiếu JWT. 14/14 ca nghiệm thu mới PASS. |
| Chạy lặp nhóm điều hướng, auth, social, upload và AI | **40/40 PASS.** Mười ca chạy hai lần trên mỗi viewport. |
| API thật dùng STUDENT | 47 PASS, 1 FAIL trước sửa ràng buộc đề xuất. Sau sửa, ca CRUD phiên PENDING PASS. Auth refresh và lưu/xóa từ khóa PASS. Ca mật khẩu sai PASS. Ca roster chat SKIP vì STUDENT test không có nhóm. |
| API thật kiểm phối hợp role | 5/5 ca học thuật, quyền và đọc phiếu PASS. 15/15 ca social với hai giảng viên PASS sau khi cập nhật fixture response decline. Lần đầu có 9 PASS, 1 FAIL, 5 chưa chạy do nhóm serial. |
| Backend thật ngoài suite REST | 5 giảng viên và 1 sinh viên PASS login/refresh/logout và kiểm role. STOMP Playwright PASS. Presign, PUT lưu trữ, verify, resume multipart, complete và xóa bài fixture PASS. Fixture bình luận/notification PASS với context và mark-one. Chi tiết thông báo cùng fixture FAIL với 404/1012. |

Hai nhóm upload đã xóa bài gắn media bằng API ứng dụng. Việc dọn object có thể phụ thuộc vòng đời lưu trữ của backend.

### 83 ca SKIP trong cấu hình toàn suite

| Nhóm | SKIP | Ca đã bật hoặc điều kiện còn thiếu |
|---|---:|---|
| `api/academic` | 18 | Đã chạy ca đọc chương trình, tìm, CRUD, input sai, 401/403 và danh sách giảng viên. Còn thiếu STUDENT thứ hai, bộ hoặc câu test riêng, lớp dành riêng cho chấm/duyệt và đề thi có cách dọn. |
| `api/auth` | 2 | Đã bật và PASS cả luồng login/refresh/logout lẫn ca mật khẩu sai. |
| `api/error-reports` | 1 | Đã bật với giảng viên có phiếu chờ. Chỉ đọc. |
| `api/phase4` | 8 | Đã chạy danh sách thông báo, video/push/search, lưu/xóa từ khóa và SockJS. Mark-one xác minh bằng fixture riêng theo luồng social. Còn BLOCKED history/direct và read-all trên tài khoản chia sẻ. |
| `api/read-only` | 38 | Đã chạy 36 ca, gồm kho ẩn trả 403 đúng quyền. Roster chat STUDENT SKIP vì thiếu nhóm. Đọc roster với LECTURER có nhóm đã PASS. Lịch sử chat cần fixture biệt lập. 23 ca GET thiếu JWT chạy riêng trong cùng file và đã PASS ở lệnh toàn suite. |
| `api/social` | 15 | Đã bật đủ 15 ca bằng cặp giảng viên test có kiểm trạng thái trước khi tạo quan hệ. |
| `realtime/stomp` | 1 | Đã bật bằng app thật chạy qua Vite proxy và secret STUDENT, xác minh CONNECTED/SUBSCRIBE. |

<details>
<summary>94 operation có đường thành công trong Phase 4</summary>

| Method | Số lượng | Paths |
|---|---:|---|
| GET | 64 | `/activity-feeds`, `/activity-feeds/new-count`, `/badges`, `/badges/me`, `/badges/users/{userId}`, `/badges/{badgeId}`, `/blocks`, `/comments`, `/comments/{commentId}/context`, `/conversations`, `/conversations/group/candidates`, `/conversations/group/invitations`, `/conversations/presence`, `/conversations/{id}/members`, `/cosmetics/my-inventory`, `/cosmetics/shop`, `/devices`, `/follows/followers`, `/follows/following`, `/friendships`, `/friendships/requests/received`, `/friendships/requests/sent`, `/games/check-in`, `/games/error-reports`, `/games/error-reports/counts`, `/games/error-reports/mine`, `/games/error-reports/{questionId}`, `/games/leaderboard`, `/games/leaderboard/search`, `/games/my-predictions`, `/games/prediction/game-1/classes`, `/lecturer/course-classes/my-classes`, `/lecturer/course-classes/{courseClassId}`, `/lecturer/course-classes/{courseClassId}/students`, `/lecturer/exams/my-exams`, `/lecturer/exams/question-bank/{subjectId}/summary`, `/lecturer/exams/{examId}`, `/lecturer/exams/{examId}/export`, `/lecturer/medias/lecture-uploads/{id}`, `/lecturer/questions/export`, `/lecturer/sessions/reviewable`, `/lecturer/subjects/{subjectId}/topics`, `/notifications`, `/posts/me`, `/posts/{id}`, `/questions/{questionId}/ratings`, `/questions/{questionId}/statistics`, `/search`, `/search/saved`, `/sessions/my-enrolled-course-classes`, `/sessions/my-submissions`, `/sessions/my-submissions/{sessionId}`, `/sessions/practice-catalog`, `/sessions/{sessionId}/questions`, `/settings/push`, `/subjects`, `/subjects/{subjectId}/topics`, `/users/me`, `/users/me/deletion`, `/users/{userId}`, `/users/{userId}/posts`, `/users/{userId}/relationship-stats`, `/users/{userId}/sessions`, `/video-posts` |
| POST | 19 | `/auth/login`, `/auth/logout`, `/auth/refresh`, `/blocks/{targetUserId}`, `/comments`, `/follows/{targetUserId}`, `/friendships/accept`, `/friendships/decline`, `/friendships/request`, `/lecturer/medias/lecture-uploads/{id}/complete`, `/lecturer/medias/lecture-uploads/{id}/parts/{number}`, `/medias/presign`, `/medias/upload`, `/medias/verify`, `/notifications/{id}/read`, `/posts`, `/react`, `/search/saved`, `/sessions/propose` |
| PUT | 4 | `/comments/{commentId}`, `/lecturer/medias/lecture-uploads/{id}`, `/posts/{id}`, `/sessions/my-submissions/{sessionId}` |
| DELETE | 7 | `/blocks/{targetUserId}`, `/comments/{commentId}`, `/follows/{targetUserId}`, `/friendships/{friendId}`, `/posts/{id}`, `/search/saved/{id}`, `/sessions/my-submissions/{sessionId}` |

</details>

### Các lỗi frontend đã sửa

- Axios thực hiện một refresh WEB bằng cookie sau 401 khi login trả token truy cập và refresh token rỗng. Vite và proxy Vercel chuyển cookie refresh trong phạm vi các request auth cần nó.
- Form đề xuất buộc tối thiểu ba câu và confidence hợp lệ khi tạo. Chỉnh sửa nội dung câu áp dụng cùng giới hạn. Cập nhật metadata của phiên cũ có thể bỏ trường `questions` khi các câu giữ nguyên.
- Post video lớn tải trực tiếp và verify trước khi đính kèm. Phục hồi upload bài giảng dựa vào phần đã xác nhận và giữ tên file khi DTO không có tên.
- API từ chối lời mời nhận đúng response void. Các ca thực và mock kiểm lời mời rời danh sách chờ. Kiểm thử lưu tìm kiếm dùng POST rõ ràng, rồi xác nhận và dọn marker bằng DELETE.
- Sáu ca test điều hướng chuyển sang đúng desktop rail và mobile dock đã duyệt. Ca đăng xuất dùng thông báo cụ thể để tránh bắt nhầm phần splash của auth. Test chọn menu theo breakpoint của viewport để chờ đúng nút khi shell đang tải.

## File thay đổi

| Nhóm | File |
|---|---|
| Báo cáo và contract | `docs/{API_CHECKLIST,BACKEND_ISSUES,FINAL_ACCEPTANCE_REPORT}.md`, `docs/analysis/generate-v2-types.py`, `frontend/src/lib/contracts/v2.ts` |
| Session, proxy và realtime | `frontend/{.env.example,README.md,vite.config.ts,playwright.config.ts,api/proxy.js}`, `frontend/src/lib/api.ts`, `frontend/src/features/{auth/api.ts,chat/realtime.ts}` |
| Media, học thuật và social | `frontend/src/features/media/{api,lectureUpload}.ts`, `frontend/src/features/academic/{SubmissionPages.tsx,types.ts}`, `frontend/src/features/posts/PostForm.tsx`, `frontend/src/features/people/api.ts` |
| Kiểm thử | `frontend/tests/api/{academic,auth,phase4,social}.spec.ts`, `frontend/tests/e2e/{acceptance-v2,academic,auth,navigation}.spec.ts`, `frontend/tests/e2e/social-fixture.ts`, `frontend/tests/realtime/stomp.spec.ts` |
