import { useId } from "react";

const scores = ["0", "1", "2", "3", "4"];

export function LearningScorePicker({ label, value, onChange, disabled, required, errorId, meanings, editor }: {
  label: string;
  value: string;
  onChange: (score: string) => void;
  disabled?: boolean;
  required?: boolean;
  errorId?: string;
  meanings?: readonly string[];
  editor?: boolean;
}) {
  const id = useId();
  const selected = scores.indexOf(value);
  const help = selected >= 0 ? meanings?.[selected] : value ? `Mức đã lưu: ${value}/4` : undefined;

  return <fieldset className="learning-score" disabled={disabled} aria-invalid={!!errorId || undefined}
    aria-describedby={errorId ?? (help ? `${id}-help` : undefined)}>
    <legend>{label}{required && <span aria-hidden="true"> *</span>}</legend>
    <div className="learning-score-options">
      {scores.map((score, index) => <label key={score} title={meanings?.[index]}>
        <input type="radio" name={id} value={score} checked={score === value} required={required}
          aria-label={`${score} / 4`} data-editor-field={editor ? "confidence" : undefined}
          onChange={() => onChange(score)} />
        <span>{score}</span>
      </label>)}
    </div>
    {help && <span className="learning-list-meta" id={`${id}-help`}>{help}</span>}
  </fieldset>;
}
