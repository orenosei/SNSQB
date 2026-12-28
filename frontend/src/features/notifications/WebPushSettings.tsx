import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { ErrorNotice } from "../../components/Feedback";
import { errorMessage } from "../../lib/api";
import { useProfile } from "../profile/api";
import { pushConfigured } from "./firebaseConfig";

import { pushForUser, pushStateChanged } from "./pushState";

export function WebPushSettings() {
  const id = useProfile().data?.user_id;
  if (!pushConfigured)
    return (
      <p className="muted">
        Thông báo trên trình duyệt cần cấu hình Firebase Web cho bản triển khai
        này.
      </p>
    );
  if (!id) return null;
  return <DevicePushSettings key={id} userId={id} />;
}

function DevicePushSettings({ userId }: { userId: number }) {
  const supported =
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window;
  const [permission, setPermission] = useState(() => supported ? Notification.permission : undefined);
  const [fid, setFid] = useState(() => pushForUser(userId) || "");
  useEffect(() => {
    if (!supported) return;
    const syncPermission = () => {
      setPermission(Notification.permission);
      setFid(pushForUser(userId) || "");
    };
    window.addEventListener("focus", syncPermission);
    window.addEventListener(pushStateChanged, syncPermission);
    window.addEventListener("storage", syncPermission);
    return () => {
      window.removeEventListener("focus", syncPermission);
      window.removeEventListener(pushStateChanged, syncPermission);
      window.removeEventListener("storage", syncPermission);
    };
  }, [supported, userId]);
  const permissionDenied = permission === "denied";
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const change = useMutation({
    mutationFn: async (remove: boolean) => {
      const push = await import("./webPush");
      if (!remove) return push.enableWebPush(userId);
      await push.disableWebPush(userId);
      return "";
    },
    onSettled: () => {
      if (supported) setPermission(Notification.permission);
    },
    onSuccess: (nextFid) => {
      setFid(nextFid);
      setConfirmRemoval(false);
    },
  });
  return (
    <section className="surface rewards-panel">
      <h2>Thông báo trên trình duyệt này</h2>
      {permission === "default" && <p>Trình duyệt chưa được cấp quyền thông báo.</p>}
      {permission === "granted" && <p>Trình duyệt đã cấp quyền thông báo.</p>}
      {permissionDenied && <p>Trình duyệt đã chặn thông báo. Bạn có thể đổi quyền trong cài đặt của trang.</p>}
      {supported ? (
        <button
          className="button button-secondary"
          disabled={change.isPending || (!fid && permissionDenied)}
          onClick={() => {
            if (fid) {
              change.reset();
              setConfirmRemoval(true);
            } else change.mutate(false);
          }}
        >
          {change.isPending
            ? "Đang cập nhật…"
            : fid
              ? "Gỡ đăng ký thiết bị"
              : "Đăng ký thiết bị nhận thông báo"}
        </button>
      ) : (
        <p>Trình duyệt này chưa hỗ trợ thông báo đẩy.</p>
      )}
      {change.isSuccess && (
        <p role="status">
          {fid ? "Đã đăng ký thiết bị." : "Đã gỡ đăng ký thiết bị."}
        </p>
      )}
      {change.isError && !confirmRemoval && <ErrorNotice message={errorMessage(change.error)} />}
      {confirmRemoval && <ConfirmDialog
        title="Gỡ đăng ký thông báo?"
        description="Trình duyệt này sẽ ngừng nhận thông báo đẩy của SNSQB. Bạn có thể đăng ký lại trong Cài đặt."
        confirmLabel="Gỡ đăng ký"
        tone="warning"
        pending={change.isPending}
        error={change.isError ? errorMessage(change.error) : undefined}
        onConfirm={() => change.mutate(true)}
        onClose={() => { change.reset(); setConfirmRemoval(false); }}
      />}
    </section>
  );
}
