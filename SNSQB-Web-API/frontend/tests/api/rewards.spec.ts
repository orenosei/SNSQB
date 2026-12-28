import { scenario } from "./runner";

// Mỗi ca dùng đúng một method + đường dẫn trong OpenAPI. Ký hiệu $ trỏ tới dữ liệu kiểm thử.

// Lấy danh mục huy hiệu
scenario("GET /badges", "student", "read");

// Lấy danh sách huy hiệu của chính người dùng hiện tại
scenario("GET /badges/me", "student", "read");

// Lấy danh sách huy hiệu của người dùng khác
scenario("GET /badges/users/{userId}", "student", "read", {
  path: {
    userId: "$me"
  }
});

// Xem chi tiết một huy hiệu
scenario("GET /badges/{badgeId}", "student", "read", {
  path: {
    badgeId: "$badgeId"
  },
  equal: {
    badge_id: "$badgeId"
  }
});

// Trang bị vật phẩm trang trí
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PUT /cosmetics/equip", "student", "write", {
  body: {
    cosmetic_id: "$cosmeticId"
  },
  equal: {
    cosmetic_id: "$cosmeticId"
  }
});

// Xem túi đồ và bộ sưu tập vật phẩm của tôi
scenario("GET /cosmetics/my-inventory", "student", "read");

// Xem danh sách vật phẩm trong cửa hàng (Shop)
scenario("GET /cosmetics/shop", "student", "read");

// Tháo gỡ vật phẩm trang trí đang dùng
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("PUT /cosmetics/unequip", "student", "write", {
  body: {
    cosmetic_id: "$cosmeticId"
  }
});

// Mua vật phẩm từ cửa hàng bằng SQB Coins
// Chỉ bật cho dữ liệu dùng một lần. Thao tác này có thể thay đổi trạng thái máy chủ.
scenario("POST /cosmetics/{id}/buy", "student", "write", {
  path: {
    id: "$cosmeticId"
  },
  equal: {
    cosmetic_id: "$cosmeticId"
  }
});
