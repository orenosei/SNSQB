import { scenario } from "./runner";

// Mỗi ca dùng đúng một method + đường dẫn trong OpenAPI. Ký hiệu $ trỏ tới dữ liệu kiểm thử.

// Phê duyệt hoặc loại bỏ kết quả chỉnh sửa của AI
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /questions/{questionId}/ai-apply", "lecturer", "write", {
  path: {
    questionId: "$questionId"
  },
  body: {
    edit_log_id: "$editLogId",
    approve: false
  },
  equal: {
    question_id: "$questionId"
  }
});

// AI tinh chỉnh câu hỏi trắc nghiệm
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /questions/{questionId}/ai-refine", "lecturer", "write", {
  path: {
    questionId: "$questionId"
  },
  body: {
    prompt: "Giải thích vì sao đáp án đúng và kiểm tra độ rõ ràng của câu hỏi."
  }
});

// Nhận bản tinh chỉnh AI qua SSE
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /questions/{questionId}/ai-refine/stream", "lecturer", "write", {
  path: {
    questionId: "$questionId"
  },
  body: {
    prompt: "Giải thích vì sao đáp án đúng và kiểm tra độ rõ ràng của câu hỏi."
  }
});

// Nộp câu trả lời cho câu hỏi
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /questions/{questionId}/answer", "student", "write", {
  path: {
    questionId: "$questionId"
  },
  body: {
    selected_options: [
      "$option"
    ],
    question_updated_at: "$updatedAt"
  }
});

// Đánh giá chất lượng câu hỏi
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /questions/{questionId}/rate", "student", "write", {
  path: {
    questionId: "$questionId"
  },
  body: {
    rating: 4,
    comment: "$tag"
  }
});

// Lấy danh sách đánh giá của câu hỏi
scenario("GET /questions/{questionId}/ratings", "student", "read", {
  path: {
    questionId: "$questionId"
  }
});

// Xem thống kê tương tác của câu hỏi
scenario("GET /questions/{questionId}/statistics", "student", "read", {
  path: {
    questionId: "$questionId"
  }
});
