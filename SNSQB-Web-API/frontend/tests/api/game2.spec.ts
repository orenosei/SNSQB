import { scenario } from "./runner";
import { invalidGameInput } from "./game-validation";

const operation = "POST /games/prediction/approved-questions";

// Đặt dự đoán Game 2: Số câu hỏi LLM và Con người được duyệt
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /games/prediction/approved-questions", "student", "write", {
  body: {
    session_id: "$sessionId",
    predicted_llm_count: 1,
    predicted_human_count: 2
  }
}, "G2-01 · Sinh viên dự đoán 1 câu AI và 2 câu do người viết được duyệt");

invalidGameInput("G2-02", "Thiếu mã phiên duyệt câu hỏi", operation, {
  predicted_llm_count: 1, predicted_human_count: 2
});
invalidGameInput("G2-03", "Mã phiên duyệt câu hỏi là null", operation, {
  session_id: null, predicted_llm_count: 1, predicted_human_count: 2
});
