import {
  Award,
  BookOpen,
  ShoppingBag,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { Link, useLocation } from "react-router";
import type { ReactNode } from "react";
import { SearchTypeahead } from "./SearchTypeahead";

export function RightRail({ lecturer = false, contextualContent, searchQuery = "" }: {
  lecturer?: boolean;
  contextualContent?: ReactNode;
  searchQuery?: string;
}) {
  const { pathname } = useLocation();
  const communityContext = /^\/(friends|users|me|rewards|badges|cosmetics)(\/|$)/.test(pathname);

  return (
    <aside className={lecturer ? "x-right-rail x-right-rail-lecturer" : "x-right-rail"} aria-label="Khám phá và tiện ích">
      <div className="x-right-rail-sticky">
        <SearchTypeahead initialQuery={searchQuery} />

        {contextualContent}

        {!lecturer && !contextualContent && !communityContext && <section className="x-widget-card" aria-label="Không gian học tập">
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
          <Link to="/submissions" className="x-widget-row">
            <span className="x-widget-icon">
              <Award size={18} />
            </span>
            <div className="x-widget-meta">
              <strong>Đóng góp của tôi</strong>
            </div>
          </Link>
        </section>}

        {!lecturer && !contextualContent && communityContext && <section className="x-widget-card" aria-label="Cộng đồng và thành tích">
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
      </div>
    </aside>
  );
}
