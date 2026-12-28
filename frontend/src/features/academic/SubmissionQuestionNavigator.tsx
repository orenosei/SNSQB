import { useEffect, useRef, type Ref } from "react";
import { AlertCircle, Check, Plus } from "lucide-react";
import { Button } from "../../components/teaching/ui/button";
import type { QuestionDraft, questionIssue } from "./QuestionEditor";

export function SubmissionQuestionNavigator({ navigatorRef, entries, issues, activeKey, complete, llmTotal, humanTotal,
  disabled, minimumError, onAdd, onSelect }: {
  navigatorRef: Ref<HTMLElement>;
  entries: { key: number; question: QuestionDraft }[];
  issues: ReturnType<typeof questionIssue>[];
  activeKey?: number;
  complete: number;
  llmTotal: number;
  humanTotal: number;
  disabled: boolean;
  minimumError?: string;
  onAdd: () => void;
  onSelect: (key: number) => void;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector('[aria-current="step"]');
    if (!list || !current) return;
    const bounds = list.getBoundingClientRect();
    const row = current.getBoundingClientRect();
    if (row.right > bounds.right) list.scrollLeft += row.right - bounds.right;
    else if (row.left < bounds.left) list.scrollLeft -= bounds.left - row.left;
    if (row.bottom > bounds.bottom) list.scrollTop += row.bottom - bounds.bottom;
    else if (row.top < bounds.top) list.scrollTop -= bounds.top - row.top;
  }, [activeKey]);

  return (
    <nav ref={navigatorRef} className="submission-editor-navigator" aria-labelledby="submission-navigator-heading">
      <h2 id="submission-navigator-heading" className="learning-result-heading">Mục lục câu hỏi</h2>
      <p className="submission-editor-progress"><strong>{complete}/{entries.length}</strong> câu đủ thông tin</p>
      <progress className="submission-editor-progress-bar" value={complete} max={Math.max(entries.length, 1)}
        aria-label="Số câu đủ thông tin" />
      <p className="learning-list-meta submission-editor-source-count">{humanTotal} tự biên soạn · {llmTotal} từ AI</p>
      <ol ref={listRef} aria-label="Các câu hỏi của bộ">
        {entries.map(({ key, question }, index) => {
          const hasContent = !!question.content.trim();
          const issue = issues[index];
          const state = !issue ? "complete" : hasContent ? "incomplete" : "empty";
          const caption = state === "complete" ? "Đủ thông tin" : state === "incomplete" ? "Thiếu thông tin" : "Chưa nhập nội dung";
          return (
            <li key={key}>
              <button type="button" aria-current={key === activeKey ? "step" : undefined} disabled={disabled}
                data-status={state} aria-label={`Câu ${index + 1} · ${caption}`} title={issue && hasContent ? issue.message : undefined}
                onClick={() => onSelect(key)}>
                <span className="submission-editor-number">{index + 1}</span>
                <span className="submission-editor-preview">{hasContent ? question.content.trim() : caption}</span>
                {state === "complete" && <Check size={16} aria-hidden="true" />}
                {state === "incomplete" && <AlertCircle size={16} aria-hidden="true" />}
              </button>
            </li>
          );
        })}
      </ol>
      {minimumError && <p className="submission-editor-error" role="alert">{minimumError}</p>}
      <Button type="button" variant="secondary" data-editor-add disabled={disabled} onClick={onAdd}>
        <Plus size={16} aria-hidden="true" /> Thêm câu hỏi
      </Button>
    </nav>
  );
}
