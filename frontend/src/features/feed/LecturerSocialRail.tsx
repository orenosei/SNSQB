import {
  Bell, BookOpen, ChevronRight, ClipboardCheck, FileCheck2,
  MessageCircle, Monitor, School, Search, Settings, UserPlus, UserRound,
} from "lucide-react";
import { Link } from "react-router";
import type { ReactNode } from "react";
import { Avatar } from "../../components/Avatar";
import { Loading } from "../../components/Feedback";
import { QueryError } from "../../components/SocialFeedback";
import { useMyClasses } from "../academic/api";
import { useNotificationList } from "../notifications/api";
import { useProfile } from "../profile/api";
import { usePeople } from "../people/api";
import { SocialRailLinkPanel } from "./SocialRailLinkPanel";

const reviewLink = { label: "Hàng đợi kiểm duyệt", to: "/lecturer/reviews", icon: ClipboardCheck };

const numberFormat = new Intl.NumberFormat("vi-VN");

function OverviewPanel({ title, icon: Icon, children, action }: {
  title: string;
  icon: typeof BookOpen;
  children: ReactNode;
  action: { to: string; label: string };
}) {
  return <section className="home-rail-panel lecturer-rail-overview" aria-label={title}>
    <h2><Icon size={18} aria-hidden="true" /> {title}</h2>
    {children}
    <Link className="home-rail-link" to={action.to}>
      {action.label}<ChevronRight size={16} aria-hidden="true" />
    </Link>
  </section>;
}

function OverviewStats({ title, stats }: {
  title: string;
  stats: { label: string; value?: number }[];
}) {
  return <div className="home-own-ranking">
    <strong>{title}</strong>
    <dl>{stats.map(({ label, value }) => (
      <div key={label}><dt>{label}</dt><dd>{value == null ? "—" : numberFormat.format(value)}</dd></div>
    ))}</dl>
  </div>;
}

function TeachingOverview() {
  const classes = useMyClasses();
  const entries = classes.data ?? [];
  const subjects = new Set(entries.flatMap(entry => entry.subject_id ?? []));
  return <OverviewPanel title="Tổng quan giảng dạy" icon={School}
    action={{ to: "/lecturer/course-classes", label: "Xem lớp học phần" }}>
    {classes.isPending ? <Loading label="Đang tải lớp học phần…" />
      : classes.isError ? <QueryError error={classes.error} retry={() => void classes.refetch()} />
      : <>
        <OverviewStats title="Phân công giảng dạy" stats={[
          { label: "Môn học", value: subjects.size },
          { label: "Lớp học phần", value: entries.length },
        ]} />
        {entries.length > 0 && <ul className="lecturer-rail-classes home-rail-list">
          {entries.slice(0, 3).map((entry, index) => (
            <li key={entry.course_class_id ?? index}>
              <span className="home-subject-icon"><BookOpen size={17} aria-hidden="true" /></span>
              <span className="home-rail-copy">
                <strong>{entry.subject_name || entry.subject_code || "Lớp học phần"}</strong>
                {entry.class_code && <small>Lớp {entry.class_code}</small>}
              </span>
            </li>
          ))}
        </ul>}
      </>}
  </OverviewPanel>;
}

function NotificationOverview() {
  const notifications = useNotificationList(false);
  const unread = notifications.isSuccess ? notifications.data.pages[0]?.unread_count : undefined;
  return <OverviewPanel title="Hộp thông báo" icon={Bell}
    action={{ to: "/settings/notifications", label: "Quản lý cách nhận thông báo" }}>
    <OverviewStats title="Trạng thái hộp thông báo" stats={[{ label: "Chưa đọc", value: unread }]} />
  </OverviewPanel>;
}

function ProfileOverview() {
  const { data: profile } = useProfile();
  return <OverviewPanel title="Thông tin giảng viên" icon={UserRound}
    action={{ to: "/settings/profile", label: "Cập nhật thông tin cá nhân" }}>
    <div className="lecturer-rail-identity">
      <Avatar name={profile?.full_name} url={profile?.avatar_url} frame={profile?.frame_url} />
      <div className="home-rail-copy">
        <strong>{profile?.full_name || "Giảng viên"}</strong>
        {profile?.student_lecturer_code && <small>Mã giảng viên {profile.student_lecturer_code}</small>}
        {profile?.school_faculty && <small>{profile.school_faculty}</small>}
      </div>
    </div>
    <OverviewStats title="Kết nối của bạn" stats={[
      { label: "Bạn bè", value: profile?.friends_count },
      { label: "Người theo dõi", value: profile?.followers_count },
    ]} />
  </OverviewPanel>;
}

function ConnectionsRail() {
  const received = usePeople("received");
  const pending = received.isSuccess ? received.data.pages[0]?.pendingCount : undefined;
  const { data: profile } = useProfile();
  return <><SocialRailLinkPanel title="Kết nối" links={[
    { label: "Lời mời kết bạn", to: "/friends?tab=received", icon: UserPlus,
      detail: pending ? `${pending} lời mời đang chờ` : undefined },
    { label: "Tìm người dùng", to: "/search?type=USER", icon: Search },
    { label: "Mở tin nhắn", to: "/chat", icon: MessageCircle },
  ]} />
    <OverviewPanel title="Mạng lưới của bạn" icon={UserPlus}
      action={{ to: "/friends?tab=following", label: "Xem người bạn đang theo dõi" }}>
      <OverviewStats title="Tổng quan kết nối" stats={[
        { label: "Bạn bè", value: profile?.friends_count },
        { label: "Lời mời đang chờ", value: pending },
        { label: "Người theo dõi", value: profile?.followers_count },
      ]} />
    </OverviewPanel>
  </>;
}

export function LecturerSocialRail({ page }: { page: string }) {
  switch (page) {
    case "/":
      return <><SocialRailLinkPanel title="Công việc giảng dạy" links={[
        reviewLink,
        { label: "Môn học", to: "/lecturer/topics", icon: BookOpen },
        { label: "Đề thi", to: "/lecturer/exams", icon: FileCheck2 },
        { label: "Lớp học phần", to: "/lecturer/course-classes", icon: School },
      ]} /><TeachingOverview /></>;
    case "/friends":
      return <ConnectionsRail />;
    case "/notifications":
      return <><SocialRailLinkPanel title="Quản lý thông báo" links={[
        { label: "Tùy chọn nhận thông báo", to: "/settings/notifications", icon: Settings },
        reviewLink,
        { label: "Lời mời kết bạn", to: "/friends?tab=received", icon: UserPlus },
      ]} /><NotificationOverview /></>;
    case "/me":
      return <><SocialRailLinkPanel title="Quản lý tài khoản" links={[
        { label: "Chỉnh sửa hồ sơ", to: "/settings/profile", icon: UserRound },
        { label: "Thiết bị đăng nhập", to: "/settings/devices", icon: Monitor },
        { label: "Cài đặt thông báo", to: "/settings/notifications", icon: Settings },
      ]} /><ProfileOverview /></>;
    default:
      return null;
  }
}
