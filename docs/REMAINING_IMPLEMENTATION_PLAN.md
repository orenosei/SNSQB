# Remaining Implementation Plan · SNSQB Web

Cập nhật audit `fa89ee3` theo xác nhận trực tiếp của giảng viên. Chỉ triển khai nghiệp vụ **STUDENT và LECTURER**. Các API dành riêng ADMIN, Admin Panel và Native ở ngoài phạm vi. Giữ nguyên allowlist và cơ chế từ chối Admin API. Giữ phong cách X, rail/dock, component chung, desktop/mobile và light/dark. [Báo cáo gap](FUNCTIONAL_GAP_REPORT.md) · [Ma trận API](FULL_API_AUDIT.md) · [Truy vết yêu cầu](REQUIREMENT_TRACEABILITY_MATRIX.md).

| Ưu tiên | Tiêu chí |
|---|---|
| P0 | Lỗi đã tái hiện ảnh hưởng quyền truy cập hoặc chặn nghiệm thu staging. |
| P1 | Nghiệp vụ cốt lõi trong đề bài, thiếu validation ảnh hưởng người dùng hoặc cần hoàn thành vòng nghiệp vụ. |
| P2 | Phần nâng cao trong đề bài hoặc khai thác thêm contract có nhu cầu xác định. |
| P3 | Mở rộng tùy chọn, chỉ lên lịch khi có lợi ích UX hoặc tiêu chí đánh giá đã chốt. |

## Phase A · P0 · Sửa lỗi đã tái hiện và chuẩn bị staging

| Mã · Truy vết | Công việc, vị trí và API | Điều kiện nghiệm thu |
|---|---|---|
| A1 · RT16, G02 | Sửa `UserPage`, `UserContributions` và mock `publishing.spec.ts`. Tab của tài khoản khác dừng gọi `GET /users/{userId}/sessions` vốn chỉ dành cho chủ tài khoản. Nếu đề bài cần đóng góp công khai, chờ hợp đồng riêng quy định dữ liệu công khai, phân trang và quyền. Luồng phiên của mình dùng `GET /sessions/my-submissions`. | Hai chiều Student/Lecturer không gửi request owner-only khi xem chéo. Nội dung riêng không lộ. Chỉ hiển thị kết quả công khai khi backend có hợp đồng phù hợp. |
| A2 · RT01–02, RT36, RT48 · G04/G05/G14 | Đối chứng login 403 do origin, refresh cookie, proxy và CORS bucket trên staging. Xác nhận phạm vi `GET /notifications/{id}`, giữ xử lý 404 theo type và quyền, dùng ID từ danh sách hợp lệ. | Sửa thông báo CORS khi xác định được nguyên nhân; 401 → single-flight refresh bằng cookie → logout qua proxy thật. Test chi tiết notification cho type được công bố, lỗi đích mất và 403/404 không làm hỏng danh sách. |
| A3 · G14 | Chuẩn bị hai Student, hai Lecturer cùng/khác lớp, lớp/nhóm/topic test, ngân hàng, đề thi và ví có reset, hộp thư/FCM, hội thoại dành riêng và fixture AI. | Dùng secret runtime, tách mock và live, có baseline trạng thái/rollback hoặc vòng đời dọn được. Chỉ GET không side effect trên dữ liệu sẵn có. |

## Phase B · P1 · Nghiệp vụ cộng đồng và học thuật cốt lõi

| Mã · Truy vết | Công việc, vị trí và API | Điều kiện nghiệm thu |
|---|---|---|
| B1 · RT04–15 · G03/G06/G07 | Chốt các chính sách mâu thuẫn giữa PDF/Swagger. Hoàn thiện validation tại `PostForm`, `Comments` và media client. Kiểm giới hạn 500 từ, ảnh động/định dạng, dung lượng và số ảnh theo rubric đã chốt, video theo purpose. Thêm Xem thêm cho nội dung dài nếu tiêu chí còn áp dụng. Kiểm báo cáo và hành vi block đồng bộ feed/hồ sơ/chat. | Boundary 499/500/501, ảnh đúng/sai biên và nhiều tệp, nội dung bị từ chối, attachment không verify; giữ draft và phân quyền. Bộ social kiểm đúng rule visibility, LIKE và quyền sửa/xóa comment đã xác nhận. |
| B2 · RT17–21 · G09 | Nghiệm thu chat 1-1 và STOMP send/read/typing/reconnect. Dùng đúng `next_cursor`/query `cursor` cho `GET /conversations` khi có, giữ chế độ tương thích đã xác minh. Đánh giá nhu cầu UI `ME` bên cạnh `EVERYONE` cho `DELETE /messages/{id}`. Chốt chính sách nhóm/PIN trước thay đổi. | Hai context dùng hội thoại fixture: cùng mốc thời gian không rớt/trùng trang, unread đúng, mất mạng không gửi trùng, đúng quyền thu hồi và block. |
| B3 · RT22–24 · G10/G15 | Nối bộ lọc kỳ và lịch sử lớp được giao qua `GET /lecturer/course-classes/my-classes`. Cô lập query key theo kỳ. Dùng dữ liệu đã được phép từ `include_history` để dựng lựa chọn kỳ nếu đủ dữ liệu, tránh phụ thuộc API quản trị. Nghiệm thu tạo lớp do mình phụ trách, gán sinh viên, xem roster và ghi chủ đề. | Hai Lecturer và nhiều kỳ, 403 chéo lớp, trạng thái kỳ chưa mở, báo lỗi từng sinh viên và topic version conflict. Student chỉ thấy lớp đã ghi danh. |
| B4 · RT25–30 · G08/G10/G11 | Hoàn thiện đóng góp, luyện tập và duyệt theo quyền. Thêm `q` vào phiên của mình; thêm `q`/lựa chọn sort/thao tác quay trang cần thiết ở hàng duyệt. Chốt contract trạng thái `Cần edit`/bảo lưu điểm trước khi triển khai. Xác nhận nguồn LLM ẩn với Lecturer ở DTO/UI/export và không mở phiên có side effect tự động. | Tạo/sửa/xóa PENDING, lọc và cursor reset; hai Lecturer cùng phiên, 403/409/412, quyết định/thu hồi/phiếu đúng scope. Test rõ format/parse nếu ZIP được chốt và backend hỗ trợ. |
| B5 · RT31–32 · G06/G10 | Nghiệm thu tạo đề và export trên ngân hàng fixture. Làm rõ chọn có chủ đích là cấu hình phân bổ hay chọn câu cụ thể; cùng ảnh hưởng môn/lớp và chế độ tệp. Bổ sung điều hướng hai chiều ở danh sách đề khi workflow cần. Thêm lọc `subject_id` cho `GET /video-posts`, giữ scope upload video học thuật. | Đủ/thiếu câu, cấu hình phân bổ hợp lệ, quyền xem/xuất đề, PDF/XLSX đúng đáp án; lọc video reset cursor và multipart resume/verify trên origin hợp lệ. |

## Phase C · P2 · Tìm kiếm, thông báo, game và AI

| Mã · Truy vết | Công việc, vị trí và API | Điều kiện nghiệm thu |
|---|---|---|
| C1 · RT14–15, RT25, RT28 · G07/G10 | Dùng `ALL`/`SUBJECT` của `GET /search` nếu phù hợp màn tìm chung; giữ QUESTION/SESSION trong khu học tập. Kiểm ví dụ đảo thứ tự từ. Chỉ thêm gợi ý bạn khi có hợp đồng phù hợp. Áp dụng filter và cursor đúng API; phân biệt offset Search, opaque cursor và con trỏ số. | Kiểm người/bài/câu/phiên/môn, lịch sử/trending, không kết quả, bỏ filter, không trùng trang và quyền chặn. |
| C2 · RT35–38 · G05 | Kiểm FCM foreground/background, deny/revoke, FID lifecycle, đọc tất cả và ma trận event/kênh. Tùy chọn âm thanh theo tiêu chí Web đã chốt. | Dùng hộp thư/thiết bị riêng. Kiểm badge chưa đọc, refresh trạng thái, URL đích, phân loại event và cập nhật đúng field push. |
| C3 · RT39–45 · G11 | Ưu tiên **Game 3** khi có contract dự đoán/đánh giá/kết toán. Tách chế độ đúng 10 câu khỏi form đóng góp thông thường có min 3. Nghiệm thu scoring/cửa sổ chơi/nhận thưởng 1–6; bổ sung `before` lịch sử khi có nhu cầu điều hướng hai chiều. | Xác minh Game 3 đúng 10, ngưỡng ≥50% và +0,25 trên fixture từ backend. Kiểm sai số Game 1, hai nhóm Game 2, top 3 Game 4, xử lý 0 sao và điểm Game 5, một lần và tối thiểu bảy câu ở Game 6. |
| C4 · RT33–34 · G08 | Nâng luồng refine/apply đồng bộ với `chat_session_id` và `previous_edit_log_id` sau khi backend xác nhận vòng đời. Kiểm prompt, audit BTProp, phân quyền và lỗi apply. Với đối sánh ảnh/text, dùng fixture đa tầng thay cho tự xác nhận thuật toán qua UI. | Kiểm nhiều lượt, lệch log/version, 403/409/412/422 đã khai báo; giữ acknowledgement trước apply. Ghi ranh giới phần frontend và hành vi AI/backend. |
| C5 · RT46–49 · G12/G13/G14 | Hoàn thiện xem huy hiệu và khả năng dùng trên desktop/mobile; xác minh cache, offline, keyboard, contrast và trạng thái tải/rỗng/lỗi theo tiêu chí Web. | Thu hồi/ẩn theo quyền từ dữ liệu thật, replay trên hai viewport và theme, network lỗi không làm mất draft; tổng kết mock/live/blocked riêng. |

## Phase D · P3 · Mở rộng có điều kiện

| Mã · Truy vết | Công việc, vị trí và API | Điều kiện mở phase |
|---|---|---|
| D1 · RT34 · G08/G15 | Tích hợp `POST /questions/{questionId}/ai-refine/stream` nếu cần preview trực tiếp. Giữ modal refine/apply chung và fallback đồng bộ. | Backend chốt payload, abort/disconnect, thứ tự và hiệu lực edit log. Proxy chuyển tiếp SSE; mock và fixture thật kiểm proposal, complete, error. |
| D2 · RT47 · G12 | Thêm `sort_by` cho shop, `rarity`/`only_unlocked` cho kho cosmetics, nếu nằm trong phần điểm tùy chọn. | Ví riêng có reset, cursor theo filter/sort, mua/trang bị/tháo và lỗi thiếu tiền, không được thêm thao tác cấp vật phẩm riêng ADMIN. |
| D3 · RT20–21 · G03/G09 | Hoàn thiện các nhánh chat nhóm/PIN đã có nếu rubric xác nhận. Không mặc định nhóm là điều kiện đạt chat 1-1. | Fixture có vai trò nhóm, invite, leave, PIN, xung đột kết nối và policy rõ. |

`GET /lecturer/course-classes` và `GET /lecturer/course-classes/lecturers` không có đầu việc triển khai. Lịch sử lớp của Lecturer dùng `my-classes`. Luồng gán người phụ trách không thuộc quyền của Lecturer.

## Các vấn đề cần xác nhận trước khi triển khai phần phụ thuộc

1. Giảng viên chốt chế độ bài viết, reaction, comment edit/ảnh, chat nhóm và tự xóa giữa PDF với Swagger, cùng tiêu chí ảnh 4 MB/bốn ảnh, signup và giới hạn mật khẩu cho tài khoản được cấp.
2. Backend xác nhận hợp đồng đóng góp công khai, trạng thái `Cần edit`/bảo lưu điểm, ZIP, tạo đề có chủ đích và Game 3. Nếu chức năng cần dữ liệu ngoài REST hiện tại, cung cấp schema và rule cụ thể.
3. Backend xác nhận type notification detail, cơ chế FCM và origin cookie/CDN staging. Cấp fixture đúng vai trò và vòng đời dọn được cho các nghiệp vụ ghi.
4. Giảng viên chốt việc nghiệm thu tìm đảo từ, gợi ý bạn, âm thanh và thao tác Web offline/gesture. Backend xác nhận AI đa lượt và khả năng SSE nếu cần Phase D.

Sau review, thực hiện tuần tự theo phase và giữ commit riêng cho mỗi nhóm có thể nghiệm thu. Đợt này chỉ cập nhật tài liệu.
