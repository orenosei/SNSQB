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

- `src/app/`: Điều hướng (routing), AppShell responsive và animation chuyển trang.
- `src/components/`: Các component dùng chung (Modal, ConfirmDialog, PageHeader, Avatar, ErrorBoundary,...).
- `src/features/`: Các module tính năng (auth, profile, social posts, academic, chat, course-classes, devices, notifications,...).
- `src/lib/`: Khởi tạo Axios client, xử lý token và API boundary.
- `src/tokens.css` & `src/workspace.css`: Design tokens và layout workspace.

## Web Push

Điền cấu hình ứng dụng Firebase Web của SQB và khóa VAPID công khai theo `.env.example`, sau đó build lại. Trên origin HTTPS, mở **Cài đặt thông báo** và chọn **Đăng ký thiết bị nhận thông báo**. Frontend nhận Firebase Installation ID từ Firebase Messaging rồi gửi ID tới API thiết bị của phiên hiện tại. [Thiết lập Firebase Cloud Messaging cho web](https://firebase.google.com/docs/cloud-messaging/web/get-started)
