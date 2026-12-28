import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { BookOpen, CalendarDays, ClipboardCheck, Download, FileCheck, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/teaching/ui/badge";
import { Button } from "@/components/teaching/ui/button";
import { Checkbox } from "@/components/teaching/ui/checkbox";
import { TeachingDialog } from "@/components/teaching/ui/dialog";
import { Input } from "@/components/teaching/ui/input";
import { Tooltip } from "@/components/teaching/ui/tooltip";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { useConfirmAction, useDiscardConfirmation } from "../../components/ConfirmDialog";
import { EmptyState, QueryError } from "../../components/SocialFeedback";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { errorMessage } from "../../lib/api";
import { formatTime, routeId, validId } from "../../lib/cursor";
import { useBackTarget } from "../../lib/useBackTarget";
import { AcademicPage, SubjectSelect } from "./components";
import {
  useSubjects,
  getAcademic,
  useMyClasses,
  useExams,
  useExam,
  generateExam,
  refreshAcademic,
} from "./api";
import { AcademicExportDialog } from "./AcademicExportDialog";
import { ReviewQuestionPreview } from "./ReviewQuestionPreview";
import type { ExamDetailResponse, ExamQuestionDto, GenerateExamRequest, Statistic } from "./types";
import "../../styles/exams.css";

const examListPath = "/lecturer/exams";
const levels = [
  { key: "easy", label: "Dễ", statistic: "easy_count" },
  { key: "medium", label: "Trung bình", statistic: "medium_count" },
  { key: "hard", label: "Khó", statistic: "hard_count" },
  { key: "unclassified", label: "Chưa phân loại", statistic: "unclassified_count" },
] as const;

type TopicWeight = { topic: string; weight: string };

const difficultyErrorMessage = "Tỷ lệ độ khó phải nằm trong khoảng 0–100% và có tổng bằng 100%.";

function isUnitRatio(value: number) {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

function hasUnitTotal(values: number[]) {
  return Math.abs(values.reduce((sum, value) => sum + value, 0) - 1) <= 0.000001;
}

function validateTopicWeights(topics: TopicWeight[], options: { value: string }[]) {
  const weights: Record<string, number> = {};
  for (const item of topics) {
    const weight = Number(item.weight);
    if (!(item.topic === "untagged" || options.some(topic => topic.value === item.topic))
      || item.weight.trim() === "" || !isUnitRatio(weight)) {
      return { error: "Chọn chủ đề và nhập trọng số trong khoảng 0–1." };
    }
    const key = item.topic.trim();
    if (Object.hasOwn(weights, key)) return { error: "Mỗi chủ đề chỉ được chọn một lần." };
    weights[key] = weight;
  }
  if (topics.length && !hasUnitTotal(Object.values(weights))) {
    return { error: "Tổng trọng số chủ đề phải bằng 1." };
  }
  return { weights };
}

function ExamCheckbox({ label, checked, onChange, disabled, chip }: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  chip?: boolean;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className={chip ? "exam-check exam-class-chip" : "exam-check"}>
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={value => onChange(value === true)} />
      {label}
    </label>
  );
}

function DifficultyBreakdown({ statistic, questionCount, segmentsOnly = false }: {
  statistic?: Statistic;
  questionCount?: number;
  segmentsOnly?: boolean;
}) {
  const rows = levels.map(level => ({ ...level, count: statistic?.[level.statistic] }));
  const known = rows.filter(row => typeof row.count === "number");
  if (!known.length && !segmentsOnly) return <p className="exam-meta">Chưa có dữ liệu phân bố độ khó</p>;
  const counted = known.reduce((sum, row) => sum + (row.count ?? 0), 0);
  const total = typeof questionCount === "number" ? Math.max(questionCount, counted)
    : known.length === rows.length ? counted : 0;
  return (
    <div className="exam-breakdown">
      {(segmentsOnly || total > 0) && <div className="exam-segments"
        role={segmentsOnly ? "group" : undefined} aria-hidden={!segmentsOnly || undefined}
        aria-label={segmentsOnly ? (known.length ? "Phân bố độ khó" : "Chưa có dữ liệu phân bố độ khó") : undefined}>
        {total > 0 && rows.map(({ key, label, count }) => {
          if (typeof count !== "number" || count <= 0) return null;
          const style = { inlineSize: `${count / total * 100}%` };
          return segmentsOnly ? (
            <Tooltip key={key} label={`${label}: ${count} câu`}>
              <span tabIndex={0} role="img" aria-label={`${label}, ${count} câu`} data-level={key} style={style} />
            </Tooltip>
          ) : <span key={key} data-level={key} style={style} />;
        })}
      </div>}
      {!segmentsOnly && <dl className="exam-difficulty-legend">
        {rows.map(({ key, label, count }) => (
          <div key={key}><dt><span data-level={key} aria-hidden="true" />{label}</dt>
            <dd aria-label={count == null ? "Chưa có dữ liệu" : undefined}>{count ?? "—"}</dd>
          </div>
        ))}
      </dl>}
    </div>
  );
}

export function ExamsPage() {
  const [params, setParams] = useSearchParams();
  const subject = params.get("subject_id") || "";
  const before = routeId(params.get("before") || undefined);
  const after = before ? undefined : routeId(params.get("after") || undefined);
  const subjects = useSubjects();
  const query = useExams(routeId(subject), before, after);
  const [dialog, setDialog] = useState<"create" | number>();
  const exams = (query.data?.items || []).filter((exam, index, items) =>
    !validId(exam.exam_id) || items.findIndex(item => item.exam_id === exam.exam_id) === index);
  const pagination = query.data?.pagination;
  const prev = pagination?.has_prev && validId(pagination.before) && pagination.before !== before ? pagination.before : undefined;
  const next = pagination?.has_next && validId(pagination.after) && pagination.after !== after ? pagination.after : undefined;
  const backTo = params.size ? `${examListPath}?${params}` : examListPath;
  function changePage(direction: "before" | "after", cursor: number) {
    setParams({ ...(subject ? { subject_id: subject } : {}), [direction]: String(cursor) });
  }

  return (
    <AcademicPage className="exam-ui exam-page" title="Đề thi của tôi" rightAction={
      <div className="exam-header-actions">
        <Button variant="primary" onClick={() => setDialog("create")}><Plus size={17} aria-hidden="true" /> Tạo đề thi</Button>
      </div>
    }>
      <div className="exam-body">
        <div className="exam-list-toolbar">
          <SubjectSelect selectVariant="compact" subjects={subjects.data} value={subject}
            onChange={value => setParams(value ? { subject_id: value } : {})} />
          {!!exams.length && <ul className="exam-shared-legend" aria-label="Chú thích phân bố độ khó">
            {levels.map(({ key, label }) => <li key={key}><span data-level={key} aria-hidden="true" />{label}</li>)}
          </ul>}
        </div>
        {subjects.error && <QueryError error={subjects.error} retry={() => void subjects.refetch()} />}
        {query.isPending ? <Loading label="Đang tải đề thi…" /> : (
          <>
            {!exams.length && !query.error && <EmptyState title="Chưa có đề thi phù hợp"
              description="Tạo đề từ ngân hàng câu hỏi đã duyệt và gán vào các lớp học phần bạn phụ trách." />}
            {!!exams.length && (
              <ul className="exam-grid">
                {exams.map((exam, index) => (
                  <li className="exam-panel exam-list-card" key={exam.exam_id ?? index}>
                    <div className="exam-panel-heading">
                      <div className="exam-list-identity">
                        <span className="exam-file-icon" aria-hidden="true"><FileCheck size={19} /></span>
                        <h2>{exam.title || "Đề thi"}</h2>
                      </div>
                      {exam.question_count != null && <Badge className="exam-question-count">{exam.question_count} câu</Badge>}
                    </div>
                    <div className="exam-meta exam-panel-meta">
                      {exam.subject_name && <span><BookOpen size={16} aria-hidden="true" />{exam.subject_name}</span>}
                      {exam.created_at && <time dateTime={exam.created_at}><CalendarDays size={16} aria-hidden="true" />{formatTime(exam.created_at)}</time>}
                    </div>
                    <DifficultyBreakdown statistic={exam.statistic} questionCount={exam.question_count} segmentsOnly />
                    {validId(exam.exam_id) && <div className="exam-panel-footer">
                      <Button asChild variant="ghost" className="exam-review-action"><Link to={`${examListPath}/${exam.exam_id}`} state={{ backTo }}>
                        <ClipboardCheck size={16} aria-hidden="true" /> Soát đề
                      </Link></Button>
                      <Button onClick={() => setDialog(exam.exam_id)}><Download size={16} aria-hidden="true" /> Xuất tệp</Button>
                    </div>}
                  </li>
                ))}
              </ul>
            )}
            {query.error && <QueryError error={query.error} retry={() => void query.refetch()} />}
            {(query.data || prev || next) && <div className="exam-list-footer">
              {query.data && <span className="exam-meta">{exams.length} đề thi trên trang này</span>}
              {(prev || next) && <nav className="exam-pagination" aria-label="Phân trang đề thi">
                {prev && <Button onClick={() => changePage("before", prev)}>Trang trước</Button>}
                {next && <Button onClick={() => changePage("after", next)}>Trang sau</Button>}
              </nav>}
            </div>}
          </>
        )}
      </div>
      {dialog === "create" && <ExamCreateForm initialSubject={routeId(subject)} origin={backTo} onClose={() => setDialog(undefined)} />}
      {typeof dialog === "number" && (
        <AcademicExportDialog examId={dialog} onClose={() => setDialog(undefined)} />
      )}
    </AcademicPage>
  );
}

function examQuestionOrder(question: ExamQuestionDto) {
  return validId(question.order) ? question.order : Infinity;
}

function examQuestionPreview(question: ExamQuestionDto) {
  // The backend may omit the answer key. Only expose explicit answer data.
  const explanation = "explanation" in question && typeof question.explanation === "string"
    ? question.explanation : undefined;
  return { ...question, explanation };
}

function ExamReview({ exam }: { exam: ExamDetailResponse }) {
  const [showAnswers, setShowAnswers] = useState(false);
  const [activeQuestion, setActiveQuestion] = useState<number>();
  const questionList = useRef<HTMLDivElement>(null);
  const questionNav = useRef<HTMLElement>(null);
  const questions = [...(exam.questions ?? [])].sort((a, b) => {
    const first = examQuestionOrder(a);
    const second = examQuestionOrder(b);
    return first === second ? 0 : first - second;
  });
  const orders = questions.map(examQuestionOrder);
  const hasCompleteOrdering = orders.every(Number.isFinite) && new Set(orders).size === questions.length;
  const previews = questions.map(examQuestionPreview);
  const canShowAnswers = previews.some(question => question.explanation || question.options?.some(option => option.is_correct));
  const questionCount = exam.question_count ?? (exam.questions ? exam.questions.length : undefined);

  useEffect(() => {
    const list = questionList.current;
    if (!list || !exam.questions?.length) return;
    const header = list.closest(".exam-page")?.querySelector(".x-sticky-header");
    let frame = 0;
    function measure() {
      frame = 0;
      if (!list) return;
      const cards = [...list.children];
      const readingLine = Math.max(window.innerHeight / 3, header?.getBoundingClientRect().bottom ?? 0);
      const page = document.scrollingElement;
      const atEnd = page && page.scrollTop > 0 && page.scrollHeight - page.scrollTop - page.clientHeight < 2;
      const current = atEnd ? cards.length - 1 : cards.reduce((index, card, position) =>
        card.getBoundingClientRect().top <= readingLine ? position : index, 0);
      setActiveQuestion(current);
    }
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(measure);
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(list);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [exam.questions]);

  useEffect(() => {
    const nav = questionNav.current;
    const button = activeQuestion == null ? undefined : nav?.children[activeQuestion];
    if (!nav || !button) return;
    const bounds = nav.getBoundingClientRect();
    const item = button.getBoundingClientRect();
    if (item.top < bounds.top) nav.scrollTop += item.top - bounds.top;
    else if (item.bottom > bounds.bottom) nav.scrollTop += item.bottom - bounds.bottom;
  }, [activeQuestion]);

  return (
    <div className="exam-body">
      <div className="exam-meta exam-panel-meta">
        {exam.subject_name && <span><BookOpen size={16} aria-hidden="true" />{exam.subject_name}</span>}
        {exam.created_at && <time dateTime={exam.created_at}><CalendarDays size={16} aria-hidden="true" />{formatTime(exam.created_at)}</time>}
      </div>
      <div className="exam-review-layout">
        <aside className="exam-panel exam-review-index" aria-label="Mục lục đề thi">
          <div className="exam-panel-heading">
            <h2>Mục lục đề thi</h2>
            {questionCount != null && <Badge>{questionCount} câu</Badge>}
          </div>
          <DifficultyBreakdown statistic={exam.difficulty_matrix?.actual ?? exam.statistic} questionCount={questionCount} />
          {!!questions.length && <nav ref={questionNav} className="exam-question-nav" aria-label="Đi đến câu hỏi">
            {questions.map((_, index) => {
              const order = hasCompleteOrdering ? orders[index] : index + 1;
              return (
                <button type="button" key={index} aria-label={`Câu ${order}`}
                  aria-controls={`exam-question-${index + 1}`} aria-current={activeQuestion === index ? "location" : undefined}
                  onClick={() => {
                    const question = questionList.current?.children[index];
                    question?.scrollIntoView({ block: "start" });
                    question?.querySelector("h2")?.focus({ preventScroll: true });
                  }}>{order}</button>
              );
            })}
          </nav>}
          {canShowAnswers && <ExamCheckbox label="Hiển thị đáp án" checked={showAnswers} onChange={setShowAnswers} />}
        </aside>
        <div className="exam-question-list" ref={questionList}>
          {!questions.length && <EmptyState title="Chưa có câu hỏi trong đề" />}
          {questions.map((question, index) => {
            const difficulty = levels.find(level => level.key.toUpperCase() === question.difficulty);
            return (
              <article className="exam-panel exam-question" id={`exam-question-${index + 1}`}
                key={`${question.question_id}-${index}`}>
                <div className="exam-panel-heading">
                  <h2 tabIndex={-1}>Câu {hasCompleteOrdering ? orders[index] : index + 1}</h2>
                  {difficulty && <Badge className="exam-difficulty-badge" data-level={difficulty.key}>{difficulty.label}</Badge>}
                </div>
                {question.topic && <p className="exam-meta">{question.topic}</p>}
                <ReviewQuestionPreview question={previews[index]} pairedOptions reveal={showAnswers} showAuthorLabel={false} />
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ExamDetailPage() {
  const { examId } = useParams();
  const backTo = useBackTarget(examListPath);
  const id = routeId(examId);
  const query = useExam(id);
  const [exporting, setExporting] = useState(false);
  if (!id) return <AcademicPage backTo={examListPath}><ErrorNotice message="Mã đề thi không hợp lệ." /></AcademicPage>;
  return (
    <AcademicPage title={query.data?.title || "Chi tiết đề thi"} backTo={backTo} className="exam-ui exam-page"
      rightAction={query.data && <Button onClick={() => setExporting(true)}><Download size={16} aria-hidden="true" /> Xuất tệp</Button>}>
      {query.isPending ? <Loading label="Đang tải đề thi…" />
        : query.error || !query.data ? <QueryError error={query.error} retry={() => void query.refetch()} />
        : <ExamReview key={id} exam={query.data} />}
      {exporting && <AcademicExportDialog examId={id} onClose={() => setExporting(false)} />}
    </AcademicPage>
  );
}

export function ExamCreatePage() {
  const [params] = useSearchParams();
  const origin = useBackTarget(examListPath, [/^\/lecturer\/course-classes\/[1-9]\d*$/]);
  return (
    <ExamCreateForm origin={origin} initialSubject={routeId(params.get("subject_id") || undefined)}
      initialClass={routeId(params.get("course_class_id") || undefined)} />
  );
}

function ExamCreateForm({ initialSubject, initialClass, origin, onClose }: {
  initialSubject?: number;
  initialClass?: number;
  origin: string;
  onClose?: () => void;
}) {
  const subjects = useSubjects();
  const classes = useMyClasses();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [count, setCount] = useState("10");
  const [classIds, setClassIds] = useState<number[]>([]);
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current || !classes.isSuccess || !subjects.isSuccess) return;
    initialized.current = true;
    if (!initialSubject || !subjects.data.some(item => item.subject_id === initialSubject)
      || !classes.data.some(item => item.subject_id === initialSubject)) return;
    setSubject(String(initialSubject));
    if (initialClass && classes.data.some(item => item.subject_id === initialSubject && item.course_class_id === initialClass)) {
      setClassIds([initialClass]);
    }
  }, [classes.isSuccess, classes.data, subjects.isSuccess, subjects.data, initialSubject, initialClass]);
  const [shuffle, setShuffle] = useState(true);
  const [answerKey, setAnswerKey] = useState(false);
  const [customDifficulty, setCustomDifficulty] = useState(false);
  const [percentages, setPercentages] = useState({ easy: "30", medium: "50", hard: "20", unclassified: "0" });
  const [topics, setTopics] = useState<TopicWeight[]>([]);
  const removal = useConfirmAction();
  const discard = useDiscardConfirmation(
    !!title.trim() || count !== "10" || (!!subject && subject !== String(initialSubject ?? "")) ||
      !!classIds.some(id => id !== initialClass) || !shuffle || answerKey || customDifficulty || !!topics.length,
    () => onClose ? onClose() : navigate(origin),
  );
  const [validation, setValidation] = useState<{ section: "info" | "difficulty" | "topics"; message: string }>();
  const formRef = useRef<HTMLFormElement>(null);
  const sending = useRef(false);
  const mutation = useMutation({
    onSettled: () => { sending.current = false; },
    mutationFn: (body: GenerateExamRequest) => generateExam(body),
    onSuccess: async exam => {
      await refreshAcademic(client);
      if (validId(exam?.exam_id)) {
        navigate(`${examListPath}/${exam.exam_id}`, { replace: !onClose, state: { backTo: origin } });
      } else if (onClose) {
        onClose();
      } else {
        navigate(examListPath, { replace: true });
      }
    },
  });
  const subjectId = routeId(subject);
  const stock = useQuery({
    queryKey: ["academic", "exam-stock", subjectId],
    enabled: subjectId !== undefined,
    queryFn: ({ signal }) => getAcademic<{
      total_questions?: number;
      statistic?: Statistic;
      topics?: { topic_id?: number; topic_name?: string; total_questions?: number }[];
    }>(`/lecturer/exams/question-bank/${subjectId}/summary`, undefined, signal),
  });
  const topicOptions = (stock.data?.topics ?? []).flatMap(topic =>
    validId(topic.topic_id) ? [{ value: String(topic.topic_id), label: topic.topic_name || `#${topic.topic_id}` }] : []);
  const available = classes.data?.filter(item => item.subject_id === subjectId) ?? [];
  const applicableSubjects = subjects.data?.filter(item => classes.data?.some(course => course.subject_id === item.subject_id));
  const disabled = mutation.isPending || subjects.isPending || classes.isPending;
  const percentageTotal = Object.values(percentages).reduce((sum, value) => sum + Number(value), 0);
  const distribution = Object.fromEntries(
    Object.entries(percentages).map(([key, value]) => [key, Number(value) / 100]),
  );
  const ratios = Object.values(distribution);
  const difficultyError = customDifficulty && (!ratios.every(isUnitRatio) || !hasUnitTotal(ratios))
    ? difficultyErrorMessage : undefined;
  const segments = levels.map(({ key }) => ({ key, width: Math.max(0, Number(percentages[key])) }));
  const segmentTotal = Math.max(100, segments.reduce((sum, segment) => sum + segment.width, 0));
  const topicWeights = validateTopicWeights(topics, topicOptions);
  const weightTotal = topics.reduce((sum, item) => sum + Number(item.weight), 0);
  const numberFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 4 });

  useEffect(() => {
    const target = validation ? "[data-exam-validation]" : "[data-exam-submit-error]";
    if (validation || mutation.error) {
      formRef.current?.querySelector(target)?.scrollIntoView({ block: "nearest" });
    }
  }, [validation, mutation.error]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (disabled || sending.current || subjects.error || classes.error) return;
    setValidation(undefined);
    if (!subjectId || !classIds.length ||
        !classIds.every(id => available.some(item => item.course_class_id === id))) {
      setValidation({ section: "info", message: "Chọn môn học và ít nhất một lớp học phần." });
      return;
    }
    if (count !== "" && (!Number.isSafeInteger(Number(count)) || Number(count) <= 0)) {
      setValidation({ section: "info", message: "Số câu hỏi cần là số nguyên dương." });
      return;
    }
    if (!stock.isSuccess || !stock.data) {
      setValidation({ section: "info", message: "Cần đọc được thống kê ngân hàng trước khi tạo đề." });
      return;
    }
    const total = stock.data.total_questions;
    if (typeof total === "number" && (total === 0 || (count !== "" && Number(count) > total))) {
      setValidation({ section: "info", message: `Ngân hàng chỉ có ${total} câu khả dụng cho môn này.` });
      return;
    }
    if (difficultyError) {
      setValidation({ section: "difficulty", message: difficultyError });
      return;
    }
    if (topicWeights.error) {
      setValidation({ section: "topics", message: topicWeights.error });
      return;
    }

    sending.current = true;
    mutation.mutate({
      subject_id: subjectId,
      class_ids: classIds,
      ...(title.trim() ? { title: title.trim() } : {}),
      ...(count !== "" ? { question_count: Number(count) } : {}),
      ...(customDifficulty ? { difficulty_distribution: distribution } : {}),
      ...(topics.length ? { topic_weights: topicWeights.weights } : {}),
      shuffle_options: shuffle,
      include_answer_key: answerKey,
    });
  }

  function updateTopic(index: number, change: Partial<TopicWeight>) {
    setTopics(items => items.map((item, position) => position === index ? { ...item, ...change } : item));
  }

  const form = (
    <form className={onClose ? "exam-dialog-form" : "exam-panel exam-create-inline"}
      ref={formRef} aria-label="Tạo đề thi" onSubmit={submit}>
      <div className="exam-dialog-scroll">
        {subjects.error && <QueryError error={subjects.error} retry={() => void subjects.refetch()} />}
        {classes.error && <QueryError error={classes.error} retry={() => void classes.refetch()} />}
        <fieldset className="exam-form-fields" disabled={disabled}>
          <section className="exam-form-section" aria-labelledby="exam-info-heading">
            <h2 id="exam-info-heading">Thông tin đề thi</h2>
            <SubjectSelect required selectVariant="compact" subjects={applicableSubjects} value={subject} disabled={disabled}
              onChange={value => {
                setSubject(value);
                setClassIds([]);
                setTopics([]);
                setValidation(undefined);
              }} />
            {subjectId && stock.isPending && <Loading label="Đang tải thống kê ngân hàng…" />}
            {stock.isError && <QueryError error={stock.error} retry={() => void stock.refetch()} />}
            {stock.data?.total_questions != null && (
              <p className="exam-meta">Ngân hàng có <strong>{stock.data.total_questions}</strong> câu đã duyệt khả dụng</p>
            )}
            <div className="exam-class-field">
              <h3>Lớp học phần áp dụng</h3>
              {!subject ? <p className="exam-meta">Chọn môn học để xem lớp.</p>
                : !available.length ? <p className="exam-meta">Chưa có lớp học phần phù hợp.</p>
                : <div className="exam-class-chips">
                  {available.map(course => {
                    const id = course.course_class_id;
                    return (
                      <ExamCheckbox key={id ?? course.class_code} chip
                        label={course.class_code ? `Lớp ${course.class_code}` : course.subject_name || "Lớp học phần"}
                        disabled={disabled || !validId(id)} checked={validId(id) && classIds.includes(id)}
                        onChange={checked => {
                          if (validId(id)) setClassIds(items => checked ? [...items, id] : items.filter(item => item !== id));
                        }} />
                    );
                  })}
                </div>}
            </div>
            <div className="exam-name-row">
              <label className="exam-field">Tiêu đề đề thi (tùy chọn)
                <Input value={title} onChange={event => setTitle(event.target.value)} placeholder="Để trống để máy chủ tự đặt tên" />
              </label>
              <label className="exam-field">Số câu hỏi (tùy chọn)
                <Input type="number" min={1} step={1} value={count} onChange={event => setCount(event.target.value)} />
              </label>
            </div>
            {validation?.section === "info" && <div data-exam-validation><ErrorNotice message={validation.message} /></div>}
          </section>
          <section className="exam-form-section" aria-labelledby="exam-difficulty-heading">
            <div className="exam-section-heading">
              <h2 id="exam-difficulty-heading">Phân bố độ khó</h2>
              <ExamCheckbox label="Tùy chỉnh" disabled={disabled}
                checked={customDifficulty} onChange={value => {
                  setCustomDifficulty(value);
                  if (validation?.section === "difficulty") setValidation(undefined);
                }} />
            </div>
            {customDifficulty && <>
              <div className="exam-percentages">
                {levels.map(({ key, label, statistic }) => (
                  <label className="exam-field" key={key} data-level={key}>
                    {label}
                    <span className="exam-percent-input">
                      <Input type="number" min={0} max={100} step="any" value={percentages[key]}
                        aria-label={`${label} (%)`} aria-describedby="exam-difficulty-total"
                        aria-invalid={!isUnitRatio(Number(percentages[key]) / 100) || undefined}
                        onChange={event => setPercentages(current => ({ ...current, [key]: event.target.value }))} />
                      <span aria-hidden="true">%</span>
                    </span>
                    {stock.data?.statistic?.[statistic] != null && (
                      <span className="exam-meta">{stock.data.statistic[statistic]} câu khả dụng</span>
                    )}
                  </label>
                ))}
              </div>
              <div className="exam-segments" aria-hidden="true">
                {segments.map(({ key, width }) => width > 0 && (
                  <span key={key} data-level={key} style={{ inlineSize: `${width / segmentTotal * 100}%` }} />
                ))}
              </div>
              <p id="exam-difficulty-total" className="exam-meta exam-total" data-valid={!difficultyError}
                data-exam-validation={validation?.section === "difficulty" && !!difficultyError || undefined}
                role={validation?.section === "difficulty" && difficultyError ? "alert" : undefined}>
                <span>Tổng tỷ lệ: <strong>{numberFormat.format(percentageTotal)}%</strong></span>
                <span>{difficultyError || "Hợp lệ"}</span>
              </p>
            </>}
          </section>
          <section className="exam-form-section" aria-labelledby="exam-topics-heading">
            <h2 id="exam-topics-heading">Phân bố chủ đề <span className="exam-meta">(tùy chọn)</span></h2>
            <p className="exam-meta">Tổng trọng số phải bằng 1 nếu chọn chủ đề.</p>
            {!!stock.data?.topics?.length && <details key={subjectId} className="exam-stock-topics">
              <summary>Số câu khả dụng theo chủ đề</summary>
              <ul>
                {stock.data.topics.map((topic, index) => (
                  <li key={topic.topic_id ?? index}>
                    <span>{topic.topic_name || "Chưa phân loại"}</span>
                    {topic.total_questions != null && <span>{topic.total_questions} câu</span>}
                  </li>
                ))}
              </ul>
            </details>}
            {topics.map((item, index) => (
              <div className="exam-topic-row" key={index}>
                <div className="exam-field">
                  <label htmlFor={`exam-topic-${index}`}>Chủ đề {index + 1}</label>
                  <SelectMenu id={`exam-topic-${index}`} ariaLabel={`Chủ đề ${index + 1}`} variant="compact" value={item.topic}
                    disabled={disabled} onChange={value => updateTopic(index, { topic: value })}
                    options={[{ value: "", label: "Chọn chủ đề" }, ...topicOptions, { value: "untagged", label: "Chưa phân loại" }]} />
                </div>
                <label className="exam-field">Trọng số
                  <Input type="number" min={0} step="any" value={item.weight} aria-describedby="exam-topic-total"
                    onChange={event => updateTopic(index, { weight: event.target.value })} />
                </label>
                <Button type="button" variant="ghost" aria-label={`Gỡ chủ đề ${index + 1}`}
                  onClick={() => removal.request({
                    title: `Gỡ dòng chủ đề ${index + 1}?`,
                    description: "Chủ đề và trọng số ở dòng này sẽ bị gỡ khỏi cấu hình đề đang soạn.",
                    confirmLabel: "Gỡ chủ đề",
                    onConfirm: () => setTopics(items => items.filter((_, position) => position !== index)),
                  })}>
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </div>
            ))}
            <div className="exam-form-line">
              <Button type="button" disabled={disabled || !stock.isSuccess}
                onClick={() => setTopics(items => [...items, { topic: "", weight: "" }])}>
                <Plus size={16} aria-hidden="true" /> Thêm chủ đề
              </Button>
              {!!topics.length && <p id="exam-topic-total" className="exam-meta exam-total" data-valid={!topicWeights.error}
                data-exam-validation={validation?.section === "topics" && !!topicWeights.error || undefined}
                role={validation?.section === "topics" && topicWeights.error ? "alert" : undefined}>
                <span>Tổng trọng số: <strong>{numberFormat.format(weightTotal)}</strong> / 1</span>
                <span>{topicWeights.error || "Hợp lệ"}</span>
              </p>}
            </div>
          </section>
          <section className="exam-form-section" aria-labelledby="exam-options-heading">
            <h2 id="exam-options-heading">Tùy chọn</h2>
            <div className="exam-option-row">
              <ExamCheckbox label="Đảo thứ tự phương án" checked={shuffle} disabled={disabled} onChange={setShuffle} />
              <ExamCheckbox label="Kèm bảng đáp án khi tạo đề" checked={answerKey} disabled={disabled} onChange={setAnswerKey} />
            </div>
          </section>
        </fieldset>
        {mutation.isError && <div data-exam-submit-error><ErrorNotice message={errorMessage(mutation.error)} /></div>}
      </div>
      <div className="exam-form-footer">
        <Button type="button" disabled={mutation.isPending} onClick={discard.close}>Hủy</Button>
        <Button type="submit" variant="primary" disabled={disabled || !!subjects.error || !!classes.error || (!!subjectId && !stock.isSuccess)}>
          {mutation.isPending ? "Đang tạo đề…" : "Tạo đề thi"}
        </Button>
      </div>
      {removal.dialog}
      {discard.dialog}
    </form>
  );

  return onClose
    ? <TeachingDialog title="Tạo đề thi" className="exam-ui exam-dialog exam-create-dialog"
        pending={mutation.isPending} onClose={discard.close}>{form}</TeachingDialog>
    : <AcademicPage title="Tạo đề thi" className="exam-ui exam-page"
        onBack={() => { if (!mutation.isPending) discard.close(); }}>
        <div className="exam-body">{form}</div>
      </AcademicPage>;
}
