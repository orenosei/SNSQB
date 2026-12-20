# Checklist OpenAPI v2 · 19/12/2026

[Đối chiếu hai snapshot và kế hoạch](API_CHANGE_REPORT.md). Mẫu số gồm 163 operation ngoài hai prefix Admin trong 191 operation v2. Ba API native vẫn nằm trong mẫu số để so sánh nhất quán với lần khảo sát.

## Trạng thái hiện tại sau Phase A

Web Student/Lecturer có **156/157** operation trong phạm vi nghiệp vụ có transport và call site, tính cả SSE tùy chọn. Web không còn gửi `GET /users/{userId}/sessions`; thay vào đó hồ sơ chính chủ vào danh sách `GET /sessions/my-submissions`. [Kết quả Phase A](#phase-a--p0-và-điều-kiện-nghiệm-thu) · [Audit operation](FULL_API_AUDIT.md).

## Mốc sau Phase 4

| Chỉ số | Phase 3 | Phase 4 |
|---|---:|---:|
| Transport | 155/163 (95,1%) | 157/163 (96,3%) |
| Call site UI hoặc tác vụ nền | 154/163 (94,5%) | 157/163 (96,3%) |
| Operation có transport và thiếu call site | 1 | 0 |
| Khoảng trống UI thuộc phạm vi Phase 4 | 0/3 | 3/3: presign, verify và tiếp tục multipart qua GET. |

[Ma trận nghiệm thu Student/Lecturer và kết quả kiểm thử cuối](FINAL_ACCEPTANCE_REPORT.md) · [Các sai lệch cần backend xác nhận](BACKEND_ISSUES.md).

## Kiểm kê operation và mốc Phase 1

| Chỉ số | Trước Phase 1 | Sau Phase 1 | Cách đọc |
|---|---:|---:|---|
| Transport | 146/163 | 149/163 (91,4%) | Allowlist theo method/path và refresh client riêng. GET trạng thái multipart có allowlist nhưng chưa có caller GET. |
| Chức năng có đường gọi tĩnh từ UI hoặc tác vụ nền | 145/163 | 148/163 (90,8%) | Tính mỗi operation một lần dù có nhiều màn hình. Bao gồm refresh, đồng bộ FID và upload multipart. Một đường gọi có thể chỉ sử dụng một phần khả năng lọc/phân trang của operation. |
| API mới nối vào UI duyệt phiếu | 0/3 | 3/3 | Danh sách chờ, chi tiết theo câu hỏi, quyết định theo mã phiếu. Trạng thái xác minh từng đường bên dưới. |

Tại thời điểm kết thúc Phase 1, 14 operation chưa có transport. UI đang dùng AI refine thường, upload thường và danh sách lớp của tôi. Các dòng “xem delta” trỏ đến báo cáo so sánh. Kết quả mock và backend thật được ghi riêng trong phần nghiệm thu Phase 1 bên dưới.

| Method + path | operationId | Tích hợp tĩnh | File có cùng mẫu URL hoặc xây URL động (có thể dùng chung nhiều method) |
| --- | --- | --- | --- |
| `GET /activity-feeds` | getActivityFeeds | Đã mở rộng Phase 3 | features/feed/api.ts |
| `GET /activity-feeds/new-count` | getNewFeedCount | Có transport | features/feed/api.ts |
| `GET /admin/badges` | getAllBadges | Ngoài phạm vi · Admin | — |
| `POST /admin/badges` | createBadge | Ngoài phạm vi · Admin | — |
| `DELETE /admin/badges/{badgeId}` | deleteBadge | Ngoài phạm vi · Admin | — |
| `PUT /admin/badges/{badgeId}` | updateBadge | Ngoài phạm vi · Admin | — |
| `GET /admin/badges/{badgeId}/accounts` | searchBadgeAccounts | Ngoài phạm vi · Admin | — |
| `POST /admin/badges/{badgeId}/grant` | grantManualBadge | Ngoài phạm vi · Admin | — |
| `POST /admin/badges/{badgeId}/revoke` | revokeBadge | Ngoài phạm vi · Admin | — |
| `POST /admin/course-classes/import-excel` | importCourseClassFromExcel | Ngoài phạm vi · Admin | — |
| `POST /admin/leaderboards/rebuild` | rebuildLeaderboard | Ngoài phạm vi · Admin | — |
| `POST /admin/moderation-actions/{id}/reverse` | reverse | Ngoài phạm vi · Admin | — |
| `GET /admin/reports` | queue | Ngoài phạm vi · Admin | — |
| `GET /admin/reports/{id}` | detail_1 | Ngoài phạm vi · Admin | — |
| `GET /admin/reports/{id}/evidence` | evidence | Ngoài phạm vi · Admin | — |
| `GET /admin/reports/{id}/related` | related | Ngoài phạm vi · Admin | — |
| `POST /admin/reports/{id}/resolve` | resolve | Ngoài phạm vi · Admin | — |
| `GET /admin/semesters` | getAllSemesters | Ngoài phạm vi · Admin | — |
| `POST /admin/semesters` | createSemester | Ngoài phạm vi · Admin | — |
| `PUT /admin/semesters/deactive-all` | deactivateAllSemesters | Ngoài phạm vi · Admin | — |
| `POST /admin/semesters/finalize-semester` | finalizeSemester | Ngoài phạm vi · Admin | — |
| `DELETE /admin/semesters/{semesterId}` | deleteSemester | Ngoài phạm vi · Admin | — |
| `PUT /admin/semesters/{semesterId}/activate` | activateSemester | Ngoài phạm vi · Admin | — |
| `PUT /admin/semesters/{semesterId}/start-date` | updateSemesterStartDate | Ngoài phạm vi · Admin | — |
| `POST /admin/subjects` | createSubject | Ngoài phạm vi · Admin | — |
| `POST /auth/admin/bulk-import` | bulkImportUsers | Ngoài phạm vi · Admin | — |
| `POST /auth/admin/register` | register | Ngoài phạm vi · Admin | — |
| `POST /auth/admin/resend-verify` | resendVerify | Ngoài phạm vi · Admin | — |
| `POST /auth/admin/reset-password` | adminResetPassword | Ngoài phạm vi · Admin | — |
| `POST /auth/admin/verify` | verify | Ngoài phạm vi · Admin | — |
| `POST /auth/change-password` | changePassword | Có transport | features/auth/ChangePasswordPage.tsx |
| `POST /auth/email-verification/confirm` | confirmEmailVerification | Có transport | features/account/EmailVerification.tsx |
| `POST /auth/email-verification/request` | requestEmailVerification | Có transport | features/account/EmailVerification.tsx |
| `POST /auth/login` | login_1 | Có transport | features/auth/api.ts |
| `POST /auth/logout` | logout_1 | Có transport | features/auth/api.ts |
| `POST /auth/native/login` | login | Ngoài phạm vi web · native | — |
| `POST /auth/native/logout` | logout | Ngoài phạm vi web · native | — |
| `POST /auth/native/refresh` | refresh | Ngoài phạm vi web · native | — |
| `POST /auth/refresh` | refreshToken | Có transport | lib/api.ts |
| `GET /badges` | getAllBadges_1 | Có transport | features/rewards/BadgePages.tsx |
| `GET /badges/me` | getMyBadges | Có transport | features/rewards/BadgePages.tsx |
| `GET /badges/users/{userId}` | getUserBadges | Có transport | features/rewards/BadgePages.tsx |
| `GET /badges/{badgeId}` | getBadgeById | Có transport | features/rewards/BadgePages.tsx |
| `GET /blocks` | getBlockedUsers | Có transport | features/people/api.ts |
| `DELETE /blocks/{targetUserId}` | unblockUser | Có transport | features/people/api.ts |
| `POST /blocks/{targetUserId}` | blockUser | Có transport | features/people/api.ts |
| `GET /comments` | getComments | Đã mở rộng Phase 3 | features/posts/api.ts |
| `POST /comments` | createComment | Có transport · xem delta | features/posts/api.ts |
| `DELETE /comments/{commentId}` | deleteComment | Có transport | features/posts/api.ts |
| `PUT /comments/{commentId}` | updateComment | Có transport · xem delta | features/posts/api.ts |
| `GET /comments/{commentId}/context` | context | Đã nối Phase 3 | features/posts/api.ts<br>features/posts/Comments.tsx |
| `GET /conversations` | getConversations | Có transport | features/chat/api.ts |
| `POST /conversations/direct` | createDirectConversation | Có transport | features/chat/api.ts |
| `POST /conversations/group` | createGroupConversation | Có transport | features/chat/GroupEditor.tsx |
| `GET /conversations/group/candidates` | candidates | Có transport | features/chat/GroupEditor.tsx |
| `GET /conversations/group/invitations` | incoming | Có transport | features/chat/api.ts |
| `DELETE /conversations/group/invitations/{id}` | decline | Có transport | features/chat/api.ts |
| `POST /conversations/group/invitations/{id}/accept` | accept | Có transport | features/chat/api.ts |
| `GET /conversations/hidden` | getHiddenConversations | Có transport | features/chat/HiddenChats.tsx |
| `POST /conversations/hidden/lock` | lockHiddenChat | Có transport | features/chat/HiddenChats.tsx |
| `POST /conversations/hidden/unlock` | unlockHiddenChat | Có transport | features/chat/HiddenChats.tsx |
| `GET /conversations/presence` | snapshot | Có transport | features/chat/api.ts |
| `PUT /conversations/{id}` | updateGroupInfo | Có transport | features/chat/GroupEditor.tsx |
| `PATCH /conversations/{id}/hide` | hideConversation | Có transport | features/chat/ChatPage.tsx |
| `POST /conversations/{id}/leave` | leaveGroup | Có transport | features/chat/GroupEditor.tsx |
| `GET /conversations/{id}/members` | getGroupMembers | Có transport | features/chat/GroupEditor.tsx |
| `POST /conversations/{id}/members` | addGroupMembers | Có transport | features/chat/GroupEditor.tsx |
| `DELETE /conversations/{id}/members/{userId}` | removeGroupMember | Có transport | features/chat/GroupEditor.tsx |
| `PUT /conversations/{id}/members/{userId}/role` | updateMemberRole | Có transport | features/chat/GroupEditor.tsx |
| `GET /conversations/{id}/messages` | getMessages | Có transport | features/chat/api.ts |
| `PATCH /conversations/{id}/unhide` | unhideConversation | Có transport | features/chat/ChatPage.tsx |
| `PUT /cosmetics/equip` | equipCosmetic | Có transport | features/rewards/CosmeticsPage.tsx |
| `GET /cosmetics/my-inventory` | getMyInventory | Có transport | features/rewards/CosmeticsPage.tsx |
| `GET /cosmetics/shop` | getShop | Có transport | features/rewards/CosmeticsPage.tsx<br>features/rewards/RewardsPages.tsx |
| `PUT /cosmetics/unequip` | unequipCosmetic | Có transport | features/rewards/CosmeticsPage.tsx |
| `POST /cosmetics/{id}/buy` | buyCosmetic | Có transport | features/rewards/CosmeticsPage.tsx |
| `GET /devices` | getMyDevices | Có transport | features/devices/api.ts |
| `POST /devices/fid` | syncFid | Có transport | features/notifications/webPush.ts |
| `POST /devices/fid/unregister` | unregisterFid | Có transport | features/notifications/webPush.ts |
| `DELETE /devices/{deviceId}` | deleteDevice | Có transport | features/devices/api.ts |
| `POST /devices/{deviceId}/logout` | revokeDevice | Có transport | features/devices/api.ts |
| `GET /follows/followers` | getFollowers | Có transport | features/people/api.ts |
| `GET /follows/following` | getFollowing | Có transport | features/people/api.ts |
| `DELETE /follows/{targetUserId}` | unfollowUser | Có transport | features/people/api.ts |
| `POST /follows/{targetUserId}` | followUser | Có transport | features/people/api.ts |
| `GET /friendships` | getMyFriends | Có transport | features/people/api.ts |
| `POST /friendships/accept` | acceptFriendRequest | Có transport | features/people/api.ts |
| `POST /friendships/decline` | declineFriendRequest | Có transport | features/people/api.ts |
| `POST /friendships/request` | sendFriendRequest | Có transport | features/people/api.ts |
| `GET /friendships/requests/received` | getReceivedFriendRequests | Có transport · xem delta | features/people/api.ts |
| `GET /friendships/requests/sent` | getSentFriendRequests | Có transport · xem delta | features/people/api.ts |
| `DELETE /friendships/requests/sent/{receiverId}` | cancelSentRequest | Có transport | features/people/api.ts |
| `DELETE /friendships/{friendId}` | unfriend | Có transport | features/people/api.ts |
| `GET /games/check-in` | getCheckInStatus | Có transport | features/rewards/RewardsPages.tsx |
| `POST /games/check-in` | checkInDaily | Có transport | features/rewards/RewardsPages.tsx |
| `GET /games/error-reports` | groups | Đã nối Phase 1 | features/academic/api.ts<br>features/academic/ErrorReportReview.tsx |
| `GET /games/error-reports/counts` | counts | Đã nối Phase 2 | features/academic/api.ts<br>features/academic/ErrorReportReview.tsx |
| `GET /games/error-reports/mine` | mine | Đã nối Phase 2 | features/academic/api.ts<br>features/academic/ErrorReportReview.tsx<br>features/rewards/RewardsPages.tsx |
| `GET /games/error-reports/{questionId}` | detail | Đã nối Phase 1 | features/academic/api.ts<br>features/academic/ErrorReportReview.tsx |
| `POST /games/error-reports/{questionId}/review` | review | Đã nối Phase 1 | features/academic/api.ts<br>features/academic/ErrorReportReview.tsx |
| `GET /games/leaderboard` | getLeaderboard | Đã mở rộng Phase 3 | features/rewards/RewardsPages.tsx |
| `GET /games/leaderboard/search` | searchLeaderboard | Đã nối Phase 3 | features/rewards/RewardsPages.tsx |
| `GET /games/my-predictions` | getMyPredictions | Có transport | features/rewards/MoreGames.tsx<br>features/rewards/RewardsPages.tsx |
| `GET /games/prediction/active-session` | getActiveGame6Session | Có transport | features/rewards/MoreGames.tsx |
| `POST /games/prediction/approved-questions` | predictGame2 | Có transport | features/rewards/MoreGames.tsx |
| `POST /games/prediction/bank-size` | predictGame4 | Có transport | features/rewards/MoreGames.tsx |
| `GET /games/prediction/game-1/classes` | getMyCourseClassesForGame1Prediction | Có transport | features/rewards/RewardsPages.tsx |
| `POST /games/prediction/participants` | predictGame1 | Có transport · xem delta | features/rewards/RewardsPages.tsx |
| `POST /games/prediction/submit` | submitGame6 | Có transport | features/rewards/MoreGames.tsx |
| `GET /lecturer/course-classes` | getCourseClasses | Chưa nối · danh sách lớp toàn học kỳ thiếu luồng Web | — |
| `POST /lecturer/course-classes` | createCourseClass | Có transport | features/academic/components.tsx<br>features/course-classes/ClassPages.tsx<br>features/course-classes/api.ts |
| `GET /lecturer/course-classes/lecturers` | getLecturers | Chưa nối · không có chọn giảng viên cho quyền LECTURER | — |
| `GET /lecturer/course-classes/my-classes` | getMyCourseClasses | Có transport | features/academic/api.ts<br>features/course-classes/api.ts |
| `GET /lecturer/course-classes/{courseClassId}` | getCourseClassDetail | Có transport | features/course-classes/ClassDialogs.tsx<br>features/course-classes/ClassPages.tsx<br>features/course-classes/api.ts |
| `GET /lecturer/course-classes/{courseClassId}/students` | getClassStudents | Có transport | features/course-classes/api.ts |
| `POST /lecturer/course-classes/{courseClassId}/students` | assignStudents | Có transport | features/course-classes/api.ts |
| `POST /lecturer/exams/generate` | generateExam | Có transport | features/academic/api.ts |
| `GET /lecturer/exams/my-exams` | getMyExams | Có transport | features/academic/api.ts |
| `GET /lecturer/exams/question-bank/{subjectId}/summary` | getBankSummary | Có transport | features/academic/ExamPages.tsx |
| `GET /lecturer/exams/{examId}` | getExamDetail | Có transport | features/academic/ExamPages.tsx<br>features/academic/api.ts |
| `GET /lecturer/exams/{examId}/export` | exportExam | Có transport | features/academic/api.ts |
| `DELETE /lecturer/medias/lecture-uploads/{id}` | cancel | Có transport | features/media/lectureUpload.ts |
| `GET /lecturer/medias/lecture-uploads/{id}` | status | Phase 4 · đọc phần đã tải trước khi tiếp tục | features/media/lectureUpload.ts |
| `PUT /lecturer/medias/lecture-uploads/{id}` | start | Có transport | features/media/lectureUpload.ts |
| `POST /lecturer/medias/lecture-uploads/{id}/complete` | complete | Có transport | features/media/lectureUpload.ts |
| `POST /lecturer/medias/lecture-uploads/{id}/parts/{number}` | partUrl | Có transport | features/media/lectureUpload.ts |
| `GET /lecturer/questions/export` | exportQuestions | Có transport | features/academic/api.ts |
| `PUT /lecturer/questions/{questionId}` | editQuestion | Có transport | features/academic/api.ts |
| `POST /lecturer/questions/{questionId}/retry-duplicate-check` | retryDuplicateCheck | Có transport | features/academic/QuestionActions.tsx |
| `POST /lecturer/sessions/approve` | approveQuestions | Có transport | features/academic/api.ts |
| `POST /lecturer/sessions/reject` | rejectQuestions | Có transport · xem delta | features/academic/api.ts |
| `GET /lecturer/sessions/reviewable` | getReviewableSessions | Có transport | features/academic/api.ts |
| `GET /lecturer/sessions/{sessionId}` | getSessionDetailForReview | Có transport · xem delta | features/academic/api.ts |
| `POST /lecturer/sessions/{sessionId}/complete-review` | completeSessionReview | Có transport | features/academic/api.ts |
| `GET /lecturer/sessions/{sessionId}/questions/{questionId}/duplicate-matches` | getDuplicateMatches | Có transport · xem delta | features/academic/QuestionActions.tsx |
| `POST /lecturer/sessions/{sessionId}/questions/{questionId}/duplicate-matches/{matchId}/resolve` | resolveBankConflict | Đã nối Phase 2 | features/academic/api.ts<br>features/academic/QuestionActions.tsx |
| `GET /lecturer/subjects/{subjectId}/topics` | list | Có transport | features/academic/TopicsPage.tsx |
| `POST /lecturer/subjects/{subjectId}/topics` | create | Có transport | features/academic/TopicsPage.tsx |
| `PUT /lecturer/subjects/{subjectId}/topics/{topicId}` | update | Có transport | features/academic/TopicsPage.tsx |
| `POST /medias/presign` | getPresignedUrls | Phase 4 · tải trực tiếp video bài đăng lớn | features/media/api.ts<br>features/posts/PostForm.tsx |
| `POST /medias/upload` | uploadMedia | Có transport | features/media/api.ts |
| `POST /medias/verify` | verifyMedias | Phase 4 · xác minh URL trước khi đính kèm | features/media/api.ts<br>features/posts/PostForm.tsx |
| `DELETE /messages/{id}` | deleteMessage | Có transport | features/chat/api.ts |
| `GET /notifications` | getNotifications | Đã mở rộng Phase 3 | features/notifications/NotificationsPage.tsx<br>features/notifications/api.ts<br>features/posts/Pages.tsx |
| `POST /notifications/read-all` | markAllAsRead | Có transport | features/notifications/api.ts |
| `GET /notifications/{id}` | getDetail | Đã nối Phase 3 | features/notifications/api.ts<br>features/notifications/NotificationsPage.tsx |
| `POST /notifications/{id}/read` | markAsRead | Có transport | features/notifications/api.ts |
| `POST /posts` | createPost | Có transport · xem delta | features/posts/api.ts |
| `GET /posts/me` | getMyPosts | Có transport · xem delta | features/posts/api.ts |
| `DELETE /posts/{id}` | deletePost | Có transport | features/feed/FeedPage.tsx<br>features/posts/Pages.tsx<br>features/posts/PostCard.tsx<br>features/posts/api.ts |
| `GET /posts/{id}` | getPost | Có transport · xem delta | features/feed/FeedPage.tsx<br>features/posts/Pages.tsx<br>features/posts/PostCard.tsx<br>features/posts/api.ts |
| `PUT /posts/{id}` | updatePost | Có transport | features/feed/FeedPage.tsx<br>features/posts/Pages.tsx<br>features/posts/PostCard.tsx<br>features/posts/api.ts |
| `PUT /posts/{id}/lecturer-notes` | updateLecturerNote | Có transport | features/posts/api.ts |
| `POST /questions/{questionId}/ai-apply` | applyAiRefinement | Có transport | features/academic/QuestionActions.tsx |
| `POST /questions/{questionId}/ai-refine` | refineQuestion | Có transport | features/academic/QuestionActions.tsx |
| `POST /questions/{questionId}/ai-refine/stream` | streamRefinement | Chờ schema sự kiện SSE và transport streaming | — |
| `POST /questions/{questionId}/answer` | answerQuestion | Có transport | features/academic/api.ts |
| `POST /questions/{questionId}/rate` | rateQuestion | Có transport | features/academic/api.ts |
| `GET /questions/{questionId}/ratings` | getQuestionRatings | Có transport | features/academic/api.ts |
| `PUT /questions/{questionId}/report` | reportQuestion | Có transport | features/academic/QuestionActions.tsx |
| `GET /questions/{questionId}/statistics` | getQuestionStatistics | Có transport | features/academic/api.ts |
| `POST /react` | toggleReact | Có transport | features/posts/api.ts |
| `POST /report` | createReport | Có transport | features/reports/ReportButton.tsx |
| `POST /report/evidence` | uploadEvidence | Có transport | features/reports/ReportButton.tsx |
| `GET /search` | search | Có transport · xem delta | features/academic/PracticePage.tsx<br>features/academic/api.ts<br>features/feed/FeedPage.tsx<br>features/people/PeoplePage.tsx<br>features/posts/Pages.tsx<br>features/search/api.ts |
| `GET /search/saved` | getSavedAndTrendingSearches | Có transport | features/search/api.ts |
| `POST /search/saved` | recordConfirmedSearch | Có transport | features/search/api.ts |
| `DELETE /search/saved/{id}` | deleteSavedSearch | Có transport | features/search/api.ts |
| `GET /sessions/my-enrolled-course-classes` | getMyEnrolledCourseClasses | Có transport | features/academic/api.ts |
| `GET /sessions/my-submissions` | getMySubmissions | Có transport | features/academic/api.ts |
| `DELETE /sessions/my-submissions/{sessionId}` | deleteMySubmissionSession | Có transport | features/academic/api.ts |
| `GET /sessions/my-submissions/{sessionId}` | getMySubmissionDetail | Có transport · xem delta | features/academic/api.ts |
| `PUT /sessions/my-submissions/{sessionId}` | updateMySubmissionSession | Có transport | features/academic/api.ts |
| `GET /sessions/practice-catalog` | getPracticeCatalog | Có transport | features/academic/PracticeCatalogPage.tsx |
| `POST /sessions/propose` | proposeSession | Có transport | features/academic/api.ts |
| `GET /sessions/{sessionId}/questions` | getSessionQuestions | Có transport · xem delta | features/academic/api.ts |
| `GET /settings/push` | getPushSettings | Đã mở rộng Phase 3 | features/notifications/SettingsPage.tsx |
| `PUT /settings/push` | updatePushSettings | Đã mở rộng Phase 3 | features/notifications/SettingsPage.tsx |
| `GET /subjects` | getAllSubjects | Có transport | features/academic/api.ts |
| `GET /subjects/{subjectId}/topics` | list_1 | Có transport | features/academic/PracticeCatalogPage.tsx<br>features/academic/ReviewPages.tsx |
| `DELETE /users/me` | requestAccountDeletion | Có transport | features/account/AccountDeletionPage.tsx<br>features/profile/api.ts |
| `GET /users/me` | getMyProfile | Có transport | features/account/AccountDeletionPage.tsx<br>features/profile/api.ts |
| `PUT /users/me` | updateMyProfile | Có transport | features/account/AccountDeletionPage.tsx<br>features/profile/api.ts |
| `DELETE /users/me/deletion` | cancelAccountDeletion | Có transport | features/account/AccountDeletionPage.tsx |
| `GET /users/me/deletion` | getAccountDeletionStatus | Có transport | features/account/AccountDeletionPage.tsx |
| `POST /users/me/hidden-chat-pin` | setHiddenChatPin | Có transport | features/chat/HiddenChats.tsx |
| `GET /users/{userId}` | getUserProfile | Có transport | features/course-classes/ClassPages.tsx<br>features/feed/FeedPage.tsx<br>features/people/UserCard.tsx<br>features/people/api.ts<br>features/posts/Comments.tsx<br>features/posts/PostCard.tsx<br>features/rewards/BadgePages.tsx<br>features/rewards/RewardsPages.tsx |
| `GET /users/{userId}/posts` | getUserPosts | Có transport · xem delta | features/posts/api.ts |
| `GET /users/{userId}/relationship-stats` | getRelationshipStats | Có transport | features/people/api.ts |
| `GET /users/{userId}/sessions` | getUserProposedSessions | Phase A bỏ transport legacy · chủ tài khoản dùng `GET /sessions/my-submissions` | features/people/UserPage.tsx<br>features/academic/api.ts |
| `GET /video-posts` | getVideoPosts | Có transport · xem delta | features/feed/VideoPage.tsx |

## Nghiệm thu Phase 1

| Phạm vi | Kết quả |
|---|---|
| Snapshot | Hai host trả HTTP 200 cho OpenAPI và JSON khớp toàn bộ với v2. GET counts thiếu JWT trả 401 ở cả hai host. |
| Đăng nhập giảng viên | Backend thật snsqb.duckdns.org. Cả 5 tài khoản đăng nhập, đọc profile role LECTURER, đọc danh sách báo lỗi, counts và lịch sử cá nhân, rồi đăng xuất thành công. Hai tài khoản có câu chờ xét và đọc được chi tiết. hieudv.id.vn trả 403 khi thử đăng nhập bằng 5 tài khoản. |
| GET danh sách và chi tiết | Playwright mock đạt trên desktop và mobile. Playwright backend thật đạt trên snsqb.duckdns.org, kiểm tra mã phiếu có mặt và duy nhất trong câu hỏi, cùng trạng thái do API trả về. |
| POST quyết định | Playwright mock đạt cho xác nhận, 403 và 409. Hai phiếu của cùng một câu được xử lý độc lập và kết quả được đọc lại từ API. Backend thật chưa thử mutation vì chỉ tìm thấy phiếu có sẵn. |
| Game 1, câu bị thu hồi, push | Các ca mock trên desktop và mobile đạt cho biên 1 và 1.000.000, giá trị ngoài biên, hiển thị báo lỗi trước đó và giới hạn thao tác với câu đã thu hồi, giữ tùy chọn push xã hội khi lưu. |

[Chi tiết kiểm thử, các giới hạn nghiệm thu và file thay đổi](#báo-cáo-phase-1).

## Phase 2 · Học thuật và giảng viên

| Mức bao phủ | Phase 1 | Phase 2 |
|---|---:|---:|
| Transport trên 163 operation ngoài hai prefix Admin | 149 (91,4%) | 152 (93,3%) |
| Call site từ UI hoặc tác vụ nền trên cùng mẫu số | 148 (90,8%) | 151 (92,6%) |
| Riêng 30 operation dưới `/lecturer/` | 27 transport, 26 call site | 28 transport, 27 call site |
| Chức năng UI học thuật thay đổi trong phase | — | 7/7 operation phục vụ trực tiếp việc gửi, tra cứu, đếm, xem, xét và theo dõi báo lỗi hoặc giải quyết xung đột. Chỉ số theo các operation của nhóm tính năng này. |
| Backend thật trong đợt Phase 2 | — | 22 operation có ít nhất một phản hồi thành công. 19 trong số đó đi được qua transport hiện tại. Riêng nhóm `/lecturer/` có 15/30 operation đã trả 2xx. |

Tính theo method + path, không nhân theo số tài khoản hay biến thể filter. 11 operation ngoài hai prefix Admin chưa có transport, gồm 3 native, 3 social/rewards của phase tiếp theo, 2 tra cứu lớp/giảng viên, 2 media presign/verify và 1 AI streaming. Hai API tra cứu lớp/giảng viên trả 200 khi gọi trực tiếp. UI quản lý lớp vẫn dùng lớp đã được giao, vì danh sách học kỳ và dropdown chỉ định giảng viên không phục vụ quyền chỉ định lớp của role LECTURER. GET trạng thái upload bài giảng được backend xác minh nhưng frontend tiếp tục dùng PUT idempotent để nhận tiến độ khi bắt đầu hoặc tiếp tục.

[Ma trận kiểm thử và danh sách file Phase 2](#báo-cáo-phase-2).

## Phase 3 · Social, Notifications & Rewards

| Chỉ số | Phase 2 | Phase 3 |
|---|---:|---:|
| Transport trên 163 operation ngoài hai prefix Admin | 152 (93,3%) | 155 (95,1%) |
| Call site UI hoặc tác vụ nền trên cùng mẫu số | 151 (92,6%) | 154 (94,5%) |
| UI cho operation mới của phase | 0/3 | 3/3: chi tiết thông báo, chuỗi bình luận, tìm thành viên trong bảng xếp hạng |
| Backend thật trong đợt Phase 3 | — | 23 operation đã gọi có xác thực. 22 PASS, 1 FAIL. Ngoài ra chạy các ca thiếu JWT riêng trong suite. |

| Operation chưa nối | Lý do |
|---|---|
| `POST /auth/native/login`, `POST /auth/native/refresh`, `POST /auth/native/logout` | Dành cho native. Web tiếp tục dùng contract web. |
| `GET /lecturer/course-classes`, `GET /lecturer/course-classes/lecturers` | UI giảng viên dùng lớp được giao. Tra cứu toàn học kỳ và chọn giảng viên chưa có luồng nghiệp vụ web được duyệt. |
| `POST /medias/presign`, `POST /medias/verify` | Luồng hiện tại dùng upload thường hoặc multipart bài giảng. |
| `POST /questions/{questionId}/ai-refine/stream` | Giao diện hiện dùng refine đồng bộ. |

`GET /lecturer/medias/lecture-uploads/{id}` có transport và đã được kiểm thử backend thật trong Phase 2. UI dùng kết quả từ PUT idempotent nên GET vẫn chưa có call site. [Kết quả Phase 3](#báo-cáo-phase-3).

## Lịch sử tháng 10/2026

Các số liệu, domain, trạng thái TODO/DONE và PASS dưới đây thuộc lần khảo sát cũ.


Cập nhật 2026-10-28. Bản Swagger online đã đồng bộ: [source/openapi.json](source/openapi.json). Đây là checklist tiến độ đang dùng; chi tiết contract ở [api-inventory.csv](analysis/api-inventory.csv), case thiết kế ở [test-case-matrix.csv](testing/test-case-matrix.csv).

**146 REST operations = 124 non-Admin được phép + 22 Admin bị cấm.** Phân loại dựa path và rà lại nhãn/prose Admin-only; không loại operation chỉ vì mô tả cho cả Lecturer/Admin. Tất cả endpoint bên dưới có prefix `/api/v1` trên REST base URL `https://snsqb.duckdns.org/api/v1`.

| Method | Được phép |
|---|---:|
| GET | 55 |
| POST | 45 |
| PUT | 11 |
| PATCH | 2 |
| DELETE | 11 |

## Đồng bộ Swagger 2026-10-28

- Tải từ `https://snsqb.duckdns.org/api/v1/docs/openapi.json`; kiểm JSON/OpenAPI 3.1, paths, operationId không trùng và mọi `$ref` nội bộ. Bản local giữ nguyên nội dung online, chỉ định dạng JSON.
- Thay `GET /sessions/my-enrolled-subjects` bằng `GET /sessions/my-enrolled-course-classes` (`getMyEnrolledCourseClasses`): trả lớp hiện tại/lịch sử, thông tin môn/học kỳ, `active_semester`, `can_propose`. Không còn gọi endpoint đã xóa.
- Breaking: `ProposeSessionRequest` bỏ `subject_id`, bắt buộc `course_class_id`; `UpdateSubmissionSessionRequest` dùng `course_class_id` tùy chọn. `title` và `questions` vẫn bắt buộc khi tạo.
- Response tạo thêm `course_class_id`, `semester_name`; summary/detail thêm lớp, học kỳ và `status` PENDING/REVIEWING/RESOLVED. Các field mới của response đều optional theo schema. Hai schema mới: `CourseClassOptionResponse`, `GlobalResponseListCourseClassOptionResponse`.
- JWT/security schemes không đổi. Quyền đề xuất gắn với lớp trong học kỳ hiện tại; UI chỉ cho gửi mới/chuyển lớp khi `can_propose=true`, server vẫn quyết định quyền. Alias `bearerAuth`/`BearerAuth` chưa nhất quán từ bản cũ vẫn tồn tại trên online, không tự sửa source.
- Ngoài ra chỉ đổi ví dụ số nguyên sang số thực, không đổi kiểu field. Tổng vẫn 146 operations / 124 non-Admin / 22 Admin loại trừ; không có tính năng mới độc lập để tự triển khai. Inventory được tái sinh theo snapshot mới; CSV thiết kế Phase 0 là lịch sử, không phải test hợp đồng mới.

## Trạng thái

- **Frontend:** TODO / DONE / N/A (kèm lý do nếu chỉ phục vụ test hoặc không cần UI riêng). DONE khi code đã nối luồng tới endpoint theo Swagger; việc xác minh backend thật được ghi riêng ở cột API test, mock không chứng minh backend hoạt động.
- **API test:** NOT_WRITTEN / NOT_RUN / PASS / FAIL / BLOCKED. PASS/FAIL dựa lần chạy thật gần nhất; kết quả Phase 1–2 ở [TEST_REPORT](TEST_REPORT.md). Một PASS không ngụ ý đã kiểm hết mọi trường hợp.
- Hiện **Frontend 73/124** đã nối trong code; 58/124 operations non-Admin đã gọi backend thật (46,8%): 54 response thành công đúng Swagger, 4 chỉ kiểm 401/403. Typecheck/build PASS; các E2E Phase 4 có mock đều PASS; **78 API case PASS, 0 FAIL, 26 SKIPPED**. Chi tiết theo method/path ở TEST_REPORT. Realtime SockJS handshake PASS, nhưng STOMP trình duyệt thật bị CORS của backend chặn từ Vite localhost. Không gọi Admin APIs.
- Không gọi `/admin/**`, `/auth/admin/**` hoặc API khác được chỉ định Admin-only. Cả AI chat/history/sessions dưới `/admin/ai/chat**` đều bị loại. Không dùng Admin để tạo tài khoản/fixtures.
- Các khác biệt PDF đã được giải quyết bằng Swagger; không giữ decision gate C01-C33. Giả định kỹ thuật ngắn ở [PLAN](PLAN.md).

## 01. Xác thực (Auth) — 4 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `POST /auth/refresh` | `refreshToken` | DONE | BLOCKED — đã viết, chờ kiểm thử đăng nhập backend thật |
| `POST /auth/logout` | `logout` | DONE | PASS — response thành công; /auth/login cũng kiểm 400 |
| `POST /auth/login` | `login` | DONE | PASS — response thành công; /auth/login cũng kiểm 400 |
| `POST /auth/change-password` | `changePassword` | DONE | NOT_WRITTEN — không đổi mật khẩu account đang dùng |

## 03. Hồ sơ người dùng (User Profile) — 4 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `GET /users/me` | `getMyProfile` | DONE | PASS — HTTP 200 JWT |
| `PUT /users/me` | `updateMyProfile` | DONE | NOT_WRITTEN — chỉ test UI mock, không sửa dữ liệu chung |
| `DELETE /users/me` | `deleteMyProfile` | TODO | NOT_WRITTEN |
| `GET /users/{userId}` | `getUserProfile` | DONE | PASS — HTTP 200 JWT |

## 04. Mạng xã hội - Bài viết (Posts) — 8 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `GET /posts/{id}` | `getPost` | DONE | PASS — HTTP 200 JWT |
| `PUT /posts/{id}` | `updatePost` | DONE | PASS — HTTP 200 JWT |
| `DELETE /posts/{id}` | `deletePost` | DONE | PASS — HTTP 200 JWT |
| `PUT /posts/{id}/lecturer-notes` | `updateLecturerNote` | TODO | NOT_WRITTEN |
| `POST /posts` | `createPost` | DONE | PASS — response thành công; /auth/login cũng kiểm 400 |
| `GET /video-posts` | `getVideoPosts` | DONE | PASS — HTTP 200 JWT |
| `GET /users/{userId}/posts` | `getUserPosts` | DONE | PASS — HTTP 200 JWT |
| `GET /posts/me` | `getMyPosts` | DONE | PASS — HTTP 200 JWT |

## 05. Tương tác - Bình luận (Comments) — 4 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `PUT /comments/{commentId}` | `updateComment` | DONE | PASS — HTTP 200 JWT |
| `DELETE /comments/{commentId}` | `deleteComment` | DONE | PASS — HTTP 200 JWT |
| `GET /comments` | `getComments` | DONE | PASS — HTTP 200 JWT |
| `POST /comments` | `createComment` | DONE | PASS — response thành công; /auth/login cũng kiểm 400 |

## 06. Tương tác - Cảm xúc (Reactions) — 1 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `POST /react` | `toggleReact` | DONE | PASS — response thành công; /auth/login cũng kiểm 400 |

## 07. Quan hệ - Kết bạn (Friendships) — 7 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `POST /friendships/request` | `sendFriendRequest` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT; peer nếu case cần |
| `POST /friendships/decline` | `declineFriendRequest` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT; peer nếu case cần |
| `POST /friendships/accept` | `acceptFriendRequest` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT; peer nếu case cần |
| `GET /friendships` | `getMyFriends` | DONE | PASS — HTTP 200 JWT |
| `GET /friendships/requests/sent` | `getSentFriendRequests` | DONE | PASS — HTTP 200 JWT |
| `GET /friendships/requests/received` | `getReceivedFriendRequests` | DONE | PASS — HTTP 200 JWT |
| `DELETE /friendships/{friendId}` | `unfriend` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT; peer nếu case cần |

## 08. Quan hệ - Theo dõi (Follows) — 5 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `POST /follows/{targetUserId}` | `followUser` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT; peer nếu case cần |
| `DELETE /follows/{targetUserId}` | `unfollowUser` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT; peer nếu case cần |
| `GET /users/{userId}/relationship-stats` | `getRelationshipStats` | DONE | PASS — HTTP 200 JWT |
| `GET /follows/following` | `getFollowing` | DONE | PASS — HTTP 200 JWT |
| `GET /follows/followers` | `getFollowers` | DONE | PASS — HTTP 200 JWT |

## 09. Quan hệ - Chặn (Blocks) — 3 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `POST /blocks/{targetUserId}` | `blockUser` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT; peer nếu case cần |
| `DELETE /blocks/{targetUserId}` | `unblockUser` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT; peer nếu case cần |
| `GET /blocks` | `getBlockedUsers` | DONE | PASS — HTTP 200 JWT |

## 10. Trò chuyện - Cuộc hội thoại (Conversations) — 14 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `PUT /conversations/{id}` | `updateGroupInfo` | TODO | NOT_WRITTEN |
| `PUT /conversations/{id}/members/{userId}/role` | `updateMemberRole` | TODO | NOT_WRITTEN |
| `POST /users/me/hidden-chat-pin` | `setHiddenChatPin` | TODO | NOT_WRITTEN |
| `GET /conversations/{id}/members` | `getGroupMembers` | TODO | NOT_WRITTEN |
| `POST /conversations/{id}/members` | `addGroupMembers` | TODO | NOT_WRITTEN |
| `POST /conversations/{id}/leave` | `leaveGroup` | TODO | NOT_WRITTEN |
| `POST /conversations/hidden/unlock` | `unlockHiddenChat` | TODO | NOT_WRITTEN |
| `POST /conversations/group` | `createGroupConversation` | TODO | NOT_WRITTEN |
| `POST /conversations/direct` | `createDirectConversation` | DONE | BLOCKED — cần peer để tạo hội thoại 1-1 |
| `PATCH /conversations/{id}/unhide` | `unhideConversation` | TODO | NOT_WRITTEN |
| `PATCH /conversations/{id}/hide` | `hideConversation` | TODO | NOT_WRITTEN |
| `GET /conversations` | `getConversations` | DONE | PASS — HTTP 200 JWT |
| `GET /conversations/hidden` | `getHiddenConversations` | TODO | PASS — HTTP 200 JWT |
| `DELETE /conversations/{id}/members/{userId}` | `removeGroupMember` | TODO | NOT_WRITTEN |

## 11. Trò chuyện - Tin nhắn (Messages) — 2 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `GET /conversations/{id}/messages` | `getMessages` | DONE | BLOCKED — account chưa có hội thoại để đọc |
| `DELETE /messages/{id}` | `deleteMessage` | DONE | BLOCKED — không có tin nhắn do test tạo |

## 12. Thông báo (Notifications) — 5 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `GET /settings/push` | `getPushSettings` | DONE | PASS — HTTP 200 JWT |
| `PUT /settings/push` | `updatePushSettings` | DONE | BLOCKED — không ghi đè cài đặt hiện có trong test thật |
| `POST /notifications/{id}/read` | `markAsRead` | DONE | BLOCKED — không có API tạo thông báo test |
| `POST /notifications/read-all` | `markAllAsRead` | DONE | BLOCKED — không đổi trạng thái thông báo có sẵn |
| `GET /notifications` | `getNotifications` | DONE | PASS — HTTP 200 JWT |

## 13. Dòng hoạt động (Activity Feed) — 2 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `GET /activity-feeds` | `getActivityFeeds` | DONE | PASS — HTTP 200 JWT |
| `GET /activity-feeds/new-count` | `getNewFeedCount` | TODO | PASS — HTTP 200 JWT |

## 15b. Danh mục Môn học (Subjects Catalog) — 1 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `GET /subjects` | `getAllSubjects` | DONE | PASS — HTTP 200 JWT |

## 16a. Quản lý Lớp học phần (Course Classes) — 7 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `GET /lecturer/course-classes` | `getCourseClasses` | TODO | PASS — HTTP 401; đường 200 cần LECTURER |
| `POST /lecturer/course-classes` | `createCourseClass` | TODO | NOT_WRITTEN |
| `GET /lecturer/course-classes/{courseClassId}/students` | `getClassStudents` | TODO | NOT_WRITTEN |
| `POST /lecturer/course-classes/{courseClassId}/students` | `assignStudents` | TODO | NOT_WRITTEN |
| `GET /lecturer/course-classes/{courseClassId}` | `getCourseClassDetail` | TODO | NOT_WRITTEN |
| `GET /lecturer/course-classes/my-classes` | `getMyCourseClasses` | DONE | PASS — HTTP 401; đường 200 cần LECTURER |
| `GET /lecturer/course-classes/lecturers` | `getLecturers` | TODO | PASS — HTTP 401; đường 200 cần LECTURER |

## 17. Phiên Đề xuất Câu hỏi (Sessions) — 6 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `GET /sessions/my-submissions/{sessionId}` | `getMySubmissionDetail` | DONE | PASS — HTTP 200 JWT |
| `PUT /sessions/my-submissions/{sessionId}` | `updateMySubmissionSession` | DONE | PASS — HTTP 200 JWT |
| `DELETE /sessions/my-submissions/{sessionId}` | `deleteMySubmissionSession` | DONE | PASS — HTTP 200 JWT |
| `POST /sessions/propose` | `proposeSession` | DONE | PASS — response thành công; /auth/login cũng kiểm 400 |
| `GET /sessions/my-submissions` | `getMySubmissions` | DONE | PASS — HTTP 200 JWT |
| `GET /sessions/my-enrolled-course-classes` | `getMyEnrolledCourseClasses` | DONE | PASS — HTTP 200 JWT |

## 18. Giảng viên Duyệt Câu hỏi (Question Review) — 6 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `PUT /questions/{questionId}` | `editQuestion` | DONE | PASS — HTTP 403 STUDENT; đường 200 cần LECTURER |
| `POST /sessions/{sessionId}/complete-review` | `completeSessionReview` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |
| `POST /sessions/reject` | `rejectQuestions` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |
| `POST /sessions/approve` | `approveQuestions` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |
| `GET /sessions/{sessionId}` | `getSessionDetailForReview` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |
| `GET /sessions/pending` | `getPendingSessions` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |

## 19. Luyện tập & Đánh giá Câu hỏi (Question Interaction) — 6 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `POST /questions/{questionId}/rate` | `rateQuestion` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |
| `POST /questions/{questionId}/answer` | `answerQuestion` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |
| `GET /users/{userId}/sessions` | `getUserProposedSessions` | TODO | PASS — HTTP 200 JWT |
| `GET /sessions/{sessionId}/questions` | `getSessionQuestions` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |
| `GET /questions/{questionId}/statistics` | `getQuestionStatistics` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |
| `GET /questions/{questionId}/ratings` | `getQuestionRatings` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |

## 20. Đề thi & Xuất Đề (Exams) — 5 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `POST /exams/generate` | `generateExam` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |
| `GET /lecturer/questions/export` | `exportQuestions` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |
| `GET /exams/{examId}` | `getExamDetail` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |
| `GET /exams/{examId}/export` | `exportExam` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |
| `GET /exams/my-exams` | `getMyExams` | DONE | BLOCKED — test đã viết, chờ kiểm thử JWT/fixture phù hợp |

## 21. Gamification & Minigames — 11 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `POST /questions/{questionId}/ratings/{ratingUserId}/review-error` | `reviewErrorGame5` | TODO | NOT_WRITTEN |
| `POST /games/prediction/submit` | `submitGame6` | TODO | NOT_WRITTEN |
| `POST /games/prediction/participants` | `predictGame1` | TODO | NOT_WRITTEN |
| `POST /games/prediction/bank-size` | `predictGame4` | TODO | NOT_WRITTEN |
| `POST /games/prediction/approved-questions` | `predictGame2` | TODO | NOT_WRITTEN |
| `GET /games/check-in` | `getCheckInStatus` | TODO | PASS — HTTP 200 JWT |
| `POST /games/check-in` | `checkInDaily` | TODO | NOT_WRITTEN |
| `GET /games/prediction/game-1/classes` | `getMyCourseClassesForGame1Prediction` | TODO | PASS — HTTP 200 JWT |
| `GET /games/prediction/active-session` | `getActiveGame6Session` | TODO | NOT_WRITTEN |
| `GET /games/my-predictions` | `getMyPredictions` | TODO | PASS — HTTP 200 JWT |
| `GET /games/leaderboard` | `getLeaderboard` | TODO | PASS — HTTP 200 JWT |

## 22. Huy hiệu & Danh hiệu (Badges) — 4 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `GET /badges` | `getAllBadges_1` | TODO | PASS — HTTP 200 JWT |
| `GET /badges/{badgeId}` | `getBadgeById` | TODO | PASS — HTTP 200 JWT |
| `GET /badges/users/{userId}` | `getUserBadges` | TODO | PASS — HTTP 200 JWT |
| `GET /badges/me` | `getMyBadges` | TODO | PASS — HTTP 200 JWT |

## 23. Cửa hàng & Vật phẩm Trang trí (Cosmetics) — 5 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `PUT /cosmetics/unequip` | `unequipCosmetic` | TODO | NOT_WRITTEN |
| `PUT /cosmetics/equip` | `equipCosmetic` | TODO | NOT_WRITTEN |
| `POST /cosmetics/{id}/buy` | `buyCosmetic` | TODO | NOT_WRITTEN |
| `GET /cosmetics/shop` | `getShop` | TODO | PASS — HTTP 200 JWT |
| `GET /cosmetics/my-inventory` | `getMyInventory` | TODO | PASS — HTTP 200 JWT |

## 24. Tích hợp Trí tuệ Nhân tạo (AI Integration) — 2 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `POST /questions/{questionId}/ai-refine` | `refineQuestion` | TODO | NOT_WRITTEN |
| `POST /questions/{questionId}/ai-apply` | `applyAiRefinement` | TODO | NOT_WRITTEN |

## 25. Tìm kiếm Toàn văn (Search) — 3 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `GET /search` | `search` | DONE | PASS — HTTP 200 JWT |
| `GET /search/saved` | `getSavedAndTrendingSearches` | DONE | PASS — HTTP 200 JWT |
| `DELETE /search/saved/{id}` | `deleteSavedSearch` | DONE | PASS — xóa search record do test tạo |

## 26. Báo cáo & Khiếu nại (Reports) — 1 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `POST /report` | `createReport` | DONE | NOT_WRITTEN — report không có API dọn dữ liệu |

## 27. Tải lên Media (Cloudflare R2) — 3 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `POST /medias/verify` | `verifyMedias` | TODO | PASS — response thành công; /auth/login cũng kiểm 400 |
| `POST /medias/upload` | `uploadMedia` | DONE | PASS — response thành công; /auth/login cũng kiểm 400 |
| `POST /medias/presign` | `getPresignedUrls` | TODO | PASS — response thành công; /auth/login cũng kiểm 400 |

## 28. Quản lý Thiết bị (Devices) — 5 APIs

| Method + path | operationId | Frontend | API test |
|---|---|---|---|
| `POST /devices/{deviceId}/logout` | `revokeDevice` | TODO | NOT_WRITTEN |
| `POST /devices/fid` | `syncFid` | TODO | NOT_WRITTEN |
| `POST /devices/fid/unregister` | `unregisterFid` | TODO | NOT_WRITTEN |
| `GET /devices` | `getMyDevices` | TODO | PASS — HTTP 200 JWT |
| `DELETE /devices/{deviceId}` | `deleteDevice` | TODO | NOT_WRITTEN |

## Lưu ý khi tích hợp

- Hai operation public theo `security: []`: `login`, `refreshToken`. Các operation khác giữ xác thực Bearer, kể cả scheme viết `bearerAuth` (giả định alias, không sửa spec).
- `getSessionDetailForReview` và `getMessages` là GET có side effect được mô tả; tránh prefetch/refetch tự động.
- Mutation và xóa tài khoản/đổi password/revoke device/review/Coins chỉ dùng fixture test riêng; không tự retry toggle hoặc giao dịch khi kết quả chưa rõ.
- Kiểu dữ liệu, required, constraints, role và response lấy trực tiếp từ operation/schema trong Swagger khi viết code; không cần sao chép toàn bộ schemas vào checklist.

## Báo cáo Phase 1

Frontend chuyển danh sách phiếu chờ duyệt, chi tiết câu hỏi và quyết định sang `GET /games/error-reports`, `GET /games/error-reports/{questionId}` và `POST /games/error-reports/{questionId}/review`. Quyết định dùng `report_key` từ chi tiết và có ghi chú tùy chọn. Khi quyết định thành công hoặc lỗi, UI đọc lại dữ liệu để hiển thị kết quả mới nhất. Trạng thái đã xử lý hoặc mất quyền không còn cung cấp hành động cho phiếu tương ứng. Luồng luyện tập đọc `can_report`, `report_description` và `confirmed_error`; ngân hàng và tìm kiếm hiển thị trạng thái thu hồi khi backend trả về. Game 1 kiểm giới hạn tại input, khi submit và trước request.

Inventory được tái sinh từ snapshot v2. Bộ tạo DTO sinh toàn bộ 17 schema thay đổi, 16 schema mới và các schema phụ thuộc cần thiết. Các DTO bổ sung theo v2 chưa có giao diện tương ứng ở Phase 1 vẫn có thể dùng khi nối các luồng ở phase sau. Production proxy và cấu hình API host được giữ nguyên.

| Kiểm tra | Kết quả |
|---|---|
| Kiểm tra tĩnh | Lint, typecheck, production build, kiểm tra inventory và DTO sinh tự động. |
| Playwright tập trung | 12/12 đạt trên Chromium desktop và viewport Pixel 7 với API mock. |
| Toàn bộ `npm test` | 151 đạt, 114 lỗi, 82 bỏ qua. 76 lỗi desktop do Chromium chưa được cài lúc bắt đầu. Chạy lại nhóm 76 sau khi cài được 69 đạt và 7 lỗi. Ba lỗi ngoài luồng Phase 1 đã tái hiện trên commit c08f306, gồm thông báo, profile và chỉnh sửa bình luận. Các lỗi khác của suite chưa được đối chứng đầy đủ. |
| Playwright backend thật | Ca đọc danh sách và chi tiết phiếu giảng viên đạt. Bộ đọc hồi quy với phiên giảng viên đạt 58/59 trước khi cập nhật kỳ vọng của kho hội thoại ẩn. Phản hồi 403 khi kho chưa mở khóa khớp Swagger. Lần chạy lại sau chỉnh sửa bị hệ thống duyệt tự động chặn ở bước nhập secret vì workspace hết credits. |
| Kiểm thử thật còn thiếu | Chưa có fixture báo lỗi riêng để thử quyết định, ghi dự đoán hoặc xác minh cạnh tranh thật. Cần backend xác nhận lý do login 403 trên hieudv.id.vn, phạm vi quyền duyệt giữa các lớp và mã lỗi khi phiếu vừa được giảng viên khác xử lý. |

| Nhóm | File thay đổi |
|---|---|
| Contract và inventory | `docs/source/openapi_v2.json`, `docs/analysis/generate-api-audit.py`, `docs/analysis/generate-v2-types.py`, `docs/analysis/api-inventory.csv`, `frontend/src/lib/contracts/v2.ts`, `frontend/src/lib/api.ts` |
| Học thuật | `frontend/src/features/academic/{api.ts,types.ts,BankPage.tsx,ErrorReportReview.tsx,PracticePage.tsx,QuestionActions.tsx,QuestionInsights.tsx,ReviewPages.tsx}`, `frontend/src/features/search/AcademicSearchResult.tsx` |
| Rewards, bảng tin và thông báo | `frontend/src/features/rewards/RewardsPages.tsx`, `frontend/src/features/feed/FeedPage.tsx`, `frontend/src/features/social/types.ts`, `frontend/src/features/notifications/{api.ts,SettingsPage.tsx}` |
| Kiểm thử | `frontend/tests/e2e/{confirmed-features,error-reports,improvements}.spec.ts`, `frontend/tests/api/{error-reports,read-only}.spec.ts` |
| Báo cáo | `docs/API_CHECKLIST.md` |

## Báo cáo Phase 2

- Trang duyệt của giảng viên có bộ đếm toàn phạm vi, lọc trạng thái và lớp được giao, tìm theo nội dung và phân trang theo `has_more`. Tab **Báo lỗi của tôi** tại Hoạt động & Thành tích dùng `reviewed`. Người gửi chỉ thấy phiếu đã được xử lý hay đang chờ xử lý.
- Đối sánh hiển thị hai trạng thái thu hồi và yêu cầu xem xét. Modal giải quyết xung đột dùng đúng thao tác trong `bank_action`, giới hạn lý do 500 ký tự và dùng ID câu đối sánh làm `matchId`. Sau xử lý, dữ liệu đối sánh và dữ liệu học thuật liên quan được tải lại. UI không gửi yêu cầu duyệt hay từ chối câu đề xuất trong cùng thao tác.
- Phiên duyệt và chi tiết đề xuất hiển thị lý do `ERROR_REPORT_CONFIRMED`. Phiên duyệt có thao tác tải lại chủ động để đọc quyết định từ giảng viên khác. GET mở phiên có side effect nên không tự gọi lại khi xử lý đối sánh. Ngân hàng dừng hiển thị bản cũ nếu câu biến mất khỏi kết quả mới. Trang kết quả luyện tập đánh dấu câu đã thu hồi.
- Nút ghi chú chuyên môn chỉ xuất hiện trên bài thông báo duyệt câu hỏi khi backend trả `can_edit_lecturer_note: true` cho giảng viên. Trước đó điều kiện chỉ kiểm role và hiển thị cả trên bài thường.
- Tài khoản và host dùng ở runtime. Production host, proxy và chính sách Admin/Native giữ nguyên.

### Backend thật · snsqb.duckdns.org

| Chức năng | Kết quả | Phạm vi |
|---|---|---|
| Xác thực, role và đăng xuất | PASS | 5/5 đăng nhập, đọc role LECTURER, đăng xuất. |
| Lớp học phần, roster | PASS / BLOCKED | 5/5 đọc danh sách lớp được giao, danh sách học kỳ và danh sách giảng viên. Hai tài khoản có lớp để đọc chi tiết và roster. Bốn phép đọc roster ngoài lớp được giao trả 403/1009 đúng quyền. Tạo lớp và thêm sinh viên chưa có fixture dọn được. |
| Chủ đề môn học | PASS / BLOCKED | Hai tài khoản có lớp đọc được chủ đề. Ba lần đọc môn chưa được giao trả 403. Tạo/sửa chủ đề thật thiếu môn test riêng. |
| Duyệt, chỉnh sửa, từ chối câu hỏi | PASS / BLOCKED | 5/5 đọc được danh sách phiên có thể duyệt. Mở phiên PENDING có thể chuyển trạng thái. Chưa có phiên fixture riêng cho mở, chỉnh sửa, duyệt, từ chối và chốt. |
| Dò trùng, xử lý xung đột | BLOCKED | Chưa có phiên đề xuất và câu đối sánh do đợt test tự tạo. Cả hai thao tác được kiểm bằng mock. |
| Ngân hàng câu hỏi | PASS | Hai tài khoản đọc được tổng quan và xuất tài liệu ôn tập theo môn phụ trách. Ba tài khoản không được phân công bị từ chối khi đọc môn đối chứng. |
| Tạo, xem và xuất đề thi | PASS / BLOCKED | 5/5 đọc danh sách. Hai tài khoản có đề riêng đọc được chi tiết và nhận phản hồi export 200. Một lần export timeout ở lần thử đầu, chạy lại thành công. Tạo đề thật chưa có ngân hàng fixture và API dọn đề. |
| Đăng bài giảng | PASS / BLOCKED | Khởi tạo UUID upload riêng trả 200, chủ phiên đọc trạng thái 200, tài khoản khác đọc trả 403/1009, chủ phiên hủy trả 204. PUT binary, complete và đăng bài được kiểm bằng mock. Đợt backend này dừng tại vòng đời phiên upload. |
| Báo lỗi câu hỏi | PASS / BLOCKED | 5/5 đọc counts, danh sách và lịch sử của mình; 2/5 có phiếu chờ để lọc theo lớp/từ khóa và đọc chi tiết. Quyết định và cạnh tranh thật cần phiếu fixture riêng. |
| Ghi chú giảng viên và AI | BLOCKED | Chưa có bài hoặc câu hỏi fixture phù hợp để ghi chú, tinh chỉnh hoặc áp dụng. |

### Kiểm thử giao diện và hồi quy

Các ca Playwright dùng API mock được chạy trong Chromium với cấu hình desktop và Pixel 7. Modal xử lý xung đột được kiểm ở light mode và dark mode. Bộ test ở từng luồng vẫn kiểm payload, quyền, tải lại và dữ liệu hiển thị. Các test đăng xuất đi qua đúng menu của từng viewport; test trạng thái lọc theo nội dung cần xác nhận để tránh đọc nhầm splash trong lúc chuyển trang.

| Kiểm tra | Kết quả |
|---|---|
| Build, lint, typecheck, inventory và DTO | PASS. |
| Mock nghiệm thu chức năng giảng viên | 36/36 PASS trên desktop và mobile. Bao gồm quyền roster, tạo lớp và ghi danh, topic có version, duyệt và biên tập câu hỏi, xử lý xung đột, xem và xuất đề, upload bài giảng và quyền ghi chú. |
| Mock kiểm tập trung và sửa locator | 28/28 PASS. Các xác nhận nghiệp vụ về đăng xuất, session hết hạn và lớp được phép đề xuất giữ nguyên. |
| Toàn suite với Chromium | 237 PASS, 38 FAIL, 83 SKIP trong lần chạy đầy đủ trước vòng sửa cuối. 23 ca trong nhóm PASS là GET backend thật thiếu JWT. Các skip là điều kiện có sẵn của suite, gồm thiếu secret runtime trong lệnh toàn suite hoặc thiếu origin STOMP. |
| Đối chứng c08f306 | 44 ca được chọn từ lỗi Phase 1. 37 FAIL, 7 PASS. 34 trong 38 lỗi của lần chạy toàn suite Phase 2 tái hiện theo cùng test và viewport trên c08f306. Thư mục baseline dùng chung node_modules và Vite báo thiếu quyền đọc một số font, nên kết quả đối chứng layout cần đọc cùng log lần chạy chính. |
| Chạy lại các ca cần đối chứng | Practice catalog và ghi chú giảng viên đạt trên cả hai viewport. Cosmetic desktop còn timeout ở đường dẫn menu và đã có cùng lỗi trong lần chạy lại Phase 1. Chat nhóm còn lỗi nhãn vai trò, tái hiện trên c08f306. |

### File thay đổi

| Nhóm | File |
|---|---|
| API và component chung | `frontend/src/lib/api.ts`, `frontend/src/components/SearchForm.tsx` |
| Học thuật | `frontend/src/features/academic/{api.ts,BankPage.tsx,components.tsx,ErrorReportReview.tsx,PracticePage.tsx,QuestionActions.tsx,ReviewPages.tsx,SubmissionPages.tsx}` |
| Lịch sử cá nhân và quyền ghi chú | `frontend/src/features/rewards/RewardsPages.tsx`, `frontend/src/features/posts/PostCard.tsx`, `frontend/src/features/social/types.ts` |
| Playwright | `frontend/tests/e2e/{academic-phase2.spec.ts,academic.spec.ts,auth.spec.ts,error-reports.spec.ts,fixtures.ts,publishing.spec.ts}` |
| Báo cáo | `docs/API_CHECKLIST.md` |

## Báo cáo Phase 3

- Danh sách thông báo nhận đủ kiểu và metadata v2. Thông báo có đích rõ ràng mở trực tiếp bài viết, chuỗi bình luận, hồ sơ, huy hiệu, bảng xếp hạng hoặc phiếu báo lỗi của giảng viên. Màn chi tiết gọi `GET /notifications/{id}`. Khi endpoint trả 404 cho ID còn có trong danh sách, dùng bản tóm tắt và đích đã biết từ danh sách. Đích mất hoặc bị chặn có phản hồi và đường quay lại. Luồng đánh dấu từng mục và tất cả cập nhật lại danh sách và số chưa đọc.
- URL bình luận mở ngữ cảnh do server trả về, ghép theo `parent_comment_id` và đặt focus vào bình luận đích. Cây ưu tiên phản hồi đã có, dùng `has_more_replies` để gọi thêm và bỏ ID trùng. Cây và ngữ cảnh được tải lại khi gửi, sửa hoặc xóa.
- Cài đặt push có bốn công tắc xã hội, tách DTO đọc/ghi và giữ `social_trial` ngoài payload cập nhật. Phần thiết bị trình duyệt hiển thị khi quyền thông báo bị chặn.
- Bảng tin nhận `AuthorDto.role` và sự kiện vinh danh. Tác giả SYSTEM có danh tính hiển thị và avatar thay vì liên kết hồ sơ giả. Quyền sửa và xóa vẫn theo danh tính chủ tài nguyên, quyền ghi chú vẫn theo cờ do backend trả.
- Xếp hạng tìm trong phạm vi môn hoặc học kỳ, dùng cursor chuỗi cho tìm kiếm. Định vị giữ phạm vi trong URL, gửi `anchor_user_id` cho trang đầu và dùng cursor số `before`/`after` ở các trang kế tiếp.

### Backend thật · snsqb.duckdns.org

| Chức năng | Kết quả | Phạm vi |
|---|---|---|
| Đăng nhập, hồ sơ, đăng xuất | PASS | 5/5 tài khoản giảng viên. |
| Bảng tin, danh sách thông báo và GET push | PASS | 5/5 đọc được. |
| Thông báo khi bình luận, trả lời hoặc kết bạn | PASS | Kiểm trên hai cặp giảng viên test. Thông báo phản ánh tương tác của fixture. Đánh dấu hai thông báo bình luận do test tạo trả HTTP 200. |
| GET chi tiết thông báo | FAIL | ID có trong danh sách vẫn trả 404/1012, gồm thông báo phát sinh từ bình luận, phản hồi, gửi và chấp nhận kết bạn. Chưa có mẫu tổng kết/kiểm duyệt để xác nhận phạm vi được endpoint hỗ trợ. Cần backend xác nhận kiểu nào được lấy chi tiết. |
| Bài viết, bình luận, ngữ cảnh | PASS | Tạo bài riêng, hai tài khoản bình luận và trả lời. GET context trả được chuỗi phẳng hai cấp. Xóa hai bình luận rồi xóa bài của fixture đều 200. |
| Kết bạn và theo dõi | PASS | Hai tài khoản chưa có quan hệ gửi/chấp nhận lời mời. Đã hủy kết bạn và bỏ theo dõi chỉ với quan hệ do test tạo. Đọc lại xác nhận hai chiều trở về trạng thái trước khi chạy. |
| Xếp hạng | PASS | 5/5 đọc bảng học kỳ, tìm từ khóa và gọi định vị bằng ID lấy từ hạng thật. Cursor chuỗi xen ký tự đặc biệt và phân trang hai hướng kiểm bằng mock. |
| Cảm xúc và cosmetics | PASS / BLOCKED | Thả rồi gỡ LIKE trên bài riêng tư test trả số đếm 1 rồi 0, sau đó đã xóa bài. Đọc shop và kho đạt. Mua và trang bị thật cần kho và số dư fixture. |
| PUT push, đánh dấu tất cả, FCM thật | BLOCKED | Các thao tác cập nhật sẽ tác động cài đặt hoặc thông báo có sẵn. Đăng ký push còn cần môi trường Firebase Web và trình duyệt test riêng. |

Thông báo do hành vi fixture tạo ra có thể còn trong lịch sử vì Swagger không có endpoint xóa thông báo theo ID. Backend thật chỉ dùng năm tài khoản giảng viên đã cấp qua runtime secret và host đã xác minh.

### Mock, build và hồi quy

| Kiểm tra | Kết quả |
|---|---|
| Lint, typecheck, build, inventory và DTO | PASS. Inventory khớp 191 operation và bộ tạo DTO khớp 47 type. |
| Baseline `9a4b569` | 18 ca social/rewards chọn theo lỗi cũ có 2 PASS, 16 FAIL. Sáu ca điều hướng tái hiện FAIL. Hai ca kết bạn được đối chứng lại với origin của browser context thứ hai trỏ đúng baseline và vẫn FAIL ở locator cũ. Baseline và Phase 3 dùng cùng Chromium, cấu hình viewport và font từ cùng node_modules. Vite baseline có cache riêng và quyền đọc đúng thư mục font. |
| Vòng đầy đủ trước khi sửa hết locator | 273 PASS, 14 FAIL, 83 SKIP. Các ca skip dùng điều kiện có sẵn của bộ test backend hoặc STOMP. |
| Sửa hồi quy | Giữ kiểm tra payload và kết quả nghiệp vụ. Ca chat nhóm đọc nhãn vai trò từ phần tử đang render. Ca cosmetics vào shop qua đúng menu theo viewport. Các ca social đọc thẻ người dùng, tab quan hệ và composer theo ngữ nghĩa mới. Ca kết bạn dùng cùng origin cho hai context và xác nhận trở lại hồ sơ đích sau đăng nhập. |
| Vòng đầy đủ cuối | 282 PASS, 7 FAIL, 83 SKIP. 12/12 ca mới đạt trên Chromium desktop và Pixel 7. Sáu lỗi điều hướng tái hiện trên baseline. Ca kết bạn desktop chạy trước chỉnh sửa cuối của test re-login và đã đạt khi kiểm tra lặp lại bằng test mới. |
| Kiểm tra lặp lại sau sửa cuối | 8/8 PASS cho kết bạn hai tài khoản và đánh dấu đã đọc. Chạy hai lần trên mỗi viewport. |

### Cần xác minh trong Phase 4

- Backend xác nhận phạm vi của API chi tiết thông báo và mã lỗi nếu ID vẫn còn trong danh sách. Các thông báo tổng kết, trừ điểm và kiểm duyệt chưa có fixture backend để đọc chi tiết.
- Kiểm thử đăng ký FCM, thay đổi push, đánh dấu tất cả đã đọc và giao dịch cosmetics cần thiết bị hoặc tài khoản fixture có cấu hình và dữ liệu riêng. Suite mock đã kiểm các hành vi ghi của UI.
- Sáu ca điều hướng dưới hai viewport tái hiện trên `9a4b569`. Test cũ tìm sidebar `nav-item` và các liên kết tìm kiếm, tin nhắn, thông báo trong header. App hiện dùng desktop rail và mobile dock. Cần thống nhất thứ tự và vị trí điều hướng dự kiến trước khi đổi kỳ vọng hoặc bố cục.
- Khi notification chỉ có ID câu hỏi và thiếu URL, chi tiết giữ nội dung tóm tắt. Luồng giảng viên có thể mở phiếu theo ID cho `QUESTION_ERROR_REPORTED`. Các thông báo câu hỏi khác cần URL hợp lệ từ server để đi thẳng đến trang đã có.

### File thay đổi

| Nhóm | File |
|---|---|
| App, route và contract | `frontend/src/app/App.tsx`, `frontend/src/lib/{api.ts,notificationTarget.ts,contracts/v2.ts}`, `docs/analysis/generate-v2-types.py`, `docs/API_CHECKLIST.md` |
| Thông báo, bình luận và giảng viên | `frontend/src/features/notifications/{api.ts,NotificationsPage.tsx,SettingsPage.tsx,WebPushSettings.tsx}`, `frontend/src/features/posts/{api.ts,Comments.tsx,Pages.tsx,PostCard.tsx}`, `frontend/src/features/academic/ReviewPages.tsx` |
| Bảng tin, xếp hạng và định dạng | `frontend/src/features/feed/FeedPage.tsx`, `frontend/src/features/rewards/RewardsPages.tsx`, `frontend/src/features/social/types.ts`, `frontend/src/{rewards.css,styles/feed.css}` |
| Playwright | `frontend/tests/e2e/{social-phase3,auth,confirmed-features,extended-features,improvements,phase4,profile,social}.spec.ts` |

## Báo cáo Phase 4 · Nghiệm thu toàn hệ thống

| Hạng mục | Kết quả |
|---|---|
| Khoảng trống đầu phase | 8 operation thiếu transport và 1 operation thiếu call site. Web đã bổ sung presign, verify và GET trạng thái multipart. Sáu operation giữ ngoài phạm vi tích hợp của đợt này. |
| Auth và học thuật | Refresh qua cookie WEB cùng origin. Đề xuất áp dụng tối thiểu ba câu và confidence 0–4. Cập nhật metadata phiên cũ chỉ gửi `questions` khi có sửa câu. |
| Social và điều hướng | DTO từ chối lời mời trả `null`. Test kiểm quan hệ sau thay đổi. Sáu ca điều hướng kiểm rail/dock trên bố cục hiện tại. |
| Backend thật | 94/163 operation có bằng chứng đường thành công trong Phase 4. Chi tiết thông báo 404/1012 vẫn là FAIL. Bảng nghiệm thu ghi riêng mock, API thật, 401/403, STOMP và fixture chưa đủ điều kiện. |
| Toàn suite | 303 PASS, 0 FAIL, 83 SKIP. Gồm 280 ca UI mock trên hai viewport và 23 ca 401 backend. Nhóm hồi quy chạy lặp 40/40 PASS. Các ca có secret hoặc fixture được chạy riêng theo điều kiện. |

[Ma trận Student/Lecturer, SKIP và file thay đổi](FINAL_ACCEPTANCE_REPORT.md) · [Lỗi và contract cần backend xác nhận](BACKEND_ISSUES.md).

## Phase A · P0 và điều kiện nghiệm thu

Chỉ thực hiện Web STUDENT/LECTURER. Giữ guard Admin, không nối Admin/Native và không deploy. Nguồn scope là [kế hoạch đã duyệt](REMAINING_IMPLEMENTATION_PLAN.md) và [ma trận yêu cầu](REQUIREMENT_TRACEABILITY_MATRIX.md).

| Hạng mục | Kết quả |
|---|---|
| A1 · Owner-only | **COMPLETE phần frontend**. Bỏ query `public-submissions`, component gọi legacy và entry allowlist. Hồ sơ chính chủ qua `/me` → `/submissions` và caller hiện có `GET /sessions/my-submissions`. Tab khi xem người khác hiển thị rõ chưa khả dụng và giữ tách nội dung riêng kể cả khi cache chính chủ đã có. **BACKEND_BLOCKED** cho hiển thị đóng góp công khai vì snapshot chưa có contract phù hợp. |
| A2 · CORS và Web auth | **COMPLETE phần local**. Origin cổng 5173 qua backend nhận validation 400 cho POST login rỗng; 5184 nhận 403 `Invalid CORS request`. Vite đặt 5173 strict và UI phân biệt phản hồi này với 403 tài khoản/quyền. Gọi REST trực tiếp sang backend làm Chromium chặn cookie Strict; frontend nay luôn gọi REST qua proxy cùng origin. Giữ Secure, HttpOnly, SameSite=Strict, cookie path và lọc header/cookie; không đổi host backend. Tải lại trang giữ hành vi yêu cầu đăng nhập lại vì token trong bộ nhớ. |
| A2 · Thông báo | **COMPLETE phần UI fallback**. HTTP 404 có bản tóm tắt cùng ID thì hiện bản tóm tắt và đích được hỗ trợ; 403 ẩn cả dữ liệu cache; phản hồi bị gỡ rõ ràng như 410, trạng thái thu hồi và 404 chưa rõ được xử lý riêng. **FAIL** cho các type detail thật trả 404/1012. Chờ backend công bố type hỗ trợ và cấp fixture recap/penalty/moderation. |
| A2 · Staging | **BLOCKED**. Chưa có URL/staging account hoặc origin CDN staging được xác nhận. Không suy từ cookie trên localhost rằng cookie/CDN trên staging đã nghiệm thu. |
| A3 · Fixture | **COMPLETE rà soát điều kiện**. Đối chiếu vai trò và dữ liệu chỉ đọc trên tài khoản test. Các thao tác ghi dưới đây chỉ mở khi có fixture định danh và quyền dọn/reset. Không gọi GET mở phiên duyệt hoặc đọc lịch sử hội thoại có sẵn vì có side effect. |

### Bằng chứng kiểm thử

| Hạng mục | Kết quả |
|---|---|
| Build, lint, typecheck | PASS trên Node 24. |
| Playwright regression | **309 PASS, 0 FAIL, 83 SKIP**. Gồm 286 ca UI mock và 23 ca kiểm 401 thiếu JWT. Các ca backend có credentials và STOMP dùng lượt chạy riêng. Inventory 191 operation và DTO 56 type đều PASS. Nhóm hồi quy chạy lặp **20/20 PASS**. Ca xếp hạng từng timeout nay đợi URL đổi môn rồi gửi qua nút Tìm kiếm; giữ nguyên kiểm tra cursor và định vị. |
| Frontend dùng API mock | Kiểm chính chủ và cả hai chiều Student/Lecturer, cache riêng không lộ, lý do CORS, 403 notification không dùng fallback, 404 còn trong danh sách và đích trả 410. 410 là nhánh mock và không phải lời khẳng định backend thật có trả mã đó. |
| Backend thật · qua Vite và REST | PASS trên Vite 5173 với một Student desktop và một Lecturer mobile. Hai chiều xem chéo đều hiển thị chưa khả dụng, gửi 0 request legacy và 0 request chính chủ khi xem người khác. Cả hai tải phiên chính chủ 200/1000. Sau một 401 có kiểm soát trong Chromium, refresh thật 200/1000 một lần mỗi phiên, body rỗng, cookie Secure/HttpOnly/Strict. Student reload quay về login; cả hai logout 200, cookie bị xóa. Ca REST login/refresh/logout Student và ca STOMP CONNECT/SUBSCRIBE riêng cũng PASS. Ca STOMP không mở hội thoại hay gửi tin. |
| Vercel proxy | PASS kiểm handler cục bộ về phạm vi header và cookie bằng response mô phỏng. Staging chưa được cấu hình. |
| Backend thật · chi tiết thông báo | Student COMMENT_REPLY và Lecturer QUESTION_ERROR_REPORTED có ID từ danh sách 200/1000, detail đều **FAIL 404/1012**. Browser fallback cùng ID hiện bản tóm tắt cho cả hai **PASS ở UI**. Thiếu fixture thuộc nhóm detail được mô tả để kiểm 200; staging **BLOCKED**. |

### Fixture cần cho Phase B và các phase sau

Một tài khoản Student và một Lecturer hiện có dùng được để đối chứng hai role. Lượt đọc Phase A thấy Student có lớp hiện tại và phiên chính chủ; Lecturer có lớp được giao, phiếu và đề của mình; cả hai có danh mục luyện tập và danh sách hội thoại. Hàng duyệt Lecturer được đọc nhưng trống trong thời điểm kiểm. Phiên Game 6 trả mã 9994. Đây là dữ liệu kiểm quyền hoặc trạng thái, chưa phải fixture có thể ghi. Ca ghi chỉ sử dụng fixture riêng, với baseline và đường dọn hoặc quyền reset được xác nhận. Phase A không tạo hay chỉnh sửa dữ liệu nghiệp vụ.

| Nhóm | Có thể kiểm an toàn | Cần cung cấp trước khi chạy mutation |
|---|---|---|
| Lớp, sinh viên, chủ đề | Lớp ghi danh, lớp được giao, giữ guard theo role. | Hai Lecturer và hai Student cùng/chéo lớp test, hai kỳ, lớp và chủ đề có thể reset. Cần quy trình backend dọn lớp/tách sinh viên và tình huống topic version conflict. |
| Phiên/luyện tập/duyệt/trùng lặp | Đọc phiên của mình, catalog và hàng đợi review. Có thể chuẩn bị phiên riêng còn PENDING và dọn bằng endpoint chính chủ đã kiểm trước đó. | Bộ đề test đã duyệt, câu chưa trả lời/rate, phiên review đồng sở hữu phù hợp, hai câu trùng và cơ chế dọn khi phiên sang REVIEWING/RESOLVED. Không dùng phiên có sẵn để gọi GET mở duyệt. |
| Báo lỗi | Đọc danh sách/count/lịch sử theo quyền. | Phiếu trên câu fixture thuộc lớp test, ít nhất hai Lecturer đủ quyền và cách tái tạo/reset phiếu để kiểm xử lý và cạnh tranh. |
| Đề thi | Đọc danh sách của Lecturer; đề và export fixture cần sở hữu hợp lệ. | Môn/lớp với đủ câu được duyệt, phân bổ độ khó hữu ích và vòng đời dọn đề của backend sau sinh. |
| Chat/realtime | Đọc danh sách, hợp đồng STOMP và kiểm bằng mock hoặc kết nối không gửi. | Hai tài khoản cùng role và hội thoại riêng có baseline unread; quyền dọn tin của đợt test, fixture group/PIN nếu chốt rubric. Giữ tránh GET messages của người đang sử dụng. |
| Game 1–6 và điểm | Đọc điều kiện tham gia, phiên, bảng xếp hạng, trạng thái điểm danh. | Kỳ/phiên mở test, trạng thái trước/sau, dữ liệu xác nhận scoring và reset ví. Game 3 cần contract eligibility, đúng 10 câu và kết toán theo rubric. Phiếu/điểm Game 5 cần kỳ fixture. |
| AI, push, cosmetics | Đọc cài đặt push, shop và kho; modal mock kiểm refine/apply và nhận kết quả. | Câu/phiên AI riêng có edit log và reset, hộp thư Firebase staging có sự kiện riêng, ví/kho có số dư và rollback. Không thay đổi FID/cài đặt hay trang bị trên tài khoản dùng chung. |

### File và công việc kế tiếp

| Nhóm | File |
|---|---|
| Hồ sơ và API | `frontend/src/features/people/UserPage.tsx`, xóa `UserContributions.tsx`, `frontend/src/lib/api.ts` |
| Thông báo | `frontend/src/features/notifications/NotificationsPage.tsx` |
| Cấu hình Web | `frontend/{vite.config.ts,playwright.config.ts,.env.example,README.md}` |
| Playwright | `frontend/tests/e2e/{auth,publishing,social-phase3}.spec.ts` |
| Báo cáo | `docs/{API_CHECKLIST,FULL_API_AUDIT,FUNCTIONAL_GAP_REPORT,REQUIREMENT_TRACEABILITY_MATRIX}.md` |

Phase B1 giữ trọng tâm validation nội dung và media, hành vi chặn, báo cáo và các khác biệt PDF/Swagger cần chốt. Các mục chat, lọc lớp/phiên và tạo đề giữ thứ tự trong [kế hoạch](REMAINING_IMPLEMENTATION_PLAN.md#phase-b--p1--nghiệp-vụ-cộng-đồng-và-học-thuật-cốt-lõi).

## Phase B1 · Bài viết, bình luận, media và tương tác

Phạm vi STUDENT/LECTURER Web theo Phase A. Đối chiếu yêu cầu PDF tr.23–28, 56–62, 132–158 và 179 với OpenAPI v2. Không đổi allowlist hay số operation Web.

| Luồng | Phần đã hoàn thiện | Phần cần xác nhận hoặc kiểm thêm |
|---|---|---|
| Tạo/sửa/xóa bài, bình luận và reply | Đếm từ theo cụm tách bằng khoảng trắng. Cho phép 500 từ, chặn 501. Kiểm cả create/edit, giữ nội dung và tệp đã tải khi backend từ chối. Dữ liệu cũ quá 500 từ vẫn đổi được thuộc tính khác khi giữ nguyên nội dung. Feed thu gọn bài dài và có Xem thêm một chiều. Trang chi tiết hiển thị đầy đủ. Tác giả có nút sửa/xóa. Quyền ghi chú giảng viên dựa trên trường backend trả về. | **NEED_CONFIRMATION** PUBLIC-only ở PDF tr.23 so với ba visibility Swagger, ảnh bình luận ở tr.26 và quyền tác giả sửa ở tr.25 so với PUT ở tr.57/Swagger. |
| Ảnh bài, ảnh bình luận, avatar và ảnh bìa | Kiểm MIME/chữ ký PNG, JPEG, WebP và APNG/WebP động trước multipart, loại GIF động, dung lượng từ 1 đến 4.000.000 byte. Bài viết tối đa bốn ảnh khi thêm ảnh mới, tính cả ảnh cũ còn giữ. Bình luận một ảnh theo DTO. Ảnh đại diện và ảnh bìa tải riêng bằng AVATAR/COVER. | Dùng 4 MB hệ thập phân theo rubric, tối đa bốn ảnh theo tr.27 và điều kiện chấm ở tr.23. Swagger không ghi trần riêng phía server cho AVATAR/COVER/COMMENT, nên dùng chung quy tắc ảnh tĩnh của PDF cho các trường này. Chờ bảng MIME/quota chính thức theo purpose. |
| Video social, tài liệu và video bài giảng | Video social tối đa 100 MiB, hơn 4 MiB qua presign → PUT → verify. Ảnh, tài liệu theo luồng multipart trực tiếp và quy tắc phản hồi backend. Bài giảng dùng MP4/WebM khác với video social, trần phía client theo mặc định Swagger 2 GiB, multipart có resume và hoàn tất từ backend. Hiển thị preview tệp đã tải, tiến độ, hủy và thử lại. Đính kèm khi upload hoàn tất và verify thành công nếu luồng có verify. | PUT video có chữ ký hiển thị tiến độ không xác định trong lúc PUT/verify, từng phần bài giảng có tiến độ xác định. Swagger thiếu whitelist định dạng video social/tài liệu và trần riêng cho tài liệu. Giữ định dạng backend chấp nhận. Cleanup đối tượng R2 rời khi hủy/lỗi và CORS staging cần backend xác nhận. |
| Cảm xúc và chặn | Dùng my_reaction và số đếm từ server, refresh feed, video, tìm kiếm và bài sau reaction. Block/unblock refresh hồ sơ, quan hệ, nội dung và danh sách hội thoại. Bỏ cache tin nhắn không hoạt động mà không mở hội thoại để đánh dấu đọc. | **NEED_CONFIRMATION** LIKE-only so với LIKE/LOVE/WOW. Chặn gửi/đọc qua STOMP để Phase B2 với hội thoại fixture. |
| Báo cáo POST/COMMENT/USER | Mô tả tối đa 500 ký tự theo schema, một ảnh bằng chứng PNG/JPEG/GIF/WebP có chữ ký và tối đa 5 MiB. Xem trước cục bộ, chỉ gửi key backend cấp. Giữ draft và dùng lại key còn hiệu lực khi gửi lại, hỗ trợ hủy upload. | **BLOCKED** báo cáo, evidence rời và thông báo kết quả live vì chưa có cleanup test. Không dùng Admin để xử lý. |
| Bình luận BADGE_AWARD | Swagger có enum, nhưng DTO huy hiệu cá nhân chỉ trả badge_id của loại huy hiệu. | **NEED_CONFIRMATION** API định danh lượt trao, quyền xem và UX mở thảo luận. Không lấy badge_id của loại huy hiệu làm ID lượt trao. |

**Coverage.** Transport **156/157 (99,4%)**, call site **156/157 (99,4%)**, functional **62/157 (39,5%)**. Presign và verify chuyển từ **PARTIALLY_IMPLEMENTED** sang **FULLY_IMPLEMENTED** cho luồng video social Web. Số liệu lịch sử backend **51/157 (32,5%)** từ audit hoặc **93/157 (59,2%)** khi hợp nhất Phase 4, tính theo operation duy nhất. B1 kiểm lại một phần các operation trong tập này. **COMPLETE** cho các nhánh giới hạn từ (RT04/RT07), ảnh tĩnh và số ảnh bài (RT05), Xem thêm một chiều (RT10). Trạng thái các nhánh độc lập giữ trong ma trận. [Ma trận operation](FULL_API_AUDIT.md#thống-kê) · [Truy vết](REQUIREMENT_TRACEABILITY_MATRIX.md).

### Khôi phục phiên sau reload

Phase A xác minh cookie refresh HttpOnly/SameSite=Strict hoạt động qua proxy cùng origin khi access token trong RAM hết hạn. Khi tải lại, state module tạo lại với tokens rỗng và ProtectedRoute chuyển thẳng về login trước khi interceptor có dịp refresh. Playwright regression tái hiện hành vi hiện tại. [Phiên](../frontend/src/features/auth/session.ts) · [Route guard](../frontend/src/app/App.tsx#L106) · [Refresh](../frontend/src/lib/api.ts#L225).

Đã triển khai bootstrap ở route Web được bảo vệ. Guard chờ một lần refresh body rỗng cùng origin trước khi điều hướng. Cookie hết hạn trả 401 và giữ đích đăng nhập. Lỗi mạng giữ trang đích để thử lại. Request đồng thời chia sẻ refresh trong phiên, và Web Locks tuần tự hóa refresh giữa các tab trên trình duyệt hỗ trợ. Access token ở RAM. Dấu đăng xuất trong localStorage chỉ lưu giá trị trạng thái để ngăn mở lại cookie sau logout, kể cả khi backend chưa xác nhận thu hồi.

Kiểm backend snsqb.duckdns.org qua Vite 5173 với Student và Lecturer trong hai context Chromium riêng. Reload trang chat gửi bodyless refresh, nhận 200, giữ route và thiết lập lại STOMP CONNECT/SUBSCRIBE. Cả hai logout 200, truy cập lại chat chuyển về login, 0 request lịch sử chat.

### File thay đổi

| Nhóm | File |
|---|---|
| Bài viết, bình luận, tương tác | PostForm.tsx, PostCard.tsx, Comments.tsx, ReactionPicker.tsx, textLimits.ts, social/types.ts, people/api.ts |
| Media, hồ sơ và báo cáo | media/api.ts, media/validation.ts, media/AttachmentUpload.tsx, media/lectureUpload.ts, ProfileImageField.tsx, ReportButton.tsx, styles/feed.css |
| Playwright | social-phase-b1.spec.ts, social.spec.ts, improvements.spec.ts, acceptance-v2.spec.ts |
| Audit | API_CHECKLIST.md, FULL_API_AUDIT.md, FUNCTIONAL_GAP_REPORT.md, REQUIREMENT_TRACEABILITY_MATRIX.md |

### Kiểm thử backend thật

Host dùng khi chạy là snsqb.duckdns.org. Đăng nhập bằng runtime secrets. Mỗi bài test có marker riêng và vòng dọn bài/bình luận. Test quan hệ chạy sau khi kiểm baseline của cặp tài khoản và dọn quan hệ fixture khi kết thúc.

| Ca và điều kiện | Kết quả |
|---|---|
| Student và Lecturer, từng vai trò kiểm tạo/đọc/sửa/xóa bài của mình, vòng comment/reply, tăng/đổi/gỡ cảm xúc và xin presign không ghi binary | **PASS 8/8**, bốn ca mỗi vai trò. |
| Hai Lecturer đủ điều kiện, kiểm người khác không được sửa/xóa bài, bài ONLY_ME không đọc chéo, quyền chỉnh sửa bình luận và block/unblock | **PASS 4/4**. Hai cặp trước **BLOCKED** ở guard vì đã có lời mời PENDING hoặc quan hệ bạn bè. Suite dừng trước chỉ thị ghi cho hai cặp này và không dọn dữ liệu sẵn có. |
| Student, kiểm biên yêu cầu với bài ONLY_ME và bình luận mới | **PASS**. Tạo bài/bình luận 499 từ và sửa cả hai lên 500 từ nhận 200/1000. Xóa hai fixture nhận 200/1000. Biên 501 kiểm ở client mock. |
| Student, Chromium qua Vite 5173, tải lại /me, rồi thử bodyless refresh bằng cookie cùng origin | **PASS** cho khả năng backend khôi phục cookie. Web hiện chuyển đến login sau reload. Từ chính trang login, thử một POST refresh không có bearer nhận 200/1000, access token mới đọc /users/me 200 role STUDENT, logout 200 và cookie được xóa. Chức năng tự phục hồi phiên chưa triển khai. |
| Upload binary/verify/multipart mới ở origin thật, thông báo báo cáo, evidence và thread STOMP | **BLOCKED** do chưa có cleanup đối tượng rời, report fixture và hội thoại biệt lập. Mock và bằng chứng Phase 4 ghi riêng. |
| Kiểm CDN, cookie và proxy trên staging | **BLOCKED**, chưa có môi trường staging cho Phase B1. |

### Kiểm tra tĩnh và Playwright

Build, lint và typecheck PASS. Inventory PASS với 191 operation, gồm 163 ngoài Admin. Kiểm DTO PASS với 56 schema được sinh. Lượt mock ban đầu phát hiện fixture phản hồi lỗi không theo hành vi UI hiện hành và một mock mặc định đưa vào my_reaction ở ca chuyên kiểm server chỉ có reacted_by_me. Fixture đã được chỉnh để kiểm đúng hai tình huống và giữ các assertion nghiệp vụ. Ca verify video đợi response của verify trước khi kiểm UI vì PUT mô phỏng 4 MiB có thể vượt thời gian chờ assertion.

Lượt Playwright đầy đủ cuối cùng **319 PASS, 0 FAIL, 83 SKIP** trên 402 ca. Có **296 PASS UI mock** (148 desktop Chromium, 148 mobile Chromium), gồm hai theme và 10 ca Phase B1 mới, cùng **23 PASS guard backend không JWT**. Các ca skip vẫn giữ điều kiện runtime/fixture hiện có (82 API xác thực, một STOMP). Kết quả live theo tài khoản và fixture ghi ở bảng riêng phía trên.

## Phase B2 · Chat và realtime

Phạm vi STUDENT/LECTURER Web theo RT17–RT21 và G09. Tài liệu STOMP ở tr.64 và 186–192 của PDF. Quyền chat nhóm, danh sách ẩn và PIN giữ theo Swagger v2. [Ma trận yêu cầu](REQUIREMENT_TRACEABILITY_MATRIX.md) · [Ma trận 22 operation](FULL_API_AUDIT.md#tin-nhắn-và-nhóm).

| Yêu cầu | Kết quả B2 |
|---|---|
| RT17 · Direct, danh sách và lịch sử | Giữ tạo hoặc mở hội thoại qua POST direct. Danh sách thường và kho ẩn gửi nguyên next_cursor qua cursor, dùng after cho DTO cũ thiếu field và chặn cursor lặp. Lịch sử giữ after theo message ID, ưu tiên bản mới khi giao trang và giữ vị trí cuộn khi tải ngược. Tự cuộn xuống khi mở thread, khi gửi hoặc đang ở gần cuối. List hiển thị preview, unread và thứ tự từ REST. |
| RT18 · Realtime | Một subscription inbox, một subscription typing của thread hiện hành. Reconnect kiểm phiên qua REST và dùng token đã refresh nếu gặp 401. Khi mất kết nối giữ draft, không tự phát lại SEND. Tin đợi xác nhận có bước kiểm lịch sử và cho phép tiếp tục sửa draft sau xác nhận thủ công. Receipt nhận từ backend qua STOMP. Refresh REST ưu tiên thread liên quan và hoãn khi trang lịch sử cũ đang tải. Lịch sử đang mở có đối chiếu định kỳ khi tab hiển thị. GET 401/403/404 ngừng đối chiếu định kỳ và ẩn lịch sử cũ. |
| RT19 · ME và EVERYONE | ME dành cho tin hiển thị với thành viên, EVERYONE dành cho tác giả của tin chưa thu hồi. Có xác nhận và trạng thái lỗi. Cập nhật cache lịch sử theo scope, rồi đối chiếu preview/list từ REST. Hai context mock xác nhận ME ẩn một phía và EVERYONE thu hồi hai phía. |
| RT20 · Nhóm | Giữ tạo/sửa nhóm, tìm ứng viên, gửi/nhận/từ chối lời mời, roster, thêm/xóa/đổi quyền và rời nhóm. Các nhánh cũ dùng regression hiện có. **NEED_CONFIRMATION** vì PDF tr.25/27 khác Swagger về phạm vi nhóm. |
| RT21 · Kho ẩn và presence | Giữ hide/unhide, thiết lập/đổi PIN, unlock/lock và xóa lịch sử cache của thread ẩn khi khóa. Cùng logic cursor cho kho. Presence theo REST, được đọc lại sau reconnect. **BLOCKED** nghiệm thu vòng PIN thật khi chưa có tài khoản và kho riêng. |

### Năm destination STOMP

| Destination | Mock Chromium | Backend thật |
|---|---|---|
| SUB /user/queue/messages | **PASS** đăng ký một lần mỗi kết nối, giao NEW_MESSAGE và MESSAGE_READ, đối chiếu REST khi nhận hai event trùng ID. | **PASS** CONNECT và SUBSCRIBE trên context Student và Lecturer. **BLOCKED** broadcast trên hội thoại thật. |
| SUB /topic/conv.{id}.typing | **PASS** đăng ký thread đang mở, resume sau reconnect, hiện/ẩn typing dựa trên user_id và is_typing. | **BLOCKED** cần thread fixture. |
| SEND /app/chat.send | **PASS** giao giữa hai context mock, giữ draft khi mất kết nối và không tự gửi lại khi chưa xác nhận. | **BLOCKED** cần hội thoại và tin fixture có cleanup. Swagger có tạo/mở direct nhưng thiếu đường dọn hội thoại direct. |
| SEND /app/chat.read | **PASS** gửi mốc message_id theo thread, đọc receipt có reader.user_id, giữ unread và list do REST cấp. | **BLOCKED** cần baseline unread hai phía độc lập. GET trang lịch sử đầu có tác động đến mốc đọc. |
| SEND /app/chat.typing | **PASS** gửi is_typing theo PDF, giới hạn tần suất, tắt khi rỗng/rời thread hoặc ngừng gõ. | **BLOCKED** cần thread fixture để xác nhận cách backend nhận field typing. |

### Trạng thái các operation tin nhắn

| Operation | Trạng thái và bằng chứng B2 |
|---|---|
| GET /conversations | **FULLY_IMPLEMENTED**. **PASS live** cả hai role. Browser tải trang mặc định 200/1000. Probe REST limit=1 nhận next_cursor, gửi nguyên chuỗi và nhận một hội thoại khác ở trang hai (200/1000). Mock kiểm chặn trùng và hết trang. |
| POST /conversations/direct | **PARTIALLY_IMPLEMENTED** theo tiêu chí audit. Mock tạo/mở đạt. Ghi live **BLOCKED** do thiếu fixture hoặc đường dọn direct. |
| POST /conversations/group | **NEED_CONFIRMATION** phạm vi nhóm. Mock tạo nhóm và xem roster có regression. Live cần cleanup. |
| GET /conversations/group/candidates | **NEED_CONFIRMATION** phạm vi nhóm. Giữ lookup, filter và trang hiện có. |
| GET /conversations/group/invitations | **NEED_CONFIRMATION** phạm vi nhóm. Giữ danh sách lời mời. |
| DELETE /conversations/group/invitations/{id} | **NEED_CONFIRMATION** phạm vi nhóm. Giữ từ chối lời mời theo chủ sở hữu. |
| POST /conversations/group/invitations/{id}/accept | **NEED_CONFIRMATION** phạm vi nhóm. Regression mock kiểm chấp nhận và mở thread. |
| GET /conversations/hidden | **PARTIALLY_IMPLEMENTED**. Dùng next_cursor và kiểm mock quyền kho. Live cần kho/PIN fixture. |
| POST /conversations/hidden/lock | **PARTIALLY_IMPLEMENTED**. Mock khóa và xóa cache. Live cần kiểm nhiều phiên trên kho riêng. |
| POST /conversations/hidden/unlock | **PARTIALLY_IMPLEMENTED**. Mock PIN đúng/sai và thời hạn. Live cần fixture. |
| GET /conversations/presence | **FULLY_IMPLEMENTED** đường đọc. Mock ánh xạ theo ID và đối chiếu khi reconnect. Giữ bằng chứng live lịch sử. |
| PUT /conversations/{id} | **NEED_CONFIRMATION** phạm vi nhóm. Giữ quyền sửa thông tin theo vai trò. |
| PATCH /conversations/{id}/hide | **PARTIALLY_IMPLEMENTED**. Giữ workflow và loại cache. Live cần thread riêng. |
| POST /conversations/{id}/leave | **NEED_CONFIRMATION** phạm vi nhóm. Giữ rời nhóm và chuyển trưởng khi cần. |
| GET /conversations/{id}/members | **NEED_CONFIRMATION** phạm vi nhóm. Giữ xem roster theo quyền. |
| POST /conversations/{id}/members | **NEED_CONFIRMATION** phạm vi nhóm. Giữ thêm/mời thành viên. |
| DELETE /conversations/{id}/members/{userId} | **NEED_CONFIRMATION** phạm vi nhóm. Giữ xóa thành viên theo vai trò. |
| PUT /conversations/{id}/members/{userId}/role | **NEED_CONFIRMATION** phạm vi nhóm. Giữ quyền đổi vai trò. |
| GET /conversations/{id}/messages | **PARTIALLY_IMPLEMENTED** theo tiêu chí audit. Mock lịch sử, giao trang, cursor lặp, vị trí cuộn và 403 đạt. Live **BLOCKED** vì GET trang mới ghi mốc đọc. |
| PATCH /conversations/{id}/unhide | **PARTIALLY_IMPLEMENTED**. Giữ workflow mở lại và làm mới list. Live cần kho riêng. |
| DELETE /messages/{id} | **PARTIALLY_IMPLEMENTED** theo tiêu chí audit. Mock ME/EVERYONE hai phía đạt. Live **BLOCKED** vì thiếu tin fixture và chưa xác nhận server phát sự kiện thu hồi. |
| POST /users/me/hidden-chat-pin | **PARTIALLY_IMPLEMENTED**. Giữ form 6 số và PIN cũ khi đổi. Live cần tài khoản test PIN riêng. |

### Backend thật và giới hạn

Student và Lecturer đăng nhập qua cùng origin Vite 5173 tới snsqb.duckdns.org, mỗi tài khoản trong context Chromium riêng. Cả hai đọc danh sách 200/1000, nhận CONNECTED và đăng ký queue, logout 200. Cả hai có 0 request lịch sử. Probe GET danh sách với limit=1 xác minh cursor live cho cả hai vai trò, trang hai trả đúng một hội thoại khác và logout 200. Chưa có thread test biệt lập đã được xác nhận hoặc cơ chế dọn direct. Reconnect khi đang giao tin, receipt, typing, lịch sử, ME/EVERYONE và block/unblock theo hội thoại live giữ **BLOCKED**. Nhánh read-only này tách khỏi test hai context mock. Ở thời điểm B2, hard reload về login. Cơ chế bootstrap bổ sung sau B3 đã xác minh giữ route chat và đăng ký lại STOMP.

Swagger và PDF chưa chỉ định khóa chống gửi trùng hoặc ACK riêng cho SEND. Cần xác nhận sự kiện thu hồi và lỗi theo từng tin. Receipt của phía nhận được hiển thị khi có sự kiện STOMP, còn REST chỉ công bố mốc đã đọc của người gọi. B2 giữ bản soạn khi chưa đủ bằng chứng server nhận. Cần backend xác nhận các field và cung cấp hai tài khoản cùng fixture thread có thể reset unread, tin, trạng thái block và PIN, cùng môi trường kiểm staging. [RT02 và bootstrap cookie](#khôi-phục-phiên-sau-reload).

### Coverage và file thay đổi

Transport và call site giữ **156/157 (99,4%)**, riêng chat **22/22**. Functional coverage chat từ **1/22 (4,5%)** lên **2/22 (9,1%)**. Functional coverage Web từ **62/157 (39,5%)** lên **63/157 (40,1%)**. GET /conversations chuyển từ P sang F. Mẫu bằng chứng lịch sử backend giữ **93/157 (59,2%)**, B2 kiểm lại operation có sẵn. [Ma trận coverage](FULL_API_AUDIT.md#thống-kê).

- Frontend chat gồm ChatPage.tsx, ChatConnection.tsx, realtime.ts, api.ts, HiddenChats.tsx và styles/chat.css.
- Playwright bổ sung chat-phase-b2.spec.ts.
- Audit cập nhật API_CHECKLIST.md, FULL_API_AUDIT.md, FUNCTIONAL_GAP_REPORT.md và REQUIREMENT_TRACEABILITY_MATRIX.md.

### Kiểm tra giao diện và hồi quy

Chromium mock kiểm trực tiếp list, thread và composer ở desktop 1366×768 và mobile 393×851, light/dark **4/4 PASS**. Chuỗi dài không tràn ngang, giữ dock trên mobile và rail trên desktop. Thread mở ở cuối lịch sử. Mock Playwright kiểm giữ vị trí khi tải trang cũ. Build, lint, typecheck, inventory 191 operation và DTO 56 schema PASS. Bộ ca B2 chạy hai lượt ở desktop và mobile **12/12 PASS**.

Playwright toàn suite cuối cùng **325 PASS, 0 FAIL, 83 SKIP** trên 408 ca. Gồm **302 PASS UI mock** (151 desktop, 151 mobile) và **23 PASS guard backend thiếu JWT**. Các skip là điều kiện runtime có sẵn của 82 ca API xác thực và một ca STOMP. Đối chứng live của Phase B2 nằm ở bảng riêng phía trên.

## Phase B3 · Lớp học phần, sinh viên và chủ đề

- RT22 dùng dữ liệu các lớp được phân công để xây bộ lọc học kỳ và tách cache theo phạm vi. Hàng duyệt và tạo đề dùng chung query mặc định của học kỳ hiện tại. Student xem học kỳ/trạng thái ghi danh trên bộ chọn và chỉ gửi đề xuất mới khi can_propose cho phép, lớp lịch sử bị loại khỏi lựa chọn mới. Phiên cũ giữ lớp đã lưu khi chỉnh các trường khác.
- RT23 tạo lớp trong kỳ hiện tại với giảng viên là người gọi. Kiểm mã rỗng và giới hạn 50 ký tự, hiển thị 409 nếu trùng. Ghi danh dùng student_codes, loại mục nhập lặp và dùng số lượng đã thêm, đã có và mã không tìm thấy từ server. Làm mới lớp, chi tiết và roster sau ghi.
- RT24 giữ validation tên chủ đề tối đa 100 ký tự và version server. Khi xung đột 412, tải lại danh mục, giữ draft và yêu cầu xác nhận version mới. Làm mới danh mục quản lý, topic công khai và kho tạo đề theo môn sau ghi.

| Operation | Trạng thái audit |
|---|---|
| GET /lecturer/course-classes/my-classes | **F**. Mock nhiều kỳ. Live 200 mặc định và include_history ở năm Lecturer, hai người có lớp kiểm semester_id đạt. |
| POST /lecturer/course-classes | **P**. Mock tạo lớp chính chủ. Live **BLOCKED** vì thiếu fixture có cleanup. |
| GET /lecturer/course-classes/{courseClassId} | **F**. Live chính chủ 200, chéo lớp 403. |
| GET /lecturer/course-classes/{courseClassId}/students | **F**. Live chính chủ 200, chéo lớp 403. |
| POST /lecturer/course-classes/{courseClassId}/students | **P**. Mock kết quả gán một phần. Live **BLOCKED**. |
| GET /subjects | **F**. Live cả hai role 200. |
| GET /subjects/{subjectId}/topics | **F**. Live cả hai role 200. |
| GET /lecturer/subjects/{subjectId}/topics | **F**. Live hai Lecturer được giao kiểm đọc 200, ba tài khoản không có lớp nhận 403 với môn thử. |
| POST /lecturer/subjects/{subjectId}/topics | **P**. Mock tạo đạt. Live **BLOCKED**. |
| PUT /lecturer/subjects/{subjectId}/topics/{topicId} | **P**. Mock lưu và xung đột version. Live **BLOCKED**. |

GET /sessions/my-enrolled-course-classes thuộc nhóm ngân hàng/đề xuất trong audit. Student test đọc 200 với một lớp ở một kỳ, gọi danh sách giảng viên nhận 403. Thiếu fixture live cho Student chưa ghi danh, dữ liệu đa kỳ và các ca lỗi ghi 400/404/409/412. Không thực hiện ghi lớp, roster và chủ đề thật do thiếu vòng dọn dẹp. Ca 401 được kiểm trong regression nếu chạy đầy đủ.

Coverage Web giữ **156/157 transport và call site**, functional từ **63/157 (40,1%)** lên **64/157 (40,8%)**. Nhóm lớp, môn và chủ đề từ **5/10** lên **6/10**, GET my-classes chuyển P sang F.

File thay đổi gồm ClassPages.tsx, ClassDialogs.tsx, API lớp, API/types học thuật, SubmissionPages.tsx, TopicsPage.tsx, classes-phase-b3.spec.ts và bốn tài liệu audit.

Build, lint, typecheck, inventory (191 operation) và DTO (56 schema) PASS. Playwright mock ca lọc học kỳ và giữ draft khi version 412 PASS trên desktop và mobile. Các ca kiểm màn học thuật của Student và Lecturer PASS ở cả light/dark.

Playwright toàn suite **329 PASS, 0 FAIL, 83 SKIP** trên 412 ca. Gồm **306 UI mock** (153 desktop, 153 mobile) và **23 guard ẩn danh backend**. Các skip giữ điều kiện runtime hiện có. Kết quả đọc bằng tài khoản test được ghi riêng ở bảng live.

## Phase B4 · Đóng góp, luyện tập, duyệt và báo lỗi

| Truy vết | Kết quả |
|---|---|
| RT25 | Tìm phiên cá nhân qua q tối đa 200 ký tự, giữ môn, trạng thái và từ khóa trong URL. Giữ phân trang và điều kiện PENDING/can_propose của editor. |
| RT26 | **BLOCKED** nhập ZIP vì Swagger chưa có contract. |
| RT27 | Kiểm lại lọc và điều hướng danh mục, kết quả chấm từ server, kiểm tra trạng thái khi có lỗi, thống kê/rate và trạng thái câu bị thu hồi. Chấm/rate live trên câu có thể reset còn **BLOCKED**. |
| RT28 | Hàng duyệt lưu lớp, q, sắp xếp và con trỏ before/after trong URL. Chọn ngày tạo hoặc mặc định. Mở phiên và đọc lại trạng thái bằng thao tác rõ ràng. UI gửi mã lý do cho batch reject và hiển thị đủ enum, gồm mã tự sinh từ backend. Khi lưu biên tập gặp 409/412, giữ bản soạn, khóa gửi lại và chỉ tải phiên khi người dùng bấm. Chỉ mở lại lưu khi server vẫn trả câu PENDING trong phiên chưa chốt. Swagger chưa có lọc status và chưa công bố các sort khác. Cần edit và bảo lưu điểm **BLOCKED** vì thiếu contract. |
| RT29 | Rà soát guard can_retry_duplicate_check, bank_action, withdrawn và review_requested. Review DTO không render nguồn LLM. Cần payload thật từ phiên fixture để xác minh rò nguồn và cạnh tranh. |
| RT30 | Rà soát cả sáu operation, giữ quyền can_report, bộ đếm, filter, lịch sử và xử lý từng report_key theo trạng thái. Live danh sách và đếm đạt. Ghi phiếu, quyết định đồng thời và tác động tới câu hỏi còn **BLOCKED**. Luật điểm Game 5 cần contract backend. |

[Trạng thái 12 operation ngân hàng/đề xuất/luyện tập](FULL_API_AUDIT.md#ngân-hàng-đề-xuất-và-luyện-tập) · [9 operation duyệt/dò trùng](FULL_API_AUDIT.md#duyệt-câu-hỏi-và-dò-trùng) · [6 operation báo lỗi](FULL_API_AUDIT.md#báo-lỗi-câu-hỏi)

Live đọc bằng một Student và năm Lecturer. Student nhận 200 từ q phiên cá nhân, danh mục luyện tập, lớp ghi danh và lịch sử phiếu. Năm Lecturer nhận 200 từ tìm hàng duyệt, nhóm báo lỗi và bộ đếm. Probe bổ sung đạt 200 với chi tiết luyện tập, thống kê và danh sách đánh giá cho Student, cùng chi tiết phiếu cho Lecturer. Một Lecturer có đủ dữ liệu kiểm cả next và previous theo con trỏ, 200 ở hai chiều. Không gọi GET chi tiết phiên duyệt live vì có side effect. Ca integration Student tạo, đọc, sửa và dọn phiên PENDING riêng đạt 1/1. Thao tác ghi live khác chờ fixture riêng. Các nhánh REVIEWING/RESOLVED, dò trùng, xử lý báo lỗi và tranh chấp thật cần fixture riêng.

Functional coverage từ **64/157 (40,8%)** lên **65/157 (41,4%)**. GET phiên cá nhân chuyển P sang F. Hàng duyệt giữ P theo tiêu chí audit vì phạm vi sắp xếp và lọc chưa được chốt. Transport và call site **156/157**.

File thay đổi gồm API học thuật, SubmissionPages, ReviewPages, components, academic-phase-b4.spec.ts, social-fixture.ts, social.spec.ts và bốn tài liệu audit.

Build, lint, typecheck, inventory 191 operation và DTO 56 schema PASS. Toàn suite cuối **337 PASS, 0 FAIL, 83 SKIP** trên 420 ca, gồm 314 mock Chromium desktop/mobile và 23 guard API ẩn danh. Hai ca kết bạn của lượt đầu thiếu mock refresh khi reload. Sau khi cập nhật fixture, chạy nhóm social/auth/B4 đạt 78/78 và chạy lại toàn suite. Các ca lọc, cursor, xung đột 409 và khôi phục phiên đều đạt trên hai viewport. Mock layout học thuật đạt ở light/dark. Các lượt live có tài khoản ghi riêng ở trên.

## Phase B5 · Đề thi, xuất tài liệu và bài giảng

RT31 có phân trang hai chiều và lọc môn lưu trong URL. Form tạo đề chỉ đưa môn có lớp được giao vào lựa chọn, kiểm lớp và tổng tồn ngân hàng trước gửi, chặn gửi lặp, giữ lỗi trên form. Tr.31 của PDF mô tả bốc ngẫu nhiên hoặc có chủ đích. Swagger chỉ có số câu, phân bổ độ khó và trọng số chủ đề. Chọn từng câu và tùy chọn đảo thứ tự câu riêng **NEED_CONFIRMATION**. shuffle_options chỉ đảo phương án. Phép làm tròn phân bổ do server quyết định.

RT32 dùng subject_id trên danh sách video, đổi môn bỏ cursor cũ, dừng cursor lặp và loại mục trùng. Mở chi tiết giữ đường quay lại cùng bộ lọc. Luồng bài giảng chỉ cho gửi sau khi hết phiên upload đang chờ và server đã trả media hợp lệ. Giữ luồng multipart, phần đã xác nhận, thử lại, hủy và presign social hiện có.

| Operation | Trạng thái audit sau B5 |
|---|---|
| POST /lecturer/exams/generate | P. Mock form, phân bổ, quyền route và số câu vượt tồn. Tạo đề live cần ngân hàng test và cơ chế dọn đề. |
| GET /lecturer/exams/my-exams | F. Mock before/after, subject_id và reset cursor. Đường đọc có bằng chứng live lịch sử. |
| GET /lecturer/exams/question-bank/{subjectId}/summary | F. Hiện số câu theo môn và chủ đề. Mock số lượng, bằng chứng đọc lịch sử. |
| GET /lecturer/exams/{examId} | F. Hiển thị thứ tự, nội dung, ảnh và tùy chọn đáp án. Giữ URL quay lại danh sách. |
| GET /lecturer/exams/{examId}/export | F theo bằng chứng lịch sử. Gửi format và include_answer_key, kiểm thời hạn liên kết. |
| GET /lecturer/questions/export | F theo bằng chứng lịch sử. Gửi subject_id, format và include_answer, quyền do backend kiểm. |
| GET /video-posts | F. Mock lọc môn, reset cursor, chống trùng. Đường đọc có bằng chứng live lịch sử. |
| PUT /lecturer/medias/lecture-uploads/{id} | F theo Phase 4. Tạo hoặc thử lại cùng ID khi chưa xác nhận khởi tạo. |
| GET /lecturer/medias/lecture-uploads/{id} | F theo Phase 4. Đọc phần đã xác nhận khi tiếp tục. |
| POST /lecturer/medias/lecture-uploads/{id}/parts/{number} | F theo Phase 4. Lấy URL upload theo phần và PUT dữ liệu trực tiếp. |
| POST /lecturer/medias/lecture-uploads/{id}/complete | F theo Phase 4. Backend xác nhận media trước khi gửi bài. |
| DELETE /lecturer/medias/lecture-uploads/{id} | P. Có hủy trong UI, cần fixture kiểm live. |
| POST /posts (LEARNING_VIDEO) | Theo dõi chung với luồng bài viết. Mock yêu cầu Lecturer, môn và media video hoàn tất. Phase 4 có fixture bài giảng riêng đã dọn. |

Coverage Web transport và call site giữ **156/157**. Functional từ **65/157 (41,4%)** lên **67/157 (42,7%)**. Đề thi/xuất tài liệu từ **4/6** lên **5/6**. Upload bài giảng giữ **4/5**. Hai operation chuyển P sang F là danh sách đề và danh sách video. [Ma trận](FULL_API_AUDIT.md).

### Backend thật và điều kiện nghiệm thu

Lượt chạy với tài khoản test dừng ở timeout kết nối khi đăng nhập. Probe độc lập bằng IPv4 tới API công khai cũng hết thời gian TLS trước khi nhận HTTP. Vì vậy lượt B5 live **BLOCKED** cho quyền Student/Lecturer, cursor và lọc video thật, kiểm tải/xem PDF/XLSX, vòng multipart và quyền sở hữu. Chưa có tệp live để kiểm MIME, tên, đánh số, hình, đáp án hoặc dữ liệu nguồn LLM. Các kết quả nhắc Phase 4 trong bảng là bằng chứng lịch sử. Tạo đề live còn cần fixture có vòng dọn, và CORS staging cần origin staging.

File thay đổi gồm ExamPages.tsx, API học thuật, VideoPage.tsx, PostForm.tsx, academic-fixture.ts, exams-phase-b5.spec.ts và bốn tài liệu audit.

Build, lint, typecheck, inventory 191 operation và DTO 56 schema PASS. Playwright toàn suite chạy 426 ca. **320 PASS UI mock** (160 desktop, 160 mobile), **23 FAIL chạy thật** do timeout kết nối API ẩn danh, **83 SKIP** theo điều kiện runtime. Không có lỗi UI mock. Các ca mới kiểm cursor, giới hạn tồn câu và subject_id ở cả hai viewport. Hồi quy mock bao gồm học thuật light/dark, xuất PDF/XLSX, tiếp tục multipart và refresh cookie.

## Phase C1 · Tìm kiếm nâng cao

- Kết quả ALL phân nhóm USER, POST, QUESTION, SESSION, SUBJECT và dùng lại UI theo từng loại. SUBJECT mở danh mục luyện tập theo ID. Hồ sơ mở từ kết quả có đường quay lại URL tìm kiếm. Bài trong kết quả thiếu metadata visibility nên card bỏ nhãn phạm vi.
- GET /search chỉ gửi query, type, after và limit. C1 dùng offset số server trả, chặn offset không tiến và loại trùng theo cặp loại/ID. Query key tách theo từ khóa và loại, response cũ không thay danh sách hiện hành. Typeahead bỏ gợi ý cũ khi từ khóa đang debounce. Xóa từ khóa giữ tab đang chọn.
- Luồng học thuật giữ QUESTION/SESSION riêng, lọc môn và q ở practice-catalog, lọc chủ đề theo dữ liệu đọc riêng, q và trạng thái trên phiên cá nhân, q/lớp/before/after trên hàng duyệt. Catalog giữ giới hạn q 120 ký tự. Swagger thiếu filter môn, chủ đề và sort cho GET /search. Cursor chuỗi chat và cursor số lịch sử học thuật/leaderboard tiếp tục dùng handler riêng.
- GET /search/saved đọc gần đây và trending. POST /search/saved ghi khi người dùng xác nhận ở ô tìm kiếm. DELETE xóa mục và làm mới cache. Tab và URL trực tiếp không cần POST. Gợi ý kết bạn riêng thiếu contract. Quyền kết quả và tài nguyên thuộc các endpoint backend.
- Đề bài tr.29 cần kiểm từ khóa có dấu, không dấu và ví dụ “đội bóng Nam Việt đá” so với “đội bóng Việt Nam đá”. Mock kiểm frontend chuyển nguyên Unicode/thứ tự từ, không xử lý xếp hạng thay backend. **BLOCKED** kiểm chất lượng và quyền thật qua hai role cho tới khi TLS phục hồi.

Functional coverage giữ **67/157 (42,7%)**, transport và call site **156/157**. GET /search giữ P vì chất lượng full-text, nhánh ALL/SUBJECT và visibility live chưa được xác minh. RT14 hoàn thiện nhánh UI và offset, RT15 vẫn cần contract.

File thay đổi gồm SearchPage.tsx, AcademicSearchResult.tsx, search/api.ts, SearchTypeahead.tsx, UserCard.tsx, UserPage.tsx, PostCard.tsx, academic/api.ts, BankPage.tsx, PracticeCatalogPage.tsx, search-phase-c1.spec.ts và bốn tài liệu audit.

Kiểm thử cuối gồm **322 PASS UI mock, 0 FAIL** trên Chromium desktop/mobile. Build, lint, typecheck, inventory 191 operation và DTO 56 schema đều PASS. Hồi quy phủ light/dark, nhập Enter, lịch sử explicit, bộ lọc, offset, tải thêm và quay lại từ trang môn. Lượt đầu phát hiện đổi tab ngân hàng có thể làm mất bản nháp từ khóa. Đã tách đồng bộ trường nhập khỏi reset lựa chọn và chạy lại toàn bộ UI regression.

Hai probe TLS đến backend thật đều timeout trước khi nhận HTTP. Live Student/Lecturer và việc chạy lại 23 ca API timeout B5 vẫn **BLOCKED**. Không gửi tài khoản test khi probe chưa qua. Lượt 322 ca chỉ gồm hai project UI.

## Phase C3 · Game 1–6, điểm danh và xếp hạng

Đối chiếu đề bài tr.30,46,54,116–123 và OpenAPI v2. Bảng dưới ghi quy tắc trong tài liệu và ranh giới giữa giao diện với máy chủ. [Đề bài](source/requirements.pdf) · [Swagger snapshot](source/openapi_v2.json) · [RT39–45](REQUIREMENT_TRACEABILITY_MATRIX.md).

| Game | Điều kiện, thời gian và lượt | Dữ liệu/API | Điểm và kết quả | Triển khai Web và phần còn thiếu |
|---|---|---|---|---|
| 1 · Số người nộp câu | Sinh viên chọn lớp từ danh sách API. Swagger mô tả đóng trước 22:00 mỗi ngày cho ngày mai. Trạng thái đã dự đoán theo lớp do máy chủ trả. | GET `/games/prediction/game-1/classes` với `MyCourseClassPredictionDto`; POST `/games/prediction/participants` với `Game1PredictionRequest`, số nguyên 1–1.000.000. | Đề bài cho dung sai ±5%. Máy chủ quyết định số người thực tế, kết toán và thưởng. | Hiện hạn theo tài liệu, trạng thái đã gửi và trạng thái lịch sử. API lớp chưa trả timestamp mở/đóng theo lớp. Cần fixture ở ranh 22:00, biên đúng ±5% và sổ điểm. |
| 2 · Số câu duyệt | Tác giả dự đoán trên phiên của mình. Web dùng danh sách đề xuất cá nhân và bỏ phiên đã giải quyết. Số lượt và hạn chính xác trong các bước duyệt chưa được nêu rõ. | POST `/games/prediction/approved-questions` với `Game2PredictionRequest`, gồm ID phiên và hai số AI/tự làm. | Máy chủ đếm câu được duyệt theo nguồn và trả trạng thái qua lịch sử. Chưa có trường điểm thưởng định kiểu. | Kiểm số nguyên không âm, tổng không vượt số câu nếu có `question_counts`, khóa gửi khi đang xử lý và sau thành công trên form. Cần fixture trước/trong/sau duyệt và điều kiện thắng/thưởng. |
| 3 · Mức độ yêu thích | PDF quy định đúng 10 câu. Swagger nói lượt được tạo khi chốt phiên đề xuất, nhưng chưa mô tả cách đăng ký, xác định phiên hợp lệ hoặc thời hạn cụ thể. | Dữ liệu vào sẵn có là `questions[].confidence` qua `POST /sessions/propose`. Đọc `GAME_3_AUTHOR_CONFIDENCE` từ lịch sử; `actual_data.outcome` có WON/LOST/INSUFFICIENT_RATINGS. | PDF quy định đúng từ 50% nhận +0,25. Máy chủ trả kết quả, số câu khớp/không khớp và có thể trả đánh giá từng câu. Chưa thấy trường thưởng định kiểu hoặc quy tắc ánh xạ điểm đánh giá sang mức dự đoán trong contract. | Web phân biệt thua và thiếu lượt đánh giá. Có mục giải thích trong Minigame. Luồng tham gia riêng **BLOCKED**. Cần backend xác nhận mối liên hệ giữa confidence và quyền chơi, chính sách đúng 10 câu, lượt tối thiểu, lúc kết toán và dữ liệu điểm. Form thông thường giữ tối thiểu ba câu. |
| 4 · Quy mô ngân hàng | Dự đoán theo môn, một lượt theo đề bài, kết toán cuối kỳ. API chưa cung cấp danh sách môn đủ điều kiện chơi hoặc cờ đã dự đoán theo môn/kỳ. | POST `/games/prediction/bank-size` với `Game4PredictionRequest`, số nguyên từ 0. | Top 3 theo luật đề bài dựa trên độ chính xác và thời điểm. Máy chủ xác định top 3. Xếp hạng học tập tổng không phải bảng top 3 của Game 4. | Chọn môn từ danh mục hiện có, khóa lượt thành công trong form; điều kiện và chống gửi lặp xuyên thiết bị do máy chủ kiểm tra. Cần DTO kết quả/top 3 và fixture chốt kỳ. |
| 5 · Thợ săn lỗi | Đề bài mô tả báo lỗi cùng đánh giá 0 sao. Swagger quy định rating 0–4 tương ứng 1–5 sao, nên giá trị 0 không phải thao tác 0 sao riêng. UI dùng `can_report`; Swagger lưu một phiếu theo cặp người dùng/câu và cho cập nhật. Giảng viên xử lý trong phạm vi được giao. | `PUT /questions/{questionId}/report`, `POST /questions/{questionId}/rate` và các GET/POST `/games/error-reports*`. | Máy chủ quyết định phiếu hợp lệ, trừ điểm tác giả và thưởng người báo; điểm thưởng cần giữ kín theo đề bài. | Giữ luồng báo lỗi, mã phiếu, xác nhận/từ chối và lịch sử. Web không phơi bày `actual_data` chung. Cần backend xác nhận cách ghi nhận 0 sao trong luồng báo lỗi và fixture cho quyền, kết toán và thời điểm công bố điểm. |
| 6 · Nhận diện câu AI | Phiên thứ Bảy theo Swagger, dùng `start_time`/`end_time` khi có. PDF quy định ít nhất bảy câu được đưa ra và một lượt mỗi phiên. | GET `/games/prediction/active-session` với `Game6ActiveSessionResponse`; POST `/games/prediction/submit` với ID phiên và danh sách ID đã chọn theo `Game6SubmitRequest`. | Máy chủ quyết định người chọn đúng toàn bộ và sớm nhất. Lịch sử hiển thị kết quả khi đã kết toán. | Kiểm đủ bảy câu phân biệt, cửa sổ phiên và ID thuộc đúng phiên. Giữ lựa chọn để thử lại khi lỗi. Cần fixture cho nhiều người cùng gửi, từ chối lượt thứ hai, tie-break và điểm thưởng. |

Mười một operation điểm danh/xếp hạng/dự đoán và sáu operation báo lỗi có trạng thái từng dòng tại [ma trận API](FULL_API_AUDIT.md#điểm-danh-minigame-và-xếp-hạng). Đánh giá câu hỏi là một operation liên quan Game 5, nằm ở nhóm ngân hàng. Xếp hạng giữ bộ lọc môn/học kỳ, cursor số cho danh sách và cursor chuỗi cho search, kèm định vị người dùng. Điểm danh làm mới cache xếp hạng và hồ sơ. Lịch sử giữ `before`/`after` trong URL, dùng outcome phía máy chủ.

| Chỉ số | Trước → sau |
|---|---|
| Transport / call site Web | 156/157 → 156/157 cho mỗi tầng |
| Functional F toàn Web | 67/157 → 68/157 (42,7% → 43,3%) |
| Functional F nhóm điểm danh/minigame/xếp hạng | 4/11 → 5/11. GET lịch sử chuyển P → F cho luồng đọc; nghiệp vụ chấm điểm vẫn theo từng game. |
| Live | BLOCKED. Hai probe TLS timeout trước HTTP, mã curl 28/HTTP 000. 23 guard B5, C1 live, đọc API game và quyền Student/Lecturer chưa chạy lại. Không gửi credentials, không mutation. |
| Mock và kiểm tĩnh | **334 PASS, 0 FAIL** Playwright UI (167 desktop, 167 mobile), gồm 12 lượt ca C3 mới. Build, lint, typecheck, inventory 191 operation và validation 56 DTO đều PASS. |
| Fixture | Cần lớp/phiên và tài khoản biệt lập có thể reset điểm/xu, phiên Game 6 mở và hết hạn, bộ có rating đủ/thiếu cho Game 3, kỳ có kết quả Game 4–5, và quyền Lecturer khác lớp. |

Mock riêng C3 kiểm payload Game 2/4, nhánh chưa có chế độ Game 3 riêng, phiên Game 6 mở/đóng/thiếu câu/HTTP 404, retry giữ đáp án và hai chiều lịch sử. Hồi quy tái sử dụng ca Game 1 và điểm danh, luồng báo lỗi Student/Lecturer của Game 5, cùng xếp hạng và điều hướng định vị. [C3](../frontend/tests/e2e/games-phase-c3.spec.ts) · [Game 1 và điểm danh](../frontend/tests/e2e/confirmed-features.spec.ts#L36) · [Game 5](../frontend/tests/e2e/error-reports.spec.ts) · [Xếp hạng](../frontend/tests/e2e/social-phase3.spec.ts#L85).

### File thay đổi

- `frontend/src/features/rewards/MoreGames.tsx` và `RewardsPages.tsx`
- `frontend/tests/e2e/games-phase-c3.spec.ts`
- `docs/API_CHECKLIST.md`, `FULL_API_AUDIT.md`, `FUNCTIONAL_GAP_REPORT.md`, `REQUIREMENT_TRACEABILITY_MATRIX.md`

## Phase C2 · Thông báo và Web Push

Nguồn đối chiếu [đề bài tr.9,26,29,36,50,65](source/requirements.pdf), [Swagger v2](source/openapi_v2.json), [RT35–RT38](REQUIREMENT_TRACEABILITY_MATRIX.md) và [sự cố chi tiết](BACKEND_ISSUES.md).

### Operation và điều kiện nghiệm thu

| Operation | Trạng thái audit | Bằng chứng C2 và phần cần xác minh |
|---|---|---|
| `GET /notifications` | FULLY_IMPLEMENTED | Dùng cursor, bỏ mục trùng và dừng cursor lặp. Tổng chưa đọc lấy từ trang đầu và đồng bộ với rail/dock qua cùng tiền tố cache. Mock C2 và bằng chứng đọc live từ audit trước. Push delivery theo dõi riêng. |
| `GET /notifications/{id}` | BACKEND_BLOCKED | Swagger mô tả **tổng kết, trừ điểm, kiểm duyệt**; chưa xác nhận whitelist chính xác. Lịch sử audit ghi 404/1012 trên loại thường, cả hai role. Mock có 200, 403, 404 cùng ID/khác ID và 410 của nội dung đích. Bản tóm tắt cùng ID chỉ dùng khi 404, 403 ẩn nội dung. |
| `POST /notifications/{id}/read` | FULLY_IMPLEMENTED | Mock và live lịch sử. Làm mới cache danh sách, badge và chi tiết khi thành công; đích mất quyền có xử lý tại trang đích. |
| `POST /notifications/read-all` | PARTIALLY_IMPLEMENTED | Mock kiểm request và đồng bộ danh sách, badge, lỗi/tải lại. Live cần hộp thư test biệt lập. |
| `GET /settings/push` | PARTIALLY_IMPLEMENTED | Đã đọc live ở đợt trước. Tách trạng thái tài khoản khỏi permission trên thiết bị; dùng DTO đọc và giá trị server để dựng form. Còn nghiệm thu ý nghĩa âm thanh theo môi trường Web. |
| `PUT /settings/push` | PARTIALLY_IMPLEMENTED | Giữ draft khi lỗi, đồng bộ lại theo phản hồi lưu. Gửi master, bốn tùy chọn xã hội, danh mục, quiet hours, sound, vibration; loại `social_trial`. Live persistence và delivery còn BLOCKED. |
| `GET /devices` | FULLY_IMPLEMENTED | Roster phiên đăng nhập, có `is_current_device`, không trả FID/permission. Không dùng roster để suy ra đã đăng ký push. |
| `POST /devices/fid` | PARTIALLY_IMPLEMENTED | SDK trả FID, đồng bộ sau bật quyền hoặc khi lấy FID mới, kiểm phiên, không gọi lại cùng FID trong cùng phiên. Xử lý thiết bị khác đã liên kết qua lỗi API. Mock cấp quyền và FID đổi; cần test staging thực. |
| `POST /devices/fid/unregister` | PARTIALLY_IMPLEMENTED | Gỡ hiển thị worker, gọi API của phiên sở hữu trước logout trong thời gian giới hạn, và gỡ đăng ký phía Firebase. Mock khi thu hồi permission và logout; cần xác minh bản ghi Firebase và backend thật. |

### Ma trận sự kiện

Mọi dòng có enum dùng `NotificationDto` và kiểm quyền người nhận qua API. `pending` và `pushed` là metadata của sự kiện cụ thể, không xác nhận cả loại sự kiện hỗ trợ push. “Có tùy chọn” xác nhận contract cài đặt; xác minh Firebase delivery của mọi dòng vẫn **BLOCKED**.

| Event | In-app và metadata | Đích Web | Web Push / quyền / test |
|---|---|---|---|
| Bình luận mới | `NEW_COMMENT`, `source`, `actor_count`, `event_count` | `/comments/:id` hoặc bài viết | PDF tr.26 và tùy chọn `comments`; mock resolver theo target. |
| Phản hồi bình luận | `COMMENT_REPLY`, `source`, `parent_comment_id` | Thread `/comments/:id` | Tùy chọn `replies`; mock thread, fallback và đánh dấu đã đọc. |
| Lời mời kết bạn | `FRIEND_REQUEST`, actor, metadata nhóm | Bạn bè hoặc URL nội bộ hợp lệ | PDF tr.26 và `invitations`; danh sách/mock và tương tác lịch sử. |
| Chấp nhận kết bạn | `FRIEND_ACCEPTED`, actor/USER | Hồ sơ của actor hoặc USER | Tùy chọn `acceptances`; mock chi tiết 200 và URL hồ sơ. |
| Tin nhắn | Không có enum notification riêng; realtime dùng STOMP | Chat hiện hữu, `CONVERSATION` nếu là target hợp lệ | PDF tr.26 nêu push; chưa có contract payload/fixture FCM. STOMP test theo B2. |
| Duyệt câu hỏi | `QUESTION_APPROVED`, QUESTION/SESSION nếu server trả | URL nội bộ hợp lệ hoặc phiên; QUESTION đơn lẻ thiếu route chi tiết | Không thấy tùy chọn riêng; danh mục ACADEMIC có thể cấu hình, mapping gửi chưa xác minh. |
| Báo lỗi câu hỏi | `QUESTION_ERROR_REPORTED`, QUESTION | Mở phiếu trên hàng đợi Lecturer theo quyền lớp/môn | Không có cờ push riêng; mock luồng báo lỗi và kiểm quyền ở Phase 2. |
| Trừ điểm do câu sai | `QUESTION_ERROR_PENALTY` | Chi tiết theo người nhận, mở target khi hợp lệ | Swagger mô tả nhóm detail; chưa có live fixture. |
| Tổng kết Game 5 | `GAME5_SEMESTER_RECAP`, `confirmed_questions` | Chi tiết recap, không công khai trước khi server trả | Chưa xác minh push; cần học kỳ test có kết toán. |
| Trao/thu hồi huy hiệu | `EARNED_BADGE`, `BADGE_REVOKED`, BADGE | `/badges/:id` nếu truy cập được | Chưa xác minh push, đọc UI huy hiệu và resolver. |
| Vinh danh leaderboard | `LEADERBOARD_HONOR`, target/URL | Xếp hạng hoặc bài vinh danh được server dẫn | Chưa xác minh push. Feed có event riêng và mock hiển thị. |
| Kết quả Game 1, 2, 3, 4, 6 | Không có enum kết quả chung; lịch sử dự đoán | `/rewards?tab=predictions` từ UI lịch sử | Chưa có contract push. Mock lịch sử Phase C3. |
| Xem xét báo cáo | `REPORT_REVIEWED`, target tùy sự kiện | Chi tiết hoặc đích nội bộ hợp lệ | Không có tùy chọn riêng; chưa có fixture phát sự kiện. |
| Kiểm duyệt | `MODERATION_NOTICE`, target tùy sự kiện | Chi tiết hoặc đích nội bộ hợp lệ | Swagger mô tả nhóm detail; chưa có fixture nhận, thao tác Admin ngoài phạm vi. |
| Thích bài, bạn bè đăng bài | Không có enum riêng trong notification DTO | Feed/bài viết từ UI | PDF tr.26 nêu push; chưa có contract payload hoặc bằng chứng delivery. |
| Đăng nhập thiết bị khác, cảnh báo tài khoản | Không có enum riêng; danh sách thiết bị là API độc lập | Cài đặt thiết bị khi người dùng tự mở | PDF tr.26,36 nêu cảnh báo; chưa có payload hoặc môi trường kiểm chứng. |

### Cấu hình và quyền riêng tư

- Bản build dùng các biến `VITE_FIREBASE_*` trong [mẫu môi trường](../frontend/.env.example). File `.env` local chưa có giá trị cho cả năm biến Firebase Web. Cần origin HTTPS staging, Firebase Web app đúng dự án, sender ID và Web Push VAPID public key khớp với bên gửi. Không nhúng khóa máy chủ hay service-account.
- Worker được Vite đóng gói cùng origin, mặc định scope thư mục chứa script. Worker phát tín hiệu làm mới khi foreground, hiển thị tiêu đề/nội dung chung khi background và mở hộp thông báo khi nhấn. Đích sâu chỉ được lấy qua API có xác thực vì chưa có contract FCM chứa ID/URL và định danh người nhận. Cần kiểm scope thực tế, cập nhật worker cũ và thử thông báo tồn hàng đợi trên staging.
- Deny/thu hồi quyền được đối chiếu khi focus. Mỗi đăng ký được gắn với tài khoản hiện tại trong browser storage; việc gửi API vẫn dùng quyền phiên. Logout hạ quyền hiển thị worker trước khi gỡ FID. Nội dung payload riêng không được dùng để dựng thông báo hệ điều hành.
- RT38 giữ `sound_enabled` như giá trị cấu hình. PDF tr.26/29 nêu âm mặc định/giọng thu âm; chưa có contract tải và chọn âm tùy biến, và chưa nghiệm thu chính sách âm thanh hệ điều hành trên Web.

### Kết quả và coverage

- Transport và call site giữ **156/157**. Functional F **68/157 → 69/157 (43,3% → 43,9%)**, nhóm thông báo/settings **1/6 → 2/6**. Chỉ GET danh sách thông báo chuyển P → F. FID, ghi cài đặt và read-all giữ P; chi tiết giữ B.
- Build, lint, typecheck, inventory 191 operation và kiểm 56 DTO đều PASS. Playwright UI mock **338 PASS, 0 FAIL**, 169 ca mỗi viewport, gồm bốn lượt của hai ca C2 mới.
- Live **BLOCKED**. Hai lượt kiểm qua mạng được phép nhận HTTP 502 tại OpenAPI, lượt kiểm `GET /notifications` ẩn danh cũng nhận 502. Không gửi credentials, không chạy lại 23 ca B5, C1/C3 hoặc mutation fixture. Firebase staging, quyền hai role và delivery thật chưa có kết quả C2.
- Fixture cần có hộp thư riêng của Student/Lecturer, đủ ba nhóm detail Swagger mô tả, tác nhân tương tác xã hội riêng và origin/firebase có thể gửi thử foreground/background và sau logout.

File thay đổi gồm AppShell, NotificationsPage, SettingsPage, WebPushSettings, webPush, pushState, pushWorker, test Playwright `notifications-phase-c2.spec.ts` và bốn tài liệu audit.

## Phase C4 · AI refinement và đối sánh câu hỏi

Đối chiếu [Swagger v2](source/openapi_v2.json), [đề bài tr.31–32,38,45,53,111–115](source/requirements.pdf), [RT33–RT34](REQUIREMENT_TRACEABILITY_MATRIX.md) và [kế hoạch](REMAINING_IMPLEMENTATION_PLAN.md). OpenAPI công khai trên backend trả 200 khi kiểm lại; ba operation AI cùng sáu schema AI/audit/đối sánh được so sánh trùng snapshot.

| Operation | Trạng thái | Contract và triển khai |
|---|---|---|
| `POST /questions/{questionId}/ai-refine` | **PARTIALLY_IMPLEMENTED** · UI mock đạt, live thiếu fixture | Prompt trim, tối đa 1.000 ký tự và cần nội dung để gửi. Từ lượt sau gửi `previous_edit_log_id` của bản đã lưu, thuộc cùng người duyệt và câu hỏi theo Swagger. `AiRefineResponse` không trả `chat_session_id` và chưa có API cấp ID, vì vậy frontend không truyền ID hội thoại. UI giữ prompt và bản gần nhất khi lỗi, hiển thị bản gốc và đề xuất, đáp án/ảnh phương án, lời giải, từ chối và audit. 400/403/404/409 xử lý mà không tự kết luận 403 từ quyền hay chính sách đối với refine. |
| `POST /questions/{questionId}/ai-apply` | **PARTIALLY_IMPLEMENTED** · UI mock đạt, live thiếu fixture | Chỉ gửi edit log đang hiện, chỉ apply khi có nội dung hợp lệ và xác nhận ACK, hỗ trợ discard bằng `approve: false`. Dùng DTO đọc trạng thái APPLIED/DISCARDED, từ chối kết quả lệch câu hỏi hoặc thiếu xác nhận thành công tương ứng. 403/404 chặn thao tác trên đề xuất, 409 tách trạng thái phiên đã chốt hoặc log đã xử lý, 412 giữ prompt và đề xuất để đối chiếu, 422 bỏ ACK để rà lại. Sau 412 có thao tác tải câu hiện tại, giữ prompt và bỏ bản cũ sau khi tải thành công. Sau APPLIED đọc lại phiên đang mở và làm mới cache học thuật. |
| `POST /questions/{questionId}/ai-refine/stream` | **REQUIREMENT_UNCLEAR / Phase D** | C4 giữ luồng đồng bộ. Swagger nêu SSE `data:` chứa JSON `{type,data}`: `proposal` là preview chưa qua BTProp, `complete` là kết quả đã kiểm và lưu, `error` có `data.message`. Cần schema từng event, ID log hợp lệ xuất hiện ở event nào, thứ tự/idempotency, xử lý disconnect giữa preview/complete và hủy client/server. Proxy hiện gom `arrayBuffer()` rồi gửi, chưa chuyển tiếp stream hay truyền tín hiệu đóng từ client sang upstream. |
| `GET /lecturer/sessions/{sessionId}/questions/{questionId}/duplicate-matches` | **PARTIALLY_IMPLEMENTED** | UI hiển thị câu đối sánh, ảnh, đáp án và lời giải. `DuplicateWarning` của phiên cung cấp phạm vi, loại kết quả, tầng dò, similarity, Hamming và URL bằng chứng. Các trường tùy chọn chỉ hiển thị khi có; metric Hamming hiển thị theo đơn vị từ backend, không quy đổi sang phần trăm. |
| `POST /lecturer/questions/{questionId}/retry-duplicate-check` | **PARTIALLY_IMPLEMENTED** | Chỉ hiện theo `can_retry_duplicate_check` trong phiên chưa chốt. Sau yêu cầu thành công báo đã xếp hàng, chặn gửi lại ở modal hiện tại. Đọc lại đối sánh và làm mới cache; giảng viên tải lại phiên để kiểm kết quả xử lý bất đồng bộ. |
| `POST /lecturer/sessions/{sessionId}/questions/{questionId}/duplicate-matches/{matchId}/resolve` | **PARTIALLY_IMPLEMENTED** | Dùng `bank_action` và trạng thái withdrawn/review_requested. Hai thao tác WITHDRAW/REQUEST_REVIEW có xác nhận và lý do riêng. Quyết định câu trong ngân hàng độc lập với duyệt câu đang đề xuất. Mock hai hành động; live thiếu fixture cạnh tranh và dữ liệu có thể dọn. |

**Ranh giới triển khai.** Frontend trình bày kết quả BTProp, Trigram, pHash, embedding văn bản/hình ảnh và dữ liệu đối sánh do máy chủ trả. Việc tạo vector, kiểm định, chọn mức tương đồng và cập nhật ngân hàng thuộc backend. UI route giới hạn Lecturer và API kiểm scope lớp/môn. Đề xuất nằm trong state modal đến khi áp dụng; khi APPLIED, nội dung hiển thị lấy lại từ phiên thay vì chép trực tiếp bản preview. UI không hiển thị trường tác giả khai nguồn LLM và không ghi log prompt hay token.

### Kiểm thử và điều kiện còn thiếu

| Nhóm | Kết quả |
|---|---|
| B5 · 23 ca thiếu JWT | **PASS 23/23** trên backend thực, đều trả HTTP 401. Riêng Student bị chặn API đề thi 403/1009, Lecturer đọc danh sách và chi tiết đề 200/1000. Response mẫu chi tiết không chứa `source`, `source_url` hoặc `llm_generated` ở các câu trả về. Cả hai đọc video 200. Export, vòng đời upload và tạo đề không chạy trong lượt này. |
| C1 · Tìm kiếm | **PASS đường đọc** cho Student và Lecturer. Cả hai nhận kết quả hỗn hợp ALL (QUESTION, USER, SESSION), USER có dấu và không dấu có dữ liệu, SUBJECT 200 rỗng với từ khóa thử, và đọc lịch sử tìm kiếm 200. Chưa kiểm relevance, full-text đảo từ hoặc SUBJECT có dữ liệu. |
| C2 · Thông báo | **PASS** list/settings/devices 200 trên hai role. **FAIL đối với GET detail của các ID mẫu** trong danh sách, 404/1012 cho NEW_COMMENT, COMMENT_REPLY, FRIEND_ACCEPTED và QUESTION_ERROR_REPORTED. Kết quả phù hợp giới hạn được gợi ý trong Swagger, chưa xác nhận nhóm tổng kết/trừ điểm/kiểm duyệt. Ghi notification/FCM vẫn BLOCKED do thiếu fixture và staging. |
| C3 · Game | **PASS đường đọc** check-in, lớp Game 1, lịch sử, leaderboard và leaderboard search trên hai role. Active session trả HTTP 200/code 9994: không có fixture phiên mở. Điểm, ghi dự đoán và quyết toán chưa chạy. |
| C4 · AI và dò trùng thật | **BLOCKED**. Backend đã phản hồi API và đăng nhập Student/Lecturer. Chưa có câu hỏi có thể refine/apply/discard, cặp văn bản và ảnh có kết quả chuẩn, hai người duyệt để tạo version conflict, hoặc thiết lập AI/BTProp staging có thể dọn. Không gọi POST AI hay mở phiên nghiệp vụ có sẵn để thử. |

Build, lint, typecheck, inventory 191 operation và kiểm 65 DTO đều **PASS**. Toàn bộ Playwright UI **344 PASS, 0 FAIL** gồm 172 ca mỗi viewport và 6 lượt của 3 ca C4 mới. Mock C4 kiểm so sánh bản gốc và bản mới, trường BTProp, nối tiếp bằng edit log, lần refine lỗi giữ bản cũ, reset ACK khi có bản mới hoặc 422, apply đúng ID, 412 và tải lại giữ prompt, 403, hiển thị similarity/Hamming và retry một lần. Hồi quy giữ các ca Student bị chặn ở route Lecturer, duyệt câu hỏi và hai action xử lý xung đột. [Test C4](../frontend/tests/e2e/ai-phase-c4.spec.ts) · [Audit và apply thành công](../frontend/tests/e2e/acceptance-v2.spec.ts#L196).

Functional F Web **69/157 → 69/157 (43,9%)**, transport/call site **156/157 → 156/157**. Nhóm AI giữ **0/3 F** vì hai API ghi chưa nghiệm thu live và SSE thuộc Phase D. Nhóm duyệt/dò trùng giữ **0/9 F**, chưa có chứng cứ live cho xử lý kết quả và thay đổi ngân hàng.

### File thay đổi

- UI và style: `frontend/src/features/academic/QuestionActions.tsx`, `ReviewPages.tsx`, `types.ts` và `frontend/src/academic.css`.
- DTO: `docs/analysis/generate-v2-types.py` và `frontend/src/lib/contracts/v2.ts`.
- Test: `frontend/tests/e2e/ai-phase-c4.spec.ts` và `acceptance-v2.spec.ts`.
- Audit: `docs/API_CHECKLIST.md`, `FULL_API_AUDIT.md`, `FUNCTIONAL_GAP_REPORT.md`, `REQUIREMENT_TRACEABILITY_MATRIX.md`.

## Phase C5 · Huy hiệu, trải nghiệm và yêu cầu phi chức năng Web

Đối chiếu [Swagger v2](source/openapi_v2.json), [đề bài tr.18,27–28,35–39,66](source/requirements.pdf), [RT46–RT49](REQUIREMENT_TRACEABILITY_MATRIX.md) và [kế hoạch](REMAINING_IMPLEMENTATION_PLAN.md).

| Operation | Trạng thái | Bằng chứng C5 |
|---|---|---|
| `GET /badges` | **FULLY_IMPLEMENTED** | Danh mục giữ `active:false` và ghi rõ đã ngừng trao. Nếu đọc quyền sở hữu thành công, phân biệt Đã đạt/Chưa đạt bằng tập `badge_id` từ collection cá nhân. Live 200 ở cả hai role, tám mục, một mục ngừng trao. |
| `GET /badges/me` | **FULLY_IMPLEMENTED** | Hồ sơ cá nhân dẫn tới bộ sưu tập. Kiểm lại khi vào màn; điểm danh làm mới cache bộ sưu tập. Live 200 với danh sách trống ở hai tài khoản. Mock có mục đã đạt và chứng minh active độc lập với quyền sở hữu. |
| `GET /badges/users/{userId}` | **FULLY_IMPLEMENTED** | Hồ sơ công khai dẫn đến collection theo ID; refresh theo đích và không hiển thị cache đã bị 403. Student và Lecturer đọc được hồ sơ và collection của nhau, collection trống. Mock kiểm nhánh quyền bị thu hồi sau khi đã có cache. |
| `GET /badges/{badgeId}` | **FULLY_IMPLEMENTED** | Đọc cấp, tiêu chí, số người đạt khi có; 404 hiển thị huy hiệu không còn khả dụng. Bảng tin mở đúng BADGE theo target ID, thông báo tiếp tục dùng resolver có kiểm quyền. Live chi tiết 200 và tiêu chí COUNTER_THRESHOLD ở cả hai role. |

Swagger dùng `active:false` cho danh mục ngừng trao. Huy hiệu của người dùng bị thu hồi phải phản ánh trong collection server và sự kiện `BADGE_REVOKED` nếu backend phát. Hai trạng thái có ý nghĩa riêng. Fixture đã có huy hiệu và sự kiện thu hồi thật vẫn thiếu. Không có luồng ghi huy hiệu riêng Admin.

### Responsive, accessibility, cache và hiệu năng

- Ma trận Playwright đo **25 màn/trạng thái chung, bảy màn học thuật Student và 13 màn học thuật Lecturer** ở **320, 393, 699, 700, 1024 và 1440 px**, cả light/dark. Màn chung gồm feed, social, chat, thông báo, video, minigame, xếp hạng, huy hiệu và cài đặt. Kiểm document không tràn ngang, main có chiều rộng hữu dụng và nằm trong viewport. Modal AI được kiểm riêng ở chiều cao 440 px, xác nhận không tràn và Escape trả focus. Hồi quy rail/dock, thứ tự link và breakpoint giữ các assertion riêng.
- Chữ phụ dark mode trên bề mặt input tăng tương phản từ khoảng **3,44:1 lên 5,36:1**. Test đo ngưỡng 4,5:1 cho token chữ phụ trên nền chính, surface và input ở cả hai theme. Modal dùng dynamic viewport height và vòng Tab chỉ xét control khả dụng, bỏ qua phần tử ẩn hoặc disabled. Đây là bằng chứng theo các token và luồng đã chọn; audit WCAG đầy đủ và thiết bị thật còn chờ.
- Mất mạng có thông báo trạng thái. Mutation không tự treo để gửi khi mạng trở lại, và không retry lỗi mạng. 502/503/504 có thông báo máy chủ tạm không khả dụng. Refresh tạm lỗi mạng/5xx giữ phiên và bản nháp để thử lại; refresh bị từ chối vẫn kết thúc phiên. Khi API trả 401 rồi refresh thành công, replay xác thực hiện có vẫn chỉ một lần. Mock kiểm giữ draft bài viết, lỗi refresh, chủ động retry và không gửi ngầm khi reconnect.
- Giữ TanStack Query trong bộ nhớ với TTL mặc định 60 giây, query key theo tài nguyên/bộ lọc và xóa cache khi login/logout. API client bỏ phản hồi từ phiên cũ. C5 bổ sung kiểm quyền cache cho các nhánh feed, unread/list thông báo và badge public có tái xác minh. Tìm kiếm và bộ lọc dùng URL ở các trang đã thiết kế như vậy. PDF nói cache chỉ trang chủ, gesture kéo để refresh/tải thêm, và Redis. Web hiện dùng bộ nhớ tạm và điều khiển nút; phạm vi áp dụng gesture/cache cho Web cần xác nhận. Redis và mã hóa dữ liệu lưu trữ thuộc backend, chưa có bằng chứng.
- Chat được tách khỏi chunk khởi động; luồng nhắn tin và STOMP giữ nguyên. Đo bundle production cùng quy trình C4 cho thấy chunk entry giảm từ 428,21 xuống 398,25 kB thô (gzip 128,26 xuống 120,20 kB). Tiếp tục tải chậm các route học thuật đã tách và giữ xử lý media/phân trang hiện hành. Feed lấy chi tiết khi metadata không chứa đủ DTO. Subscription/timer STOMP có cleanup và reconcile khi kết nối lại, được kiểm bằng mock và probe thật.

### Kiểm thử mock, backend thật và fixture

Build, lint, typecheck, inventory 191 operation và validation 68 DTO đều **PASS**. Lượt toàn bộ UI chạy 354 ca, 352 PASS và hai lượt của cùng test hồ sơ còn chờ nội dung lỗi 503 cũ. Cập nhật assertion để kiểm tra thông báo mới và giữ nguyên bước Thử lại. Chạy lại toàn bộ nhóm hồ sơ **14 PASS** trên desktop/mobile. Kết quả gộp trên cùng bản ứng dụng là 354/354 ca UI đã qua. Năm ca C5 mới đều qua trên cả hai project.

| Nhóm kiểm thử | Kết quả |
|---|---|
| Playwright API được phép | **61 PASS, 1 SKIP**. Gồm đăng nhập test, profile, WEB refresh, logout, các GET an toàn và 23 guard thiếu JWT. Skip thành viên nhóm vì không có hội thoại GROUP trong fixture đọc. Các suite ghi chưa có fixture dọn và ca sai mật khẩu trên tài khoản dùng chung không chạy. |
| Huy hiệu và hồ sơ | **PASS** bốn operation, hồ sơ chéo Student/Lecturer cùng quyền của hai tài khoản test. **BLOCKED** nhánh huy hiệu đã đạt/thu hồi thực và hồ sơ bị giới hạn quyền, do collection trống và thiếu fixture. |
| Khôi phục phiên và STOMP | **PASS** probe browser qua localhost:5173: cookie HttpOnly, reload nhận refresh 200; CONNECTED rồi SUBSCRIBE, chủ động đóng socket test và nhận lại CONNECTED/SUBSCRIBE, logout 200. Không mở hội thoại. Project realtime ban đầu SKIP vì thiếu env origin; lượt cấu hình localhost đầu timeout trước CONNECTED/SUBSCRIBE và chạy lại **1 PASS**. |
| B5 đọc và export | **PASS** exam list/class list, export đề PDF/XLSX và ngân hàng PDF trả URL tải; lọc video theo môn trả 200 và một mục trên tài khoản thử. Chỉ kiểm response cấp URL, chưa tải/kiểm nội dung tệp ở lượt này. Tạo đề và upload cần fixture có cleanup. |
| C1–C4 còn tồn | Đọc feed/search, thông báo và game có bằng chứng trong suite đọc và C4. Detail thông báo 404/1012 giữ lỗi đã xác minh C4; push delivery, kết toán game, refine/apply và dò trùng thật vẫn **BLOCKED** vì thiếu staging hoặc fixture. |

**Coverage.** Functional F Web giữ **69/157 (43,9%)** và transport/call site giữ **156/157**. Bốn API huy hiệu vốn đã F; C5 bổ sung UI và kiểm chứng. RT47 cosmetics giữ phạm vi tùy chọn, sort/filter còn Phase D và giao dịch cần ví riêng reset. RT48/RT49 còn yêu cầu PDF cần xác nhận, kiểm thiết bị thật và các dữ liệu backend hạn chế quyền.

### File thay đổi

- Huy hiệu và điều hướng: `BadgePages.tsx`, `RewardsPages.tsx`, `FeedPage.tsx`, `NotificationsPage.tsx`.
- Shell, lỗi, modal và style: `App.tsx`, `AppShell.tsx`, `Modal.tsx`, `api.ts`, `main.tsx`, `styles/components.css`, `styles/tokens.css`.
- DTO: `docs/analysis/generate-v2-types.py`, `frontend/src/lib/contracts/v2.ts`.
- Test: `acceptance-v2.spec.ts`, `academic.spec.ts`, `profile.spec.ts`, `experience-phase-c5.spec.ts`.
- Audit: `API_CHECKLIST.md`, `FULL_API_AUDIT.md`, `FUNCTIONAL_GAP_REPORT.md`, `REQUIREMENT_TRACEABILITY_MATRIX.md`.
