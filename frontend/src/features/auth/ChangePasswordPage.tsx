import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { ErrorNotice } from "../../components/Feedback";
import { FieldFeedback } from "../../components/FieldFeedback";
import { SettingsShell } from "../../components/ui/SettingsShell";
import { api, errorMessage, type ApiEnvelope, unwrap } from "../../lib/api";

async function changePassword(payload: {
  old_password: string;
  new_password: string;
}) {
  return unwrap(
    await api.post<ApiEnvelope<unknown>>("/auth/change-password", payload),
  );
}

export function ChangePasswordPage() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [validation, setValidation] = useState("");

  const change = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      setOldPassword("");
      setNewPassword("");
      setConfirm("");
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (change.isPending) return;
    setValidation("");
    if (!oldPassword || !newPassword) {
      setValidation("Nhập đầy đủ mật khẩu.");
      return;
    }
    if (newPassword !== confirm) {
      setValidation("Mật khẩu xác nhận không khớp.");
      return;
    }
    if (newPassword === oldPassword) {
      setValidation("Mật khẩu mới phải khác mật khẩu hiện tại.");
      return;
    }
    change.mutate({ old_password: oldPassword, new_password: newPassword });
  }

  return (
    <SettingsShell title="Đổi mật khẩu">
      <form className="x-settings-panel" onSubmit={submit}>
        <fieldset
          disabled={change.isPending}
          className="x-modal-stack"
          style={{ border: "none", padding: 0, margin: 0 }}
        >
          <div className="x-form-field">
            <label htmlFor="old-password">Mật khẩu hiện tại</label>
            <input
              id="old-password"
              type="password"
              required
              autoComplete="current-password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
            />
          </div>
          <div className="x-form-field">
            <label htmlFor="new-password">Mật khẩu mới</label>
            <input
              id="new-password"
              type="password"
              required
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div className="x-form-field">
            <label htmlFor="confirm-password">Xác nhận mật khẩu mới</label>
            <input
              id="confirm-password"
              type="password"
              required
              aria-invalid={!!confirm && confirm !== newPassword}
              aria-describedby="password-confirm-feedback"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>
          <FieldFeedback
            id="password-confirm-feedback"
            message={
              confirm && confirm !== newPassword
                ? "Mật khẩu xác nhận không khớp."
                : undefined
            }
          />
          {validation && <ErrorNotice message={validation} />}
          {change.isError && (
            <ErrorNotice message={errorMessage(change.error)} />
          )}
          {change.isSuccess && (
            <p role="status" className="notice notice-success">
              Đã đổi mật khẩu thành công.
            </p>
          )}
          <button
            className="button button-primary"
            style={{ alignSelf: "flex-start" }}
            disabled={change.isPending}
          >
            {change.isPending ? "Đang cập nhật…" : "Đổi mật khẩu"}
          </button>
        </fieldset>
      </form>
    </SettingsShell>
  );
}
