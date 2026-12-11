import {
  Award,
  BookOpen,
  Moon,
  ShoppingBag,
  Sparkles,
  Sun,
  Trophy,
  Users,
  Video,
} from "lucide-react";
import { Link } from "react-router";
import { useTheme } from "../../lib/theme";
import { SearchTypeahead } from "./SearchTypeahead";

export function RightRail() {
  const { isDark, toggleTheme } = useTheme();

  return (
    <aside className="x-right-rail" aria-label="Khám phá và tiện ích">
      <div className="x-right-rail-sticky">
        <SearchTypeahead />

        <section className="x-widget-card" aria-label="Không gian học tập">
          <h2 className="x-widget-title">Học tập nổi bật</h2>
          <Link to="/question-bank" className="x-widget-row">
            <span className="x-widget-icon">
              <BookOpen size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Ngân hàng câu hỏi</strong>
              <span>Khám phá bộ đề &amp; câu hỏi cộng đồng</span>
            </div>
          </Link>
          <Link to="/practice-catalog" className="x-widget-row">
            <span className="x-widget-icon">
              <Sparkles size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Kho luyện tập</strong>
              <span>Chọn môn học và luyện đề ngay</span>
            </div>
          </Link>
          <Link to="/videos" className="x-widget-row">
            <span className="x-widget-icon">
              <Video size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Video bài giảng</strong>
              <span>Bài giảng chọn lọc từ giảng viên</span>
            </div>
          </Link>
          <Link to="/submissions" className="x-widget-row">
            <span className="x-widget-icon">
              <Award size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Đóng góp của tôi</strong>
              <span>Đề xuất bộ câu hỏi mới cho lớp</span>
            </div>
          </Link>
        </section>

        <section className="x-widget-card" aria-label="Cộng đồng và thành tích">
          <h2 className="x-widget-title">Cộng đồng &amp; Thành tích</h2>
          <Link to="/friends" className="x-widget-row">
            <span className="x-widget-icon">
              <Users size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Bạn bè &amp; Theo dõi</strong>
              <span>Kết nối sinh viên &amp; giảng viên</span>
            </div>
          </Link>
          <Link to="/rewards" className="x-widget-row">
            <span className="x-widget-icon">
              <Trophy size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Điểm danh &amp; Xếp hạng</strong>
              <span>Giữ chuỗi học tập mỗi ngày</span>
            </div>
          </Link>
          <Link to="/cosmetics" className="x-widget-row">
            <span className="x-widget-icon">
              <ShoppingBag size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Cửa hàng trang bị</strong>
              <span>Đổi khung avatar &amp; bong bóng chat</span>
            </div>
          </Link>
        </section>

        <div className="x-right-footer">
          <button
            type="button"
            className="x-theme-chip"
            onClick={toggleTheme}
            aria-label={isDark ? "Chuyển sang giao diện Sáng" : "Chuyển sang giao diện Tối"}
          >
            {isDark ? <Sun size={15} /> : <Moon size={15} />}
            <span>{isDark ? "Giao diện Sáng" : "Lights Out"}</span>
          </button>
          <div className="x-right-links">
            <Link to="/settings/devices">Thiết bị</Link>
            <span>·</span>
            <Link to="/settings/notifications">Thông báo</Link>
            <span>·</span>
            <Link to="/badges">Huy hiệu</Link>
          </div>
          <p className="x-right-copy">© 2026 SNSQB Learning Community</p>
        </div>
      </div>
    </aside>
  );
}
