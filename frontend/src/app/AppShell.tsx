import * as AccountMenu from "@radix-ui/react-dropdown-menu";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { onlineManager, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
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
  ShoppingBag,
  Sun,
  Trophy,
  UserRound,
  Users,
  Video,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { Avatar } from "../components/Avatar";
import { Loading } from "../components/Feedback";
import { Modal } from "../components/Modal";
import { RightRail } from "../components/ui/RightRail";
import { ChatConnectionProvider } from "../features/chat/ChatConnection";
import { isAccessDenied } from "../lib/api";
import { getNotifications } from "../features/notifications/api";
import { pushConfigured } from "../features/notifications/firebaseConfig";
import { useProfile } from "../features/profile/api";
import { logout } from "../features/auth/api";
import { setSession } from "../features/auth/session";
import { useTheme } from "../lib/theme";
import { useGlobalShortcuts } from "../lib/useShortcuts";
import { useSurfaceEntrance } from "./useSurfaceEntrance";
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
  { label: "Video bài giảng", icon: Video, to: "/videos" },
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
  { label: "Hoạt động & Thành tích", icon: Trophy, to: "/rewards" },
  { label: "Huy hiệu", icon: Award, to: "/badges" },
  { label: "Vật phẩm trang trí", icon: ShoppingBag, to: "/cosmetics" },
  { label: "Thiết bị đăng nhập", icon: Monitor, to: "/settings/devices" },
  { label: "Cài đặt thông báo", icon: Settings, to: "/settings/notifications" },
];

function isWideRoute(pathname: string) {
  return (
    pathname === "/chat" ||
    pathname.startsWith("/settings/") ||
    pathname.startsWith("/practice/") ||
    pathname.startsWith("/lecturer/reviews/") ||
    pathname.startsWith("/lecturer/course-classes")
  );
}

export function AppShell() {
  useGlobalShortcuts();
  const online = useSyncExternalStore(onlineManager.subscribe, () => onlineManager.isOnline());
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const profile = useProfile();
  const { isDark, toggleTheme } = useTheme();
  const themeLabel = isDark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối";
  const notifications = useQuery({
    queryKey: ["notifications", "badge"],
    queryFn: () => getNotifications(),
    refetchInterval: 30000,
  });
  const navigate = useNavigate();
  const location = useLocation();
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
  const exploring = path.replace(/\/$/, "") === "/search";
  const surfaceRef = useRef<HTMLElement>(null);
  useSurfaceEntrance(surfaceRef, path);
  const isLecturer = profile.data?.role === "LECTURER";
  const isStudent = profile.data?.role === "STUDENT";
  const learningHome = isStudent ? "/practice-catalog" : "/question-bank";
  const studentHome = path === "/" && profile.data?.role === "STUDENT";
  const unreadCount = isAccessDenied(notifications.error) ? 0 : notifications.data?.unread_count ?? 0;
  const teaching = path.startsWith("/lecturer/");
  const learningRoute = isLearningRoute(path);
  const learning = profile.data?.role === "STUDENT" && learningRoute;
  const workspace = teaching || learning;
  const wide = workspace || isWideRoute(path);
  const teachingSearch = useRef<Record<string, string>>({});
  function teachingLink(to: string) {
    return to + (to === path ? location.search : teachingSearch.current[to] || "");
  }
  useEffect(() => {
    if (!drawerTeaching.some(item => item.to === path)) return;
    const filters = new URLSearchParams(location.search);
    if (filters.has("q")) {
      filters.delete("before");
      filters.delete("after");
    }
    if (filters.has("reportQ")) filters.delete("reportPage");
    filters.delete("q");
    filters.delete("reportQ");
    filters.delete("query");
    teachingSearch.current[path] = filters.size ? "?" + filters.toString() : "";
  }, [path, location.search]);


  const lastPath = useRef(path + location.search);
  useEffect(() => {
    const route = path + location.search;
    if (lastPath.current === route) return;
    const samePage = lastPath.current.split("?", 1)[0] === path;
    lastPath.current = route;
    setMenuOpen(false);
    setMoreOpen(false);
    if (samePage && (teaching || exploring) && location.state?.preserveMainFocus) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById("main-content")?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [path, location.search, location.state, teaching, exploring]);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!moreRef.current?.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [moreOpen]);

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
          ? "Đã thoát trên trình duyệt này. Chưa thể xác nhận thu hồi phiên trên máy chủ."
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

  return (
    <ChatConnectionProvider>
      <div className={`x-shell${workspace ? " x-workspace-shell" : ""}${teaching ? " x-teaching-shell" : ""}${!wide ? " x-social-shell" : ""}${studentHome || exploring ? " x-social-context" : ""}`}>
        <a className="x-skip-link" href="#main-content">
          Đến nội dung chính
        </a>

        {/* Left Navigation Rail (Desktop & Compact) */}
        <aside className="x-left-rail" aria-label="Điều hướng chính">
          <div className="x-left-top">
            <Link to="/" className="x-brand-pill" aria-label="SNSQB — Trang chủ">
              <img src="/logo-cat.png" alt="SNSQB" className="x-brand-cat-img" />
            </Link>

            <nav className="x-nav-list" aria-label="Menu điều hướng">
              {isLecturer && lecturerGroups.map(group => (
                <div className="x-lecturer-nav-group" role="group" aria-label={group.label} key={group.label}>
                  {group.items.map(({ label, icon: Icon, to }) => (
                    <NavLink key={to} to={teachingLink(to)} end={to === "/"}
                      className={({ isActive }) => `x-nav-item ${isActive ? "x-nav-item-active" : ""}`}
                      aria-label={to === "/notifications" && unreadCount ? `${label}, ${unreadCount} chưa đọc` : label}>
                      <span className="x-nav-icon-wrap"><Icon size={21} aria-hidden="true" />
                        {to === "/notifications" && !!unreadCount && <span className="x-nav-badge">{unreadCount > 99 ? "99+" : unreadCount}</span>}
                      </span>
                      <span className="x-nav-label">{label}</span>
                    </NavLink>
                  ))}
                </div>
              ))}
              {!isLecturer && primaryNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/"}
                    onClick={() => {
                      if (item.to === "/" && path === "/") {
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }
                    }}
                    aria-label={
                      item.badge
                        ? `${item.label}, ${item.badge} chưa đọc`
                        : item.label
                    }
                    className={`x-nav-item ${item.active ? "x-nav-item-active" : ""}`}
                  >
                    <span className="x-nav-icon-wrap">
                      <Icon size={25} strokeWidth={item.active ? 2.5 : 1.9} />
                      {!!item.badge && (
                        <span className="x-nav-badge">
                          {item.badge > 99 ? "99+" : item.badge}
                        </span>
                      )}
                    </span>
                    <span className="x-nav-label">{item.label}</span>
                  </NavLink>
                );
              })}

              {!isLecturer && (
              <div className="x-more-wrap" ref={moreRef}>
                <button
                  type="button"
                  className="x-nav-item"
                  aria-expanded={moreOpen}
                  aria-haspopup="menu"
                  aria-label="Thêm tùy chọn"
                  onClick={() => setMoreOpen((prev) => !prev)}
                >
                  <span className="x-nav-icon-wrap">
                    <MoreHorizontal size={25} />
                  </span>
                  <span className="x-nav-label">Thêm</span>
                </button>

                {moreOpen && (
                  <div className="x-popover-menu" role="menu" aria-label="Tùy chọn mở rộng">
                    <Link
                      to="/videos"
                      role="menuitem"
                      className="x-popover-item"
                      onClick={() => setMoreOpen(false)}
                    >
                      <Video size={18} />
                      <span>Video bài giảng</span>
                    </Link>
                    <Link
                      to="/submissions"
                      role="menuitem"
                      className="x-popover-item"
                      onClick={() => setMoreOpen(false)}
                    >
                      <GraduationCap size={18} />
                      <span>Bộ câu hỏi của tôi</span>
                    </Link>
                    <Link
                      to="/badges"
                      role="menuitem"
                      className="x-popover-item"
                      onClick={() => setMoreOpen(false)}
                    >
                      <Award size={18} />
                      <span>Huy hiệu</span>
                    </Link>
                    <Link
                      to="/cosmetics"
                      role="menuitem"
                      className="x-popover-item"
                      onClick={() => setMoreOpen(false)}
                    >
                      <ShoppingBag size={18} />
                      <span>Cửa hàng trang bị</span>
                    </Link>
                    <div className="x-popover-divider" />
                    <Link
                      to="/settings/notifications"
                      role="menuitem"
                      className="x-popover-item"
                      onClick={() => setMoreOpen(false)}
                    >
                      <Settings size={18} />
                      <span>Cài đặt &amp; Quyền riêng tư</span>
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      className="x-popover-item"
                      onClick={() => {
                        toggleTheme();
                        setMoreOpen(false);
                      }}
                    >
                      {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
                      <span>{themeLabel}</span>
                    </button>
                    <div className="x-popover-divider" />
                    <button
                      type="button"
                      role="menuitem"
                      className="x-popover-item x-popover-item-danger"
                      disabled={signOut.isPending}
                      onClick={() => signOut.mutate()}
                    >
                      <LogOut size={18} />
                      <span>{signOut.isPending ? "Đang đăng xuất…" : "Đăng xuất"}</span>
                    </button>
                  </div>
                )}
              </div>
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
                  <MoreHorizontal size={18} className="x-account-more" aria-hidden="true" />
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
              <MoreHorizontal size={18} className="x-account-more" />
            </Link>}
          </div>
        </aside>

        {/* Center Main Column */}
        <div className={`x-main-column ${wide ? "x-main-wide" : ""}${workspace ? " x-main-workspace" : ""}${teaching ? " teaching-column" : ""}`}>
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

          <main ref={surfaceRef} className="x-main" id="main-content" tabIndex={-1}>
            <Suspense fallback={<Loading label="Đang mở không gian học tập…" />}>
              {!online && <p className="notice" role="status">
                Bạn đang ngoại tuyến. Kết nối lại trước khi gửi thay đổi.
              </p>}
              <Outlet />
            </Suspense>
          </main>
        </div>

        {/* Right Context Rail (Hidden on Wide Workspaces & < 1024px) */}
        {!wide && <RightRail lecturer={isLecturer} showStudyHighlights={studentHome || (exploring && !isLecturer)}
          exploring={exploring} />}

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
            to={isLecturer ? teachingLink("/lecturer/reviews") : learningHome}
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
                      to={teachingLink(to)}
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
