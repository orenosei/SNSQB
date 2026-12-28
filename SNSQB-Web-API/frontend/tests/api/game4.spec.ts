import { scenario } from "./runner";
import { invalidGameInput } from "./game-validation";

// Đặt dự đoán Game 4: Tổng quy mô ngân hàng câu hỏi cuối kỳ
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /games/prediction/bank-size", "student", "write", {
  body: {
    subject_id: "$subjectId",
    predicted_bank_size: 24
  }
}, "G4-01 · Sinh viên dự đoán ngân hàng cuối kỳ có 24 câu");

invalidGameInput("G4-02", "Thiếu mã môn học", "POST /games/prediction/bank-size", {
  predicted_bank_size: 24
});
