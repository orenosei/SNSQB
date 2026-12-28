import { scenario } from "./runner";

// Mỗi ca dùng đúng một method + đường dẫn trong OpenAPI. Ký hiệu $ trỏ tới dữ liệu kiểm thử.

// Lấy danh sách người dùng đang bị chặn
scenario("GET /blocks", "student", "read");

// Bỏ chặn người dùng
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /blocks/{targetUserId}", "student", "write", {
  path: {
    targetUserId: "$peerId"
  },
  equal: {
    blocked: false
  }
});

// Chặn một người dùng
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /blocks/{targetUserId}", "student", "write", {
  path: {
    targetUserId: "$peerId"
  },
  equal: {
    blocked: true
  }
});

// Lấy danh sách người đang theo dõi tôi (Followers)
scenario("GET /follows/followers", "student", "read");

// Lấy danh sách người tôi đang theo dõi (Following)
scenario("GET /follows/following", "student", "read");

// Hủy theo dõi một người dùng
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /follows/{targetUserId}", "student", "write", {
  path: {
    targetUserId: "$peerId"
  },
  equal: {
    following: false
  }
});

// Theo dõi một người dùng
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /follows/{targetUserId}", "student", "write", {
  path: {
    targetUserId: "$peerId"
  },
  equal: {
    following: true
  }
});

// Lấy danh sách bạn bè của tôi
scenario("GET /friendships", "student", "read");

// Chấp nhận lời mời kết bạn
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /friendships/accept", "student", "write", {
  body: {
    requester_id: "$peerId"
  },
  equal: {
    requester_id: "$peerId"
  }
});

// Từ chối lời mời kết bạn
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /friendships/decline", "student", "write", {
  body: {
    requester_id: "$peerId"
  }
});

// Gửi lời mời kết bạn
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /friendships/request", "student", "write", {
  body: {
    addressee_id: "$peerId"
  },
  equal: {
    addressee_id: "$peerId"
  }
});

// Lấy danh sách lời mời kết bạn đã nhận
scenario("GET /friendships/requests/received", "student", "read");

// Lấy danh sách lời mời kết bạn đã gửi
scenario("GET /friendships/requests/sent", "student", "read");

// Rút lời mời kết bạn đã gửi
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /friendships/requests/sent/{receiverId}", "student", "write", {
  path: {
    receiverId: "$peerId"
  }
});

// Hủy kết bạn (Unfriend)
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("DELETE /friendships/{friendId}", "student", "write", {
  path: {
    friendId: "$peerId"
  }
});
