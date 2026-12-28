import { useRef } from "react";
import { Image, Link2, Upload, UserRound } from "lucide-react";
import { imageUrl } from "../../components/Avatar";
import { ApiError } from "../../lib/api";
import { AttachmentUpload, useAttachmentUpload } from "../media/AttachmentUpload";
import { uploadMedia } from "../media/api";

export function ProfileImageField({
  field,
  value,
  disabled,
  onChange,
  onUploading,
}: {
  field: "avatar_url" | "cover_url";
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onUploading: (pending: boolean) => void;
}) {
  const isAvatar = field === "avatar_url";
  const title = isAvatar ? "Ảnh đại diện" : "Ảnh bìa";
  const name = title.toLowerCase();
  const PreviewIcon = isAvatar ? UserRound : Image;
  const fileInput = useRef<HTMLInputElement>(null);
  const upload = useAttachmentUpload(
    async (file, options) => {
      const media = await uploadMedia(file, isAvatar ? "AVATAR" : "COVER", options);
      if (media.type !== "IMAGE" || !imageUrl(media.url))
        throw new ApiError("Chưa thể lưu ảnh. Hãy chọn hoặc tải lại ảnh.");
      return media.url!;
    },
    onChange,
    onUploading,
  );
  const inputDisabled = disabled || !!upload.remaining.length;
  const previewUrl = imageUrl(value);

  return (
    <div className={`profile-image-editor${isAvatar ? " is-avatar" : ""}`}>
      <h3><PreviewIcon size={18} aria-hidden="true" /> {title}</h3>
      <div className="profile-image-stage">
        {previewUrl ? (
          <img
            className="profile-image-preview"
            src={previewUrl}
            alt={`Xem trước ${name}`}
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="profile-image-preview empty-image">
            <PreviewIcon size={24} aria-hidden="true" />
            <span>Chưa có ảnh</span>
          </div>
        )}
      </div>
      <div className="x-form-field">
        <label htmlFor={field}><Link2 size={16} aria-hidden="true" /> Đường dẫn {name}</label>
        <input
          id={field}
          type="url"
          pattern="https?://.*"
          placeholder="https://…"
          value={value}
          disabled={inputDisabled}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
      <button
        type="button"
        className="button button-secondary"
        disabled={inputDisabled}
        onClick={() => fileInput.current?.click()}
      >
        <Upload size={16} aria-hidden="true" /> Chọn {name}
      </button>
      <input
        ref={fileInput}
        type="file"
        aria-label={`Tải ${name}`}
        accept="image/png,image/jpeg,image/webp"
        disabled={inputDisabled}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload.upload([file]);
          event.target.value = "";
        }}
      />
      <AttachmentUpload label={`Tiến độ tải ${name}`} upload={upload} />
    </div>
  );
}
