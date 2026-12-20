# Remaining Gaps · SNSQB Web sau C5

Áp dụng cho Student/Lecturer ở `96afa80`. [Audit cuối](FINAL_FUNCTIONAL_AUDIT.md) · [Đề bài](source/requirements.pdf) · [Swagger](source/openapi_v2.json).

**Quyết định đề xuất:** giữ Phase D ngoài đường bắt buộc. Ưu tiên chốt contract cho bộ câu hỏi công khai và nhánh Cần edit, sau đó cấp fixture cho kịch bản bảo vệ. P0 là lỗi nghiêm trọng hoặc chặn nghiệm thu, P1 là core chưa khép, P2 là nâng cao, P3 là tùy chọn. BACKEND_BLOCKED cần thay đổi hoặc làm rõ từ server. FIXTURE_BLOCKED cần dữ liệu test riêng.

## P0 · Chặn nghiệm thu hoặc ảnh hưởng quyền

| Mục | Nguyên nhân · trạng thái | Việc cần làm và tiêu chí đóng |
|---|---|---|
| GET có side effect trong suite live | Hạ tầng test · FIXTURE_BLOCKED | Tách GET lịch sử mới nhất và mở phiên duyệt khỏi runner đọc. History mới nhất cập nhật mốc đã đọc; mở phiên PENDING chuyển REVIEWING. Audit đã gọi GET history một lần do ca nằm trong runner read-only, chưa đo unread trước/sau. Lần sau chỉ chạy với thread biệt lập. |
| Notification detail 404/1012 (RT36) | BACKEND_BLOCKED nếu buổi demo đòi detail riêng | Chốt type, cấp recap/penalty/moderation của hai chủ khác nhau và xác minh 200 đúng chủ, deny chéo. Nếu rubric chỉ cần thông báo mở đúng đích, dùng luồng list hiện có và theo dõi detail như P2. |
| Môi trường demo live | FIXTURE_BLOCKED nếu thiếu dữ liệu test riêng | Tập dượt login/refresh/reconnect, kiểm origin media/export và giới hạn workflow ghi vào lớp/dữ liệu riêng. Giữ bản demo mock có nhãn cho ca phụ thuộc upstream. |

## P1 · Bắt buộc hoặc tác động core

| Mục | Nguyên nhân · trạng thái | Việc cần làm và tiêu chí đóng |
|---|---|---|
| Bộ câu hỏi công khai (RT16) | BACKEND_BLOCKED | Cấp API visibility-aware. Giữ owner-only cho các bản chính chủ. Kiểm public/private, block, 403/404 và phân trang. |
| Cần edit và bảo lưu điểm (RT28) | BACKEND_BLOCKED | Chốt enum, payload, quyền, vòng phản hồi/tái nộp và bảo lưu điểm. Kiểm hai reviewer, người đề xuất và dữ liệu sau quyết định. |
| Nhập ZIP (RT26) | NEED_CONFIRMATION / BACKEND_BLOCKED nếu bắt buộc | PDF tr.48 nhắc ZIP, Swagger đề xuất bằng JSON. Chốt format, cấu trúc, scan, giới hạn và lỗi từng mục trước khi thêm UI. |
| Đề có chủ đích (RT31) | NEED_CONFIRMATION / BACKEND_BLOCKED nếu phải chọn ID | Đã có cấu hình phân bổ. Nếu cần chọn đích danh câu/phiên bản, cấp contract chọn ID, scope và xử lý trùng. |
| Nghiệm thu nghiệp vụ ghi (RT02/03/06/12/17–19/23–24/27–32/35) | FIXTURE_BLOCKED | Cần tài khoản OTP/đổi mật khẩu/thiết bị, hai user và thread sạch, lớp/roster/topic riêng, phiên PENDING có dọn, đáp án/rating reset được, ngân hàng tạo đề và ảnh/video riêng, hộp thư read-all. Kiểm quyền và trạng thái sau ghi. |
| Chính sách xã hội (RT01/03–05/07–08) | NEED_CONFIRMATION | Chốt domain trường/ký tự mật khẩu, public-only, LIKE-only, ảnh và quyền sửa comment, tự xóa và giới hạn file theo purpose. |

## P2 · Nâng cao hoặc còn điều kiện nghiệm thu thật

| Mục | Nguyên nhân · trạng thái | Việc cần làm và tiêu chí đóng |
|---|---|---|
| Game 3 (RT41) | BACKEND_BLOCKED | Cần hợp đồng xác định tham gia từ phiên đúng 10 câu, kết toán ngưỡng 50% và hạch toán +0,25. Web đã hiển thị outcome server khi có. |
| Game 5 (RT43) | BACKEND_BLOCKED / FIXTURE_BLOCKED | PDF gọi 0 sao; Swagger mã 0–4 ứng với 1–5 sao. Chốt quy tắc report/rate, điểm kín cuối kỳ, thời điểm và quyền công bố điểm. |
| Game 1/2/4/6 và điểm (RT39/40/42/44/45) | FIXTURE_BLOCKED | Cần kỳ/phiên mở và chốt, kho điểm reset, hai session. Kiểm biên ±5%, AI/tự làm, top 3, tối thiểu bảy câu, chống lặp và tie-break. |
| Full-text và scope kết quả (RT14) | FIXTURE_BLOCKED | Cần corpus để so có dấu/bỏ dấu/đảo từ và SUBJECT thật. Kiểm block và quyền học thuật trên kết quả; ranking thuộc server. |
| Web Push và âm thanh (RT37–38) | FIXTURE_BLOCKED / NEED_CONFIRMATION | Cấp Firebase/VAPID, origin staging, payload event/deep link và tài khoản thiết bị riêng. Kiểm FID, revoke/logout và delivery; chốt âm thanh theo nền tảng. |
| AI, BTProp và đối sánh đồng bộ (RT29/33) | FIXTURE_BLOCKED | Hai Lecturer và câu test riêng, bộ chuẩn text/ảnh, phiên model test. Kiểm log/audit/apply, xung đột và xuất đề không lộ nguồn. Hỏi chat_session_id nếu rubric đòi hội thoại riêng. |
| Yêu cầu phi chức năng (RT48–49) | NEED_CONFIRMATION | Chốt gesture và cache chỉ feed cho Web. Kiểm thiết bị thật, WCAG diện rộng, origin phát hành, Redis và mã hóa lưu trữ phía server. |
| Huy hiệu thu hồi thật (RT46) | FIXTURE_BLOCKED | Cần collection có huy hiệu và event BADGE_REVOKED để kiểm cache/hồ sơ/thông báo theo quyền. Luồng ghi riêng Admin không thuộc Web. |

## P3 · Quyết định Phase D

| Hạng mục | Đề xuất | Điều kiện cân nhắc |
|---|---|---|
| D1 · AI SSE | **Loại khỏi kế hoạch bảo vệ bắt buộc** | Chỉ mở nếu có lợi ích UX rõ, schema event, edit log, abort/reconnect, proxy stream và fixture. |
| D2 · Cosmetic sort/filter | **Có thể bỏ phần tăng thêm** | Chỉ mở nếu chấm điểm tùy chọn và có ví reset; thêm sort_by, rarity, only_unlocked khi có ích. |
| D3 · Nhóm/PIN | **Giữ luồng hiện hữu, chưa mở rộng** | Chỉ làm thêm nếu rubric xác nhận và fixture có nhóm nhiều vai, PIN, hội thoại và cleanup. |
| Gợi ý bạn/kiểm tra phiên bản (RT15) | **Bỏ khỏi core khi WIP chưa chốt** | Cần tiêu chí và API server-driven. |
| Admin/Native/lookup và API owner-only legacy | **Ngoài phạm vi** | Giữ ranh giới quyền và thay thế hiện hành; không dùng API legacy để xem người khác. |

Chốt kịch bản theo thứ tự **P0 → P1 → fixture xác minh → phần điểm mở rộng đã thống nhất**.
