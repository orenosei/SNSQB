import { scenario } from "./runner";

// Lấy trạng thái điểm danh hôm nay của người dùng
scenario("GET /games/check-in", "student", "read");

// Điểm danh chuyên cần hàng ngày
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /games/check-in", "student", "write");

// Xem Bảng xếp hạng vinh danh sinh viên
scenario("GET /games/leaderboard", "student", "read", {
  query: {
    period: "SEMESTER"
  }
});

// Tìm người dùng trong bảng xếp hạng
scenario("GET /games/leaderboard/search", "student", "read", {
  query: {
    period: "SEMESTER",
    q: "an"
  }
});

// Lấy lịch sử các lượt dự đoán của tôi
scenario("GET /games/my-predictions", "student", "read");
