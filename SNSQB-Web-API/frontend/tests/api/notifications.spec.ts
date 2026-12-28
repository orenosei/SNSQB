import { scenario } from "./runner";

// Mỗi ca dùng đúng một method + đường dẫn trong OpenAPI. Ký hiệu $ trỏ tới dữ liệu kiểm thử.

// Lấy danh sách thông báo của tôi
scenario("GET /notifications", "student", "read");

// Đánh dấu tất cả thông báo đã đọc
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /notifications/read-all", "student", "write");

// Xem chi tiết thông báo
scenario("GET /notifications/{id}", "student", "read", {
  path: {
    id: "$notificationId"
  },
  equal: {
    notification_id: "$notificationId"
  }
});

// Đánh dấu một thông báo đã đọc
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /notifications/{id}/read", "student", "write", {
  path: {
    id: "$notificationId"
  },
  equal: {
    notification_id: "$notificationId",
    read: true
  }
});

// Lấy cấu hình nhận thông báo đẩy
scenario("GET /settings/push", "student", "read");

// Cập nhật cấu hình nhận thông báo đẩy
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PUT /settings/push", "student", "write", {
  body: {
    push_enabled: true
  },
  equal: {
    push_enabled: true
  }
});
