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
  const name = field === "avatar_url" ? "ảnh đại diện" : "ảnh bìa";
  const upload = useAttachmentUpload(
    async (file, options) => {
      const media = await uploadMedia(file, field === "avatar_url" ? "AVATAR" : "COVER", options);
      if (media.type !== "IMAGE" || !imageUrl(media.url))
        throw new ApiError("Chưa thể lưu ảnh. Hãy chọn hoặc tải lại ảnh.");
      return media.url!;
    },
    onChange,
    onUploading,
  );
  return (
    <div className="profile-image-editor">
      <div>
        {imageUrl(value) ? (
          <img
            className="profile-image-preview"
            src={imageUrl(value)}
            alt={`Xem trước ${name}`}
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="profile-image-preview empty-image">Chưa có ảnh</div>
        )}
      </div>
      <div className="profile-image-controls">
        <label className="field" htmlFor={field}>
          Đường dẫn {name}
          <input
            id={field}
            type="url"
            pattern="https?://.*"
            placeholder="https://…"
            value={value}
            disabled={disabled || !!upload.remaining.length}
            onChange={(event) => {
              onChange(event.target.value);
            }}
          />
        </label>
        <label className="field">
          Tải {name}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={disabled || !!upload.remaining.length}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload.upload([file]);
              event.target.value = "";
            }}
          />
        </label>
        <AttachmentUpload label={`Tiến độ tải ${name}`} upload={upload} />
      </div>
    </div>
  );
}
