import { useEffect, useState } from "react";
import { AlertCircle, CalendarDays, Check, Clock3, GraduationCap, Info, UserRound, X } from "lucide-react";
import { EmptyState } from "../../components/SocialFeedback";
import { formatTime } from "../../lib/cursor";
import { QuestionContent, rejectionLabels, StatusBadge } from "./components";
import type { MySubmissionDetailResponse, MySubmissionQuestionDto } from "./types";

const difficultyLabels = { EASY: "Dễ", MEDIUM: "Trung bình", HARD: "Khó", UNCLASSIFIED: "Chưa phân loại" };

const reviewStates = {
  APPROVED: { label: "Đã duyệt", icon: Check },
  REJECTED: { label: "Từ chối", icon: X },
  PENDING: { label: "Chờ duyệt", icon: Clock3 },
};

function questionAnchor(index: number) {
  return `submission-question-${index + 1}`;
}

export function SubmissionOverview({ submission, personalPractice }: {
  submission: MySubmissionDetailResponse;
  personalPractice: boolean;
}) {
  const details = [
    { label: "Lớp học phần", value: submission.class_code, Icon: GraduationCap },
    { label: "Học kỳ", value: submission.semester_name, Icon: CalendarDays },
    { label: "Giảng viên xét duyệt", value: submission.reviewed_by_lecturer, Icon: UserRound },
  ];
  const secondaryDetails = [
    ["Ngày tạo", submission.created_at && formatTime(submission.created_at)],
    ["Hoàn tất xét duyệt", submission.reviewed_at && formatTime(submission.reviewed_at)],
  ];

  return (
    <section className="learning-submission-overview" aria-labelledby="submission-overview">
      <h2 id="submission-overview" className="learning-result-heading">Thông tin bộ câu hỏi</h2>
      {submission.content?.trim() && submission.content.trim() !== submission.title?.trim() && (
        <p className="learning-submission-description">{submission.content}</p>
      )}
      {details.some(({ value }) => value) && <dl className="learning-submission-details">
        {details.map(({ label, value, Icon }) => value && <div key={label}><dt><Icon size={16} aria-hidden="true" /> {label}</dt><dd>{value}</dd></div>)}
      </dl>}
      {secondaryDetails.some(([, value]) => value) && (
        <details className="learning-submission-extra">
          <summary>Ngày tạo và xét duyệt</summary>
          <dl className="learning-submission-details">
            {secondaryDetails.map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
        </details>
      )}
      {personalPractice && (
        <p className="learning-personal-practice">
          <Info size={16} aria-hidden="true" />
          <span>Luyện tập cá nhân có thể bao gồm câu chưa được duyệt hoặc đã bị từ chối.</span>
        </p>
      )}
    </section>
  );
}

export function SubmissionQuestions({ questions }: { questions?: MySubmissionQuestionDto[] }) {
  return (
    <section className="learning-review-questions" aria-labelledby="submission-questions">
      <h2 id="submission-questions" className="learning-result-heading">Câu hỏi trong bộ</h2>
      {questions?.length ? questions.map((question, index) => {
        const rejectLabel = question.rejection_code && rejectionLabels[question.rejection_code];
        const metadata = [
          question.topic_name,
          question.difficulty && question.difficulty !== "UNCLASSIFIED" && difficultyLabels[question.difficulty],
          question.source === "LLM" ? "Do AI tạo" : question.source === "HOMO_SAPIENS" ? "Tự biên soạn" : undefined,
          question.confidence_score != null ? `Tự tin ${question.confidence_score}/4` : undefined,
        ].filter(Boolean);
        return (
          <article key={question.question_id ?? index} id={questionAnchor(index)} tabIndex={-1} className="learning-review-question">
            <header>
              <div className="learning-submission-section-title">
                <h3><span className="learning-review-number" aria-hidden="true">{index + 1}</span><span className="sr-only">Câu {index + 1}</span></h3>
                {question.status && <StatusBadge value={question.status} inline />}
              </div>
            </header>
            {(question.status === "REJECTED" || question.rejection_code || question.rejection_reason) && (
              <div className="learning-review-feedback">
                <AlertCircle size={17} aria-hidden="true" />
                <div>
                  <strong>Phản hồi xét duyệt</strong>
                  {rejectLabel && <p>{rejectLabel}</p>}
                  {question.rejection_reason && question.rejection_reason !== rejectLabel && <p>{question.rejection_reason}</p>}
                  {!rejectLabel && !question.rejection_reason && <p>Chưa có lý do từ chối.</p>}
                </div>
              </div>
            )}
            <QuestionContent content={question.content} images={question.image_urls} options={question.options} proposedAnswers />
            {question.explanation && (
              <div className="learning-review-explanation">
                <strong className="learning-result-heading">Lời giải của tác giả</strong>
                <p>{question.explanation}</p>
              </div>
            )}
            {metadata.length > 0 && <p className="learning-list-meta learning-review-meta">{metadata.join(" · ")}</p>}
          </article>
        );
      }) : <EmptyState title="Chưa có câu hỏi để hiển thị" />}
    </section>
  );
}

export function SubmissionQuestionIndex({ questions }: { questions?: MySubmissionQuestionDto[] }) {
  const [current, setCurrent] = useState<number>();
  useEffect(() => {
    if (!questions?.length || typeof IntersectionObserver === "undefined") return;
    const cards = questions.map((_, index) => document.getElementById(questionAnchor(index)));
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.find(entry => entry.isIntersecting);
      if (visible) setCurrent(cards.indexOf(visible.target as HTMLElement));
    }, { rootMargin: "-92px 0px -55% 0px" });
    cards.forEach(card => { if (card) observer.observe(card); });
    return () => observer.disconnect();
  }, [questions]);
  const counts = { APPROVED: 0, REJECTED: 0, PENDING: 0 };
  const statuses = ["APPROVED", "REJECTED", "PENDING"] as const;
  const total = questions?.length;
  for (const question of questions ?? []) {
    if (question.status && question.status in counts) counts[question.status]++;
  }
  const knownCount = statuses.reduce((sum, status) => sum + counts[status], 0);
  const complete = !!total && knownCount === total;

  return (
    <div className="learning-question-index">
      <h2 className="learning-result-heading">Kết quả xét duyệt</h2>
      {total === undefined ? <p className="learning-list-meta">Chưa có dữ liệu câu hỏi</p> : (
        <>
          <p className="learning-review-ratio">
            <strong>{total}</strong> câu hỏi
          </p>
          {knownCount > 0 && (
            <>
              {complete && <div className="learning-review-meter" aria-hidden="true">
                {statuses.map(status => counts[status] > 0 && (
                  <span key={status} data-review-state={status} style={{ flexGrow: counts[status] }} />
                ))}
              </div>}
              <dl className="learning-review-counts">
                {statuses.filter(status => counts[status] > 0).map(status => {
                  const { icon: Icon, label } = reviewStates[status];
                  return <div key={status} data-review-state={status}>
                    <dt><Icon size={16} aria-hidden="true" /> {label}</dt><dd>{counts[status]}</dd>
                  </div>;
                })}
                {total > knownCount && <div><dt>Chưa rõ trạng thái</dt><dd>{total - knownCount}</dd></div>}
              </dl>
            </>
          )}
        </>
      )}
      {!!questions?.length && (
        <nav className="learning-review-index" aria-labelledby="submission-index">
          <h3 id="submission-index" className="learning-result-heading">Mục lục câu hỏi</h3>
          <div className="learning-question-index-links">
            {questions.map((question, index) => {
              const state = question.status && reviewStates[question.status];
              const Icon = state ? state.icon : undefined;
              const label = `Câu ${index + 1}${state ? ` · ${state.label}` : ""}`;
              const anchor = questionAnchor(index);
              return (
                <a href={`#${anchor}`} data-review-state={question.status} key={question.question_id ?? index}
                  aria-label={label} title={label} aria-current={current === index ? "location" : undefined}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    const target = document.getElementById(anchor);
                    if (!target) return;
                    event.preventDefault();
                    setCurrent(index);
                    target.focus({ preventScroll: true });
                    target.scrollIntoView({ block: "start" });
                  }}>
                  {index + 1}{Icon && <Icon size={13} aria-hidden="true" />}
                </a>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
