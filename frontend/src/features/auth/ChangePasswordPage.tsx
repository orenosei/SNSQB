import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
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
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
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
            <div className="x-password-wrap">
              <input
                id="old-password"
                type={showOld ? "text" : "password"}
                required
                autoComplete="current-password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
              />
              <button
                type="button"
                className="x-icon-btn"
                onClick={() => setShowOld((v) => !v)}
                aria-label={showOld ? "Ẩn mật khẩu hiện tại" : "Hiện mật khẩu hiện tại"}
                aria-pressed={showOld}
              >
                {showOld ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div className="x-form-field">
            <label htmlFor="new-password">Mật khẩu mới</label>
            <div className="x-password-wrap">
              <input
                id="new-password"
                type={showNew ? "text" : "password"}
                required
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <button
                type="button"
                className="x-icon-btn"
                onClick={() => setShowNew((v) => !v)}
                aria-label={showNew ? "Ẩn mật khẩu mới" : "Hiện mật khẩu mới"}
                aria-pressed={showNew}
              >
                {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div className="x-form-field">
            <label htmlFor="confirm-password">Xác nhận mật khẩu mới</label>
            <div className="x-password-wrap">
              <input
                id="confirm-password"
                type={showConfirm ? "text" : "password"}
                required
                aria-invalid={!!confirm && confirm !== newPassword}
                aria-describedby="password-confirm-feedback"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
              <button
                type="button"
                className="x-icon-btn"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={
                  showConfirm
                    ? "Ẩn mật khẩu xác nhận"
                    : "Hiện mật khẩu xác nhận"
                }
                aria-pressed={showConfirm}
              >
                {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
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
