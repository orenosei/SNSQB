import { scenario } from "./runner";
import { invalidGameInput } from "./game-validation";

// Lấy phiên Game 6 đang mở (Thứ 7 hàng tuần)
scenario("GET /games/prediction/active-session", "student", "read", {}, "G6-01 · Sinh viên xem phiên phán đoán AI đang mở");

// Nộp dự đoán Game 6: Phán đoán câu hỏi do AI tạo
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /games/prediction/submit", "student", "write", {
  body: {
    minigame_session_id: "$gameId",
    selected_llm_question_ids: [
      "$gameQuestionId"
    ]
  }
}, "G6-02 · Sinh viên chọn câu hỏi do AI tạo và nộp dự đoán");

invalidGameInput("G6-03", "Thiếu mã phiên phán đoán AI", "POST /games/prediction/submit", {
  selected_llm_question_ids: []
});
invalidGameInput("G6-04", "Thiếu cả mã phiên và danh sách câu hỏi", "POST /games/prediction/submit", {});
