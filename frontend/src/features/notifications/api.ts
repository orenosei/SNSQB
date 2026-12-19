import { api, type ApiEnvelope, unwrap } from "../../lib/api";
import type { CursorPaginationDto } from "../social/types";
export type Notification = import("../../lib/contracts/v2").NotificationDto;
export interface NotificationList {
  items?: Notification[];
  pagination?: CursorPaginationDto;
  unread_count?: number;
}
export async function getNotifications(after?: number) {
  return unwrap(
    await api.get<ApiEnvelope<NotificationList>>("/notifications", {
      params: { after, limit: 20 },
    }),
  );
}
export async function getNotification(id: number, signal?: AbortSignal) {
  return unwrap(await api.get<ApiEnvelope<Notification>>(`/notifications/${id}`, { signal }));
}

export async function markNotificationRead(id: number) {
  return unwrap(
    await api.post<
      ApiEnvelope<{
        notification_id?: number;
        read?: boolean;
        unread_count?: number;
      }>
    >(`/notifications/${id}/read`),
  );
}
export async function markAllNotificationsRead() {
  return unwrap(
    await api.post<ApiEnvelope<unknown>>("/notifications/read-all"),
  );
}
