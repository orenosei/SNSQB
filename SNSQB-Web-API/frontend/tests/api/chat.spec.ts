import { scenario } from "./runner";

// Mỗi ca dùng đúng một method + đường dẫn trong OpenAPI. Ký hiệu $ trỏ tới dữ liệu kiểm thử.

// Lấy danh sách cuộc hội thoại
scenario("GET /conversations", "student", "read");

// Tạo cuộc trò chuyện trực tiếp 1-1
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /conversations/direct", "student", "write", {
  body: {
    target_user_id: "$peerId"
  }
});

// Tạo nhóm chat mới
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /conversations/group", "student", "write", {
  body: {
    name: "$tag",
    member_ids: [
      "$peerId",
      "$thirdId"
    ]
  },
  equal: {
    name: "$tag"
  }
});

// Tìm người có thể thêm hoặc mời vào nhóm
scenario("GET /conversations/group/candidates", "student", "read");

// Xem lời mời vào nhóm gửi tới tài khoản hiện tại
scenario("GET /conversations/group/invitations", "student", "read");

// Từ chối lời mời gửi tới tài khoản hiện tại
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /conversations/group/invitations/{id}", "student", "write", {
  path: {
    id: "$invitationId"
  }
});

// Chấp nhận lời mời và nhận ID hội thoại
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /conversations/group/invitations/{id}/accept", "student", "write", {
  path: {
    id: "$invitationId"
  }
});

// Lấy danh sách cuộc hội thoại ẩn
scenario("GET /conversations/hidden", "student", "locked");

// Khóa kho trò chuyện ẩn của phiên hiện tại
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /conversations/hidden/lock", "student", "write");

// Mở khóa kho trò chuyện ẩn
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /conversations/hidden/unlock", "student", "write", {
  body: {
    pin: "$pin"
  }
});

// Lấy trạng thái hoạt động trong chat trực tiếp
scenario("GET /conversations/presence", "student", "read", {
  query: {
    conversation_ids: "$conversationId"
  }
});

// Cập nhật thông tin nhóm chat
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PUT /conversations/{id}", "student", "write", {
  path: {
    id: "$conversationId"
  },
  body: {
    name: "$tag"
  },
  equal: {
    name: "$tag"
  }
});

// Ẩn cuộc hội thoại vào kho bí mật
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PATCH /conversations/{id}/hide", "student", "write", {
  path: {
    id: "$conversationId"
  }
});

// Rời khỏi nhóm chat
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /conversations/{id}/leave", "student", "write", {
  path: {
    id: "$conversationId"
  },
  body: {
    new_chief_id: "$peerId"
  }
});

// Lấy danh sách thành viên trong nhóm
scenario("GET /conversations/{id}/members", "student", "read", {
  path: {
    id: "$conversationId"
  }
});

// Thêm hoặc mời vào nhóm chat
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /conversations/{id}/members", "student", "write", {
  path: {
    id: "$conversationId"
  },
  body: {
    user_ids: [
      "$peerId"
    ]
  }
});

// Xóa thành viên khỏi nhóm chat
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /conversations/{id}/members/{userId}", "student", "write", {
  path: {
    id: "$conversationId",
    userId: "$peerId"
  }
});

// Cập nhật vai trò thành viên nhóm
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PUT /conversations/{id}/members/{userId}/role", "student", "write", {
  path: {
    id: "$conversationId",
    userId: "$peerId"
  },
  body: {
    role: "VILLAGE_ELDER"
  }
});

// Lấy lịch sử tin nhắn trong cuộc hội thoại
scenario("GET /conversations/{id}/messages", "student", "read", {
  path: {
    id: "$conversationId"
  },
  equal: {
    conversation_id: "$conversationId"
  }
});

// Bỏ ẩn cuộc hội thoại
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PATCH /conversations/{id}/unhide", "student", "write", {
  path: {
    id: "$conversationId"
  }
});

// Xóa hoặc thu hồi tin nhắn
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /messages/{id}", "student", "write", {
  path: {
    id: "$messageId"
  },
  body: {
    scope: "ME"
  },
  equal: {
    message_id: "$messageId"
  }
});

// Cài đặt hoặc đổi mã PIN kho trò chuyện ẩn
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /users/me/hidden-chat-pin", "student", "write", {
  body: {
    pin: "$newPin"
  }
});
