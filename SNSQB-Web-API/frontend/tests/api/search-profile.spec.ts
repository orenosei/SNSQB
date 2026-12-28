import { scenario } from "./runner";

// Mỗi ca dùng đúng một method + đường dẫn trong OpenAPI. Ký hiệu $ trỏ tới dữ liệu kiểm thử.

// Tìm kiếm toàn cục đa thực thể
scenario("GET /search", "student", "read", {
  query: {
    query: "học",
    type: "ALL"
  }
});

// Lấy lịch sử tìm kiếm cá nhân & Top từ khóa thịnh hành
scenario("GET /search/saved", "student", "read");

// Ghi nhận một lượt tìm kiếm đã xác nhận
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /search/saved", "student", "write", {
  body: {
    query: "$tag"
  }
});

// Xóa một từ khóa khỏi lịch sử tìm kiếm cá nhân
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /search/saved/{id}", "student", "write", {
  path: {
    id: "$savedSearchId"
  },
  equal: {
    saved_search_id: "$savedSearchId"
  }
});

// Xem hồ sơ công khai của người dùng khác
scenario("GET /users/{userId}", "student", "read", {
  path: {
    userId: "$peerId"
  },
  equal: {
    user_id: "$peerId"
  }
});

// Lấy danh sách bài viết của người dùng khác
scenario("GET /users/{userId}/posts", "student", "read", {
  path: {
    userId: "$peerId"
  }
});

// Xem thống kê quan hệ của một người dùng
scenario("GET /users/{userId}/relationship-stats", "student", "read", {
  path: {
    userId: "$peerId"
  },
  equal: {
    user_id: "$peerId"
  }
});

// Lấy danh sách phiên đề xuất của chính mình theo ID người dùng
scenario("GET /users/{userId}/sessions", "student", "read", {
  path: {
    userId: "$me"
  }
});
