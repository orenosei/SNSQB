import type { ComponentProps, ReactNode } from "react";
import { Plus } from "lucide-react";
import { Link, useLocation } from "react-router";
import { learningTabs } from "../../app/learningRoutes";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { TabBar } from "../../components/ui/TabBar";
import { Button } from "../../components/teaching/ui/button";
import "../../styles/learning.css";
import "../../styles/learning-visual.css";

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
  return (
    <div className={`academic-page learning-page ${className}`}>
      <StickyHeader title={list ? "Học tập" : title} subtitle={subtitle} backTo={backTo} onBack={onBack}
        rightAction={list && activeTab !== "videos" ? (
          <Button asChild variant="primary">
            <Link to="/submissions/new" state={{ backTo: pathname + search }}>
              <Plus size={17} aria-hidden="true" /> Tạo bộ câu hỏi
            </Link>
          </Button>
        ) : rightAction}>
        {list && <TabBar tabs={learningTabs} activeId={activeTab} ariaLabel="Không gian học tập" />}
      </StickyHeader>
      <div className="learning-workspace-body" data-list={list || undefined} data-context={panel != null || undefined}>
        <div className="learning-workspace-main">{children}</div>
        {panel != null && <aside className="learning-workspace-panel">{panel}</aside>}
      </div>
    </div>
  );
}
