import { useEffect, useRef, useState } from "react";
import { errorMessage } from "../../lib/api";
import { ErrorNotice } from "../../components/Feedback";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import type { UploadOptions } from "./api";

export function useAttachmentUpload<Result>(
  transfer: (file: File, options: UploadOptions) => Promise<Result>,
  attach: (result: Result) => void,
  onPending?: (pending: boolean) => void,
) {
  const controller = useRef<AbortController>(null);
  const [remaining, setRemaining] = useState<File[]>([]);
  const [pending, setPending] = useState(false);
  const [progress, setProgress] = useState<number>();
  const [error, setError] = useState<unknown>();

  useEffect(() => () => controller.current?.abort(), []);

  async function upload(files: File[]) {
    if (controller.current || !files.length) return;
    const task = new AbortController();
    controller.current = task;
    setPending(true);
    onPending?.(true);
    setError(undefined);
    let queue = files;
    try {
      while (queue.length && !task.signal.aborted) {
        setRemaining(queue);
        setProgress(undefined);
        const result = await transfer(queue[0], {
          signal: task.signal,
          onProgress: (value) => { if (!task.signal.aborted) setProgress(value); },
        });
        if (task.signal.aborted) return;
        attach(result);
        queue = queue.slice(1);
      }
      if (!task.signal.aborted) setRemaining([]);
    } catch (error) {
      if (!task.signal.aborted) setError(error);
    } finally {
      controller.current = null;
      if (!task.signal.aborted) {
        setPending(false);
        onPending?.(false);
      }
    }
  }

  function cancel() {
    controller.current?.abort();
    if (pending) onPending?.(false);
    setRemaining([]);
    setError(undefined);
    setPending(false);
  }

  return { upload, remaining, pending, progress, error, cancel };
}

export function AttachmentUpload({
  label,
  upload,
}: {
  label: string;
  upload: Pick<ReturnType<typeof useAttachmentUpload>, "remaining" | "pending" | "progress" | "error" | "cancel" | "upload">;
}) {
  const { remaining, pending, progress, cancel } = upload;
  const [cancelTarget, setCancelTarget] = useState<File>();
  if (!remaining.length) return null;

  return (
    <div className="x-upload-status">
      <span className="x-post-meta" role="status">{remaining[0].name}</span>
      {pending && <progress aria-label={label} value={progress} max={1} />}
      {Boolean(upload.error) && <ErrorNotice message={errorMessage(upload.error)} />}
      <div className="inline-actions">
        {!pending && (
          <button type="button" className="button button-secondary" onClick={() => void upload.upload(remaining)}>
            Thử tải lại
          </button>
        )}
        <button type="button" className="button button-secondary" onClick={() => setCancelTarget(remaining.at(-1))}>
          {pending ? "Hủy tải tệp" : "Bỏ tệp chưa tải"}
        </button>
      </div>
      {cancelTarget && remaining.includes(cancelTarget) && <ConfirmDialog
        title={pending ? "Hủy tải tệp?" : "Bỏ các tệp chưa tải?"}
        description="Các tệp chưa tải xong sẽ bị bỏ khỏi hàng chờ. Những tệp đã đính kèm vẫn có trong bản soạn."
        confirmLabel={pending ? "Hủy tải tệp" : "Bỏ tệp chưa tải"}
        cancelLabel={pending ? "Tiếp tục tải" : "Quay lại"}
        onClose={() => setCancelTarget(undefined)}
        onConfirm={() => { setCancelTarget(undefined); cancel(); }}
      />}
    </div>
  );
}
