# SNSQB Frontend

Frontend client cho mạng xã hội và ngân hàng câu hỏi trắc nghiệm sinh viên SNSQB.

> **Ghi chú:** Thư mục `frontend_sample/` là tài liệu mẫu tham khảo nội bộ và không nằm trong luồng build của dự án.

## Khởi chạy cục bộ

Yêu cầu: **Node.js 22.12+** và **npm**.

```sh
npm ci
cp .env.example .env
npm run dev
```

Mở `http://localhost:5173` hoặc `http://127.0.0.1:5173`. Vite dừng nếu cổng 5173 đang bận. Hãy dùng phiên Vite hiện tại của dự án hoặc giải phóng cổng đó. Origin ở cổng khác cần được backend cho phép.

REST Web luôn gọi qua `/api/v1` cùng origin để Chromium chấp nhận cookie refresh `SameSite=Strict`. Trong `.env`, `VITE_API_BASE_URL` chỉ là tùy chọn cho địa chỉ SockJS.

Khi deploy lên Vercel, cấu hình reverse proxy trong `vercel.json` và `api/proxy.js` sẽ chuyển tiếp các request `/api/v1/*` về backend để xử lý CORS.

## Kiểm thử và Build

```sh
npm run typecheck    # Kiểm tra kiểu TypeScript
npm run build        # Build production vào dist/
npm run test:e2e     # Chạy kiểm thử giao diện E2E Playwright
npm run test:api     # Chạy kiểm thử kết nối API backend thật
```

## Cấu trúc mã nguồn

- `src/app/`: Điều hướng và App Shell responsive.
- `src/components/`: Các component dùng chung như StickyHeader, TabBar, Modal và Avatar.
- `src/features/`: Các module tính năng (auth, profile, social posts, academic, chat, course-classes, devices, notifications,...).
- `src/lib/`: Khởi tạo Axios client, xử lý token và API boundary.
- `src/styles/tokens.css`, `src/styles/shell.css`: Token giao diện và bố cục dùng chung.

## Quy chuẩn giao diện

- App Shell giữ cùng đường biên trái và thanh điều hướng giữa các route. Desktop dùng sidebar 260 px và shell tối đa 1520 px. Giữ breakpoint thu gọn ở 1280 px và chuyển sang điều hướng mobile dưới 700 px.
- Dùng bố cục Social cho các trang cộng đồng. Giữ cột chính tối đa 640 px và chỉ đưa vào cột phụ những widget phù hợp với vai trò. Dùng Workspace tối đa 1200 px cho học tập, quản lý và cài đặt. Các màn hình theo ngữ cảnh dùng panel khoảng 256 px trên desktop. Tin nhắn dùng bố cục hai vùng trong cùng App Shell.
- Hai vai trò dùng chung các trang và component mạng xã hội. Điều kiện về quyền, hành động, loại nội dung và dữ liệu được xử lý tại các điểm kiểm tra hiện có.
- Dùng StickyHeader và các token hiện có cho căn lề, typography và kích thước control. Tab cấp module dùng chỉ báo gạch chân. Bộ chuyển chế độ dùng nền active. Giới hạn chiều rộng văn bản trong component khi cần đọc dễ hơn và giữ đường biên workspace theo App Shell.
- Giữ nội dung trợ giúp khi nó giải thích một thao tác, dữ liệu hoặc hệ quả mà giao diện chưa thể hiện. Tránh lặp tiêu đề, trạng thái, nhãn trường và nút thao tác. Giữ nhãn truy cập, cảnh báo, lỗi, phản hồi xét duyệt và phân biệt rõ đáp án đề xuất với đáp án đã xác nhận.
- Đo vị trí sidebar, logo và cột chính khi chuyển route ở cùng viewport. Kiểm tra trang ít và nhiều nội dung, trạng thái mở dialog, nội dung dài và màn hình hẹp để phát hiện tràn ngang.

## Web Push

Điền cấu hình ứng dụng Firebase Web của SQB và khóa VAPID công khai theo `.env.example`, sau đó build lại. Trên origin HTTPS, mở **Cài đặt thông báo** và chọn **Đăng ký thiết bị nhận thông báo**. Frontend nhận Firebase Installation ID từ Firebase Messaging rồi gửi ID tới API thiết bị của phiên hiện tại. [Thiết lập Firebase Cloud Messaging cho web](https://firebase.google.com/docs/cloud-messaging/web/get-started)
