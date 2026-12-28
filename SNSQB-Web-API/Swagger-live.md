# SNSQB · Kết quả trực tiếp trên Swagger UI

28/12/2026 · https://hieudv.id.vn/api/v1 · Web

Các dòng dưới ghi nhận thao tác thực hiện từ Swagger, không phải kết quả chạy Playwright. Hai sinh viên có ID khác nhau. Đã đăng xuất cả ba phiên. Không lưu cookie, thông tin cá nhân hay token.

| Vai trò | Yêu cầu | HTTP | Mã | Ghi nhận |
|---|---|---:|---:|---|
| SV1 | POST /auth/login | 200 | 1000 | STUDENT |
| SV1 | GET /users/me | 200 | 1000 | STUDENT |
| SV1 | GET /users/me/deletion | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /posts/me | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /video-posts | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /friendships | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /friendships/requests/received | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /friendships/requests/sent | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /follows/followers | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /follows/following | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /blocks | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /conversations | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /conversations/group/candidates | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /conversations/group/invitations | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /conversations/hidden | 403 | 2411 | Kho ẩn chưa mở PIN, đúng kỳ vọng |
| SV1 | GET /notifications | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /settings/push | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /activity-feeds | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /activity-feeds/new-count | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /subjects | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /sessions/my-enrolled-course-classes | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /sessions/my-submissions | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | GET /sessions/practice-catalog | 200 | 1000 | Nhận phản hồi thành công |
| SV1 | POST /auth/logout | 200 | 1000 | Nhận phản hồi thành công |
| SV2 | POST /auth/login | 200 | 1000 | STUDENT |
| SV2 | GET /users/me | 200 | 1000 | STUDENT |
| SV2 | GET /games/check-in | 200 | 1000 | Nhận phản hồi thành công |
| SV2 | GET /games/leaderboard | 200 | 1000 | Nhận phản hồi thành công |
| SV2 | GET /games/my-predictions | 200 | 1000 | Nhận phản hồi thành công |
| SV2 | GET /games/prediction/active-session | 200 | 9994 | Không có phiên đang mở, chưa kiểm tra được dữ liệu phiên |
| SV2 | GET /games/prediction/game-1/classes | 200 | 1000 | Nhận phản hồi thành công |
| SV2 | GET /badges | 200 | 1000 | Nhận phản hồi thành công |
| SV2 | GET /badges/me | 200 | 1000 | Nhận phản hồi thành công |
| SV2 | GET /cosmetics/my-inventory | 200 | 1000 | Nhận phản hồi thành công |
| SV2 | GET /cosmetics/shop | 200 | 1000 | Nhận phản hồi thành công |
| SV2 | GET /search | 200 | 1000 | Nhận phản hồi thành công |
| SV2 | GET /search/saved | 200 | 1000 | Nhận phản hồi thành công |
| SV2 | GET /devices | 200 | 1000 | Nhận phản hồi thành công |
| SV2 | GET /games/error-reports/mine | 200 | 1000 | Nhận phản hồi thành công |
| SV2 | POST /auth/logout | 200 | 1000 | Nhận phản hồi thành công |
| GV | POST /auth/login | 200 | 1000 | LECTURER |
| GV | GET /users/me | 200 | 1000 | LECTURER |
| GV | GET /lecturer/course-classes | 200 | 1000 | Nhận phản hồi thành công |
| GV | GET /lecturer/course-classes/lecturers | 200 | 1000 | Nhận phản hồi thành công |
| GV | GET /lecturer/course-classes/my-classes | 200 | 1000 | Nhận phản hồi thành công |
| GV | GET /lecturer/sessions/reviewable | 200 | 1000 | Nhận phản hồi thành công |
| GV | GET /lecturer/exams/my-exams | 200 | 1000 | Nhận phản hồi thành công |
| GV | GET /games/error-reports | 200 | 1000 | Nhận phản hồi thành công |
| GV | GET /games/error-reports/counts | 200 | 1000 | Nhận phản hồi thành công |
| GV | POST /auth/logout | 200 | 1000 | Nhận phản hồi thành công |

## Kiểm tra thêm

- Hồ sơ không kèm token trả mã 9998. Trình duyệt hiển thị nội dung JSON, không xác nhận mã HTTP của lần này.
- Ứng viên nhóm với conversation_id=42 do Swagger gợi ý trả 404 / 2405. Bỏ ID và bộ lọc ví dụ trả 200 / 1000.
- Bảng xếp hạng có anchor_user_id và con trỏ cùng lúc, lịch sử dự đoán, danh sách đề và phiên duyệt có cả after và before trả 400 / 1004. Khi bỏ tham số ví dụ xung đột, cả bốn trả 200 / 1000.
- Giảng viên chọn semester_id cho danh sách lớp chung nhận 403 / 1009. Bỏ semester_id trả 200 / 1000.

## Phạm vi

44 method + path riêng biệt đã nhận phản hồi. 116 thao tác còn lại chưa xác minh trực tiếp. Không suy ra đã đạt mọi assertion về cookie, trường dữ liệu hay phân quyền. Các yêu cầu GET có thể dùng giá trị mẫu của Swagger.

Playwright trong môi trường soạn mã gặp ENOTFOUND hieudv.id.vn ở ba lần thử đăng nhập và một lần gọi hồ sơ không token. Đây là lỗi trước khi nhận phản hồi HTTP. Không tính kết quả đó vào bảng trên.
