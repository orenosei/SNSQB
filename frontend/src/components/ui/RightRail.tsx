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
import { Link, useLocation } from "react-router";
import { LearningSubjects } from "../../features/academic/LearningSubjects";
import { StudentFeedRail } from "../../features/feed/StudentFeedRail";
import { useTheme } from "../../lib/theme";
import { SearchTypeahead } from "./SearchTypeahead";

export function RightRail({ lecturer = false, showStudyHighlights = false, exploring = false, searchQuery = "" }: {
  lecturer?: boolean;
  showStudyHighlights?: boolean;
  exploring?: boolean;
  searchQuery?: string;
}) {
  const { isDark, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const learningContext = ["/question-bank", "/practice-catalog", "/submissions"].includes(pathname.replace(/\/$/, ""));
  const communityContext = /^\/(friends|users|me|rewards|badges|cosmetics)(\/|$)/.test(pathname);

  return (
    <aside className="x-right-rail" aria-label="Khám phá và tiện ích">
      <div className="x-right-rail-sticky">
        {!exploring && <SearchTypeahead initialQuery={searchQuery} />}

        {showStudyHighlights && <StudentFeedRail />}

        {!lecturer && learningContext && <LearningSubjects />}

        {!lecturer && !showStudyHighlights && !learningContext && !communityContext && <section className="x-widget-card" aria-label="Không gian học tập">
          <h2 className="x-widget-title">Học tập nổi bật</h2>
          <Link to="/question-bank" className="x-widget-row">
            <span className="x-widget-icon">
              <BookOpen size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Ngân hàng câu hỏi</strong>
            </div>
          </Link>
          <Link to="/practice-catalog" className="x-widget-row">
            <span className="x-widget-icon">
              <Sparkles size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Kho luyện tập</strong>
            </div>
          </Link>
          <Link to="/videos" className="x-widget-row">
            <span className="x-widget-icon">
              <Video size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Video bài giảng</strong>
            </div>
          </Link>
          <Link to="/submissions" className="x-widget-row">
            <span className="x-widget-icon">
              <Award size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Đóng góp của tôi</strong>
            </div>
          </Link>
        </section>}

        {!lecturer && communityContext && <section className="x-widget-card" aria-label="Cộng đồng và thành tích">
          <h2 className="x-widget-title">Cộng đồng &amp; Thành tích</h2>
          <Link to="/friends" className="x-widget-row">
            <span className="x-widget-icon">
              <Users size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Bạn bè &amp; Theo dõi</strong>
            </div>
          </Link>
          <Link to="/rewards" className="x-widget-row">
            <span className="x-widget-icon">
              <Trophy size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Điểm danh &amp; Xếp hạng</strong>
            </div>
          </Link>
          <Link to="/cosmetics" className="x-widget-row">
            <span className="x-widget-icon">
              <ShoppingBag size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Cửa hàng trang bị</strong>
            </div>
          </Link>
        </section>}

        <div className="x-right-footer">
          <button
            type="button"
            className="x-icon-btn self-start"
            onClick={toggleTheme}
            aria-label={isDark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
          >
            {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
          {!lecturer && <div className="x-right-links">
            <Link to="/settings/devices">Thiết bị</Link>
            <span>·</span>
            <Link to="/settings/notifications">Thông báo</Link>
            <span>·</span>
            <Link to="/badges">Huy hiệu</Link>
          </div>}
          <p className="x-right-copy">© 2026 SNSQB Learning Community</p>
        </div>
      </div>
    </aside>
  );
}
