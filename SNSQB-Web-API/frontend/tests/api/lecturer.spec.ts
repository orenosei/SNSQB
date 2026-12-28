import { scenario } from "./runner";

// Mỗi ca dùng đúng một method + đường dẫn trong OpenAPI. Ký hiệu $ trỏ tới dữ liệu kiểm thử.

// Hủy phiên tải video
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /lecturer/medias/lecture-uploads/{id}", "lecturer", "write", {
  path: {
    id: "$uploadId"
  }
});

// Xem tiến độ tải video để tiếp tục
scenario("GET /lecturer/medias/lecture-uploads/{id}", "lecturer", "read", {
  path: {
    id: "$uploadId"
  },
  equal: {
    id: "$uploadId"
  }
});

// Khởi tạo hoặc khôi phục phiên tải video
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PUT /lecturer/medias/lecture-uploads/{id}", "lecturer", "write", {
  path: {
    id: "$uploadId"
  },
  body: {
    file_name: "test.mp4",
    content_type: "video/mp4",
    file_size: 1048576
  },
  equal: {
    id: "$uploadId"
  }
});

// Ghép và xác minh video đã tải đủ
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /lecturer/medias/lecture-uploads/{id}/complete", "lecturer", "write", {
  path: {
    id: "$uploadId"
  }
});

// Xin URL PUT cho một phần video
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /lecturer/medias/lecture-uploads/{id}/parts/{number}", "lecturer", "write", {
  path: {
    id: "$uploadId",
    number: 1
  }
});

// Giảng viên chỉnh sửa câu hỏi
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PUT /lecturer/questions/{questionId}", "lecturer", "write", {
  path: {
    questionId: "$questionId"
  },
  body: {
    content: "$tag",
    auto_approve: false
  },
  equal: {
    question_id: "$questionId"
  }
});

// Yêu cầu dò trùng câu hỏi lại
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /lecturer/questions/{questionId}/retry-duplicate-check", "lecturer", "write", {
  path: {
    questionId: "$questionId"
  }
});

// Ghi quyết định phê duyệt danh sách câu hỏi
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /lecturer/sessions/approve", "lecturer", "write", {
  body: {
    question_ids: [
      "$questionId"
    ]
  }
});

// Từ chối danh sách câu hỏi
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /lecturer/sessions/reject", "lecturer", "write", {
  body: {
    question_ids: [
      "$questionId"
    ],
    rejection_code: "OTHER",
    reason: "$tag"
  }
});

// Lấy danh sách phiên có thể kiểm duyệt
scenario("GET /lecturer/sessions/reviewable", "lecturer", "read", {
  query: {
    limit: 10
  }
});

// Xem chi tiết phiên đề xuất để duyệt
scenario("GET /lecturer/sessions/{sessionId}", "lecturer", "read", {
  path: {
    sessionId: "$sessionId"
  }
});

// Chốt hoàn tất duyệt phiên đề xuất
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /lecturer/sessions/{sessionId}/complete-review", "lecturer", "write", {
  path: {
    sessionId: "$sessionId"
  }
});

// Xem chi tiết các câu đối sánh khi duyệt
scenario("GET /lecturer/sessions/{sessionId}/questions/{questionId}/duplicate-matches", "lecturer", "read", {
  path: {
    sessionId: "$sessionId",
    questionId: "$questionId"
  }
});

// Xử lý câu ngân hàng mâu thuẫn đáp án
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /lecturer/sessions/{sessionId}/questions/{questionId}/duplicate-matches/{matchId}/resolve", "lecturer", "write", {
  path: {
    sessionId: "$sessionId",
    questionId: "$questionId",
    matchId: "$matchId"
  },
  body: {
    action: "REQUEST_REVIEW",
    reason: "$tag"
  }
});
