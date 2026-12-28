import { label, need, scenario, test } from "./runner";
import { call } from "./client";
import { enabled, env, values } from "./inputs";

// Lấy danh sách lớp học phần để dự đoán Game 1
scenario("GET /games/prediction/game-1/classes", "student", "read", {},
  "G1-01 · Sinh viên xem danh sách lớp có thể dự đoán");

// Đặt dự đoán Game 1: Số sinh viên nộp bài ngày mai
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /games/prediction/participants", "student", "write", {
  body: {
    course_class_id: "$courseClassId",
    predicted_count: 12
  }
}, "G1-02 · Sinh viên dự đoán 12 người nộp bài ngày mai");

const operation = "POST /games/prediction/participants";
const invalid = [
  ["Thiếu mã lớp học phần", { predicted_count: 12 }],
  ["Thiếu số sinh viên dự đoán", {}],
  ["Số sinh viên dự đoán bằng 0", { predicted_count: 0 }],
  ["Số sinh viên dự đoán âm", { predicted_count: -1 }],
  ["Số sinh viên dự đoán vượt 1.000.000", { predicted_count: 1000001 }],
] as const;

for (const [index, [title, fields]] of invalid.entries()) {
  test(label + "G1-0" + (index + 3) + " · " + title, async ({ api }) => {
    test.skip(env("VALIDATION") !== "1", "Bật SNSQB_TEST_VALIDATION=1 để kiểm tra đầu vào");
    test.skip(!enabled(operation), "Chưa bật thao tác ghi riêng cho " + operation);
    need("student");
    const student = await api.get("student");
    let { courseClassId } = values(operation, "student");
    const omitClass = index === 0;
    if (!omitClass && courseClassId == null) {
      const { value } = await call(student, "GET /games/prediction/game-1/classes");
      const classes = Array.isArray(value) ? value : [];
      const available = classes.filter(item => Number.isSafeInteger(item?.course_class_id) && item.course_class_id > 0);
      const selected = available.find(item => item.already_predicted === false) ?? available[0];
      test.skip(!selected, "Tài khoản chưa có lớp học phần để kiểm tra đầu vào");
      courseClassId = selected.course_class_id;
    }
    const body = omitClass ? fields : { course_class_id: courseClassId, ...fields };
    await call(student, operation, { body }, 400);
  });
}
