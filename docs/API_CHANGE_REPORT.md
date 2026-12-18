# Đối chiếu OpenAPI và tác động frontend · 18/12/2026

Nguồn gốc là [openapi.json](source/openapi.json), được tham chiếu bởi các types học thuật, social và script tạo inventory. Bản đích là [openapi_v2.json](source/openapi_v2.json). Cả hai mang info.version 1.0.0. Đây là khảo sát tĩnh của hai snapshot và mã ứng dụng. [Checklist](API_CHECKLIST.md) liệt kê từng operation của v2.

| Chỉ tiêu | Cũ | V2 | Diễn giải |
|---|---:|---:|---|
| Path | 160 | 168 | +9, −1 |
| Method + path | 183 | 191 | 9 thêm, 1 bỏ, 2 sửa trực tiếp trong 182 operation chung |
| Schema component | 365 | 381 | 16 thêm, 17 sửa, 0 bỏ |
| Operation chung có DTO đổi qua chuỗi tham chiếu | — | 22 | Tách riêng với 2 operation sửa trực tiếp. Còn 158 operation chung có định nghĩa và DTO giống hệt. |

## Thay đổi trực tiếp

Các tham số không ghi bắt buộc là tùy chọn. Tên schema trong bảng trỏ đến components.schemas của snapshot tương ứng. Không có URL giữ nguyên mà đổi HTTP method.

| Operation | Trước | Sau | Ảnh hưởng và xử lý |
| --- | --- | --- | --- |
| `GET /admin/reports/{id}` | detail<br>path id (bắt buộc) {"type":"integer","format":"int64"}<br>Body —<br>HTTP 200 */* {"$ref":"GlobalResponseDetail"}<br>HTTP 400 */* {"$ref":"GlobalResponseDetail"}<br>HTTP 401 */* {"$ref":"GlobalResponseDetail"}<br>HTTP 403 */* {"$ref":"GlobalResponseDetail"}<br>HTTP 404 */* {"$ref":"GlobalResponseDetail"}<br>HTTP 409 */* {"$ref":"GlobalResponseDetail"} | detail_1<br>path id (bắt buộc) {"type":"integer","format":"int64"}<br>Body —<br>HTTP 200 */* {"$ref":"GlobalResponseDetail"}<br>HTTP 400 */* {"$ref":"GlobalResponseDetail"}<br>HTTP 401 */* {"$ref":"GlobalResponseDetail"}<br>HTTP 403 */* {"$ref":"GlobalResponseDetail"}<br>HTTP 404 */* {"$ref":"GlobalResponseDetail"}<br>HTTP 409 */* {"$ref":"GlobalResponseDetail"} | Thấp · chỉ đổi operationId, ngoài phạm vi UI. |
| `GET /comments/{commentId}/context` | — | context<br>path commentId (bắt buộc) {"type":"integer","format":"int64"}<br>Body —<br>HTTP 200 */* {"$ref":"GlobalResponseListCommentResponseDto"} | Vừa · nối điều hướng đến nội dung đích. |
| `GET /games/error-reports` | — | groups<br>query status {"type":"string","default":"PENDING","enum":["PENDING","CONFIRMED","REJECTED"]}<br>query class_id {"type":"integer","format":"int64"}<br>query q {"type":"string","default":"","maxLength":150,"minLength":0}<br>query page {"type":"integer","format":"int32","default":0,"minimum":0}<br>Body —<br>HTTP 200 */* {"$ref":"GlobalResponsePageGroup"} | Cao · bổ sung danh sách, chi tiết và bộ đếm theo quyền. |
| `GET /games/error-reports/counts` | — | counts<br>Body —<br>HTTP 200 */* {"$ref":"GlobalResponseGame5Counts"} | Cao · bổ sung danh sách, chi tiết và bộ đếm theo quyền. |
| `GET /games/error-reports/mine` | — | mine<br>query page {"type":"integer","format":"int32","default":0,"minimum":0}<br>Body —<br>HTTP 200 */* {"$ref":"GlobalResponsePageSubmission"} | Cao · bổ sung danh sách, chi tiết và bộ đếm theo quyền. |
| `GET /games/error-reports/{questionId}` | — | detail<br>path questionId (bắt buộc) {"type":"integer","format":"int64"}<br>Body —<br>HTTP 200 */* {"$ref":"GlobalResponseGame5Detail"} | Cao · bổ sung danh sách, chi tiết và bộ đếm theo quyền. |
| `GET /games/leaderboard` | getLeaderboard<br>query period {"type":"string","default":"SEMESTER","enum":["SUBJECT","SEMESTER"]}<br>query subject_id {"type":"integer","format":"int64"}<br>query after {"type":"integer","format":"int64"}<br>query before {"type":"integer","format":"int64"}<br>query limit {"type":"integer","format":"int32","default":20}<br>Body —<br>HTTP 200 */* {"$ref":"GlobalResponseLeaderboardResponse"} | getLeaderboard<br>query period {"type":"string","default":"SEMESTER","enum":["SUBJECT","SEMESTER"]}<br>query subject_id {"type":"integer","format":"int64"}<br>query after {"type":"integer","format":"int64"}<br>query before {"type":"integer","format":"int64"}<br>query anchor_user_id {"type":"integer","format":"int64"}<br>query limit {"type":"integer","format":"int32","default":20}<br>Body —<br>HTTP 200 */* {"$ref":"GlobalResponseLeaderboardResponse"} | Thấp · giữ cách tải hiện tại, bổ sung tìm và định vị. |
| `GET /games/leaderboard/search` | — | searchLeaderboard<br>query period {"type":"string","default":"SEMESTER","enum":["SUBJECT","SEMESTER"]}<br>query subject_id {"type":"integer","format":"int64"}<br>query q (bắt buộc) {"type":"string"}<br>query after {"type":"string"}<br>Body —<br>HTTP 200 */* {"$ref":"GlobalResponseLeaderboardSearchResponse"} | Thấp · giữ cách tải hiện tại, bổ sung tìm và định vị. |
| `GET /notifications/{id}` | — | getDetail<br>path id (bắt buộc) {"type":"integer","format":"int64"}<br>Body —<br>HTTP 200 */* {"$ref":"GlobalResponseNotificationDto"} | Vừa · nối điều hướng đến nội dung đích. |
| `POST /games/error-reports/{questionId}/review` | — | review<br>path questionId (bắt buộc) {"type":"integer","format":"int64"}<br>Body application/json {"$ref":"ReviewErrorRequest"} (bắt buộc)<br>HTTP 200 */* {"$ref":"GlobalResponseString"} | Cao · chuyển duyệt sang mã phiếu lấy từ chi tiết. |
| `POST /lecturer/sessions/{sessionId}/questions/{questionId}/duplicate-matches/{matchId}/resolve` | — | resolveBankConflict<br>path sessionId (bắt buộc) {"type":"integer","format":"int64"}<br>path questionId (bắt buộc) {"type":"integer","format":"int64"}<br>path matchId (bắt buộc) {"type":"integer","format":"int64"}<br>Body application/json {"$ref":"BankConflictRequest"} (bắt buộc)<br>HTTP 200 */* {"$ref":"GlobalResponseVoid"} | Cao · hiển thị hành động theo bank_action. |
| `POST /questions/{questionId}/ratings/{ratingUserId}/review-error` | reviewErrorGame5<br>path ratingUserId (bắt buộc) {"type":"integer","format":"int64"}<br>path questionId (bắt buộc) {"type":"integer","format":"int64"}<br>Body application/json {"$ref":"ReviewErrorRequest"} (bắt buộc)<br>HTTP 200 */* {"$ref":"GlobalResponseString"}<br>HTTP 400 */* {"$ref":"GlobalResponseString"}<br>HTTP 404 */* {"$ref":"GlobalResponseString"} | — | Cao · chuyển duyệt sang mã phiếu lấy từ chi tiết. |

## DTO, enum và validation

Các dòng dưới ghi thuộc tính thay đổi và ràng buộc. Dấu — biểu thị chưa khai báo. Các thuộc tính của DTO mới mặc định tùy chọn trừ danh sách required.

| Schema | Trước | Sau | Ảnh hưởng và xử lý |
| --- | --- | --- | --- |
| ActivityFeedItemDto | action_type {"type":"string","enum":["CREATED_POST","PUBLISHED_LECTURE_VIDEO","SESSION_RESOLVED_APPROVED","EARNED_BADGE","REACHED_MILESTONE"]} | action_type {"type":"string","enum":["CREATED_POST","PUBLISHED_LECTURE_VIDEO","SESSION_RESOLVED_APPROVED","LEADERBOARD_HONOR_PUBLISHED","EARNED_BADGE","REACHED_MILESTONE"]} | Vừa · đồng bộ model và UI theo luồng bên dưới. |
| AuthorDto | — | role {"type":"string","enum":["STUDENT","LECTURER","ADMIN","SYSTEM"]} | Vừa · đồng bộ model và UI theo luồng bên dưới. |
| BankConflictRequest | — | action {"type":"string","enum":["WITHDRAW","REQUEST_REVIEW"]}<br>reason {"type":"string","maxLength":500,"minLength":0}<br>required ["action","reason"] | Mới · khai báo cùng service sử dụng ở bảng operation. |
| CommentResponseDto | reply_count {"type":"integer","format":"int32"} | reply_count {"type":"integer","format":"int32"}<br>has_more_replies {"type":"boolean"} | Vừa · đồng bộ model và UI theo luồng bên dưới. |
| DuplicateMatchResponse | — | bank_action {"type":"string","enum":["WITHDRAW","REQUEST_REVIEW"]}<br>review_requested {"type":"boolean"}<br>withdrawn {"type":"boolean"} | Vừa · đồng bộ model và UI theo luồng bên dưới. |
| Game1PredictionRequest | predicted_count {"type":"integer","format":"int32","minimum":1} | predicted_count {"type":"integer","format":"int32","maximum":1000000,"minimum":1} | Cao · chặn vượt trần trước submit. |
| Game5Counts | — | pending {"type":"integer","format":"int64"}<br>confirmed {"type":"integer","format":"int64"}<br>rejected {"type":"integer","format":"int64"} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| Game5Detail | — | question_id {"type":"integer","format":"int64"}<br>subject_name {"type":"string"}<br>class_code {"type":"string"}<br>content {"type":"string"}<br>image_urls {"type":"array","items":{"type":"string","description":"Đường dẫn hình ảnh của câu hỏi","example":"[\"https://example.org/question.png\"]"}}<br>options {"type":"array","items":{"$ref":"QuestionOption"}}<br>explanation {"type":"string"}<br>confirmed_error {"type":"boolean"}<br>reports {"type":"array","items":{"$ref":"Report"}} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| GlobalResponseGame5Counts | — | code {"type":"string"}<br>message {"type":"string"}<br>data {"$ref":"Game5Counts"} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| GlobalResponseGame5Detail | — | code {"type":"string"}<br>message {"type":"string"}<br>data {"$ref":"Game5Detail"} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| GlobalResponseLeaderboardSearchResponse | — | code {"type":"string"}<br>message {"type":"string"}<br>data {"$ref":"LeaderboardSearchResponse"} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| GlobalResponseListCommentResponseDto | — | code {"type":"string"}<br>message {"type":"string"}<br>data {"type":"array","items":{"$ref":"CommentResponseDto"}} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| GlobalResponseNotificationDto | — | code {"type":"string"}<br>message {"type":"string"}<br>data {"$ref":"NotificationDto"} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| GlobalResponsePageGroup | — | code {"type":"string"}<br>message {"type":"string"}<br>data {"$ref":"PageGroup"} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| GlobalResponsePageSubmission | — | code {"type":"string"}<br>message {"type":"string"}<br>data {"$ref":"PageSubmission"} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| Group | — | question_id {"type":"integer","format":"int64"}<br>subject_name {"type":"string"}<br>class_code {"type":"string"}<br>content {"type":"string"}<br>report_count {"type":"integer","format":"int64"}<br>last_activity {"type":"string","format":"date-time"}<br>confirmed_error {"type":"boolean"} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| LeaderboardSearchResponse | — | entries {"type":"array","items":{"$ref":"LeaderboardEntryDto"}}<br>after {"type":"string"} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| MyInteractionDto | reported {"type":"boolean"} | can_report {"type":"boolean"}<br>report_description {"type":"string"}<br>reported {"type":"boolean"} | Vừa · dùng can_report và mô tả đã gửi; reported chỉ đổi mô tả/ví dụ. |
| MySubmissionQuestionDto | rejection_code {"type":"string","enum":["DUPLICATE","INCORRECT_ANSWER","AMBIGUOUS_OR_INCOMPLETE","OUT_OF_SCOPE","LOW_QUALITY","OTHER","UNSPECIFIED","AUTO_REJECTED_ON_COMPLETION"]} | rejection_code {"type":"string","enum":["DUPLICATE","INCORRECT_ANSWER","AMBIGUOUS_OR_INCOMPLETE","OUT_OF_SCOPE","LOW_QUALITY","OTHER","UNSPECIFIED","ERROR_REPORT_CONFIRMED","AUTO_REJECTED_ON_COMPLETION"]} | Vừa · đồng bộ model và UI theo luồng bên dưới. |
| NotificationDto | type {"type":"string","enum":["FRIEND_REQUEST","NEW_COMMENT","QUESTION_APPROVED","EARNED_BADGE","BADGE_REVOKED","QUESTION_ERROR_PENALTY","GAME5_SEMESTER_RECAP","LEADERBOARD_HONOR","REPORT_REVIEWED","MODERATION_NOTICE"]} | type {"type":"string","enum":["FRIEND_REQUEST","NEW_COMMENT","COMMENT_REPLY","FRIEND_ACCEPTED","QUESTION_APPROVED","EARNED_BADGE","BADGE_REVOKED","QUESTION_ERROR_REPORTED","QUESTION_ERROR_PENALTY","GAME5_SEMESTER_RECAP","LEADERBOARD_HONOR","REPORT_REVIEWED","MODERATION_NOTICE"]} | Vừa · đồng bộ model và UI theo luồng bên dưới. |
| NotificationMetadata | — | bucket {"type":"string"}<br>pending {"type":"boolean"}<br>withdrawn {"type":"boolean"}<br>pushed {"type":"integer","format":"int64"}<br>source {"type":"integer","format":"int64"}<br>parent_comment_id {"type":"integer","format":"int64"}<br>actor_count {"type":"integer","format":"int32"}<br>event_count {"type":"integer","format":"int32"} | Vừa · đồng bộ model và UI theo luồng bên dưới. |
| PageGroup | — | items {"type":"array","items":{"$ref":"Group"}}<br>has_more {"type":"boolean"} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| PageSubmission | — | items {"type":"array","items":{"$ref":"Submission"}}<br>has_more {"type":"boolean"} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| PracticeQuestionDto | — | confirmed_error {"type":"boolean"} | Vừa · đồng bộ model và UI theo luồng bên dưới. |
| PresignFileItem | file_size {"type":"integer","format":"int64","maximum":15728640} | file_size {"type":"integer","format":"int64","maximum":104857600} | Thấp · áp dụng theo purpose khi nối presign. |
| PushSettingsResponseDto | — | social_trial {"type":"boolean"}<br>replies {"type":"boolean"}<br>invitations {"type":"boolean"}<br>comments {"type":"boolean"}<br>acceptances {"type":"boolean"} | Vừa · đồng bộ model và UI theo luồng bên dưới. |
| QuestionSearchResultDto | — | confirmed_error {"type":"boolean"} | Vừa · đồng bộ model và UI theo luồng bên dưới. |
| RejectQuestionsRequest | rejection_code {"type":"string","enum":["DUPLICATE","INCORRECT_ANSWER","AMBIGUOUS_OR_INCOMPLETE","OUT_OF_SCOPE","LOW_QUALITY","OTHER","UNSPECIFIED","AUTO_REJECTED_ON_COMPLETION"]} | rejection_code {"type":"string","enum":["DUPLICATE","INCORRECT_ANSWER","AMBIGUOUS_OR_INCOMPLETE","OUT_OF_SCOPE","LOW_QUALITY","OTHER","UNSPECIFIED","ERROR_REPORT_CONFIRMED","AUTO_REJECTED_ON_COMPLETION"]} | Vừa · đồng bộ model và UI theo luồng bên dưới. |
| Report | — | report_key {"type":"string"}<br>description {"type":"string"}<br>created_at {"type":"string","format":"date-time"}<br>updated_at {"type":"string","format":"date-time"}<br>status {"type":"string","enum":["PENDING","CONFIRMED","REJECTED"]}<br>reviewed_at {"type":"string","format":"date-time"}<br>review_note {"type":"string"}<br>staff_request {"type":"boolean"} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| ReviewErrorRequest | is_comfirmed {"type":"boolean"}<br>notes {"type":"string"}<br>required ["is_comfirmed"] | report_key {"type":"string","maxLength":100,"minLength":0}<br>confirmed {"type":"boolean"}<br>notes {"type":"string","maxLength":500,"minLength":0}<br>required ["confirmed","report_key"] | Cao · thay payload cũ, không suy mã phiếu từ userId. |
| SessionQuestionReviewDto | rejection_code {"type":"string","enum":["DUPLICATE","INCORRECT_ANSWER","AMBIGUOUS_OR_INCOMPLETE","OUT_OF_SCOPE","LOW_QUALITY","OTHER","UNSPECIFIED","AUTO_REJECTED_ON_COMPLETION"]} | rejection_code {"type":"string","enum":["DUPLICATE","INCORRECT_ANSWER","AMBIGUOUS_OR_INCOMPLETE","OUT_OF_SCOPE","LOW_QUALITY","OTHER","UNSPECIFIED","ERROR_REPORT_CONFIRMED","AUTO_REJECTED_ON_COMPLETION"]} | Vừa · đồng bộ model và UI theo luồng bên dưới. |
| Submission | — | question_id {"type":"integer","format":"int64"}<br>session_id {"type":"integer","format":"int64"}<br>subject_name {"type":"string"}<br>content {"type":"string"}<br>description {"type":"string"}<br>submitted_at {"type":"string","format":"date-time"}<br>reviewed {"type":"boolean"} | Mới · khai báo cùng service sử dụng ở bảng operation. |
| UpdatePushSettingsRequestDto | — | replies {"type":"boolean"}<br>invitations {"type":"boolean"}<br>comments {"type":"boolean"}<br>acceptances {"type":"boolean"} | Vừa · đồng bộ model và UI theo luồng bên dưới. |

## Operation chịu ảnh hưởng gián tiếp

| Operation giữ nguyên | DTO trong request | DTO trong response |
| --- | --- | --- |
| `GET /activity-feeds` | — | ActivityFeedItemDto, AuthorDto |
| `GET /comments` | — | AuthorDto, CommentResponseDto |
| `GET /friendships/requests/received` | — | AuthorDto |
| `GET /friendships/requests/sent` | — | AuthorDto |
| `GET /lecturer/sessions/{sessionId}` | — | SessionQuestionReviewDto |
| `GET /lecturer/sessions/{sessionId}/questions/{questionId}/duplicate-matches` | — | DuplicateMatchResponse |
| `GET /notifications` | — | NotificationDto, NotificationMetadata |
| `GET /posts/me` | — | AuthorDto |
| `GET /posts/{id}` | — | AuthorDto |
| `GET /search` | — | QuestionSearchResultDto |
| `GET /sessions/my-submissions/{sessionId}` | — | MySubmissionQuestionDto |
| `GET /sessions/{sessionId}/questions` | — | MyInteractionDto, PracticeQuestionDto |
| `GET /settings/push` | — | PushSettingsResponseDto |
| `GET /users/{userId}/posts` | — | AuthorDto |
| `GET /video-posts` | — | AuthorDto |
| `POST /comments` | — | AuthorDto, CommentResponseDto |
| `POST /games/prediction/participants` | Game1PredictionRequest | — |
| `POST /lecturer/sessions/reject` | RejectQuestionsRequest | — |
| `POST /medias/presign` | PresignFileItem | — |
| `POST /posts` | — | AuthorDto |
| `PUT /comments/{commentId}` | — | AuthorDto, CommentResponseDto |
| `PUT /settings/push` | UpdatePushSettingsRequestDto | PushSettingsResponseDto |

## Phân quyền, transport và các luồng giao diện

| Luồng và vị trí trong frontend/src | Hiện trạng và quyết định triển khai |
|---|---|
| Đăng nhập, refresh, chat · features/auth, lib/api.ts, features/chat/realtime.ts | Hai snapshot có cùng server tương đối /api/v1, security toàn cục bearerAuth, securitySchemes và mô tả cookie WEB, JSON tạm thời, native và STOMP. Client refresh gửi RT trong body. Cần kiểm tra cờ tương thích và origin khi test. REST dev, SockJS và frontend/api/proxy.js mặc định dùng snsqb.duckdns.org trong khi URL Swagger được cung cấp ở hieudv.id.vn. Xác nhận host triển khai trước khi gửi credentials. |
| Phân quyền · app/App.tsx | Route giảng viên bọc LecturerOnly. Các operation mới dùng Bearer qua security toàn cục hoặc khai báo riêng. Swagger mô tả phạm vi người duyệt và phiếu cá nhân nhưng thiếu ma trận role/ownership đầy đủ. Tách màn hình “của tôi” và màn duyệt, xử lý 403; kiểm tra quyền trên lớp được giao. |
| Báo lỗi · academic/QuestionInsights.tsx, QuestionActions.tsx, PracticePage.tsx | Nút duyệt theo ratingUserId sẽ gọi URL đã bỏ. Tách tương tác đánh giá khỏi xét từng Report; giữ PUT báo lỗi, đọc can_report, report_description và confirmed_error. Chi tiết trả report_key; danh sách mine chỉ cho biết reviewed. Làm mới danh sách, counts, detail và dữ liệu luyện tập sau quyết định. |
| Đối sánh và đề xuất · academic/ReviewPages.tsx, QuestionActions.tsx, SubmissionPages.tsx, search/AcademicSearchResult.tsx | Đã xem kết quả trùng và retry; chưa xử lý xung đột ngân hàng. Hiển thị bank_action, withdrawn, review_requested; xử lý câu ngân hàng độc lập với duyệt câu đề xuất. Hiển thị lý do ERROR_REPORT_CONFIRMED và trạng thái thu hồi trong tìm kiếm. |
| Trò chơi · rewards/RewardsPages.tsx, rewards/api.ts | UI cho predicted_count tới 2147483647, vượt giới hạn 1000000 mới. Bảng hạng đã lọc môn và phân trang sau; bổ sung anchor_user_id và tìm theo q. Cursor search là chuỗi, cursor danh sách là số. |
| Thông báo và bình luận · notifications/api.ts, SettingsPage.tsx, lib/notificationTarget.ts, posts/Comments.tsx | Danh sách/đánh dấu đã đọc và tải reply theo parent đã có. Thiếu thông báo chi tiết, ngữ cảnh comment đích và bốn tùy chọn push xã hội; tách model đọc/ghi để tránh gửi social_trial. Dùng has_more_replies cho nhánh bị rút gọn và fallback khi đích đã bị xóa. |
| Bảng tin, hồ sơ, bạn bè · features/feed, posts, social/types.ts | Đọc role tác giả kể cả SYSTEM và sự kiện LEADERBOARD_HONOR_PUBLISHED. Kiểm tra nhãn, avatar, liên kết của bài hệ thống; role hiển thị không cấp quyền hành động. |
| Media · media/api.ts, lectureUpload.ts, posts/PostForm.tsx | Upload thường và multipart bài giảng dùng luồng riêng. Thay đổi 15 → 100 MiB thuộc DTO presign cho video POST. Giữ giới hạn riêng từng purpose. GET trạng thái multipart đã được allowlist nhưng helper hiện lấy trạng thái từ PUT. |
| Các nhóm khác · profile, people, chat, devices, course-classes, academic/ExamPages.tsx | Luồng sửa hồ sơ, quan hệ, chat, thiết bị, lớp được giao và tạo/xuất đề không có breaking change do v2. Xem từng method trong checklist, gồm các API có sẵn chưa nối. |

## Kế hoạch để review

| Phase / commit | Thay đổi | Điều kiện nghiệm thu |
|---|---|---|
| 0 · Khảo sát | Báo cáo và checklist hiện tại | Duyệt phạm vi, host và các điểm cần backend xác nhận. |
| 1 · Contract và lỗi đang ảnh hưởng | Đồng bộ DTO, client allowlist theo method/path, validation Game 1. Thay mutation review cũ bằng luồng danh sách → detail → report_key → review. | Mock kiểm 1, 1000000, 1000001; nhiều phiếu cùng câu; pending, từ chối quyền, refresh sau xử lý; URL cũ biến mất khỏi call site và allowlist. |
| 2 · Nghiệp vụ học thuật | Counts, lọc/trang, lịch sử mine, trạng thái thu hồi, lý do từ chối, modal xử lý duplicate theo hành động server cho phép. | Kiểm lớp được giao, 403, phiếu đã xử lý, hai giảng viên mở cùng phiếu; không tự retry quyết định. |
| 3 · Social và rewards | Chi tiết thông báo, ngữ cảnh comment, push, feed hệ thống, tìm và định vị hạng. Dùng Modal, SwitchToggle, phản hồi lỗi và bố cục hiện có. | Playwright desktop/mobile kiểm deep link, đích mất, cursor, tải thêm, empty/error và giữ bộ lọc. |
| 4 · Nghiệm thu | Build, lint, typecheck, toàn bộ test hiện có; Playwright mock riêng với backend thật. Dùng 5 tài khoản test qua secret runtime, dữ liệu do test tạo cho các thao tác ghi. | Ghi riêng kết quả theo tài khoản/role đã quan sát, host, status và schema; kiểm tra frontend qua proxy, cookie/refresh và mobile; ghi BLOCKED nếu thiếu fixture hoặc quyền. |

Chờ backend xác nhận phạm vi duyệt theo lớp, hành vi xử lý lặp/cạnh tranh và ý nghĩa social_trial khi trường vắng mặt. Các phase trên là đề xuất chờ review. Chưa thực thi test mock, backend thật hay thay đổi dữ liệu trong đợt khảo sát.
