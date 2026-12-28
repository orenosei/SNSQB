import { scenario } from "./runner";
import { invalidGameInput } from "./game-validation";

// Đề xuất phiên câu hỏi mới
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /sessions/propose", "student", "write", {
  body: {
    course_class_id: "$courseClassId",
    title: "$tag",
    questions: [
      {
        content: "Kết quả của 1 + 1 là bao nhiêu?",
        options: [
          {
            key: "A",
            text: "2",
            is_correct: true
          },
          {
            key: "B",
            text: "3",
            is_correct: false
          }
        ],
        llm_generated: false,
        confidence: 3
      },
      {
        content: "Kết quả của 2 + 1 là bao nhiêu?",
        options: [
          {
            key: "A",
            text: "3",
            is_correct: true
          },
          {
            key: "B",
            text: "4",
            is_correct: false
          }
        ],
        llm_generated: false,
        confidence: 3
      },
      {
        content: "Kết quả của 3 + 1 là bao nhiêu?",
        options: [
          {
            key: "A",
            text: "4",
            is_correct: true
          },
          {
            key: "B",
            text: "5",
            is_correct: false
          }
        ],
        llm_generated: false,
        confidence: 3
      }
    ]
  }
}, "G3-01 · Sinh viên nộp 3 câu hỏi với mức tự tin 3 trên 4");

invalidGameInput("G3-02", "Nộp bộ câu hỏi rỗng", "POST /sessions/propose", {
  course_class_id: 3, title: "Kiểm tra danh sách rỗng", questions: []
});
