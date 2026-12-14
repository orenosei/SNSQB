import { Fragment, type ReactNode } from "react";
import { HelpCircle, Layers, MoveRight } from "lucide-react";
import { Link } from "react-router";

export function QuestionSetRow({
  title,
  kind = "set",
  description,
  subject,
  questionCount,
  metadata = [],
  action,
}: {
  title: string;
  kind?: "question" | "set";
  description?: string;
  subject?: string;
  questionCount?: number;
  metadata?: ReactNode[];
  action?: { label: string } & (
    | { to: string; backTo: string }
    | { onClick: () => void }
  );
}) {
  const details = metadata.filter(Boolean);

  const Icon = kind === "question" ? HelpCircle : Layers;
  const actionLabel = action ? `${action.label} ${title}` : undefined;
  const arrow = <MoveRight size={24} aria-hidden="true" />;

  const content = (
    <>
      <span className="x-question-set-icon" aria-hidden="true">
        <Icon size={20} />
      </span>
      <div className="x-question-set-body">
        <div className="x-question-set-heading">
          {subject && <p className="x-question-set-meta">{subject}</p>}
          <h2>{title}</h2>
        </div>
        {description?.trim() && <p className="x-question-set-description">{description}</p>}
        {details.length > 0 && (
          <p className="x-question-set-meta">
            {details.map((detail, index) => (
              <Fragment key={index}>
                {index > 0 && "\u00a0· "}
                {detail}
              </Fragment>
            ))}
          </p>
        )}
        {(questionCount != null || action) && (
          <div className="x-question-set-footer">
            {questionCount != null && (
              <span className="x-question-set-meta">{questionCount} câu hỏi</span>
            )}
            {action && ("onClick" in action ? (
              <button
                className="x-question-set-action x-question-set-trigger"
                type="button"
                aria-label={actionLabel}
                onClick={action.onClick}
              >
                {arrow}
              </button>
            ) : (
              <span className="x-question-set-action">{arrow}</span>
            ))}
          </div>
        )}
      </div>
    </>
  );

  return (
    <article className="x-question-set-row">
      {action && "to" in action ? (
        <Link
          className="x-question-set-content"
          to={action.to}
          state={{ backTo: action.backTo }}
          aria-label={actionLabel}
        >
          {content}
        </Link>
      ) : (
        <div className="x-question-set-content">{content}</div>
      )}
    </article>
  );
}
