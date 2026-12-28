import { useLayoutEffect, type ComponentProps, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { Link, useLocation } from "react-router";
import { learningTabs } from "../../app/learningRoutes";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { TabBar } from "../../components/ui/TabBar";
import { Button } from "../../components/teaching/ui/button";
import "../../styles/learning.css";

type LearningLayoutProps = Pick<ComponentProps<typeof StickyHeader>, "title" | "subtitle" | "backTo" | "onBack" | "rightAction"> & {
  list: boolean;
  className: string;
  children: ReactNode;
  panel?: ReactNode;
};

export function LearningLayout({ list, className, children, panel, title, subtitle, backTo, onBack, rightAction }: LearningLayoutProps) {
  const { pathname, search } = useLocation();
  const route = pathname.replace(/\/$/, "");
  const activeTab = route === "/question-bank" ? "practice" : learningTabs.find(tab => tab.to === route)?.id;
  const params = new URLSearchParams(search);
  const section = params.get(route === "/question-bank" ? "type" : "tab");
  useLayoutEffect(() => {
    if (list) window.scrollTo({ top: 0, behavior: "instant" });
  }, [list, route, section]);
  return (
    <div className={`academic-page learning-page ${className}`}>
      <StickyHeader title={list ? "Học tập" : title} subtitle={subtitle} backTo={backTo} onBack={onBack}
        rightAction={list ? undefined : rightAction}>
        {list && <div className="learning-header-nav">
          <TabBar tabs={learningTabs} activeId={activeTab} ariaLabel="Không gian học tập" />
          <Button asChild variant="primary">
            <Link to="/submissions/new" state={{ backTo: pathname + search }}>
              <Plus size={17} aria-hidden="true" /> Tạo bộ câu hỏi
            </Link>
          </Button>
        </div>}
      </StickyHeader>
      <div className="learning-workspace-body" data-list={list || undefined} data-context={panel != null || undefined}>
        <div className="learning-workspace-main">{children}</div>
        {panel != null && <aside className="learning-workspace-panel">{panel}</aside>}
      </div>
    </div>
  );
}
