import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Monitor, RefreshCw, ShieldCheck, Smartphone } from "lucide-react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { ListSkeleton, StatusNotice } from "../../components/Feedback";
import { EmptyState, QueryError } from "../../components/SocialFeedback";
import { SettingsShell } from "../../components/ui/SettingsShell";
import { errorMessage } from "../../lib/api";
import { formatTime } from "../../lib/cursor";
import { getDeviceId, setSession } from "../auth/session";
import { changeDevice, useDevices, type Device } from "./api";

export function DevicesPage() {
  const query = useDevices();
  const client = useQueryClient();
  const [browserId] = useState(getDeviceId);
  const [target, setTarget] = useState<{
    device: Device;
    action: "revoke" | "delete";
  }>();
  const [notice, setNotice] = useState("");
  const current = (device: Device) =>
    device.is_current_device === true || device.device_id === browserId;

  const save = useMutation({
    mutationFn: ({ device, action }: NonNullable<typeof target>) =>
      changeDevice(device.device_id!, action),
    onSuccess: async (_result, variables) => {
      setTarget(undefined);
      if (current(variables.device)) {
        await client.cancelQueries();
        setSession(null, "Đã kết thúc phiên trên trình duyệt này.");
        client.clear();
      } else {
        setNotice(
          variables.action === "revoke"
            ? "Máy chủ đã xác nhận thu hồi phiên của thiết bị."
            : "Đã xóa bản ghi thiết bị.",
        );
        await client.invalidateQueries({ queryKey: ["devices"] });
      }
    },
  });

  return (
    <SettingsShell
      title="Thiết bị đăng nhập"
      rightAction={
        <button
          type="button"
          className="button button-secondary"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          <RefreshCw size={16} />
          <span>Làm mới</span>
        </button>
      }
    >
      <div className="x-settings-panel" style={{ paddingBottom: 8 }}>
        <div className="x-lecturer-note" style={{ marginTop: 0 }}>
          <div className="x-lecturer-note-title">
            <ShieldCheck size={16} />
            <span>An toàn tài khoản</span>
          </div>
          <p>
            Thu hồi phiên sẽ thu hồi quyền truy cập theo thiết bị. Xóa thiết bị
            là xóa bản ghi thiết bị khỏi tài khoản.
          </p>
        </div>
        {notice && <StatusNotice>{notice}</StatusNotice>}
      </div>

      {query.isPending ? (
        <ListSkeleton label="Đang tải thiết bị…" />
      ) : query.isError ? (
        <div className="x-settings-panel">
          <QueryError error={query.error} retry={() => void query.refetch()} />
        </div>
      ) : !query.data?.devices?.length ? (
        <EmptyState title="Chưa có thiết bị đăng nhập" />
      ) : (
        <div className="x-post-list">
          {query.data.devices.map((device, i) => {
            const isCurrent = current(device);
            const actionDisabled = isCurrent || !device.device_id || save.isPending;
            const currentHint = isCurrent
              ? "Không thể thu hồi hoặc xóa phiên của thiết bị đang sử dụng"
              : undefined;
            return (
              <article
                key={device.user_device_id || device.device_id || i}
                className="x-device-row"
              >
                <div className="x-device-identity">
                  <span className="x-notif-icon" aria-hidden="true">
                    {device.platform === "ANDROID" || device.platform === "IOS" ? (
                      <Smartphone size={18} />
                    ) : (
                      <Monitor size={18} />
                    )}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <strong>{device.device_name || device.platform || "Thiết bị"}</strong>
                      {isCurrent && (
                        <span className="x-subject-pill">Thiết bị hiện tại</span>
                      )}
                    </div>
                    <p className="x-post-meta" style={{ margin: "4px 0 0" }}>
                      {device.os_version || "Chưa có thông tin hệ điều hành"}
                    </p>
                    <p className="x-post-meta" style={{ margin: "2px 0 0" }}>
                      Hoạt động gần nhất: {formatTime(device.last_active_at)} ·{" "}
                      {device.is_active === true
                        ? "Đang hoạt động"
                        : device.is_active === false
                          ? "Không hoạt động"
                          : "Chưa có trạng thái"}
                    </p>
                    {isCurrent && (
                      <p className="x-post-meta" style={{ margin: "4px 0 0" }}>
                        Đang dùng phiên này nên không thể thu hồi hoặc xóa tại đây.
                      </p>
                    )}
                  </div>
                </div>
                <div className="inline-actions">
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={actionDisabled}
                    title={currentHint}
                    onClick={() => {
                      save.reset();
                      setTarget({ device, action: "revoke" });
                    }}
                  >
                    Thu hồi phiên
                  </button>
                  <button
                    type="button"
                    className="text-button danger-text"
                    disabled={actionDisabled}
                    title={currentHint}
                    onClick={() => {
                      save.reset();
                      setTarget({ device, action: "delete" });
                    }}
                  >
                    Xóa bản ghi
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {target && (
        <ConfirmDialog
          title={
            target.action === "revoke"
              ? "Thu hồi phiên thiết bị?"
              : "Xóa bản ghi thiết bị?"
          }
          description={`${target.action === "revoke" ? "Máy chủ sẽ thu hồi quyền truy cập của thiết bị được chọn." : "Bản ghi thiết bị sẽ bị xóa vĩnh viễn. Thao tác này khác với thu hồi phiên."}${current(target.device) ? " Bạn cũng sẽ đăng xuất trên trình duyệt này." : ""}`}
          confirmLabel={
            target.action === "revoke" ? "Thu hồi phiên" : "Xóa bản ghi"
          }
          pending={save.isPending}
          error={save.isError ? errorMessage(save.error) : undefined}
          onClose={() => setTarget(undefined)}
          onConfirm={() => save.mutate(target)}
        />
      )}
    </SettingsShell>
  );
}
