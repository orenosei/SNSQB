import { scenario } from "./runner";

// Mỗi ca dùng đúng một method + đường dẫn trong OpenAPI. Ký hiệu $ trỏ tới dữ liệu kiểm thử.

// Tra cứu câu hỏi được báo lỗi
scenario("GET /games/error-reports", "lecturer", "read", {
  query: {
    status: "PENDING",
    page: 0
  }
}, "G5-01 · Giảng viên xem câu hỏi đang chờ xử lý báo lỗi");

// Đếm phiếu theo trạng thái
scenario("GET /games/error-reports/counts", "lecturer", "read", {}, "G5-02 · Giảng viên đếm phiếu theo trạng thái");

// Xem các báo lỗi của tôi
scenario("GET /games/error-reports/mine", "student", "read", {
  query: {
    page: 0
  }
}, "G5-03 · Sinh viên xem báo lỗi đã gửi");

// Xem nội dung câu hỏi và các phiếu
scenario("GET /games/error-reports/{questionId}", "lecturer", "read", {
  path: {
    questionId: "$questionId"
  },
  equal: {
    question_id: "$questionId"
  }
}, "G5-04 · Giảng viên xem chi tiết câu hỏi và các phiếu");

// Xử lý phiếu báo lỗi
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /games/error-reports/{questionId}/review", "lecturer", "write", {
  path: {
    questionId: "$questionId"
  },
  body: {
    report_key: "$reportKey",
    confirmed: false,
    notes: "$tag"
  }
}, "G5-05 · Giảng viên từ chối phiếu báo lỗi");

// Gửi hoặc cập nhật báo lỗi câu hỏi
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PUT /questions/{questionId}/report", "student", "write", {
  path: {
    questionId: "$questionId"
  },
  body: {
    description: "$tag"
  }
}, "G5-06 · Sinh viên gửi hoặc cập nhật báo lỗi câu hỏi");
