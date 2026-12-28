import { scenario } from "./runner";

// Mỗi ca dùng đúng một method + đường dẫn trong OpenAPI. Ký hiệu $ trỏ tới dữ liệu kiểm thử.

// Lấy dòng hoạt động cá nhân hóa
scenario("GET /activity-feeds", "student", "read");

// Đếm số lượng hoạt động mới
scenario("GET /activity-feeds/new-count", "student", "read", {
  query: {
    since: "$since"
  }
});

// Lấy danh sách bình luận
scenario("GET /comments", "student", "read", {
  query: {
    target_type: "POST",
    target_id: "$postId"
  }
});

// Tạo bình luận mới hoặc trả lời bình luận
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /comments", "student", "write", {
  body: {
    target_type: "POST",
    target_id: "$postId",
    content: "$tag"
  },
  equal: {
    target_id: "$postId"
  }
});

// Xóa bình luận
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /comments/{commentId}", "student", "write", {
  path: {
    commentId: "$commentId"
  }
});

// Chỉnh sửa bình luận
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PUT /comments/{commentId}", "student", "write", {
  path: {
    commentId: "$commentId"
  },
  body: {
    content: "$tag"
  },
  equal: {
    comment_id: "$commentId"
  }
});

// Xem ngữ cảnh bình luận
scenario("GET /comments/{commentId}/context", "student", "read", {
  path: {
    commentId: "$commentId"
  }
});

// Lấy URL ký trước (Presigned URLs)
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /medias/presign", "student", "write", {
  body: {
    files: [
      {
        file_name: "sample.png",
        file_size: 68,
        content_type: "image/png",
        purpose: "POST"
      }
    ]
  }
});

// Tải lên media trực tiếp qua Backend
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /medias/upload", "student", "write", {
  query: {
    purpose: "POST"
  },
  file: "png"
});

// Xác minh các tệp tin đã upload lên R2
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /medias/verify", "student", "write", {
  body: {
    urls: [
      "$mediaUrl"
    ]
  }
});

// Đăng bài viết mới
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /posts", "student", "write", {
  body: {
    content: "$tag",
    visibility: "ONLY_ME",
    post_type: "SOCIAL_POST"
  },
  equal: {
    content: "$tag"
  }
});

// Lấy danh sách bài viết của bản thân
scenario("GET /posts/me", "student", "read");

// Xóa bài viết
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /posts/{id}", "student", "write", {
  path: {
    id: "$postId"
  },
  equal: {
    post_id: "$postId"
  }
});

// Lấy chi tiết một bài viết
scenario("GET /posts/{id}", "student", "read", {
  path: {
    id: "$postId"
  },
  equal: {
    post_id: "$postId"
  }
});

// Chỉnh sửa bài viết
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PUT /posts/{id}", "student", "write", {
  path: {
    id: "$postId"
  },
  body: {
    content: "$tag",
    visibility: "ONLY_ME"
  },
  equal: {
    post_id: "$postId"
  }
});

// Thêm hoặc sửa ghi chú trên bài vinh danh
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PUT /posts/{id}/lecturer-notes", "lecturer", "write", {
  path: {
    id: "$honorPostId"
  },
  body: {
    content: "$tag"
  }
});

// Thả hoặc gỡ cảm xúc (Toggle Reaction)
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /react", "student", "write", {
  body: {
    target_type: "POST",
    target_id: "$postId",
    reaction_type: "LIKE"
  }
});

// Gửi báo cáo vi phạm nội dung hoặc người dùng
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /report", "student", "write", {
  body: {
    target_type: "POST",
    target_id: "$reportedPostId",
    violation_type: "OTHER",
    description: "$tag"
  }
});

// Tải một ảnh bằng chứng vào kho riêng tư
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /report/evidence", "student", "write", {
  file: "png"
});

// Lấy danh sách video bài giảng
scenario("GET /video-posts", "student", "read");
