# Đối chiếu Swagger v2 với backend thực tế

Đợt nghiệm thu Phase 4 ngày 19/12/2026, host `https://snsqb.duckdns.org/api/v1`. Các bước dưới đây lược bỏ JWT, giá trị cookie, ID thật và dữ liệu người dùng.

| Mục | Kết quả | Ảnh hưởng |
|---|---|---|
| Chi tiết thông báo trả 404 với ID trong danh sách | FAIL với năm loại đã kiểm. BLOCKED với thông báo tổng kết, trừ điểm và kiểm duyệt do thiếu fixture. | Web vẫn có thể mở đích sẵn có từ bản tóm tắt trong danh sách. Truy cập trực tiếp vào ID trả 404 sẽ có trạng thái nội dung không khả dụng. |
| Refresh phiên WEB qua cookie | PASS trên sáu tài khoản và trong Chromium. Cần mô tả rõ cookie trên OpenAPI. | Client và proxy đã đồng bộ theo giao thức được quan sát. |
| Game 1 khi không có phiên mở | PASS đối với trạng thái rỗng trên giao diện. Phiên đủ điều kiện gửi dự đoán vẫn BLOCKED. | Backend trả mã nghiệp vụ `9994` trong HTTP 200. Cần mô tả biến thể này để client phân biệt với lỗi. |
| Lưu từ khóa tìm kiếm | PASS qua POST và DELETE đã được OpenAPI mô tả. | GET tìm kiếm trong lần tái hiện không tự tạo mục đã lưu. Suite cũ kỳ vọng có tác dụng ghi. |
| Ràng buộc phiên đề xuất | PASS sau khi sửa UI và fixture theo Swagger. | Backend từ chối mảng dưới ba câu. Ba câu hợp lệ có thể tạo, sửa và xóa khi phiên còn PENDING. |
| Media trực tiếp và multipart bài giảng | PASS cho hai bài riêng tư test và yêu cầu CORS với `http://localhost:5173`. | Cần kiểm tra lại CORS cho origin phát hành khi có môi trường staging. |
| AI streaming | BLOCKED. Chưa kiểm chứng schema sự kiện và ngữ nghĩa hoàn tất. | Web có luồng tinh chỉnh đồng bộ. |

## Chi tiết thông báo

1. Đăng nhập Web bằng tài khoản fixture, rồi gọi `GET /notifications?limit=30` với Bearer của phiên. Quan sát HTTP 200, mã `1000`, `data.items` và `unread_count`.
2. Chọn `notification_id` từ `data.items`, giữ nguyên Bearer và gọi `GET /notifications/{id}`.
3. Kết quả là HTTP 404, mã `1012`, với tất cả ID đã kiểm của `NEW_COMMENT`, `COMMENT_REPLY`, `FRIEND_REQUEST`, `FRIEND_ACCEPTED` và `QUESTION_ERROR_REPORTED`. Đã kiểm trên cả STUDENT và LECTURER. Phase 3 đã tái hiện thêm với thông báo phát sinh từ fixture riêng.

Swagger mô tả API chi tiết cho các thông báo tổng kết, trừ điểm hoặc kiểm duyệt. Cần backend xác nhận danh sách giá trị `type` được hỗ trợ và response dự kiến khi ID của người gọi thuộc kiểu khác. Với các kiểu được hỗ trợ, kỳ vọng HTTP 200 và `data` theo schema khi chủ sở hữu xem. Với các kiểu còn lại, Swagger nên mô tả rõ trạng thái và mã lỗi. Cần fixture cho ba nhóm được nêu trong mô tả để xác nhận đường 200. Fallback Web giữ nguyên và kết quả API của năm loại đã thử vẫn là FAIL.

## WEB refresh và logout

- `POST /auth/login` với `platform: WEB` trả HTTP 200, mã `1000`, `access_token`, `refresh_token: null` và header `Set-Cookie: refreshToken=<redacted>; Path=/api/v1/auth; HttpOnly; Secure; SameSite=Strict`.
- `POST /auth/refresh` cùng cookie và không có JSON body trả HTTP 200, mã `1000`, JWT truy cập và cookie của phiên. `POST /auth/logout` với phiên test trả HTTP 200 và xóa cookie.
- Swagger cho phép body refresh tùy chọn. Đề nghị bổ sung tên, scope và vòng đời cookie vào các response của Web để làm rõ sự khác biệt so với Native.
- Chromium trên Vite đã kiểm một yêu cầu hồ sơ nhận 401 có kiểm soát, sau đó thực hiện refresh và logout trên backend thật. Proxy Vercel đã được kiểm tra bằng handler cục bộ. Xác nhận cookie trên domain phát hành còn phụ thuộc nghiệm thu staging.

## Các trường hợp contract cần ghi rõ

| Request | Quan sát | Mong đợi |
|---|---|---|
| `GET /games/prediction/active-session` | HTTP 200, mã `9994` khi thời điểm kiểm không có phiên mở. | Swagger mô tả mã nghiệp vụ và envelope rỗng để đọc trạng thái ổn định. |
| `GET /search?q=<marker>`, rồi `GET /search/saved` | Không xuất hiện marker. `POST /search/saved` với `{ "query": "<marker>" }` trả 200, danh sách có marker, và `DELETE /search/saved/{id}` dọn được mục đó. | Các thao tác lưu và xóa đi qua operation riêng theo Swagger. |
| `POST /sessions/propose` với một câu, rồi với ba câu hợp lệ | Một câu trả HTTP 400. Ba câu hợp lệ với `confidence` nguyên từ 0 đến 4 tạo được phiên PENDING, đọc/sửa/xóa được. | Giữ yêu cầu tối thiểu ba câu khi tạo hoặc khi có trường `questions` trong cập nhật. |
| `POST /questions/{questionId}/ai-refine/stream` | OpenAPI mô tả event `proposal`, `complete`, `error` nhưng chưa có schema payload từng event. Chưa gửi request thật. | Cung cấp ví dụ SSE có thể kiểm thử, vòng đời và thời điểm có `edit_log_id`, thứ tự event và hành vi lỗi/ngắt kết nối. |

`POST /friendships/decline` trả HTTP 200, mã `1000` và `data: null`, đúng `GlobalResponseVoid`. Đã xác nhận người nhận hết lời mời và phía gửi hết trạng thái chờ với dữ liệu test. Sửa kiểu trả về và fixture Web vì trước đó suite mong DTO trạng thái ngay trong response.
