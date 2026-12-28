import { routeId } from "../lib/cursor";
import * as AccountMenu from "@radix-ui/react-dropdown-menu";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { onlineManager, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  BookOpen,
  ClipboardCheck,
  FileCheck2,
  GraduationCap,
  House,
  LogOut,
  MessageCircle,
  Monitor,
  Moon,
  MoreHorizontal,
  PenSquare,
  Plus,
  School,
  Search,
  Settings,
  Sun,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useMatches, useNavigate } from "react-router";
import { Avatar } from "../components/Avatar";
import { Loading } from "../components/Feedback";
import { PostOverlay } from "../features/posts/PostOverlay";
import { Modal } from "../components/Modal";
import { RightRail } from "../components/ui/RightRail";
import { ChatConnectionProvider } from "../features/chat/ChatConnection";
import { isAccessDenied } from "../lib/api";
import { getNotifications, useNotificationList } from "../features/notifications/api";
import { pushConfigured } from "../features/notifications/firebaseConfig";
import { useProfile } from "../features/profile/api";
import { logout } from "../features/auth/api";
import { setSession } from "../features/auth/session";
import { useTheme } from "../lib/theme";
import { useGlobalShortcuts } from "../lib/useShortcuts";
import { StudentFeedRail } from "../features/feed/StudentFeedRail";
import { isLearningRoute } from "./learningRoutes";

const drawerCommunity = [
  { label: "Trang chủ", icon: House, to: "/", end: true },
  { label: "Tìm kiếm & Khám phá", icon: Search, to: "/search" },
  { label: "Bài viết của tôi", icon: PenSquare, to: "/my-posts" },
  { label: "Bạn bè & Kết nối", icon: Users, to: "/friends" },
  { label: "Tin nhắn", icon: MessageCircle, to: "/chat" },
  { label: "Thông báo", icon: Bell, to: "/notifications" },
];

const drawerLearning = [
  { label: "Ngân hàng câu hỏi", icon: BookOpen, to: "/question-bank" },
  { label: "Kho luyện tập", icon: BookOpen, to: "/practice-catalog" },
  { label: "Bộ câu hỏi của tôi", icon: GraduationCap, to: "/submissions" },
];

const studentDrawerLearning = [
  { label: "Luyện tập", icon: BookOpen, to: "/practice-catalog" },
  { label: "Đóng góp của tôi", icon: GraduationCap, to: "/submissions" },
  drawerLearning[3],
];

const drawerTeaching = [
  { label: "Kiểm duyệt", icon: ClipboardCheck, to: "/lecturer/reviews" },
  { label: "Môn học", icon: BookOpen, to: "/lecturer/topics" },
  { label: "Đề thi", icon: FileCheck2, to: "/lecturer/exams" },
  { label: "Lớp học phần", icon: School, to: "/lecturer/course-classes" },
];

const drawerAccount = [
  { label: "Hồ sơ cá nhân", icon: UserRound, to: "/me", end: true },
  { label: "Thành tích", icon: Trophy, to: "/rewards" },
  { label: "Thiết bị đăng nhập", icon: Monitor, to: "/settings/devices" },
  { label: "Cài đặt thông báo", icon: Settings, to: "/settings/notifications" },
];

export function AppShell() {
  useGlobalShortcuts();
  const online = useSyncExternalStore(onlineManager.subscribe, () => onlineManager.isOnline());
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const profile = useProfile();
  const { isDark, toggleTheme } = useTheme();
  const themeLabel = isDark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối";
  const location = useLocation();
  const inNotificationList = /^\/notifications\/?$/.test(location.pathname);
  const notificationList = useNotificationList(false);
  const notifications = useQuery({
    queryKey: ["notifications", "badge"],
    queryFn: ({ signal }) => getNotifications(undefined, signal),
    enabled: !inNotificationList,
    refetchInterval: inNotificationList ? false : 30000,
  });
  const navigate = useNavigate();
  const client = useQueryClient();

  const pushUserId = profile.data?.user_id;
  useEffect(() => {
    if (!pushConfigured || !pushUserId) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    void import("../features/notifications/webPush").then(({ watchWebPush }) => {
      if (!cancelled) unsubscribe = watchWebPush(pushUserId, () => {
        void client.invalidateQueries({ queryKey: ["notifications"] });
      });
    }).catch(() => undefined);
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [client, pushUserId]);

  const path = location.pathname;
  const overlayParams = new URLSearchParams(location.search);
  const overlayPost = routeId(overlayParams.get("viewPost") ?? undefined);
  const exploring = path.replace(/\/$/, "") === "/search";
  const isLecturer = profile.data?.role === "LECTURER";
  const isStudent = profile.data?.role === "STUDENT";
  const learningHome = isStudent ? "/practice-catalog" : "/question-bank";
  const showStudentHighlights = profile.data?.role === "STUDENT" && /^\/(?:notifications|friends|me)?\/?$/.test(path);
  const listCount = notificationList.data?.pages[0]?.unread_count;
  const badgeCount = notifications.data?.unread_count;
  const useListCount = inNotificationList || notificationList.dataUpdatedAt > notifications.dataUpdatedAt;
  const unreadCount = isAccessDenied(useListCount ? notificationList.error : notifications.error)
    ? 0
    : useListCount ? listCount ?? badgeCount ?? 0 : badgeCount ?? 0;
  const teaching = path.startsWith("/lecturer/");
  const learningRoute = isLearningRoute(path);
  const layout = (useMatches().at(-1)?.handle as { layout?: "workspace" | "split-pane" } | undefined)?.layout ?? "social";
  const confirmedSearch = useRef("");
  useEffect(() => {
    if (exploring) confirmedSearch.current = new URLSearchParams(location.search).get("query") ?? "";
  }, [exploring, location.search]);
  const teachingSearch = useRef<Record<string, string>>({});
  useEffect(() => {
    if (drawerTeaching.some(item => item.to === path)) teachingSearch.current[path] = location.search;
  }, [path, location.search]);


  const lastPath = useRef(path + location.search);
  useEffect(() => {
    const route = path + location.search;
    if (lastPath.current === route) return;
    const samePage = lastPath.current.split("?", 1)[0] === path;
    const previousSearch = lastPath.current.split("?")[1];
    lastPath.current = route;
    setMenuOpen(false);
    setMoreOpen(false);
    if (samePage && (overlayPost || new URLSearchParams(previousSearch).has("viewPost"))) return;
    if (samePage && (teaching || exploring) && location.state?.preserveMainFocus) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById("main-content")?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [path, location.search, location.state, teaching, exploring, overlayPost]);

  const signOut = useMutation({
    mutationFn: async () => {
      await client.cancelQueries();
      if (pushConfigured && pushUserId) {
        await import("../features/notifications/webPush")
          .then(({ disableWebPush }) => Promise.race([
            disableWebPush(pushUserId),
            new Promise<void>(resolve => window.setTimeout(resolve, 4500)),
          ]))
          .catch(() => undefined);
      }
      await logout();
    },
    onSettled: (_data, error) => {
      setSession(
        null,
        error
          ? "Đã đăng xuất trên trình duyệt này. Chưa thể xác nhận phiên đã kết thúc."
          : "Bạn đã đăng xuất an toàn.",
      );
      client.clear();
      navigate("/login", { replace: true });
    },
  });

  const primaryNav = [
    {
      label: "Trang chủ",
      icon: House,
      to: "/",
      active: path === "/",
    },
    {
      label: "Khám phá",
      icon: Search,
      to: "/search",
      active: path.startsWith("/search"),
    },
    {
      label: "Học tập",
      icon: BookOpen,
      to: learningHome,
      active: learningRoute,
    },
    {
      label: "Thông báo",
      icon: Bell,
      to: "/notifications",
      active: path.startsWith("/notifications"),
      badge: unreadCount,
    },
    {
      label: "Tin nhắn",
      icon: MessageCircle,
      to: "/chat",
      active: path.startsWith("/chat"),
    },
    {
      label: "Kết nối",
      icon: Users,
      to: "/friends",
      active: path.startsWith("/friends"),
    },
    {
      label: "Thành tích",
      icon: Trophy,
      to: "/rewards",
      active: /^\/(rewards|badges|cosmetics)(\/|$)/.test(path),
    },
    {
      label: "Hồ sơ",
      icon: UserRound,
      to: "/me",
      active: path === "/me" || path === "/settings/profile",
    },
  ];

  const lecturerGroups = [
    { label: "Cộng đồng", items: [
      drawerCommunity[0], { ...drawerCommunity[1], label: "Khám phá" },
      { ...drawerCommunity[3], label: "Bạn bè" },
      drawerCommunity[4], drawerCommunity[5],
    ] },
    { label: "Giảng dạy", items: drawerTeaching },
  ];

  const roleHandle = isLecturer ? "@giangvien" : "@sinhvien";

  function renderNavItem({ label, icon: Icon, to, active, badge }: {
    label: string;
    icon: typeof House;
    to: string;
    active?: boolean;
    badge?: number;
  }) {
    return (
      <NavLink key={to} to={to + (teachingSearch.current[to] || "")} end={to === "/"}
        onClick={() => {
          if (to === "/" && path === "/") window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        aria-label={badge ? `${label}, ${badge} chưa đọc` : label}
        className={({ isActive }) => `x-nav-item ${(active ?? isActive) ? "x-nav-item-active" : ""}`}>
        <span className="x-nav-icon-wrap">
          <Icon size={25} aria-hidden="true" />
          {!!badge && <span className="x-nav-badge">{badge > 99 ? "99+" : badge}</span>}
        </span>
        <span className="x-nav-label">{label}</span>
      </NavLink>
    );
  }

  return (
    <ChatConnectionProvider>
      <div className="x-shell" data-layout={layout}>
        <a className="x-skip-link" href="#main-content">
          Đến nội dung chính
        </a>

        {/* Left Navigation Rail (Desktop & Compact) */}
        <aside className="x-left-rail" aria-label="Điều hướng chính">
          <div className="x-left-top">
            <Link to="/" className="x-brand-pill" aria-label="SNSQB — Trang chủ">
              <picture>
                <source
                  media="(min-width: 1280px)"
                  srcSet={isDark ? "/logo-full-dark.png" : "/logo-full-light.png"}
                />
                <img src="/logo-cat.png" alt="" className="x-brand-cat-img" />
              </picture>
            </Link>

            <nav className="x-nav-list" aria-label="Menu điều hướng">
              {isLecturer ? lecturerGroups.map(group => (
                <div className="x-lecturer-nav-group" role="group" aria-label={group.label} key={group.label}>
                  {group.items.map(item => renderNavItem({ ...item, badge: item.to === "/notifications" ? unreadCount : undefined }))}
                </div>
              )) : primaryNav.map(renderNavItem)}

              {!isLecturer && (
                <AccountMenu.Root modal={false} open={moreOpen} onOpenChange={setMoreOpen}>
                  <AccountMenu.Trigger type="button" className="x-nav-item" aria-label="Thêm tùy chọn">
                    <span className="x-nav-icon-wrap"><MoreHorizontal size={25} /></span>
                    <span className="x-nav-label">Thêm</span>
                  </AccountMenu.Trigger>
                  <AccountMenu.Portal>
                    <AccountMenu.Content className="x-popover-menu" aria-label="Tùy chọn mở rộng"
                      side="top" align="start" sideOffset={8} collisionPadding={8} hideWhenDetached>
                      <AccountMenu.Item className="x-popover-item" asChild>
                        <Link to="/settings/notifications">
                          <Settings size={18} aria-hidden="true" />
                          <span>Cài đặt &amp; Quyền riêng tư</span>
                        </Link>
                      </AccountMenu.Item>
                      <AccountMenu.Item className="x-popover-item" onSelect={toggleTheme}>
                        {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
                        <span>{themeLabel}</span>
                      </AccountMenu.Item>
                      <AccountMenu.Separator className="x-popover-divider" />
                      <AccountMenu.Item className="x-popover-item x-popover-item-danger" disabled={signOut.isPending}
                        onSelect={() => signOut.mutate()}>
                        <LogOut size={18} aria-hidden="true" />
                        <span>{signOut.isPending ? "Đang đăng xuất…" : "Đăng xuất"}</span>
                      </AccountMenu.Item>
                    </AccountMenu.Content>
                  </AccountMenu.Portal>
                </AccountMenu.Root>
              )}
            </nav>

            <Link to="/posts/new" className="x-post-cta" aria-label="Đăng bài mới">
              <span className="x-post-cta-text">Đăng bài</span>
              <span className="x-post-cta-icon">
                <Plus size={24} />
              </span>
            </Link>
          </div>

          <div className="x-left-bottom">
            {isLecturer ? (
              <AccountMenu.Root>
                <AccountMenu.Trigger className="x-account-pill x-lecturer-account-trigger" aria-label="Tùy chọn tài khoản">
                  <span className="x-account-info">
                    <Avatar name={profile.data?.full_name} url={profile.data?.avatar_url} frame={profile.data?.frame_url} />
                    <span className="x-account-meta"><strong>{profile.data?.full_name || "Trang cá nhân"}</strong><span>{roleHandle}</span></span>
                  </span>
                </AccountMenu.Trigger>
                <AccountMenu.Portal>
                  <AccountMenu.Content className="x-lecturer-account-menu" side="top" align="start" sideOffset={8}>
                    <AccountMenu.Item className="x-popover-item" asChild><Link to="/me"><UserRound size={18} /> Hồ sơ cá nhân</Link></AccountMenu.Item>
                    {drawerAccount.filter(item => item.to.startsWith("/settings/")).map(({ label, icon: Icon, to }) => (
                      <AccountMenu.Item key={to} className="x-popover-item" asChild>
                        <Link to={to}><Icon size={18} aria-hidden="true" /> {label}</Link>
                      </AccountMenu.Item>
                    ))}
                    <AccountMenu.Separator className="x-popover-divider" />
                    <AccountMenu.Item className="x-popover-item" onSelect={toggleTheme}>
                      {isDark ? <Sun size={18} /> : <Moon size={18} />} {themeLabel}
                    </AccountMenu.Item>
                    <AccountMenu.Separator className="x-popover-divider" />
                    <AccountMenu.Item className="x-popover-item x-popover-item-danger" disabled={signOut.isPending} onSelect={() => signOut.mutate()}>
                      <LogOut size={18} /> {signOut.isPending ? "Đang đăng xuất…" : "Đăng xuất"}
                    </AccountMenu.Item>
                  </AccountMenu.Content>
                </AccountMenu.Portal>
              </AccountMenu.Root>
            ) : <Link
              to="/me"
              className="x-account-pill"
              aria-label="Hồ sơ cá nhân"
            >
              <div className="x-account-info">
                <Avatar
                  name={profile.data?.full_name}
                  url={profile.data?.avatar_url}
                  frame={profile.data?.frame_url}
                />
                <div className="x-account-meta">
                  <strong>{profile.data?.full_name || "Trang cá nhân"}</strong>
                  <span>{roleHandle}</span>
                </div>
              </div>
            </Link>}
          </div>
        </aside>

        {/* Center Main Column */}
        <div className={`x-main-column${teaching ? " teaching-column" : ""}`}>
          {/* Mobile Top Sticky Bar */}
          <header className="x-mobile-bar">
            <button
              id="menu-toggle"
              type="button"
              className="x-mobile-avatar-btn"
              aria-label="Mở điều hướng"
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMenuOpen(true)}
            >
              <Avatar
                name={profile.data?.full_name}
                url={profile.data?.avatar_url}
                frame={profile.data?.frame_url}
              />
            </button>
            <button
              type="button"
              className="x-icon-btn"
              aria-label={themeLabel}
              onClick={toggleTheme}
            >
              {isDark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
            </button>
          </header>

          <main className="x-main" id="main-content" tabIndex={-1}>
            <Suspense fallback={<Loading label="Đang tải trang…" />}>
              {!online && <p className="notice" role="status">
                Bạn đang ngoại tuyến. Kết nối lại trước khi gửi thay đổi.
              </p>}
              <Outlet />
            </Suspense>
          </main>
        </div>

        {overlayPost && <PostOverlay key={overlayPost} id={overlayPost} editing={overlayParams.get("editPost") === "1"} />}

        {/* Right Context Rail (Hidden on Wide Workspaces & < 1024px) */}
        {layout === "social" && <RightRail lecturer={isLecturer} studyHighlights={showStudentHighlights ? <StudentFeedRail /> : undefined} searchQuery={confirmedSearch.current} />}

        {/* Mobile Bottom Dock & FAB */}
        <nav className="x-mobile-dock" aria-label="Điều hướng nhanh">
          <NavLink
            to="/"
            end
            className={({ isActive }) => (isActive ? "x-dock-active" : "")}
            aria-label="Trang chủ"
          >
            <House size={22} />
          </NavLink>
          <NavLink
            to="/search"
            className={({ isActive }) => (isActive ? "x-dock-active" : "")}
            aria-label="Tìm kiếm"
          >
            <Search size={22} />
          </NavLink>
          <NavLink
            to={isLecturer ? "/lecturer/reviews" + (teachingSearch.current["/lecturer/reviews"] || "") : learningHome}
            className={({ isActive }) => ((isLecturer ? isActive : learningRoute) ? "x-dock-active" : "")}
            aria-label={isLecturer ? "Kiểm duyệt" : "Học tập"}
          >
            {isLecturer ? <ClipboardCheck size={22} /> : <BookOpen size={22} />}
          </NavLink>
          <NavLink
            to="/notifications"
            className={({ isActive }) => (isActive ? "x-dock-active" : "")}
            aria-label={`Thông báo${unreadCount ? `, ${unreadCount} chưa đọc` : ""}`}
          >
            <span className="x-nav-icon-wrap">
              <Bell size={22} />
              {!!unreadCount && (
                <span className="x-nav-badge">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </span>
          </NavLink>
          <NavLink
            to="/chat"
            className={({ isActive }) => (isActive ? "x-dock-active" : "")}
            aria-label="Tin nhắn"
          >
            <MessageCircle size={22} />
          </NavLink>
        </nav>

        {path !== "/chat" && (
          <Link to="/posts/new" className="x-mobile-fab" aria-label="Đăng bài mới">
            <Plus size={26} />
          </Link>
        )}

        {/* Mobile Full Navigation Drawer Modal */}
        {menuOpen && (
          <Modal
            title="Điều hướng SNSQB"
            className="navigation-modal"
            onClose={() => setMenuOpen(false)}
          >
            <nav id="mobile-navigation" className="x-drawer-groups" aria-label="Điều hướng đầy đủ">
              <div>
                {!isLecturer && <p className="x-drawer-group-title">Cộng đồng</p>}
                {path === "/chat" && (
                  <Link to="/posts/new" className="x-drawer-link" onClick={() => setMenuOpen(false)}>
                    <Plus size={20} aria-hidden="true" />
                    <span>Đăng bài mới</span>
                  </Link>
                )}
                {(isLecturer ? lecturerGroups[0].items : drawerCommunity).map(({ label, icon: Icon, to }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === "/" || to === "/me"}
                    className={({ isActive }) =>
                      `x-drawer-link ${isActive ? "x-drawer-link-active" : ""}`
                    }
                  >
                    <Icon size={20} />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </div>
              {!isLecturer && <div>
                <p className="x-drawer-group-title">Học tập</p>
                {(isStudent ? studentDrawerLearning : drawerLearning).map(({ label, icon: Icon, to }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                      `x-drawer-link ${isActive ? "x-drawer-link-active" : ""}`
                    }
                  >
                    <Icon size={20} />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </div>}
              {isLecturer && (
                <div>
                  {lecturerGroups[1].items.map(({ label, icon: Icon, to }) => (
                    <NavLink
                      key={to}
                      to={to + (teachingSearch.current[to] || "")}
                      className={({ isActive }) =>
                        `x-drawer-link ${isActive ? "x-drawer-link-active" : ""}`
                      }
                    >
                      <Icon size={20} />
                      <span>{label}</span>
                    </NavLink>
                  ))}
                </div>
              )}
              <div>
                {!isLecturer && <p className="x-drawer-group-title">Tài khoản</p>}
                {(isLecturer ? drawerAccount.filter(item => item.to === "/me" || item.to.startsWith("/settings/")) : drawerAccount).map(({ label, icon: Icon, to }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === "/" || to === "/me"}
                    className={({ isActive }) =>
                      `x-drawer-link ${isActive ? "x-drawer-link-active" : ""}`
                    }
                  >
                    <Icon size={20} />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </div>
            </nav>
            <div className="x-drawer-footer">
              <button
                type="button"
                className="x-icon-btn"
                aria-label={themeLabel}
                onClick={toggleTheme}
              >
                {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
              </button>
              <button
                type="button"
                className="button button-danger"
                disabled={signOut.isPending}
                onClick={() => signOut.mutate()}
              >
                <LogOut size={18} />
                <span>{signOut.isPending ? "Đang đăng xuất…" : "Đăng xuất"}</span>
              </button>
            </div>
          </Modal>
        )}
      </div>
    </ChatConnectionProvider>
  );
}
