import { Suspense, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { getNotifications } from "../features/notifications/api";
import { pushConfigured } from "../features/notifications/firebaseConfig";
import { useProfile } from "../features/profile/api";
import { logout } from "../features/auth/api";
import { setSession } from "../features/auth/session";
import { useTheme } from "../lib/theme";
import { useGlobalShortcuts } from "../lib/useShortcuts";
import { useSurfaceEntrance } from "./useSurfaceEntrance";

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

const drawerTeaching = [
  { label: "Duyệt câu hỏi", icon: ClipboardCheck, to: "/lecturer/reviews" },
  { label: "Đề thi", icon: FileCheck2, to: "/lecturer/exams" },
  { label: "Chủ đề môn học", icon: BookOpen, to: "/lecturer/topics" },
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

function mobileBarTitle(pathname: string) {
  if (pathname === "/") return "Trang chủ";
  if (pathname.startsWith("/search")) return "Khám phá";
  if (pathname.startsWith("/question-bank")) return "Ngân hàng câu hỏi";
  if (pathname.startsWith("/practice-catalog")) return "Kho luyện tập";
  if (pathname.startsWith("/practice/")) return null;
  if (pathname.startsWith("/submissions")) return "Bộ câu hỏi của tôi";
  if (pathname.startsWith("/videos")) return "Video bài giảng";
  if (pathname.startsWith("/chat")) return "Tin nhắn";
  if (pathname.startsWith("/notifications")) return "Thông báo";
  if (pathname.startsWith("/friends")) return "Kết nối";
  if (pathname.startsWith("/me")) return "Hồ sơ";
  if (pathname.startsWith("/settings/")) return "Cài đặt";
  if (pathname.startsWith("/rewards")) return "Thành tích";
  if (pathname.startsWith("/badges")) return "Huy hiệu";
  if (pathname.startsWith("/cosmetics")) return "Trang bị";
  if (pathname.startsWith("/lecturer/")) return "Giảng dạy";
  return "SNSQB";
}

export function AppShell() {
  useGlobalShortcuts();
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

  useEffect(() => {
    if (!pushConfigured) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    void import("../features/notifications/webPush")
      .then(({ watchWebPush }) =>
        watchWebPush(() => {
          void client.invalidateQueries({ queryKey: ["notifications"] });
        }),
      )
      .then((cleanup) => {
        if (cancelled) cleanup?.();
        else unsubscribe = cleanup;
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [client]);

  const path = location.pathname;
  const mobileTitle = mobileBarTitle(path);
  const surfaceRef = useRef<HTMLElement>(null);
  useSurfaceEntrance(surfaceRef, path);
  const isLecturer = profile.data?.role === "LECTURER";
  const unreadCount = notifications.data?.unread_count ?? 0;
  const wide = isWideRoute(path);

  const lastPath = useRef(path + location.search);
  useEffect(() => {
    const route = path + location.search;
    if (lastPath.current === route) return;
    lastPath.current = route;
    setMenuOpen(false);
    setMoreOpen(false);
    const frame = requestAnimationFrame(() =>
      document.getElementById("main-content")?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [path, location.search]);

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
      to: "/question-bank",
      active: /^\/(question-bank|practice-catalog|practice|submissions|videos)(\/|$)/.test(path),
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
    ...(isLecturer
      ? [
          {
            label: "Giảng dạy",
            icon: GraduationCap,
            to: "/lecturer/reviews",
            active: path.startsWith("/lecturer/"),
          },
        ]
      : []),
    {
      label: "Hồ sơ",
      icon: UserRound,
      to: "/me",
      active: path === "/me" || path === "/settings/profile",
    },
  ];

  const roleHandle = isLecturer ? "@giangvien" : "@sinhvien";

  return (
    <ChatConnectionProvider>
      <div className="x-shell">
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
              {primaryNav.map((item) => {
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
            </nav>

            <Link to="/posts/new" className="x-post-cta" aria-label="Đăng bài mới">
              <span className="x-post-cta-text">Đăng bài</span>
              <span className="x-post-cta-icon">
                <Plus size={24} />
              </span>
            </Link>
          </div>

          <div className="x-left-bottom">
            <Link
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
            </Link>
          </div>
        </aside>

        {/* Center Main Column */}
        <div className={`x-main-column ${wide ? "x-main-wide" : ""}`}>
          {/* Mobile Top Sticky Bar */}
          <header className="x-mobile-bar">
            <div className="x-mobile-bar-start">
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
              {mobileTitle && <span className="x-mobile-title">{mobileTitle}</span>}
            </div>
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
              <Outlet />
            </Suspense>
          </main>
        </div>

        {/* Right Context Rail (Hidden on Wide Workspaces & < 1024px) */}
        {!wide && <RightRail />}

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
            to="/question-bank"
            className={({ isActive }) => (isActive ? "x-dock-active" : "")}
            aria-label="Ngân hàng câu hỏi"
          >
            <BookOpen size={22} />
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

        <Link to="/posts/new" className="x-mobile-fab" aria-label="Đăng bài mới">
          <Plus size={26} />
        </Link>

        {/* Mobile Full Navigation Drawer Modal */}
        {menuOpen && (
          <Modal
            title="Điều hướng SNSQB"
            className="navigation-modal"
            onClose={() => setMenuOpen(false)}
          >
            <nav id="mobile-navigation" className="x-drawer-groups" aria-label="Điều hướng đầy đủ">
              <div>
                <p className="x-drawer-group-title">Cộng đồng</p>
                {drawerCommunity.map(({ label, icon: Icon, to, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      `x-drawer-link ${isActive ? "x-drawer-link-active" : ""}`
                    }
                  >
                    <Icon size={20} />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </div>
              <div>
                <p className="x-drawer-group-title">Học tập</p>
                {drawerLearning.map(({ label, icon: Icon, to }) => (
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
              </div>
              {isLecturer && (
                <div>
                  <p className="x-drawer-group-title">Giảng dạy</p>
                  {drawerTeaching.map(({ label, icon: Icon, to }) => (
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
                </div>
              )}
              <div>
                <p className="x-drawer-group-title">Tài khoản</p>
                {drawerAccount.map(({ label, icon: Icon, to, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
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
