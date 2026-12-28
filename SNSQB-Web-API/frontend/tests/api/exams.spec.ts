import { scenario } from "./runner";

// Mỗi ca dùng đúng một method + đường dẫn trong OpenAPI. Ký hiệu $ trỏ tới dữ liệu kiểm thử.

// Tự động sinh đề thi từ ngân hàng câu hỏi
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /lecturer/exams/generate", "lecturer", "write", {
  body: {
    title: "$tag",
    subject_id: "$subjectId",
    class_ids: [
      "$courseClassId"
    ],
    question_count: 1
  },
  equal: {
    question_count: 1
  }
});

// Lấy danh sách đề thi của giảng viên
scenario("GET /lecturer/exams/my-exams", "lecturer", "read");

// Thống kê ngân hàng câu hỏi có thể dùng để tạo đề
scenario("GET /lecturer/exams/question-bank/{subjectId}/summary", "lecturer", "read", {
  path: {
    subjectId: "$subjectId"
  },
  equal: {
    subject_id: "$subjectId"
  }
});

// Xem chi tiết đề thi
scenario("GET /lecturer/exams/{examId}", "lecturer", "read", {
  path: {
    examId: "$examId"
  },
  equal: {
    exam_id: "$examId"
  }
});

// Xuất file đề thi (PDF / Excel)
scenario("GET /lecturer/exams/{examId}/export", "lecturer", "read", {
  path: {
    examId: "$examId"
  },
  query: {
    format: "pdf",
    include_answer_key: false
  }
});

// Xuất tài liệu ôn tập theo môn
scenario("GET /lecturer/questions/export", "lecturer", "read", {
  query: {
    format: "pdf",
    subject_id: "$subjectId"
  }
});
