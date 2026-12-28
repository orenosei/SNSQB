import { scenario } from "./runner";

// Mỗi ca dùng đúng một method + đường dẫn trong OpenAPI. Ký hiệu $ trỏ tới dữ liệu kiểm thử.

// Đổi mật khẩu người dùng
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /auth/change-password", "student", "write", {
  body: {
    old_password: "$password",
    new_password: "$newPassword"
  }
});

// Xác nhận email
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /auth/email-verification/confirm", "student", "write", {
  body: {
    verify_code: "$otp"
  }
});

// Gửi mã xác thực email
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /auth/email-verification/request", "student", "write");

// Web: đăng nhập; có chế độ JSON tương thích tạm thời
scenario("POST /auth/login", "student", "auth");

// Web: đăng xuất và xóa cookie
scenario("POST /auth/logout", "student", "auth");

// Web: refresh cookie; có chế độ JSON tương thích tạm thời
scenario("POST /auth/refresh", "student", "auth");

// Lấy danh sách thiết bị đang đăng nhập
scenario("GET /devices", "student", "read");

// Đồng bộ Firebase Installation ID (FID)
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /devices/fid", "student", "write", {
  body: {
    fid: "$fid"
  }
});

// Hủy đăng ký Firebase Installation ID (FID)
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /devices/fid/unregister", "student", "write", {
  body: {
    fid: "$fid"
  }
});

// Xóa thông tin thiết bị khỏi tài khoản
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /devices/{deviceId}", "student", "write", {
  path: {
    deviceId: "$deviceId"
  }
});

// Đăng xuất thiết bị chỉ định
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /devices/{deviceId}/logout", "student", "write", {
  path: {
    deviceId: "$deviceId"
  }
});

// Yêu cầu xóa tài khoản sau 30 ngày
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /users/me", "student", "write", {
  equal: {
    can_cancel: true
  }
});

// Lấy hồ sơ cá nhân của tôi
scenario("GET /users/me", "student", "read", {
  equal: {
    user_id: "$me"
  }
});

// Cập nhật hồ sơ cá nhân
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PUT /users/me", "student", "write", {
  body: {
    bio: "$tag"
  },
  equal: {
    bio: "$tag"
  }
});

// Hủy yêu cầu xóa tài khoản
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /users/me/deletion", "student", "write", {
  equal: {
    can_cancel: false
  }
});

// Xem lịch xóa tài khoản
scenario("GET /users/me/deletion", "student", "read");
