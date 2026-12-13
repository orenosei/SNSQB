import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { NavLink } from "react-router";
import { StickyHeader } from "./StickyHeader";

const settingsNav = [
  { label: "Chỉnh sửa hồ sơ", to: "/settings/profile" },
  { label: "Thông báo & Đẩy", to: "/settings/notifications" },
  { label: "Đổi mật khẩu", to: "/settings/password" },
  { label: "Thiết bị đăng nhập", to: "/settings/devices" },
  { label: "Xóa tài khoản", to: "/settings/account-deletion" },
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
          <StickyHeader title="Cài đặt" backTo="/me" />
          {settingsNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `x-settings-link ${isActive ? "x-settings-link-active" : ""}`
              }
            >
              <span>{item.label}</span>
              <ChevronRight size={18} aria-hidden="true" />
            </NavLink>
          ))}
        </nav>
        <div className="x-settings-content">
          <StickyHeader title={title} rightAction={rightAction} />
          {children}
        </div>
      </div>
    </div>
  );
}
