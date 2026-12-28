import { CheckCircle2 } from "lucide-react";
import { QuestionContent } from "./components";
import type { QuestionOption } from "./types";

export type ReviewQuestion = {
  content?: string;
  image_urls?: string[];
  options?: QuestionOption[];
  explanation?: string;
  correct_answer?: string;
};

export function ReviewQuestionPreview({ question, showStatement, pairedOptions = false, compareTo, reveal = true, showAuthorLabel = true, markedAnswerLabel }: {
  question: ReviewQuestion;
  showStatement?: boolean;
  pairedOptions?: boolean;
  compareTo?: ReviewQuestion;
  reveal?: boolean;
  showAuthorLabel?: boolean;
  markedAnswerLabel?: string;
}) {
  const options = question.options ?? [];
  const usePairs = pairedOptions && options.length > 1 && options.length % 2 === 0 &&
    options.every(option => !option.media_url && (option.text?.length ?? 0) <= 100 && !option.text?.includes("\n"));
  const normalize = (text?: string) => (text ?? "").trim().normalize();
  const differences = compareTo && {
    statement: normalize(question.content) !== normalize(compareTo.content),
    images: (question.image_urls ?? []).join("\n") !== (compareTo.image_urls ?? []).join("\n"),
    options: options.map((option, index) => {
      const other = option.key
        ? compareTo.options?.find(candidate => candidate.key === option.key)
        : compareTo.options?.[index];
      return !other || normalize(option.text) !== normalize(other.text) ||
        (option.media_url ?? "") !== (other.media_url ?? "") ||
        !!option.is_correct !== !!other.is_correct;
    }),
  };
  const correctKeys = (preview: ReviewQuestion) =>
    (preview.options ?? []).filter(option => option.is_correct).map(option => option.key).sort().join(",") ||
    normalize(preview.correct_answer);
  const answerDiffers = compareTo && correctKeys(question) && correctKeys(compareTo) && correctKeys(question) !== correctKeys(compareTo);
  const markedKeys = options.filter(option => option.is_correct === true).map(option => option.key).sort().join(",");
  const markOptions = markedAnswerLabel && options.some(option => option.is_correct === true) &&
    (!question.correct_answer || normalize(question.correct_answer).split(/\s*,\s*/).sort().join(",") === markedKeys);
  return (
    <div className="moderation-preview" data-paired-options={usePairs || undefined}>
      <QuestionContent content={question.content} images={question.image_urls} options={question.options} reveal={reveal} showStatement={showStatement} differences={differences} markedAnswerLabel={markedAnswerLabel} />
      {reveal && showAuthorLabel && !markOptions && (question.correct_answer || options.some(option => option.is_correct)) && (
        <p className="moderation-option-legend moderation-meta" data-difference={answerDiffers || undefined}>
          <CheckCircle2 size={16} aria-hidden="true" />
          {question.correct_answer ? `Đáp án tác giả: ${question.correct_answer}` : "Đáp án do tác giả đánh dấu"}
        </p>
      )}
      {reveal && question.explanation && (
        <div className="moderation-explanation" data-difference={!!compareTo && normalize(question.explanation) !== normalize(compareTo.explanation) || undefined}>
          <strong>Lời giải</strong>
          <p>{question.explanation}</p>
        </div>
      )}
    </div>
  );
}
