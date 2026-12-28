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

## Header, tabs và layout

- `PageHeader` sở hữu hàng tiêu đề và hành động. `StickyHeader` trỏ đến cùng component. Khám phá giữ thanh tìm kiếm dính khi cuộn qua tiêu đề. Giới hạn chiều rộng của danh sách đặt ở vùng nội dung.
- `TabBar` sở hữu giao diện primary underline và các biến thể segmented, pill. Các tab Radix của Kiểm duyệt dùng cùng kiểu primary và giữ điều khiển bàn phím của Radix.
- Route chọn `social`, `workspace` hoặc `split-pane`. Shell cấp gutter chung và giữ rail ổn định. Vùng nội dung quyết định chiều rộng đọc và cách cuộn phù hợp với nghiệp vụ.

## Overlay và điều hướng bàn phím

- Dùng `Modal`, `ConfirmDialog` hoặc `TeachingDialog` theo luồng hiện có. `lib/overlay.ts` quản lý nhận diện cha, portal host, lớp đang hoạt động và làm tối modal cha.
- Overlay con phải tương tác được trong đúng top layer. Kiểm tra anchor ở mép viewport, khi scroll, resize và khi anchor biến mất. Ưu tiên collision handling của Radix cho primitive Radix. Giữ host portal trong overlay đang sở hữu tương tác.
- Kiểm tra Esc chỉ đóng lớp trên cùng, Tab không thoát modal, focus trở về nút mở và vị trí cuộn được giữ. Modal con dùng lớp nền trong suốt và chỉ làm tối modal cha. Toast giữ cùng DOM và timer khi chuyển host.
- Route links dùng navigation và `aria-current`. Tab nội bộ có tab/tabpanel và liên kết nhãn. Bộ lọc dùng nút có trạng thái chọn.
- Editor sở hữu bản nháp. Luồng đóng, chuyển đích hoặc thu gọn phải bảo toàn nháp hoặc xác nhận bỏ nháp. Dữ liệu đã lưu hoặc gửi thành công không kích hoạt cảnh báo.

## Kiểm tra và migration

Giữ API shared UI tương thích hoặc ghi rõ các call site cần migration. Đối chiếu computed style hoặc ảnh trước và sau giữa các theme và kích thước màn hình. Kiểm tra trực quan bằng Playwright trên các route đại diện, kể cả những luồng không thuộc feature vừa sửa. Khi thay đổi overlay, kiểm tra hộp thoại lồng, phím Esc, Tab và backdrop với fixture, tránh ghi dữ liệu thật.

Tách refactor kiến trúc khỏi redesign. Những phần còn hai lớp CSS do lịch sử cần có bằng chứng về computed style trước khi hợp nhất tiếp.

## Bản đồ stylesheet

Toàn bộ CSS ứng dụng nằm ở `frontend/src/styles/`. `main.tsx` khai báo thứ tự của các stylesheet toàn cục. Import tại feature giữ nguyên điểm tải hiện tại, kể cả route lazy. Không chuyển đồng loạt sang cascade layer vì thứ tự giữa quy tắc có layer và không có layer sẽ đổi.

| Stylesheet | Nơi sở hữu |
| --- | --- |
| `tokens.css` | Token và alias đang sử dụng. Đây là nguồn token runtime duy nhất. |
| `base.css` | Tailwind, mặc định tài liệu, typography và focus. Các khối giao diện đăng nhập, hồ sơ và shell từ stylesheet gốc vẫn còn trong tệp này, cần kiểm tra call site trước khi tách tiếp. |
| `components.css`, `shell.css` | Primitive UI và bố cục cấp ứng dụng. |
| `academic.css`, `learning.css` | Học thuật dùng chung và workspace Học tập. Mỗi tệp giữ đúng thứ tự các block đã hợp nhất. |
| `exams.css`, `submission-editor.css`, `teaching.css`, `teaching-management.css`, `moderation.css` | Đề thi, biên tập bộ câu hỏi, giao diện giảng viên và kiểm duyệt. |
| `feed.css`, `student-home.css`, `chat.css`, `profile.css`, `explore.css`, `notifications.css`, `rewards.css`, `reporting.css` | Biến thể và giao diện theo tính năng. |
| `social.css`, `workspace.css` | Rule đang phục vụ màn hình cộng đồng và biểu mẫu/workspace cũ. Giữ cho đến khi xác minh được từng selector trên các route và vai trò liên quan. |

`reporting.css` sở hữu kiểu biểu mẫu báo cáo và được tải tại vị trí trước đây của `phase4.css`. Các khối chat, thông báo, tìm kiếm và cài đặt trong `phase4.css` đã được đối chiếu với class hiện hành và nhánh render động trước khi bỏ. Khi di chuyển một block sang owner mới, đối chiếu các rule cùng selector hoặc cùng đích ở giữa hai vị trí import.
