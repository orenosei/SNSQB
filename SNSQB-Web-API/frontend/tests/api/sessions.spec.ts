import { scenario } from "./runner";

// Lấy danh sách lớp học phần người dùng đang tham gia
scenario("GET /sessions/my-enrolled-course-classes", "student", "read");

// Lấy danh sách phiên đề xuất của chính mình
scenario("GET /sessions/my-submissions", "student", "read", {
  query: {
    limit: 10
  }
});

// Xóa phiên đề xuất của chính mình
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /sessions/my-submissions/{sessionId}", "student", "write", {
  path: {
    sessionId: "$sessionId"
  }
});

// Xem chi tiết phiên đề xuất của chính mình
scenario("GET /sessions/my-submissions/{sessionId}", "student", "read", {
  path: {
    sessionId: "$sessionId"
  },
  equal: {
    session_id: "$sessionId"
  }
});

// Cập nhật phiên đề xuất của chính mình
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PUT /sessions/my-submissions/{sessionId}", "student", "write", {
  path: {
    sessionId: "$sessionId"
  },
  body: {
    title: "$tag"
  }
});

// Tìm bộ câu hỏi trong kho luyện tập
scenario("GET /sessions/practice-catalog", "student", "read");

// Lấy danh sách câu hỏi trong phiên để luyện tập
scenario("GET /sessions/{sessionId}/questions", "student", "read", {
  path: {
    sessionId: "$sessionId"
  },
  equal: {
    session_id: "$sessionId"
  }
});
