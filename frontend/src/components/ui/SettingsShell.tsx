import type { ReactNode } from "react";
import { Bell, ChevronRight, KeyRound, MonitorSmartphone, Trash2, UserRound } from "lucide-react";
import { NavLink } from "react-router";
import { StickyHeader } from "./StickyHeader";

const settingsNav = [
  { label: "Chỉnh sửa hồ sơ", to: "/settings/profile", icon: UserRound },
  { label: "Thông báo", to: "/settings/notifications", icon: Bell },
  { label: "Đổi mật khẩu", to: "/settings/password", icon: KeyRound },
  { label: "Thiết bị đăng nhập", to: "/settings/devices", icon: MonitorSmartphone },
  { label: "Xóa tài khoản", to: "/settings/account-deletion", icon: Trash2 },
];

export function SettingsShell({
  title,
  rightAction,
  children,
}: {
  title: string;
  rightAction?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="x-settings-shell">
      <div className="x-settings-layout">
        <nav className="x-settings-nav" aria-label="Danh mục cài đặt">
          <div className="x-settings-nav-inner">
            <StickyHeader title="Cài đặt" backTo="/me" />
            {settingsNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `x-settings-link ${isActive ? "x-settings-link-active" : ""}`
                }
              >
                <item.icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
                <ChevronRight size={18} aria-hidden="true" />
              </NavLink>
            ))}
          </div>
        </nav>
        <div className="x-settings-content">
          <StickyHeader title={title} rightAction={rightAction} />
          {children}
        </div>
      </div>
    </div>
  );
}
