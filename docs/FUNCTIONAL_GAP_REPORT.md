# Functional Gap Report · SNSQB

Bản cập nhật Phase A, giữ bằng chứng audit `fa89ee3` và xác nhận phạm vi `48b4ceb`. Giảng viên xác nhận trực tiếp chỉ nghiệm thu **STUDENT và LECTURER**. 28 operation dành riêng cho ADMIN, Admin Panel và ba API Native không thuộc kế hoạch Web. Client tiếp tục chặn Admin API. **Web còn khoảng trống về quyền đóng góp công khai, workflow học thuật, validation và nghiệm thu realtime/push.** [Ma trận REST](FULL_API_AUDIT.md) · [Truy vết yêu cầu](REQUIREMENT_TRACEABILITY_MATRIX.md) · [Kế hoạch](REMAINING_IMPLEMENTATION_PLAN.md).

## Kết quả theo nhóm chức năng

“Hoàn thiện” áp dụng cho đường nghiệp vụ được ghi trong cột tương ứng. Các điều kiện chưa chạy bằng fixture thật được giữ trong cột giới hạn. Số trang là số trang trong [tài liệu giảng viên](source/requirements.pdf), kể cả nội dung nằm trong ảnh tr.31, 33 và dấu cấp tài khoản tr.70–72.

| Nhóm | Đường đã hoàn thiện | Triển khai một phần hoặc còn thiếu | Căn cứ |
|---|---|---|---|
| Auth, tài khoản và thiết bị | Đăng nhập/đăng xuất; refresh cookie trong phiên; đổi mật khẩu qua form; hồ sơ, OTP sau đăng nhập và trang thiết bị có đường gọi | G03–G05. Dùng tài khoản được cấp. Xác định domain trường, password và vòng quay về sau reload. Đọc được lịch xóa, nhưng phải chốt chính sách tự xóa. Quyền thu hồi thiết bị và OTP chưa nghiệm thu live trong audit. | PDF tr.23,29,35–39,49–50,70–77. [Login](../frontend/src/features/auth/LoginPage.tsx#L21), [proxy](../frontend/api/proxy.js#L15), [lịch xóa](../frontend/src/features/account/AccountDeletionPage.tsx#L18). |
| Feed, bài viết và video | Bảng tin các action, tải thêm, đếm mới, CRUD bài fixture trong Phase 4; bài do SYSTEM; video giảng viên và luồng multipart | G03/G06. Ưu tiên bạn bè và chặn ở server cần fixture. B1 thêm biên 500 từ, ảnh tĩnh tối đa 4 MB và bốn ảnh mỗi bài, Xem thêm một chiều. Giữ quyền hiển thị theo Swagger. Cần nghiệm thu trình phát và CORS staging. | PDF tr.23–28,56–59,132–158. [Feed](../frontend/src/features/feed/FeedPage.tsx#L111), [composer](../frontend/src/features/posts/PostForm.tsx#L129), [upload](../frontend/src/features/media/api.ts#L28). |
| Bình luận, tương tác và báo cáo | Thảo luận theo cha/con, context permalink, tải reply, xóa bởi chủ, reaction bài và modal báo cáo bài/comment/user | G03/G06. UI sửa bình luận, có ảnh và LOVE/WOW, khác prose PDF. Không có điểm vào BADGE_AWARD dù GET/POST có enum, reaction hiện chỉ dùng POST. B1 thêm biên 500 từ, kiểm ảnh bằng chứng và dùng lại key khi gặp lỗi gửi. Cần fixture có cleanup và kiểm thông báo kết quả. | PDF tr.24–26,57,62,139–147. [Bình luận](../frontend/src/features/posts/Comments.tsx#L98), [reaction](../frontend/src/features/posts/ReactionPicker.tsx#L10), [báo cáo](../frontend/src/features/reports/ReportButton.tsx#L29). |
| Hồ sơ công khai và tìm kiếm | Xem hồ sơ/bài/huy hiệu theo quyền, tìm USER/POST và tìm QUESTION/SESSION từ khu học tập; ghi/xóa mục đã tìm qua operation riêng | G02/G07. Đã sửa tab Bộ câu hỏi công khai gọi API owner-only. Nội dung công khai chưa có hợp đồng backend. Không có mode ALL/SUBJECT trong màn tìm kiếm tổng hợp, không có UI gợi ý bạn riêng; Swagger thiếu hợp đồng gợi ý chuyên biệt. Chưa chứng minh ví dụ đảo thứ tự từ PDF. | PDF tr.8,29,51,58,151–156. [Tab công khai](../frontend/src/features/people/UserPage.tsx#L165), [API phiên của mình](../frontend/src/features/academic/api.ts#L113), [tìm xã hội](../frontend/src/features/search/SearchPage.tsx#L40). |
| Kết bạn, theo dõi và chặn | Nhận/gửi/hủy/chấp nhận/từ chối, follow/unfollow, chặn/bỏ chặn và xóa cache xã hội; có kiểm fixture đối chứng ở Phase 4 | G07/G09. Khác quyền kết bạn và follow giữa hai role đã được phân biệt. Chưa kiểm lại live chuỗi chặn → feed/hồ sơ và STOMP 1-1, gồm tồn tại bình luận/like cũ trong dữ liệu nhưng ẩn đúng phía. | PDF tr.24–25,33,43,60–62. [Quan hệ](../frontend/src/features/people/RelationshipActions.tsx#L61), [cache khi chặn](../frontend/src/features/people/api.ts#L178). |
| Chat cá nhân, nhóm và realtime | B2 hoàn thiện cursor danh sách, lọc trùng lịch sử, giữ vị trí cuộn, thao tác ME/EVERYONE, giữ draft, read receipt và phục hồi STOMP qua refresh REST. Nhóm, lời mời và PIN giữ luồng hiện có. | G03/G09. Live đạt đọc danh sách, trang kế tiếp bằng cursor và CONNECT/SUB queue với Student và Lecturer. Cần hội thoại và tin nhắn fixture có cleanup để chạy đủ send/read/typing/reconnect và hai scope. Nhóm tiếp tục cần chốt với giảng viên. | PDF tr.9,24–27,33,39,63–64,180–192. [Checklist B2](API_CHECKLIST.md#phase-b2--chat-và-realtime). |
| Thông báo và push | Danh sách, badge chưa đọc, đọc từng mục/tất cả trong mock, deep link, cài đặt push đọc/ghi và quyền browser | G05. Chi tiết ID thật còn 404/1012; fallback giữ route/nội dung nếu có trong danh sách. Chưa nghiệm thu FCM, read-all, audio tuỳ chỉnh theo PDF, các loại push login thiết bị/tin nhắn/reaction. Enum REST không chứng minh push channel có hay thiếu từng event. | PDF tr.26,29,36,65,194–200. [Màn chi tiết](../frontend/src/features/notifications/NotificationsPage.tsx#L170), [cấu hình FCM](../frontend/src/features/notifications/firebaseConfig.ts#L1). |
| Ngân hàng, luyện tập và đóng góp | Danh mục, tìm theo từ khóa/môn, đọc chủ đề, tạo/sửa/xóa phiên PENDING, luyện tập, kết quả server, nhận xét/thống kê | G10/G11. PDF tr.48 nhắc ZIP nhưng không có contract upload ZIP. Form hiện tối thiểu 3 câu; Swagger khai báo confidence kiểu double 0–4 và editor nhận phần thập phân. Không có chế độ chuyên biệt đúng 10 cho Game 3. Danh sách đề xuất thiếu `q`; chấm/đánh giá thật cần fixture reset. | PDF tr.30–32,48,51,88–104. [form](../frontend/src/features/academic/SubmissionPages.tsx#L371), [service](../frontend/src/features/academic/api.ts#L113), [catalog](../frontend/src/features/academic/PracticeCatalogPage.tsx#L38). |
| Lớp, SV, môn và chủ đề | Giảng viên xem lớp được giao và roster, tạo lớp cho mình, nhập nhiều SV dạng dòng, xem/tạo/sửa chủ đề có version | G10/G15. `my-classes` chỉ dùng kỳ đang hoạt động; còn thiếu `semester_id`, `include_history` trên lớp đã được giao. Chưa nghiệm thu live tạo lớp, gán SV hoặc ghi chủ đề. Swagger không có update/delete lớp hoặc xóa chủ đề cho Lecturer; xác nhận nếu rubric đòi các thao tác này. | PDF tr.29; contract Lecturer/Admin. [Lớp](../frontend/src/features/course-classes/api.ts#L19), [token version topic](../frontend/src/features/academic/TopicsPage.tsx#L65). |
| Duyệt, đối sánh và báo lỗi | Hàng đợi theo lớp, mở phiên thủ công, chọn/biên tập hàng loạt, hai action đối sánh theo capability, lịch sử/mã phiếu/bộ đếm | G08/G10/G11. Chưa có trạng thái `Cần edit` và bảo lưu điểm theo PDF tr.31. `q`, chọn sort và before ở hàng đợi chưa mở ra UI. DTO review không công khai nguồn LLM; cần kiểm wire payload và export. Thiếu fixture xung đột và fixture có thể dọn để nghiệm thu quyết định thật. | PDF tr.30–33,38,52,105–110. [Review](../frontend/src/features/academic/ReviewPages.tsx#L126), [query](../frontend/src/features/academic/api.ts#L200), [phiếu](../frontend/src/features/academic/ErrorReportReview.tsx#L125). |
| Tạo đề, xuất đề, video bài giảng | Form phân bổ và trộn đáp án, đọc đề/summary, export PDF/XLSX, upload trực tiếp và multipart bài giảng; fixture video có bằng chứng Phase 4 | G06/G10. Chưa chứng minh đường chọn câu có chủ đích nếu rubric cần khác với tham số phân bổ. Tạo đề thật thiếu ngân hàng test/cleanup. B5 bổ sung before/after và lọc đề theo môn, subject_id cho video, kiểm tồn trước tạo đề và liên kết xuất hết hạn. CORS URL media cần staging. | PDF tr.27,31,55,124–131. [Form đề](../frontend/src/features/academic/ExamPages.tsx#L295), [export](../frontend/src/features/academic/api.ts#L261), [multipart](../frontend/src/features/media/lectureUpload.ts#L10). |
| AI và kiểm trùng | Refinement một lần, xem đề xuất/kiểm định, chọn áp dụng hoặc loại bỏ có edit_log_id và audit acknowledge; kiểm trùng và retry theo capability | G08. C4 nối lượt theo `previous_edit_log_id` từ response; schema chưa cấp `chat_session_id`. SSE là mở rộng tùy chọn; contract nêu ba event nhưng còn thiếu kiểu payload rõ và xử lý disconnect. pHash/embedding/BTPROP là nghiệm thu backend trên bộ dữ liệu chuẩn, UI hiển thị kết quả chưa chứng minh thuật toán. | PDF tr.31–32,38,44–45,53,111–115. [AI modal](../frontend/src/features/academic/QuestionActions.tsx#L255), [proxy response](../frontend/api/proxy.js#L47). |
| Điểm danh, Game 1–6 và bảng xếp hạng | Điểm danh; nhập dự đoán Game 1, 2, 4; gửi báo lỗi Game 5; Game 6 hiện câu theo phiên mở; lịch sử/định vị và tìm xếp hạng theo môn/học kỳ | G11. Game 3 có confidence và kết quả trong lịch sử, nhưng thiếu contract tham gia riêng theo điều kiện đúng 10 câu và xác minh ngưỡng ≥50%/+0,25. Thiếu fixture cửa sổ chơi và điểm, dung sai Game 1, chọn top 3 Game 4, thưởng/trừ kín Game 5, ít nhất bảy câu và một lượt Game 6. C3 đã bổ sung lịch sử hai chiều, trạng thái Game 3, validation Game 2 và điều kiện phiên Game 6. | PDF tr.30,54,116–123. [Game 1 và lịch sử](../frontend/src/features/rewards/RewardsPages.tsx#L313), [Game 2/4/6](../frontend/src/features/rewards/MoreGames.tsx#L39). |
| Huy hiệu, thành tích, shop và cosmetics | Trang danh mục, chi tiết, huy hiệu cá nhân/người dùng, shop, kho, mua và trang bị qua mock | G12. Shop thiếu `sort_by`, kho thiếu `rarity`, `only_unlocked`. Ví/kho test cần số dư và cơ chế reset. Cosmetics ghi optional ở PDF tr.66. | PDF tr.66,201–206. [Huy hiệu](../frontend/src/features/rewards/BadgePages.tsx#L68), [shop/kho](../frontend/src/features/rewards/CosmeticsPage.tsx#L53). |
| Admin và Native | Nằm ngoài phạm vi Web đã xác nhận | G01/G13. Không triển khai nghiệp vụ riêng ADMIN hoặc API Native. Giữ phân tách quyền ở các operation Web dùng chung. | Xác nhận trực tiếp của giảng viên. [Client allowlist](../frontend/src/lib/api.ts#L59) · [ma trận](FULL_API_AUDIT.md). |

## Gap ưu tiên và bằng chứng

| Mã | Kết luận |
|---|---|
| G01 · Ranh giới ADMIN | **Ngoài phạm vi.** Xác nhận trực tiếp của giảng viên thay cho giả định về Admin Panel ở audit `fa89ee3`. Giữ chặn cả hai nhóm URL Admin và giữ chức năng dùng chung theo quyền Student/Lecturer như gửi báo cáo, đọc huy hiệu, tạo lớp cho chính mình. |
| G02 · Tab đóng góp công khai | **COMPLETE cho lỗi frontend; BACKEND_BLOCKED cho dữ liệu công khai.** Audit gốc tái hiện 403/1009 hai chiều do dùng API legacy. Phase A gỡ caller, query key công khai và allowlist legacy. Chính chủ vẫn dùng `GET /sessions/my-submissions`; khi xem người khác, tab hiển thị chưa khả dụng và không gửi request đóng góp. [Kiểm thử phân quyền](../frontend/tests/e2e/publishing.spec.ts#L141). |
| G03 · Xung đột chính sách | **Chưa xác định.** PDF tr.23–29 nói public-only, chỉ LIKE, chưa có nhóm, không tự xóa và nói tác giả không sửa comment. Bảng API tr.50/57/85 lại liệt kê delete account/edit comment, Swagger hỗ trợ privacy, nhiều reactions, edit, nhóm và lịch xóa. Cần một bản quyết định có phiên bản cho rubric; tránh loại UI đã duyệt trước khi chốt. |
| G04 · Cấp tài khoản, cookie và origin | **Một phần.** PDF tr.23 đề cập email trường và mật khẩu không ký tự đặc biệt; tr.70–72 đóng dấu giảng viên cấp sẵn. Web kiểm email hợp lệ và password không rỗng, cho đổi mật khẩu và xác minh email sau đăng nhập. Cổng 5184 nhận 403 `Invalid CORS request`; cùng POST rỗng từ `http://127.0.0.1:5173`/ `http://localhost:5173` trả 400/1002, login thật ở cổng 5173 đạt cho cả hai role. Vite forward Origin trong khi proxy production bỏ Origin. Phase A nhận diện riêng phản hồi 403 CORS, giữ Vite ở cổng 5173 và buộc REST Web đi qua proxy cùng origin. Chromium trước sửa chặn cookie `SameSite=Strict` khi cấu hình REST gọi thẳng backend. Hard reload vẫn về đăng nhập vì phiên nằm trong RAM. [Đề xuất bootstrap cookie](API_CHECKLIST.md#khôi-phục-phiên-sau-reload). Origin staging vẫn BLOCKED do chưa có môi trường. [Cấu hình](../frontend/vite.config.ts#L8). |
| G05 · Chi tiết thông báo/FCM | **Backend blocked và còn nhánh Web.** Ở cả hai role, cùng phiên đọc danh sách 200/1000 rồi GET chi tiết ID trong danh sách 404/1012. Swagger mô tả recap/penalty/moderation; giữ phân biệt giữa lỗi đã tái hiện cho loại thường và ca 200 chưa có fixture ở các loại mô tả. Phase A dùng bản tóm tắt cùng ID khi 404 và giữ trạng thái chi tiết chưa khả dụng. 403 không hiển thị cache; 410 và nội dung thu hồi dùng trạng thái riêng. 404 thiếu bằng chứng không khẳng định đã xóa. C2 dùng mock cho read-all, cursor trùng, thay đổi FID/permission và logout. Worker dùng thông báo chung và mở hộp thư; chưa có contract metadata FCM cho deep link. Detail theo nhóm Swagger và delivery vẫn thiếu fixture/staging, live 502. |
| G06 · Validation bài/ảnh/bình luận | **COMPLETE** cho 500 từ, Xem thêm một chiều, bốn ảnh/bài và ảnh tĩnh PNG/JPEG/WebP tối đa 4.000.000 byte/ảnh. Video social giữ ngưỡng presign trên 4 MiB, trần 100 MiB. Video bài giảng dùng MP4/WebM multipart mặc định 2 GiB. **NEED_CONFIRMATION** cho giới hạn server theo purpose và BADGE_AWARD. **BLOCKED** cho upload/R2/evidence mới do thiếu cleanup. [Kết quả](API_CHECKLIST.md#phase-b1--bài-viết-bình-luận-media-và-tương-tác). |
| G07 · Tìm kiếm nâng cao | **Một phần.** Nhóm tìm xã hội USER/POST, nhóm học thuật QUESTION/SESSION có các query riêng. C1 hoàn thiện phân nhóm ALL và điều hướng SUBJECT theo ID. Gợi ý kết bạn độc lập còn thiếu contract. Kiểm tra một vài query thật xác nhận request, không xác nhận chất lượng xếp hạng Elasticsearch/đảo trật tự từ. |
| G08 · AI và đối sánh | **Một phần.** C4 cho xem bản gốc/đề xuất, nối lượt bằng edit log, kiểm BTProp và ACK, giữ prompt khi 412 và tải lại câu để bắt đầu log mới. Chưa có contract cấp chat session ID. Chưa triển khai SSE; xác nhận giao thức cuối, cách giữ ID sau complete và chính sách bỏ proposal. Dò trùng ảnh và text/BTProp cần bộ chuẩn backend. UI hiển thị loại, scope, điểm, Hamming và bằng chứng ảnh nếu có. [API và kết quả C4](API_CHECKLIST.md#phase-c4--ai-refinement-và-đối-sánh-câu-hỏi). |
| G09 · Chat và quyền chặn | **COMPLETE** phân trang danh sách, ME/EVERYONE và nhánh reconnect theo bằng chứng frontend. **BLOCKED** kiểm live lịch sử, ghi tin, receipt, typing, scope xóa, chặn/reconnect liên quan hội thoại. Cursor danh sách live đạt khi thử limit=1. GET trang lịch sử mới nhất cập nhật unread nên chỉ thực hiện trên hội thoại fixture. Swagger không có operation xóa hội thoại 1-1. Cần backend xác nhận phát sự kiện thu hồi và DTO lỗi SEND. [Nghiệm thu B2](API_CHECKLIST.md#phase-b2--chat-và-realtime). |
| G10 · Học thuật sâu | **Một phần.** ZIP, workflow `Cần edit` và bảo lưu điểm còn thiếu hợp đồng. B4 bổ sung q cho hai danh sách và trước/sau ở hàng duyệt. Swagger chưa công bố các giá trị sort khác hoặc lọc trạng thái hàng duyệt. danh sách đề cũng chỉ tiến theo `after`. B3 đã bổ sung lọc kỳ, hiện tại/lịch sử và chia sẻ query lớp được giao giữa màn quản lý, duyệt và tạo đề. Tạo lớp, ghi danh và ghi chủ đề live cần fixture dọn được. Cần chốt đề “có chủ đích” là phân bổ hay yêu cầu chọn câu thủ công. |
| G11 · Game và scoring | **Một phần.** Game 3 chưa có luồng đúng 10 câu, kết toán và thưởng riêng. Swagger lịch sử có outcome Game 3; giao diện hiển thị riêng trường hợp chưa đủ lượt đánh giá. Cần xác nhận confidence kích hoạt xét thưởng thế nào. Thiếu fixture/cửa sổ chơi/điểm riêng để kiểm đủ scoring 1–6. Đề bài nhắc 0 sao ở Game 5, nhưng DTO rating mô tả giá trị 0 là 1 sao; cần backend xác nhận cách ghi nhận điều kiện trước khi ghép thao tác. Chưa có fixture để xác minh điểm cuối kỳ. |
| G12 · Cosmetics | **Một phần, optional.** Shop và kho có phân trang và filter type nhưng thiếu sort và filter đã ghi ở ma trận. Chưa nghiệm thu giao dịch thật do thiếu ví riêng. |
| G13 · Native và yêu cầu phi chức năng | **Ngoài frontend Web hoặc chưa đủ căn cứ.** Ba endpoint Native phục vụ client riêng. Responsive mobile của Web vẫn được nghiệm thu. Phần demo hai thiết bị và đặc thù app Native ở PDF tr.18 được ghi riêng. Quy tắc cache chỉ feed/pull gesture/đóng app, phát hiện offline thống nhất, font/màu tập trung và kiểm privacy phía server cần làm rõ áp dụng theo platform. Web hiện dùng cache query dùng chung, nút làm mới/tải tiếp; chưa có bằng chứng offline toàn hệ thống hoặc cơ sở xác nhận Redis/mã hóa lưu trữ chỉ từ frontend. |
| G14 · Kiểm thử và fixture | **Còn khoảng trống.** Không đánh đồng UI có test với hoàn thành giao dịch thật. Không dùng lại test ghi đang giữ fixture không có cleanup, không mở phiên thật bằng GET có side effect. Cần phân bổ fixture cho Student/Lecturer, tình huống concurrency, AI, chat, reward và push. |
| G15 · Ba API Web chưa nối | Hai tra cứu lớp chung/giảng viên không cần cho luồng giao lớp đã xác nhận. Giữ `my-classes` và `my-enrolled-course-classes` cho hai role. SSE có giá trị cho preview AI nhưng không là điều kiện đạt refine/apply đồng bộ; giữ phase tùy chọn sau khi rõ contract. [Phân tích operation](FULL_API_AUDIT.md#ba-api-web-chưa-có-transport). |

Phase B3 ghi nhận quyền đọc roster và chủ đề theo phân công. [Kết quả B3](API_CHECKLIST.md#phase-b3--lớp-học-phần-sinh-viên-và-chủ-đề).

## Bằng chứng trình duyệt và giới hạn

Bằng chứng dưới đây là baseline audit `fa89ee3`. Kết quả bổ sung Phase A và ma trận fixture nằm trong [API Checklist](API_CHECKLIST.md#phase-a--p0-và-điều-kiện-nghiệm-thu).

- Chạy lại **280/280 ca UI mock** trên Chromium desktop và Pixel 7 từ source audit. Lần đầu cache Chromium cũ khác revision, đã cài đúng browser và chạy lại; kết quả lỗi launch được tách khỏi kết quả ứng dụng. Các test mock dùng fixtures riêng. Ca UI tab đóng góp công khai mock response 200 không thể thay bằng chứng cross-role 403 thật.
- Chromium thật qua Vite cổng 5173 với một STUDENT và một LECTURER do giảng viên cấp. Bốn kết hợp role/viewport đã đăng nhập, đối chiếu role `GET /users/me`, đi qua light và dark, mở mobile drawer và đăng xuất. Không bật trace/screenshot có thông tin tài khoản. Browser guard chỉ cho login/logout/refresh và GET chỉ đọc, chặn quyền Admin/Native và GET lịch sử tin nhắn hoặc mở phiên duyệt.
- Vòng có xác nhận theme ghi 380 điểm kiểm UI, gồm 372 lượt màn hình có kiểm thuộc tính theme và 8 lần mở drawer/modal. Không phát hiện tràn ngang hoặc `pageerror` ở mẫu đo. Tại guard LECTURER, Student hiển thị thông báo từ chối. Ở cổng 5173, kết quả thực gồm 51 operation REST có HTTP 200/mã 1000, một GET notification detail 404/1012 và phép thử riêng GET public sessions 403/1009 cả hai chiều. Kết quả 94 operation Phase 4 ghi riêng làm lịch sử.
- Các màn hình đã mở gồm Home/composer/bài và edit theo ID thật, các tab quan hệ, tìm USER/POST, hồ sơ/thiết bị/cài đặt/tài khoản, chat overview, notification list/detail, vùng bài giảng, ngân hàng và luyện tập, phiên đề xuất, trang xếp hạng/minigame/lịch sử, huy hiệu/shop, lớp/roster/topic/đề thi và modal tạo lớp. Điểm kiểm dùng cả route tĩnh và link với ID từ dữ liệu được phép. Điểm vào chỉnh phiên PENDING và mở phiên REVIEWING được kiểm bằng bộ mock có fixture. Hai route phụ thuộc ID này chưa được thao tác với dữ liệu thật; ca mở phiên có chủ đích vì GET thay đổi trạng thái. Các nút ghi dữ liệu được đối chiếu trong source/test.
- Audit browser không gửi lần cuối cho action thay đổi dữ liệu, không chọn bảng log hoặc phiên có side effect trên dữ liệu có sẵn. Vì thế chưa chứng nhận từng nút, modal và nhánh live cho tất cả tenant hoặc trạng thái. Các thao tác cần fixture được nêu theo G01–G14. Không có phiên Admin/Native được sử dụng để thử vận hành. Không có thay đổi product source hoặc deployment.

### Phụ lục · Điểm kiểm Chromium thật theo màn hình

Mỗi ô ghi hai theme theo thứ tự sáng/tối. `Hiện` nghĩa là có nội dung/điều khiển trên màn hình, hoặc có modal/drawer theo đúng lần kiểm. `Đích lỗi` giữ cảnh báo thực quan sát được. `Chặn` là guard đúng kỳ vọng. Dấu — biểu thị màn hình không được mở tại lần chạy đó, không điền từ mock.

| Màn hoặc control | Student desktop | Student mobile | Lecturer desktop | Lecturer mobile |
|---|---|---|---|---|
| `badge detail` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `badges` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `bank` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `before create class dialog` | —/— | —/— | Hiện/Hiện | Hiện/Hiện |
| `blocked` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `chat overview` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `check-in` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `class detail` | —/— | —/— | Hiện/Hiện | Hiện/Hiện |
| `classes` | —/— | —/— | Hiện/Hiện | Hiện/Hiện |
| `comment context` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `cosmetics` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `create class dialog` | —/— | —/— | Hiện/Hiện | Hiện/Hiện |
| `create post` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `deletion` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `devices` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `edit profile` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `exam creator` | —/— | —/— | Hiện/Hiện | Hiện/Hiện |
| `exams` | —/— | —/— | Hiện/Hiện | Hiện/Hiện |
| `followers` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `following` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `friends` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `home` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `incoming` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `lecture creation` | —/— | —/— | Hiện/Hiện | Hiện/Hiện |
| `mobile drawer` | —/— | Hiện/Hiện | —/— | Hiện/Hiện |
| `my badges` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `new submission` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `notification detail` | Hiện/Đích lỗi | Đích lỗi/Hiện | Đích lỗi/Đích lỗi | Đích lỗi/Đích lỗi |
| `notifications` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `outgoing` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `own posts` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `password` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `post detail` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `post edit` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `practice catalog` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `practice detail` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `predictions` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `profile` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `public profile` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `public profile contribution tab` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `push` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `question reports` | —/— | —/— | Hiện/Hiện | Hiện/Hiện |
| `reviews` | —/— | —/— | Hiện/Hiện | Hiện/Hiện |
| `reward games` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `reward personal reports` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `reward rank` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `search` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `search post query` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `search user query` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `student lecturer guard` | Chặn/Chặn | Chặn/Chặn | —/— | —/— |
| `submission detail` | Hiện/Hiện | Hiện/Hiện | —/— | —/— |
| `submissions` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |
| `topics` | —/— | —/— | Hiện/Hiện | Hiện/Hiện |
| `videos` | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện | Hiện/Hiện |

Phase C3 theo dõi các luật và fixture còn thiếu cho từng game tại [checklist](API_CHECKLIST.md#phase-c3--game-16-điểm-danh-và-xếp-hạng). TLS vẫn BLOCKED cho live và các ca chạy lại B5/C1.

C5 đã chứng minh đọc badge/profile chéo, refresh cookie khi reload và STOMP reconnect qua local proxy. Hai collection live trống, thiếu fixture thu hồi/ẩn huy hiệu. Sáu viewport và hai theme được đo với mock; RT48 vẫn chờ xác nhận gesture/cache theo phạm vi Web và bằng chứng Redis/mã hóa. RT47 giữ phần cosmetics tùy chọn Phase D. [Kết quả C5](API_CHECKLIST.md#phase-c5--huy-hiệu-trải-nghiệm-và-yêu-cầu-phi-chức-năng-web).
