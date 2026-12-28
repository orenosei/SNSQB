import { scenario } from "./runner";

// Mỗi ca dùng đúng một method + đường dẫn trong OpenAPI. Ký hiệu $ trỏ tới dữ liệu kiểm thử.

// Lấy danh sách lớp học phần theo học kỳ
scenario("GET /lecturer/course-classes", "lecturer", "read");

// Tạo lớp học phần mới
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /lecturer/course-classes", "lecturer", "write", {
  body: {
    class_code: "$classCode",
    subject_id: "$subjectId"
  },
  equal: {
    subject_id: "$subjectId"
  }
});

// Lấy danh sách tất cả giảng viên đang hoạt động
scenario("GET /lecturer/course-classes/lecturers", "lecturer", "read");

// Lấy danh sách lớp học phần do tôi phụ trách
scenario("GET /lecturer/course-classes/my-classes", "lecturer", "read", {
  query: {
    include_history: true
  }
});

// Lấy chi tiết lớp học phần
scenario("GET /lecturer/course-classes/{courseClassId}", "lecturer", "read", {
  path: {
    courseClassId: "$courseClassId"
  },
  equal: {
    course_class_id: "$courseClassId"
  }
});

// Lấy danh sách sinh viên trong lớp học phần
scenario("GET /lecturer/course-classes/{courseClassId}/students", "lecturer", "read", {
  path: {
    courseClassId: "$courseClassId"
  }
});

// Gán sinh viên vào lớp học phần
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /lecturer/course-classes/{courseClassId}/students", "lecturer", "write", {
  path: {
    courseClassId: "$courseClassId"
  },
  body: {
    student_user_ids: [
      "$studentId"
    ]
  }
});

// Liệt kê chủ đề để quản lý
scenario("GET /lecturer/subjects/{subjectId}/topics", "lecturer", "read", {
  path: {
    subjectId: "$subjectId"
  }
});

// Tạo chủ đề cho môn học
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /lecturer/subjects/{subjectId}/topics", "lecturer", "write", {
  path: {
    subjectId: "$subjectId"
  },
  body: {
    name: "$tag",
    active: true
  },
  equal: {
    name: "$tag"
  }
});

// Cập nhật chủ đề của môn học
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PUT /lecturer/subjects/{subjectId}/topics/{topicId}", "lecturer", "write", {
  path: {
    subjectId: "$subjectId",
    topicId: "$topicId"
  },
  body: {
    name: "$tag",
    active: true,
    version: "$version"
  },
  equal: {
    name: "$tag"
  }
});

// Lấy danh sách tất cả môn học
scenario("GET /subjects", "student", "read");

// Liệt kê chủ đề của môn học
scenario("GET /subjects/{subjectId}/topics", "student", "read", {
  path: {
    subjectId: "$subjectId"
  }
});
