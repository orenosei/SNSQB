# SNSQB · API Web cho sinh viên và giảng viên

Bộ test độc lập viết mới bằng TypeScript và Playwright. Không import bộ test trước đó. Chỉ dùng HTTP thật, mặc định tại https://hieudv.id.vn/api/v1. Các ca đăng nhập và đăng xuất có tạo và kết thúc phiên.

## Chạy trên Windows

Dùng Node.js 22.14 trở lên. Giải nén ZIP, tại thư mục có README mở PowerShell.

```powershell
Set-Location frontend
npm install
Copy-Item env.example .env
Copy-Item plan.example.json plan.local.json
notepad .env
```

Điền EMAIL và PASSWORD cho sinh viên thứ nhất, PEER cho sinh viên thứ hai, LECTURER cho giảng viên. Tất cả dùng tiền tố SNSQB_TEST_. Đặt mật khẩu trong dấu nháy kép nếu có ký tự #. Không đưa hai tệp riêng tư lên Git. Không thay URL bằng tên miền không tin cậy.

```powershell
npm run check
npm run list
npm run test:login
npm run test:api
```

Lệnh test:login mặc định chạy ba đăng nhập thật. Đặt SNSQB_TEST_VALIDATION=1 để chạy thêm 17 ca kiểm tra dữ liệu DN-04 đến DN-20. Các ca này dùng dữ liệu tổng hợp, có thể chịu giới hạn tần suất. Xem từng ca và tổng hợp ở terminal và test-results-api/report.md. Báo cáo được thay ở lần chạy tiếp theo. Không cần cài trình duyệt. Để lọc theo mã dùng npm run test:api -- -g "DN-04". Nếu DNS không hoạt động, kiểm tra kết nối máy chạy Node tới tên miền trên.

## Đọc và mở rộng

- API-matrix.csv chỉ ra mẫu URL, vai trò, chế độ và biến cần cho từng thao tác. Swagger-live.md ghi kết quả riêng qua trình duyệt.
- Mỗi scenario trong tests/api/*.spec.ts là một ca cơ sở. Ví dụ API-014 lấy bài theo postId rồi đối chiếu post_id. Dấu $ trong đối tượng là biến được thay lúc chạy. Các trường equal phải đúng giá trị. client.ts tạo request và kiểm tra HTTP. contract.ts kiểm tra mã nghiệp vụ, kiểu, các trường lồng nhau và luồng SSE. Đây là kiểm tra một phần OpenAPI, không phải bộ kiểm định JSON Schema toàn phần.
- login.spec.ts kiểm tra đăng nhập. access.spec.ts kiểm tra thiếu xác thực, phân trang, quyền và hồ sơ. flows.spec.ts kiểm tra các chuỗi có nhiều bước. Playwright có thể nhóm ca sinh từ 14 tệp nghiệp vụ về runner.ts do vị trí khai báo test chung.
- 215 ca gồm 160 ca cơ sở, 20 đăng nhập, 26 ca thiếu xác thực, 1 ca đối chiếu hai sinh viên, 4 ca phân trang, 1 ca quyền chọn kỳ và 3 luồng. Một số thao tác chỉ có một ca cơ sở. Đây không phải 215 ca đã đạt.
- Giới hạn hợp đồng cần đối chiếu khi có dữ liệu. DELETE /users/me/deletion tạm kỳ vọng 200 vì snapshot chỉ ghi lỗi 409. GET /games/prediction/active-session bỏ qua khi không có phiên (200 mã 9994 hoặc 404). GET /conversations/hidden kỳ vọng 403 ở phiên chưa mở khóa. Không có lịch thi đấu hoặc thông tin đầu vào thì không thể xác minh nhánh thành công.

## Dữ liệu và quyền ghi

Trong plan.local.json điền values với ID số thật trên dữ liệu kiểm thử. Ví dụ subjectId là ID môn, courseClassId là ID lớp, questionId là ID câu. uploadId là UUID, updatedAt là thời điểm ISO của bản câu hỏi. Có thể đặt overrides riêng theo đúng chuỗi method và path. Thiếu dữ liệu sẽ ghi Bỏ qua. Các ca không giả định thứ tự chạy. Chọn ID khác nhau cho các thao tác xung đột như duyệt và từ chối, xóa và sửa.

Mặc định không sửa dữ liệu nghiệp vụ. Chỉ bật SNSQB_TEST_ALLOW_WRITES=1 và khai báo từng khóa trong writes khi có dữ liệu dùng riêng. Không có tùy chọn bật tất cả. Ví dụ sau chỉ cho phép luồng bài viết tự dọn. Dùng npm run test:api -- -g "BV-01".

```json
{
  "values": {},
  "writes": ["FLOW private-post"],
  "overrides": {}
}
```

Hai luồng khác là FLOW video và FLOW hidden-chat (cần SNSQB_TEST_PIN). Từng thao tác đơn lẻ dùng đúng tên trong cột Operation. Thao tác đơn có thể để lại dữ liệu, gửi thông báo, trừ điểm, tiêu hao lượt AI hoặc thay đổi quan hệ. Tự chuẩn bị và hoàn nguyên dữ liệu riêng. Các biến OTP, PIN, NEW_PIN, NEW_PASSWORD dùng tiền tố SNSQB_TEST_. Không dùng tài khoản đang học cho yêu cầu xóa hay đổi mật khẩu. Hai ca này còn cần DISPOSABLE_ACCOUNT=1 với cùng tiền tố. Nếu mất kết nối sau yêu cầu xóa phải kiểm tra lại lịch xóa. Đổi mật khẩu thành công sẽ làm thông tin đăng nhập cũ hết hiệu lực.

## Tích hợp vào repo

Có thể chạy ngay tại thư mục giải nén. Nếu tích hợp, sao lưu thư mục frontend/tests/api cũ ở ngoài cây tests, rồi thay bằng đúng thư mục frontend/tests/api trong ZIP. Giữ package.json và playwright.config.ts của dự án. Chạy từ frontend của dự án bằng npm run test:api -- --workers=1 --reporter=./tests/api/reporter.ts. Không chép đè cấu hình toàn dự án bằng cấu hình độc lập.
