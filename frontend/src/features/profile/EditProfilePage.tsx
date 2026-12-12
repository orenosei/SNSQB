import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, LoaderCircle } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { SettingsShell } from "../../components/ui/SettingsShell";
import { errorMessage } from "../../lib/api";
import { profileKey, updateProfile, useProfile } from "./api";
import { ProfileImageField } from "./ProfileImageField";
import type { Profile, UpdateProfileRequest } from "./types";

export function EditProfilePage() {
  const profile = useProfile();
  if (profile.isPending) {
    return (
      <SettingsShell title="Chỉnh sửa hồ sơ">
        <Loading />
      </SettingsShell>
    );
  }
  if (profile.error || !profile.data) {
    return (
      <SettingsShell title="Chỉnh sửa hồ sơ">
        <div className="x-settings-panel">
          <ErrorNotice message={errorMessage(profile.error)} />
          <button
            type="button"
            className="button button-secondary"
            onClick={() => void profile.refetch()}
          >
            Thử lại
          </button>
        </div>
      </SettingsShell>
    );
  }
  return <ProfileForm profile={profile.data} />;
}

function ProfileForm({ profile }: { profile: Profile }) {
  const [form, setForm] = useState({
    full_name: profile.full_name || "",
    bio: profile.bio || "",
    gender: profile.gender || "",
    date_of_birth: profile.date_of_birth || "",
    timezone: profile.timezone || "",
    avatar_url: profile.avatar_url || "",
    cover_url: profile.cover_url || "",
  });
  const [validation, setValidation] = useState("");
  const [uploads, setUploads] = useState(0);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: updateProfile,
    onSuccess: (updated) => {
      queryClient.setQueryData(profileKey, updated);
      navigate("/me", { replace: true, state: { saved: true } });
    },
  });

  function change(key: keyof typeof form, value: string) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending || uploads > 0) return;
    setValidation("");
    if (form.timezone) {
      try {
        new Intl.DateTimeFormat("vi-VN", { timeZone: form.timezone });
      } catch {
        setValidation("Múi giờ không hợp lệ. Ví dụ: Asia/Ho_Chi_Minh.");
        document.getElementById("timezone")?.focus();
        return;
      }
    }
    const payload: UpdateProfileRequest = {};
    for (const key of [
      "full_name",
      "bio",
      "avatar_url",
      "cover_url",
      "timezone",
    ] as const) {
      if (form[key] !== (profile[key] || "")) payload[key] = form[key];
    }
    if (form.gender && form.gender !== profile.gender)
      payload.gender = form.gender as "MALE" | "FEMALE";
    if (form.date_of_birth && form.date_of_birth !== profile.date_of_birth)
      payload.date_of_birth = form.date_of_birth;
    if (!Object.keys(payload).length) {
      setValidation("Bạn chưa thay đổi thông tin nào.");
      return;
    }
    mutation.mutate(payload);
  }

  return (
    <SettingsShell
      title="Chỉnh sửa hồ sơ"
      subtitle="Một vài thông tin để mọi người hiểu bạn hơn"
    >
      <form
        className="x-settings-panel"
        onSubmit={submit}
        aria-label="Chỉnh sửa hồ sơ"
      >
        <fieldset
          disabled={mutation.isPending}
          className="x-modal-stack"
          style={{ border: "none", padding: 0, margin: 0 }}
        >
          <div className="x-form-field">
            <label htmlFor="full_name">Họ và tên</label>
            <input
              id="full_name"
              autoComplete="name"
              value={form.full_name}
              maxLength={100}
              onChange={(event) => change("full_name", event.target.value)}
            />
            <span className="x-post-meta">Tối đa 100 ký tự.</span>
          </div>

          <div className="x-form-field">
            <label htmlFor="bio">Giới thiệu bản thân</label>
            <textarea
              id="bio"
              value={form.bio}
              maxLength={500}
              rows={4}
              placeholder="Chia sẻ một chút về bạn…"
              onChange={(event) => change("bio", event.target.value)}
            />
            <span className="x-post-meta" style={{ textAlign: "right" }}>
              {form.bio.length}/500 ký tự
            </span>
          </div>

          <div className="form-grid">
            <div className="x-form-field">
              <label htmlFor="gender">Giới tính</label>
              <SelectMenu
                id="gender"
                ariaLabel="Giới tính"
                value={form.gender}
                placeholder="Chưa cập nhật"
                onChange={(val) => change("gender", val)}
                options={[
                  { value: "", label: "Chưa cập nhật", disabled: !!profile.gender },
                  { value: "MALE", label: "Nam" },
                  { value: "FEMALE", label: "Nữ" },
                ]}
              />
            </div>
            <div className="x-form-field">
              <label htmlFor="date_of_birth">Ngày sinh</label>
              <input
                id="date_of_birth"
                type="date"
                autoComplete="bday"
                required={!!profile.date_of_birth}
                value={form.date_of_birth}
                onChange={(event) =>
                  change("date_of_birth", event.target.value)
                }
              />
            </div>
          </div>

          <div className="x-form-field">
            <label htmlFor="timezone">Múi giờ</label>
            <input
              id="timezone"
              value={form.timezone}
              placeholder="Asia/Ho_Chi_Minh"
              required={!!profile.timezone}
              onChange={(event) => change("timezone", event.target.value)}
            />
            <span className="x-post-meta">
              Ví dụ: Asia/Ho_Chi_Minh, Asia/Tokyo, Europe/Paris.
            </span>
          </div>

          <div>
            <h2 style={{ fontSize: 16, fontWeight: 800, margin: "8px 0 4px" }}>
              Ảnh hồ sơ
            </h2>
            <p className="x-post-meta">
              Chọn ảnh từ thiết bị hoặc sử dụng đường dẫn ảnh có sẵn.
            </p>
          </div>

          {(["avatar_url", "cover_url"] as const).map((key) => (
            <ProfileImageField
              key={key}
              field={key}
              value={form[key]}
              disabled={mutation.isPending || uploads > 0}
              onChange={(value) => change(key, value)}
              onUploading={(pending) =>
                setUploads((count) => Math.max(0, count + (pending ? 1 : -1)))
              }
            />
          ))}
        </fieldset>

        {validation && <ErrorNotice message={validation} />}
        {mutation.isError && (
          <ErrorNotice message={errorMessage(mutation.error)} />
        )}

        <div className="inline-actions">
          <Link
            to="/me"
            className="button button-secondary"
            aria-disabled={mutation.isPending}
            onClick={(event) => {
              if (mutation.isPending) event.preventDefault();
            }}
          >
            Hủy thay đổi
          </Link>
          <button
            type="submit"
            className="button button-primary"
            disabled={mutation.isPending || uploads > 0}
          >
            {mutation.isPending ? (
              <>
                <LoaderCircle size={18} className="animate-spin" /> Đang lưu…
              </>
            ) : (
              <>
                <Check size={18} /> Lưu thay đổi
              </>
            )}
          </button>
        </div>
      </form>
    </SettingsShell>
  );
}
