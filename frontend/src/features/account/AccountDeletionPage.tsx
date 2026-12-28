import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { QueryError } from "../../components/SocialFeedback";
import { SettingsShell } from "../../components/ui/SettingsShell";
import { api, type ApiEnvelope, errorMessage, unwrap } from "../../lib/api";
import { formatTime } from "../../lib/cursor";

type Deletion = { scheduled_for?: string | null; can_cancel?: boolean } | null;
const key = ["account-deletion"] as const;

export function AccountDeletionPage() {
  const [confirming, setConfirming] = useState<"schedule" | "cancel">();
  const client = useQueryClient();
  const schedule = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) =>
      unwrap(
        await api.get<ApiEnvelope<Deletion>>("/users/me/deletion", { signal }),
      ) ?? null,
  });
  const change = useMutation({
    mutationFn: async (cancel: boolean) => {
      const response = await api.delete<ApiEnvelope<Deletion>>(
        cancel ? "/users/me/deletion" : "/users/me",
      );
      return unwrap(response);
    },
    onMutate: () => client.cancelQueries({ queryKey: key }),
    onSuccess: (data) => {
      client.setQueryData(key, data ?? null);
      setConfirming(undefined);
    },
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });

  return (
    <SettingsShell title="Xóa tài khoản">
      <div className="x-settings-panel">
        {schedule.isPending ? (
          <Loading label="Đang kiểm tra lịch xóa…" />
        ) : schedule.isError ? (
          <QueryError
            error={schedule.error}
            retry={() => void schedule.refetch()}
          />
        ) : (
          <section className="x-rewards-card">
            {schedule.data?.scheduled_for ? (
              <>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                  Đã lên lịch xóa
                </h2>
                <p>
                  Thời điểm dự kiến:{" "}
                  <strong>{formatTime(schedule.data.scheduled_for)}</strong>
                </p>
                {schedule.data.can_cancel && (
                  <button
                    type="button"
                    className="button button-secondary"
                    style={{ alignSelf: "flex-start" }}
                    disabled={change.isPending}
                    onClick={() => { change.reset(); setConfirming("cancel"); }}
                  >
                    Hủy yêu cầu xóa
                  </button>
                )}
              </>
            ) : (
              <>
                <p style={{ margin: 0 }}>
                  Bạn có thể sử dụng tài khoản và hủy yêu cầu xóa trước hạn.
                </p>
                <button
                  type="button"
                  className="button button-danger"
                  style={{ alignSelf: "flex-start" }}
                  disabled={change.isPending}
                  onClick={() => {
                    change.reset();
                    setConfirming("schedule");
                  }}
                >
                  Yêu cầu xóa tài khoản
                </button>
              </>
            )}
            {change.isError && !confirming && (
              <ErrorNotice message={errorMessage(change.error)} />
            )}
            {change.isSuccess && change.variables && (
              <p role="status" className="x-post-meta">
                Đã hủy yêu cầu xóa tài khoản.
              </p>
            )}
          </section>
        )}
      </div>

      {confirming && (
        <ConfirmDialog
          title={confirming === "cancel" ? "Hủy yêu cầu xóa tài khoản?" : "Lên lịch xóa tài khoản?"}
          description={confirming === "cancel"
            ? "Lịch xóa hiện tại sẽ được gỡ. Tài khoản của bạn tiếp tục hoạt động."
            : "Tài khoản sẽ bị xóa khi đến hạn. Bạn có thể hủy yêu cầu trên trang này trước thời điểm đó."}
          confirmLabel={confirming === "cancel" ? "Giữ lại tài khoản" : "Xác nhận yêu cầu xóa"}
          tone={confirming === "cancel" ? "warning" : "danger"}
          pending={change.isPending}
          error={change.isError ? errorMessage(change.error) : undefined}
          onConfirm={() => change.mutate(confirming === "cancel")}
          onClose={() => setConfirming(undefined)}
        />
      )}
    </SettingsShell>
  );
}
