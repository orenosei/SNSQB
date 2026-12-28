import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Award, Bell, BookOpenCheck, Check, Flag, Info, MessageCircle, MoreHorizontal, Reply, Trophy, UserPlus } from "lucide-react";
import { useId } from "react";
import { Link } from "react-router";
import { Avatar } from "../../components/Avatar";
import { validId } from "../../lib/cursor";
import { notificationDestination } from "../../lib/notificationTarget";
import type { Notification } from "./api";

const titles: Record<NonNullable<Notification["type"]>, string> = {
  FRIEND_REQUEST: "Lời mời kết bạn",
  NEW_COMMENT: "Bình luận mới",
  COMMENT_REPLY: "Có phản hồi bình luận",
  FRIEND_ACCEPTED: "Lời mời kết bạn đã được chấp nhận",
  QUESTION_APPROVED: "Câu hỏi đã được duyệt",
  EARNED_BADGE: "Huy hiệu mới",
  BADGE_REVOKED: "Huy hiệu đã bị thu hồi",
  QUESTION_ERROR_REPORTED: "Câu hỏi được báo lỗi",
  QUESTION_ERROR_PENALTY: "Điều chỉnh điểm do câu hỏi sai sót",
  GAME5_SEMESTER_RECAP: "Tổng kết báo lỗi học kỳ",
  LEADERBOARD_HONOR: "Vinh danh bảng xếp hạng",
  REPORT_REVIEWED: "Báo cáo đã được xem xét",
  MODERATION_NOTICE: "Thông báo kiểm duyệt",
};

export function notificationTitle(item: Notification) {
  return item.title || (item.type && titles[item.type]) || "Thông báo";
}

export function notificationKind(item: Notification) {
  switch (item.type) {
    case "NEW_COMMENT": return { group: "social", tone: "discussion", Icon: MessageCircle };
    case "COMMENT_REPLY": return { group: "social", tone: "discussion", Icon: Reply };
    case "FRIEND_REQUEST":
    case "FRIEND_ACCEPTED": return { group: "social", tone: "connection", Icon: UserPlus };
    case "QUESTION_APPROVED": return { group: "academic", tone: "academic", Icon: BookOpenCheck };
    case "QUESTION_ERROR_REPORTED":
    case "QUESTION_ERROR_PENALTY":
    case "GAME5_SEMESTER_RECAP": return { group: "academic", tone: "academic", Icon: Flag };
    case "EARNED_BADGE":
    case "BADGE_REVOKED": return { tone: "achievement", Icon: Award };
    case "LEADERBOARD_HONOR": return { tone: "achievement", Icon: Trophy };
    case "REPORT_REVIEWED":
    case "MODERATION_NOTICE": return { tone: "system", Icon: Flag };
    default: return { tone: "system", Icon: Bell };
  }
}

const timeZone = "Asia/Ho_Chi_Minh";
const dayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short" });
const clockFormat = new Intl.DateTimeFormat("vi-VN", { timeZone, timeStyle: "short" });
const fullFormat = new Intl.DateTimeFormat("vi-VN", { timeZone, dateStyle: "full", timeStyle: "short" });
const dateFormat = new Intl.DateTimeFormat("vi-VN", { timeZone, day: "numeric", month: "long" });
const groupLabels = ["Hôm nay", "Hôm qua", "Trước đó"] as const;

function notificationTime(value: string | undefined, now: Date) {
  const date = value ? new Date(value) : undefined;
  if (!date || !Number.isFinite(date.getTime())) return { group: 2 } as const;
  const day = dayFormat.format(date);
  const today = dayFormat.format(now);
  const yesterday = dayFormat.format(now.getTime() - 86400000);
  const minutes = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 60000));
  const full = fullFormat.format(date);
  if (day === today) {
    const label = minutes < 1 ? "Vừa xong" : minutes < 60 ? `${minutes} phút trước` : `${Math.floor(minutes / 60)} giờ trước`;
    return { label, full, group: 0 } as const;
  }
  if (day === yesterday) return { label: `Hôm qua lúc ${clockFormat.format(date)}`, full, group: 1 } as const;
  const year = day.slice(0, 4);
  const label = dateFormat.format(date);
  return { label: year === today.slice(0, 4) ? label : `${label}, ${year}`, full, group: 2 } as const;
}

type ListActions = { canReview: boolean; busy: boolean; onRead: (id: number) => void };

export function NotificationListContent({ items, ...actions }: ListActions & { items: Notification[] }) {
  const groups = groupLabels.map(label => ({ label, entries: [] as { item: Notification; time: ReturnType<typeof notificationTime> }[] }));
  const now = new Date();
  for (const item of items) {
    const time = notificationTime(item.created_at, now);
    groups[time.group].entries.push({ item, time });
  }
  return groups.map(({ label, entries }) => entries.length > 0 && (
    <section key={label} aria-label={label} className="notification-group">
      <h2>{label}</h2>
      <ul>
        {entries.sort((a, b) => (Date.parse(b.item.created_at ?? "") || 0) - (Date.parse(a.item.created_at ?? "") || 0)).map(({ item, time }, index) => (
          <NotificationItem key={item.notification_id ?? index} item={item} time={time} {...actions} />
        ))}
      </ul>
    </section>
  ));
}

function NotificationItem({ item, time, canReview, busy, onRead }: ListActions & {
  item: Notification;
  time: ReturnType<typeof notificationTime>;
}) {
  const { group, tone, Icon } = notificationKind(item);
  const title = notificationTitle(item);
  const name = item.actor?.full_name?.trim();
  const avatar = group === "social" && (name || item.actor?.avatar_url);
  const nameIndex = name ? title.indexOf(name) : -1;
  const id = item.notification_id;
  const unread = !item.read_at;
  const unreadLabel = useId();
  const canMark = unread && validId(id);
  const detail = validId(id) ? `/notifications/${id}` : undefined;
  const destination = notificationDestination(item, canReview);
  const target = destination ?? detail;
  const showDetails = !!destination && !!detail && destination !== detail;
  const preview = item.body?.trim();
  const content = (
    <>
      <span className="notification-emblem" data-tone={tone} aria-hidden="true">
        {avatar && <Avatar name={name} url={item.actor?.avatar_url} frame={item.actor?.frame_url} />}
        <span className={avatar ? "notification-action-badge" : "notification-type-icon"}><Icon /></span>
      </span>
      <span className="notification-copy">
        <span className="notification-title">
          {unread && <span id={unreadLabel} className="sr-only">Chưa đọc. </span>}
          {name && nameIndex >= 0 ? <>{title.slice(0, nameIndex)}<strong>{name}</strong>{title.slice(nameIndex + name.length)}</> : title}
        </span>
        {preview && preview !== title.trim() && <span className="notification-preview">{preview}</span>}
        {time.label && <time dateTime={item.created_at} title={time.full} aria-label={time.full}>{time.label}</time>}
        {item.metadata?.withdrawn && <span className="notification-preview">Thông báo đã được thu hồi.</span>}
      </span>
      {unread && <span className="notification-dot" aria-hidden="true" />}
    </>
  );
  return (
    <li className="notification-row" data-unread={unread || undefined}>
      {target ? (
        <Link to={target} state={{ backTo: "/notifications" }} className="notification-main"
          aria-label={title} aria-describedby={unread ? unreadLabel : undefined}
          onClick={() => { if (canMark && !busy) onRead(id); }}>
          {content}
        </Link>
      ) : <div className="notification-main">{content}</div>}
      {(canMark || showDetails) && (
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild>
            <button type="button" className="x-icon-btn notification-more" aria-label={`Tùy chọn: ${title}`} title="Tùy chọn thông báo">
              <MoreHorizontal size={18} />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="home-feed-menu" align="end" sideOffset={4} collisionPadding={8}>
              {canMark && <DropdownMenu.Item className="home-feed-menu-item" disabled={busy} onSelect={() => onRead(id)}>
                <Check size={16} /> Đánh dấu đã đọc
              </DropdownMenu.Item>}
              {showDetails && <DropdownMenu.Item asChild className="home-feed-menu-item">
                <Link to={detail}><Info size={16} /> Chi tiết thông báo</Link>
              </DropdownMenu.Item>}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )}
    </li>
  );
}
