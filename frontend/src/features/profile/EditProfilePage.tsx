import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Images, LoaderCircle, UserRound, X } from "lucide-react";
import { useNavigate } from "react-router";
import { useDiscardConfirmation } from "../../components/ConfirmDialog";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { SelectMenu, type SelectOption } from "../../components/ui/SelectMenu";
import { SettingsShell } from "../../components/ui/SettingsShell";
import { errorMessage } from "../../lib/api";
import { profileKey, updateProfile, useProfile } from "./api";
import { BirthDatePicker } from "./BirthDatePicker";
import { ProfileImageField } from "./ProfileImageField";
import { profileGenderLabels, type Profile, type ProfileGender, type UpdateProfileRequest } from "./types";

const FALLBACK_TIMEZONES = [
  "Asia/Ho_Chi_Minh",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Shanghai",
  "Asia/Hong_Kong",
  "Asia/Taipei",
  "Asia/Kolkata",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Moscow",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Australia/Sydney",
  "Pacific/Auckland",
  "UTC",
];

function getTimezoneOptions(currentTimezone?: string): SelectOption[] {
  let supported: string[] = [];
  try {
    const fn = (
      Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
    ).supportedValuesOf;
    if (typeof fn === "function") {
      supported = fn("timeZone");
    }
  } catch {
    supported = [];
  }

  const ordered = Array.from(
    new Set([
      "Asia/Ho_Chi_Minh",
      ...(currentTimezone ? [currentTimezone] : []),
      ...(supported.length ? supported : FALLBACK_TIMEZONES),
    ]),
  );

  const options: SelectOption[] = ordered.map((tz) => ({
    value: tz,
    label: tz === "Asia/Ho_Chi_Minh" ? "Asia/Ho_Chi_Minh (Việt Nam)" : tz,
  }));

  if (!currentTimezone) {
    return [{ value: "", label: "Chưa cập nhật" }, ...options];
  }
  return options;
}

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
    gender: profile.gender || ("" as const),
    date_of_birth: profile.date_of_birth || "",
    timezone: profile.timezone || "",
    avatar_url: profile.avatar_url || "",
    cover_url: profile.cover_url || "",
  });
  const [validation, setValidation] = useState("");
  const [uploads, setUploads] = useState(0);
  const navigate = useNavigate();
  const discard = useDiscardConfirmation(
    (Object.keys(form) as Array<keyof typeof form>).some(key => form[key] !== (profile[key] || "")) || uploads > 0,
    () => navigate("/me"),
  );
  const queryClient = useQueryClient();
  const timezoneOptions = useMemo(
    () => getTimezoneOptions(profile.timezone),
    [profile.timezone],
  );

  const mutation = useMutation({
    mutationFn: updateProfile,
    onSuccess: (updated) => {
      queryClient.setQueryData(profileKey, updated);
      navigate("/me", { replace: true, state: { saved: true } });
    },
  });

  function change<Key extends keyof typeof form>(key: Key, value: (typeof form)[Key]) {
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
      payload.gender = form.gender;
    if (form.date_of_birth && form.date_of_birth !== profile.date_of_birth)
      payload.date_of_birth = form.date_of_birth;
    if (!Object.keys(payload).length) {
      setValidation("Bạn chưa thay đổi thông tin nào.");
      return;
    }
    mutation.mutate(payload);
  }

  return (
    <SettingsShell title="Chỉnh sửa hồ sơ">
      <form
        className="x-settings-panel profile-edit"
        onSubmit={submit}
        aria-label="Chỉnh sửa hồ sơ"
      >
        <fieldset
          disabled={mutation.isPending}
          className="profile-edit-fields"
        >
          <section className="profile-edit-section" aria-labelledby="profile-details-title">
            <h2 id="profile-details-title">
              <UserRound size={20} aria-hidden="true" /> Thông tin cá nhân
            </h2>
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
              <span className="x-post-meta profile-edit-count">
                {form.bio.length}/500 ký tự
              </span>
            </div>

            <div className="profile-edit-details">
              <div className="x-form-field">
                <label htmlFor="gender">Giới tính</label>
                <SelectMenu
                  id="gender"
                  ariaLabel="Giới tính"
                  value={form.gender}
                  placeholder="Chưa cập nhật"
                  onChange={(val) => change("gender", val as ProfileGender | "")}
                  options={[
                    { value: "", label: "Chưa cập nhật", disabled: !!profile.gender },
                    ...Object.entries(profileGenderLabels).map(([value, label]) => ({ value, label })),
                  ]}
                />
              </div>
              <div className="x-form-field">
                <label id="birth-date-label" htmlFor="date_of_birth">Ngày sinh</label>
                <BirthDatePicker
                  value={form.date_of_birth}
                  onChange={(value) => change("date_of_birth", value)}
                />
              </div>
            </div>

            <div className="x-form-field">
              <label htmlFor="timezone">Múi giờ</label>
              <SelectMenu
                id="timezone"
                ariaLabel="Múi giờ"
                value={form.timezone}
                placeholder="Chọn múi giờ"
                required={!!profile.timezone}
                onChange={(val) => change("timezone", val)}
                options={timezoneOptions}
              />
              <span className="x-post-meta">
                Múi giờ mặc định là Việt Nam.
              </span>
            </div>
          </section>

          <section className="profile-edit-section" aria-labelledby="profile-images-title">
            <h2 id="profile-images-title">
              <Images size={20} aria-hidden="true" /> Ảnh hồ sơ
            </h2>
            <p className="field-hint">
              Ảnh sẽ được áp dụng khi bạn lưu thay đổi hồ sơ.
            </p>
            <div className="profile-edit-images">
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
            </div>
          </section>
        </fieldset>

        {validation && <ErrorNotice message={validation} />}
        {mutation.isError && (
          <ErrorNotice message={errorMessage(mutation.error)} />
        )}

        <div className="profile-edit-actions">
          <button
            type="button"
            className="button button-secondary"
            disabled={mutation.isPending}
            onClick={discard.close}
          >
            <X size={18} aria-hidden="true" /> Hủy thay đổi
          </button>
          <button
            type="submit"
            className="button button-primary"
            disabled={mutation.isPending || uploads > 0}
          >
            {mutation.isPending ? (
              <>
                <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> Đang lưu…
              </>
            ) : (
              <>
                <Check size={18} aria-hidden="true" /> Lưu thay đổi
              </>
            )}
          </button>
        </div>
        {discard.dialog}
      </form>
    </SettingsShell>
  );
}
