import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { QueryError } from "../../components/SocialFeedback";
import { SettingsShell } from "../../components/ui/SettingsShell";
import { SwitchToggle } from "../../components/ui/SwitchToggle";
import { api, errorMessage, type ApiEnvelope, unwrap } from "../../lib/api";
import { WebPushSettings } from "./WebPushSettings";

import type { PushSettingsResponseDto as PushSettings, UpdatePushSettingsRequestDto } from "../../lib/contracts/v2";

async function fetchSettings() {
  return unwrap(await api.get<ApiEnvelope<PushSettings>>("/settings/push"));
}

async function updateSettings(value: UpdatePushSettingsRequestDto) {
  return unwrap(
    await api.put<ApiEnvelope<PushSettings>>("/settings/push", value),
  );
}

export function NotificationSettingsPage() {
  const query = useQuery({
    queryKey: ["push-settings"],
    queryFn: fetchSettings,
  });

  if (query.isPending) {
    return (
      <SettingsShell title="Cài đặt thông báo">
        <Loading label="Đang tải cài đặt…" />
      </SettingsShell>
    );
  }
  if (query.isError) {
    return (
      <SettingsShell title="Cài đặt thông báo">
        <div className="x-settings-panel">
          <QueryError error={query.error} retry={() => void query.refetch()} />
        </div>
      </SettingsShell>
    );
  }
  return <PushSettingsForm initial={query.data} />;
}

function editableSettings(initial: PushSettings): UpdatePushSettingsRequestDto {
  return {
    push_enabled: initial.push_enabled,
    sound_enabled: initial.sound_enabled,
    vibration_enabled: initial.vibration_enabled,
    categories: initial.categories,
    replies: initial.replies,
    comments: initial.comments,
    acceptances: initial.acceptances,
    invitations: initial.invitations,
    quiet_hours: {
      enabled: false,
      ...initial.quiet_hours,
      start_time: initial.quiet_hours?.start_time || "22:00",
      end_time: initial.quiet_hours?.end_time || "07:00",
    },
  };
}

function PushSettingsForm({ initial }: { initial: PushSettings }) {
  const [draft, setSettings] = useState<UpdatePushSettingsRequestDto>();
  const settings = draft ?? editableSettings(initial);
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: updateSettings,
    onSuccess: (saved) => {
      if (saved) client.setQueryData(["push-settings"], saved);
      else void client.invalidateQueries({ queryKey: ["push-settings"] });
      setSettings(undefined);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (save.isPending) return;
    save.mutate(settings);
  }

  return (
    <SettingsShell title="Cài đặt thông báo">
      <div className="x-settings-panel">
        <form onSubmit={submit}>
          <fieldset
            disabled={save.isPending}
            className="x-modal-stack"
            style={{ border: "none", padding: 0, margin: 0 }}
          >
            {(
              [
                ["push_enabled", "Nhận thông báo đẩy"],
                ["sound_enabled", "Âm thanh"],
                ["vibration_enabled", "Rung"],
              ] as const
            ).map(([key, label]) => (
              <SwitchToggle
                key={key}
                label={label}
                checked={!!settings[key]}
                onChange={(checked) =>
                  setSettings({ ...settings, [key]: checked })
                }
              />
            ))}

            <h2>Thông báo đẩy cho tương tác xã hội</h2>
            {([
              ["replies", "Phản hồi bình luận"],
              ["invitations", "Lời mời kết bạn"],
              ["comments", "Bình luận mới"],
              ["acceptances", "Lời mời kết bạn được chấp nhận"],
            ] as const).map(([key, label]) => (
              <SwitchToggle key={key} label={label} checked={!!settings[key]} onChange={checked => {
                save.reset();
                setSettings({ ...settings, [key]: checked });
              }} />
            ))}

            {Object.entries(settings.categories || {}).map(([key, value]) => (
              <SwitchToggle
                key={key}
                label={value.description || key}
                checked={!!value.enabled}
                onChange={(checked) =>
                  setSettings({
                    ...settings,
                    categories: {
                      ...settings.categories,
                      [key]: { ...value, enabled: checked },
                    },
                  })
                }
              />
            ))}

            <h2 style={{ fontSize: 16, fontWeight: 800, margin: "8px 0 0" }}>
              Khung giờ yên tĩnh
            </h2>
            <SwitchToggle
              label="Bật khung giờ yên tĩnh"
              checked={!!settings.quiet_hours?.enabled}
              onChange={(checked) =>
                setSettings({
                  ...settings,
                  quiet_hours: {
                    ...settings.quiet_hours,
                    enabled: checked,
                  },
                })
              }
            />

            {settings.quiet_hours?.enabled && (
              <div className="form-grid">
                <label>
                  Bắt đầu
                  <input
                    type="time"
                    required
                    value={settings.quiet_hours.start_time || "22:00"}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        quiet_hours: {
                          ...settings.quiet_hours,
                          start_time: e.target.value,
                        },
                      })
                    }
                  />
                </label>
                <label>
                  Kết thúc
                  <input
                    type="time"
                    required
                    value={settings.quiet_hours.end_time || "07:00"}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        quiet_hours: {
                          ...settings.quiet_hours,
                          end_time: e.target.value,
                        },
                      })
                    }
                  />
                </label>
              </div>
            )}

            {save.isError && <ErrorNotice message={errorMessage(save.error)} />}
            {save.isSuccess && !draft && (
              <p role="status" className="notice notice-success">
                Đã lưu cài đặt.
              </p>
            )}
            <button
              className="button button-primary"
              style={{ alignSelf: "flex-start" }}
              disabled={save.isPending}
            >
              {save.isPending ? "Đang lưu…" : "Lưu cài đặt"}
            </button>
          </fieldset>
        </form>
        <WebPushSettings />
      </div>
    </SettingsShell>
  );
}
