# Quy chuẩn UI frontend SNSQB

## Phạm vi sở hữu

| Lớp | Nguồn chính | Trách nhiệm |
| --- | --- | --- |
| Token | `frontend/src/styles/tokens.css` | Màu ngữ nghĩa, light/dark, font, khoảng cách, kích thước và trạng thái tương tác. Giữ alias cũ khi còn nơi sử dụng. |
| Base | `frontend/src/styles/base.css` | Reset, quy tắc phần tử, focus-visible và reduced motion. |
| Shared UI | `frontend/src/components` và `frontend/src/styles/components.css` | Giao diện và hành vi mặc định của primitive, kể cả hover, focus và disabled. |
| Layout | Route handle trong `app/App.tsx`, `AppShell` và layout từng trang | Route chọn chế độ. Shell sở hữu chrome, rail và breakpoint. Page sở hữu gutter và vùng cuộn của mình. |
| Feature | `frontend/src/features` và selector có phạm vi tương ứng | Dữ liệu, quyền, nghiệp vụ và biến thể giao diện của feature. |

Mỗi thuộc tính hoặc hành vi có một nơi sở hữu chính. Thêm biến thể vào scope của feature hoặc API component trước khi thêm selector toàn cục. Tìm declaration đang thắng cascade theo cả theme và breakpoint trước khi gỡ legacy. Giữ những selector có call site động, route lazy hoặc vai trò chưa kiểm chứng. Tránh sửa lỗi bằng cách tăng specificity, `z-index` hoặc `!important` thiếu căn cứ.

## Overlay và điều hướng bàn phím

- Dùng `Modal`, `ConfirmDialog` hoặc `TeachingDialog` theo luồng hiện có. `lib/overlay.ts` quản lý nhận diện cha, portal host, lớp đang hoạt động và làm tối modal cha.
- Overlay con phải tương tác được trong đúng top layer. Kiểm tra anchor ở mép viewport, khi scroll, resize và khi anchor biến mất. Ưu tiên collision handling của Radix cho primitive Radix. Giữ host portal trong overlay đang sở hữu tương tác.
- Kiểm tra Esc chỉ đóng lớp trên cùng, Tab không thoát modal, focus trở về nút mở và vị trí cuộn được giữ. Modal con dùng lớp nền trong suốt và chỉ làm tối modal cha. Toast giữ cùng DOM và timer khi chuyển host.
- Route links dùng navigation và `aria-current`. Tab nội bộ có tab/tabpanel và liên kết nhãn. Bộ lọc dùng nút có trạng thái chọn.
- Editor sở hữu bản nháp. Luồng đóng, chuyển đích hoặc thu gọn phải bảo toàn nháp hoặc xác nhận bỏ nháp. Dữ liệu đã lưu hoặc gửi thành công không kích hoạt cảnh báo.

## Kiểm tra và migration

Giữ API shared UI tương thích hoặc ghi rõ các call site cần migration. Đối chiếu computed style hoặc ảnh trước và sau giữa các theme và kích thước màn hình. Kiểm tra trực quan bằng Playwright trên các route đại diện, kể cả những luồng không thuộc feature vừa sửa. Khi thay đổi overlay, kiểm tra hộp thoại lồng, phím Esc, Tab và backdrop với fixture, tránh ghi dữ liệu thật.

Tách refactor kiến trúc khỏi redesign. Những phần còn hai lớp CSS do lịch sử cần có bằng chứng về computed style trước khi hợp nhất tiếp.
