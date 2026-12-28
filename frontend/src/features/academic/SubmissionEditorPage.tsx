import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ChevronDown, Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { Modal } from "../../components/Modal";
import { useConfirmAction, useDiscardConfirmation } from "../../components/ConfirmDialog";
import { QueryError } from "../../components/SocialFeedback";
import { Button } from "../../components/teaching/ui/button";
import { Input } from "../../components/teaching/ui/input";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { api, type ApiEnvelope, errorMessage, unwrap } from "../../lib/api";
import { routeId, validId } from "../../lib/cursor";
import { useBackTarget } from "../../lib/useBackTarget";
import { useProfile } from "../profile/api";
import { proposeSession, refreshAcademic, updateSubmission, useEnrolledCourseClasses, useSubmission } from "./api";
import { AcademicPage } from "./components";
import { emptyQuestion, imageLines, questionIssue, toDraft, type QuestionDraft } from "./QuestionEditor";
import { SubmissionQuestionEditor } from "./SubmissionQuestionEditor";
import { SubmissionQuestionNavigator } from "./SubmissionQuestionNavigator";
import type { MySubmissionDetailResponse, ProposeSessionRequest, UpdateSubmissionSessionRequest } from "./types";
import "../../styles/submission-editor.css";

export function SubmissionEditorPage() {
  const { sessionId } = useParams();
  const id = routeId(sessionId);
  const query = useSubmission(id);
  const title = sessionId ? "Chỉnh sửa bộ câu hỏi" : "Tạo bộ câu hỏi";
  const origin = useBackTarget("/submissions", ["/question-bank", "/practice-catalog", "/videos"]);
  const backTo = id ? `/submissions/${id}` : origin;
  if (sessionId && !id)
    return (
      <AcademicPage title={title} backTo={backTo}>
        <ErrorNotice message="Mã bộ câu hỏi không hợp lệ." />
      </AcademicPage>
    );
  if (id && query.isPending)
    return (
      <AcademicPage title={title} backTo={backTo}>
        <Loading label="Đang kiểm tra bộ câu hỏi…" />
      </AcademicPage>
    );
  if (id && query.error)
    return (
      <AcademicPage title={title} backTo={backTo}>
        <QueryError
          error={query.error}
          retry={() => {
            void query.refetch();
          }}
        />
      </AcademicPage>
    );
  if (id && query.data?.status !== "PENDING")
    return (
      <AcademicPage title={title} backTo={backTo}>
        <ErrorNotice message="Chỉ bộ câu hỏi đang chờ duyệt của chính bạn mới được chỉnh sửa." />
      </AcademicPage>
    );
  return <SubmissionForm key={id || "new"} initial={query.data} id={id} heading={title} backTo={backTo} />;
}
const missingConfidenceIssue: NonNullable<ReturnType<typeof questionIssue>> = {
  field: "confidence", message: "Nhập mức tự tin từ 0 đến 4.",
};
type SubmissionDraftEntry = { key: number; question: QuestionDraft; badConfidenceInput?: boolean };

function SubmissionForm({
  initial,
  id,
  heading,
  backTo,
}: {
  initial?: MySubmissionDetailResponse;
  id?: number;
  heading: string;
  backTo: string;
}) {
  const student = useProfile().data?.role === "STUDENT";
  const classes = useEnrolledCourseClasses();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [title, setTitle] = useState(initial?.title || "");
  const [description, setDescription] = useState(initial?.content || "");
  // The detail DTO does not include source_url. Leave it unchanged on edit unless explicitly entered.
  const [source, setSource] = useState("");
  const [courseClass, setCourseClass] = useState(
    initial?.course_class_id ? String(initial.course_class_id) : "",
  );
  const classChanged = courseClass !== String(initial?.course_class_id || "");
  const needsClass = !id || classChanged;
  const selectedClass = classes.data?.find(
    (item) => item.course_class_id === Number(courseClass),
  );
  const canPropose = (item?: { can_propose?: boolean; active_semester?: boolean }) =>
    item?.can_propose === true && item.active_semester !== false;
  const eligibleClasses = classes.data?.filter(
    (item) => validId(item.course_class_id) && canPropose(item),
  );
  const choices = [...(classes.data || [])];
  if (
    initial?.course_class_id &&
    !choices.some((item) => item.course_class_id === initial.course_class_id)
  ) {
    choices.unshift({
      course_class_id: initial.course_class_id,
      class_code: initial.class_code,
      subject_name: initial.subject_name,
      subject_code: initial.subject_code,
      semester_name: initial.semester_name,
    });
  }
  const [initialQuestions] = useState(() => initial?.questions?.map(toDraft) ?? []);
  const [entries, setEntries] = useState<SubmissionDraftEntry[]>(() =>
    (id ? initialQuestions : [emptyQuestion()]).map((question, key) => ({ key, question })),
  );
  const nextKey = useRef(entries.length);
  const [activeKey, setActiveKey] = useState<number | undefined>(entries[0]?.key);
  const [showInfo, setShowInfo] = useState(true);
  const [showErrors, setShowErrors] = useState(false);
  const [uploads, setUploads] = useState(0);
  const info = useRef<HTMLElement>(null);
  const editor = useRef<HTMLElement>(null);
  const sourceInput = useRef<HTMLInputElement>(null);
  const navigator = useRef<HTMLElement>(null);
  const [formIssue, setFormIssue] = useState<"title" | "class" | "source" | "count">();
  const questions = entries.map(entry => entry.question);
  const removal = useConfirmAction();
  const discard = useDiscardConfirmation(
    title !== (initial?.title || "") || description !== (initial?.content || "") || !!source || classChanged ||
      entries.some(entry => entry.badConfidenceInput) ||
      JSON.stringify(questions) !== JSON.stringify(id ? initialQuestions : [emptyQuestion()]),
    () => navigate(backTo),
  );
  const activeIndex = entries.findIndex(entry => entry.key === activeKey);
  const active = entries[activeIndex];
  const sendQuestions = !id || entries.some(entry => entry.badConfidenceInput) ||
    JSON.stringify(questions) !== JSON.stringify(initialQuestions);
  const minimumQuestions = 3;
  const issues = entries.map(({ question, badConfidenceInput }) => {
    const issue = questionIssue(question);
    return badConfidenceInput && (!issue || issue.field === "images") ? missingConfidenceIssue : issue;
  });
  const currentIssues = questions.map((question, index) =>
    issues[index] ?? (!id && question.confidence.trim() === "" ? missingConfidenceIssue : undefined),
  );
  const complete = currentIssues.filter(issue => !issue).length;
  const [game2Open, setGame2Open] = useState(false);
  const [predLlm, setPredLlm] = useState("0");
  const [predHuman, setPredHuman] = useState("0");
  const [game2Error, setGame2Error] = useState("");
  const [createdWithoutGame2, setCreatedWithoutGame2] = useState<number>();
  const llmTotal = questions.filter((question) => question.source === "LLM").length;
  const humanTotal = questions.length - llmTotal;

  const save = useMutation({
    mutationFn: async (game2?: { llm: number; human: number }) => {
      const common = {
        title,
        content: description,
        ...(!id || source ? { source_url: source } : {}),
      };
      if (id) {
        const payload: UpdateSubmissionSessionRequest = {
          ...common,
          ...(classChanged ? { course_class_id: Number(courseClass) } : {}),
          ...(sendQuestions && { questions: questions.map((question) => ({
            ...(validId(question.question_id)
              ? { question_id: question.question_id }
              : {}),
            content: question.content,
            media_urls: imageLines(question.images),
            options: question.options,
            explanation: question.explanation,
            source: question.source,
            ...(question.confidence !== ""
              ? { confidence: Number(question.confidence) }
              : {}),
          })) }),
        };
        await updateSubmission(id, payload);
        return { savedId: id, game2Failed: undefined as string | undefined };
      }
      const payload: ProposeSessionRequest = {
        ...common,
        course_class_id: Number(courseClass),
        questions: questions.map((question) => ({
          content: question.content,
          media_urls: imageLines(question.images),
          options: question.options,
          explanation: question.explanation,
          llm_generated: question.source === "LLM",
          confidence: Number(question.confidence),
        })),
      };
      const savedId = (await proposeSession(payload))?.session_id;
      if (game2 && validId(savedId)) {
        try {
          unwrap(
            await api.post<ApiEnvelope<unknown>>(
              "/games/prediction/approved-questions",
              {
                session_id: savedId,
                predicted_llm_count: game2.llm,
                predicted_human_count: game2.human,
              },
            ),
          );
        } catch (err) {
          return {
            savedId,
            game2Failed: errorMessage(err),
          };
        }
      }
      return { savedId, game2Failed: undefined as string | undefined };
    },
    onSuccess: async ({ savedId, game2Failed }) => {
      await Promise.all([
        refreshAcademic(client),
        client.invalidateQueries({ queryKey: ["rewards", "/games/my-predictions"] }),
      ]);
      if (game2Failed) {
        setGame2Error(game2Failed);
        setCreatedWithoutGame2(savedId);
        return;
      }
      setGame2Open(false);
      navigate(validId(savedId) ? `/submissions/${savedId}` : "/submissions", {
        replace: true,
      });
    },
  });
  const busy = save.isPending || uploads > 0;
  const classesUnavailable = needsClass && (classes.isPending || classes.isError || !eligibleClasses?.length);
  const submitDisabled = busy || classesUnavailable;
  const classValid = !needsClass || (validId(Number(courseClass)) && canPropose(selectedClass));

  function goToQuestion(key: number, field?: string) {
    setActiveKey(key);
    requestAnimationFrame(() => {
      const target = field && editor.current?.querySelector<HTMLElement>(`[data-editor-field="${field}"]`);
      if (target) {
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: "center" });
      } else {
        editor.current?.focus({ preventScroll: true });
        editor.current?.scrollIntoView({ block: "start" });
      }
    });
  }

  function selectQuestion(key: number) {
    if (!busy && key !== activeKey) goToQuestion(key);
  }

  function appendQuestion() {
    if (busy) return;
    const key = nextKey.current++;
    setEntries(items => [...items, { key, question: emptyQuestion() }]);
    goToQuestion(key);
  }

  function removeQuestion() {
    if (busy || !active || validId(active.question.question_id)) return;
    const next = entries[activeIndex + 1] ?? entries[activeIndex - 1];
    setEntries(items => items.filter(item => item.key !== active.key));
    if (next) goToQuestion(next.key);
    else {
      setActiveKey(undefined);
      navigator.current?.querySelector<HTMLButtonElement>("[data-editor-add]")?.focus();
    }
  }

  function openInfoIssue(field: "title" | "class" | "source") {
    setFormIssue(field);
    setShowInfo(true);
    requestAnimationFrame(() => {
      const container = info.current;
      const target = container?.querySelector<HTMLElement>(`[data-info-field="${field}"] :is(input,button[role="combobox"])`);
      target?.focus({ preventScroll: true });
      (target || container)?.scrollIntoView({ block: "center" });
    });
    return false;
  }

  function validateSubmission(): boolean {
    if (submitDisabled) return false;
    setShowErrors(true);
    setFormIssue(undefined);
    if (!title.trim()) return openInfoIssue("title");
    if (!classValid) return openInfoIssue("class");
    if (sourceInput.current?.validity.typeMismatch) return openInfoIssue("source");
    if (sendQuestions) {
      const invalidIndex = issues.findIndex(Boolean);
      const issue = issues[invalidIndex];
      if (issue) {
        const field = issue.option === undefined ? issue.field
          : issue.optionControl ? `options-${issue.optionControl}-${issue.option}`
            : `${issue.field}-${issue.option}`;
        goToQuestion(entries[invalidIndex].key, field);
        return false;
      }
      if (questions.length < minimumQuestions) {
        setFormIssue("count");
        navigator.current?.querySelector<HTMLButtonElement>("[data-editor-add]")?.focus();
        return false;
      }
      if (!id) {
        const missing = questions.findIndex(question => question.confidence.trim() === "");
        if (missing >= 0) {
          goToQuestion(entries[missing].key, "confidence");
          return false;
        }
      }
    }
    return true;
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!validateSubmission()) return;
    save.mutate(undefined);
  }
  function openGame2() {
    if (!validateSubmission()) return;
    setGame2Error("");
    setCreatedWithoutGame2(undefined);
    setPredLlm(String(llmTotal));
    setPredHuman(String(humanTotal));
    setGame2Open(true);
  }
  function submitWithGame2(event: FormEvent) {
    event.preventDefault();
    if (save.isPending || validId(createdWithoutGame2)) return;
    const llm = Number(predLlm);
    const human = Number(predHuman);
    if (!Number.isInteger(llm) || llm < 0 || llm > llmTotal) {
      setGame2Error(`Số câu AI được duyệt phải là số nguyên từ 0 đến ${llmTotal}.`);
      return;
    }
    if (!Number.isInteger(human) || human < 0 || human > humanTotal) {
      setGame2Error(`Số câu tự biên soạn được duyệt phải là số nguyên từ 0 đến ${humanTotal}.`);
      return;
    }
    setGame2Error("");
    save.mutate({ llm, human });
  }
  const classLabel = choices.find(item => item.course_class_id === Number(courseClass));
  const progressLabel = submitDisabled
    ? save.isPending ? "Đang gửi bộ câu hỏi…" : uploads > 0 ? "Đang tải ảnh…"
      : classes.isPending ? "Đang tải lớp học phần…" : classes.isError ? "Chưa tải được lớp học phần."
        : "Chưa có lớp được phép đề xuất."
    : sendQuestions && questions.length < minimumQuestions ? `Cần ít nhất ${minimumQuestions} câu hỏi`
      : sendQuestions && complete < questions.length ? `${complete}/${questions.length} câu đủ thông tin`
        : !title.trim() || !classValid ? "Chưa đủ thông tin bộ câu hỏi" : id ? "Sẵn sàng lưu thay đổi" : "Sẵn sàng gửi đề xuất";

  const actions = (
    <div className="submission-editor-actions">
      {!id && <Button type="button" variant="secondary" disabled={submitDisabled} onClick={openGame2}>Gửi và dự đoán</Button>}
      <Button type="submit" form="submission-editor-form" variant="primary" disabled={submitDisabled}>
        {save.isPending ? "Đang gửi…" : id ? "Lưu bộ câu hỏi" : "Gửi đề xuất"}
      </Button>
    </div>
  );

  const panel = (
    <SubmissionQuestionNavigator navigatorRef={navigator} entries={entries} issues={currentIssues} activeKey={activeKey}
      complete={complete} llmTotal={llmTotal} humanTotal={humanTotal} disabled={busy}
      minimumError={formIssue === "count" && questions.length < minimumQuestions
        ? `Bộ câu hỏi cần ít nhất ${minimumQuestions} câu khi gửi hoặc cập nhật danh sách.` : undefined}
      onSelect={selectQuestion} onAdd={appendQuestion} />
  );

  return (
    <AcademicPage title={heading} subtitle={progressLabel} onBack={() => { if (!busy) discard.close(); }}
      className="learning-submission-editor" rightAction={actions} learningPanel={panel}>
      {!student && panel}
      {classes.error && <QueryError error={classes.error} retry={() => void classes.refetch()} pending={classes.isFetching} />}
      {classes.isSuccess && !eligibleClasses?.length && (
        <div className="notice" role="status">
          Không có lớp học phần được phép đề xuất trong học kỳ hiện tại.
          {id ? " Bạn vẫn có thể sửa nội dung và giữ nguyên lớp hiện tại." : " Bạn chỉ có thể gửi đề xuất cho lớp mình có quyền tham gia."}
        </div>
      )}
      <form id="submission-editor-form" className="submission-editor-form" noValidate
        onSubmit={submit} aria-label={id ? "Sửa bộ câu hỏi" : "Tạo bộ câu hỏi"}>
        {save.isError && <ErrorNotice message={errorMessage(save.error)} />}
        <section className="submission-editor-card submission-editor-info" ref={info}>
          <h2><button type="button" className="submission-editor-disclosure" aria-expanded={showInfo}
            aria-controls="submission-editor-info-fields" onClick={() => setShowInfo(open => !open)}>
            Thông tin bộ câu hỏi <ChevronDown size={18} aria-hidden="true" />
          </button></h2>
          {!showInfo && <p className="submission-editor-info-summary">
            <strong>{title.trim() || "Chưa có tiêu đề"}</strong>
            <span>{[classLabel?.subject_name, classLabel?.class_code && `Lớp ${classLabel.class_code}`].filter(Boolean).join(" · ") || "Chưa chọn lớp"}</span>
          </p>}
          <fieldset id="submission-editor-info-fields" className="submission-editor-grid" hidden={!showInfo} disabled={busy}>
            <legend className="sr-only">Thông tin bộ câu hỏi</legend>
            <div className="field" data-info-field="title">
              <label htmlFor="session-title">Tiêu đề bộ câu hỏi <span aria-hidden="true">*</span></label>
              <Input id="session-title" value={title} required
                aria-invalid={formIssue === "title" && !title.trim() || undefined}
                aria-describedby={formIssue === "title" && !title.trim() ? "submission-title-error" : undefined}
                onChange={event => setTitle(event.target.value)} />
              {formIssue === "title" && !title.trim() && <p className="submission-editor-error" id="submission-title-error" role="alert">Nhập tiêu đề bộ câu hỏi.</p>}
            </div>
            <div className="field" data-info-field="class">
              <span>Lớp học phần {(!id || initial?.course_class_id) ? <span aria-hidden="true">*</span> : null}</span>
              <SelectMenu ariaLabel="Lớp học phần" variant="compact" required={!id || !!initial?.course_class_id}
                value={courseClass} disabled={busy || classes.isPending || classes.isError} onChange={setCourseClass}
                options={[
                  { value: "", label: id && !initial?.course_class_id ? "Giữ nguyên lớp hiện tại" : "Chọn lớp học phần" },
                  ...choices.filter(item => validId(item.course_class_id)).map(item => ({
                    value: String(item.course_class_id),
                    label: [
                      item.subject_name || "Chưa có tên môn",
                      item.subject_code,
                      `Lớp ${item.class_code || item.course_class_id}`,
                      item.semester_name || "Chưa rõ học kỳ",
                      item.active_semester === false ? "Lớp lịch sử" : item.active_semester === true ? "Lớp hiện tại" : undefined,
                      !canPropose(item) ? "Không thể gửi đề xuất mới" : undefined,
                    ].filter(Boolean).join(" · "),
                    disabled: !canPropose(item) && item.course_class_id !== initial?.course_class_id,
                  })),
                ]} />
              {formIssue === "class" && !classValid && <p role="alert" className="submission-editor-error">Chọn lớp học phần được phép đề xuất trong học kỳ hiện tại.</p>}
            </div>
            <div className="field">
              <label htmlFor="session-description">Mô tả <small>Tùy chọn</small></label>
              <textarea id="session-description" value={description} rows={2} placeholder="Phạm vi hoặc nội dung ôn tập"
                onChange={event => setDescription(event.target.value)} />
            </div>
            <div className="field" data-info-field="source">
              <label htmlFor="session-source">Nguồn tham khảo <small>Tùy chọn</small></label>
              <Input ref={sourceInput} type="url" id="session-source" value={source}
                placeholder={id ? "Chỉ nhập khi muốn thay đổi nguồn tham khảo" : "https://…"}
                aria-invalid={formIssue === "source" || undefined}
                aria-describedby={formIssue === "source" ? "submission-source-error" : undefined}
                onChange={event => {
                  setSource(event.target.value);
                  if (formIssue === "source") setFormIssue(undefined);
                }} />
              {formIssue === "source" && <p className="submission-editor-error" id="submission-source-error" role="alert">Nhập liên kết nguồn tham khảo hợp lệ.</p>}
            </div>
          </fieldset>
        </section>
        {active ? (
          <section className="submission-editor-card submission-editor-question" ref={editor} tabIndex={-1} aria-labelledby="submission-active-question">
            <header>
              <div>
                <h2 id="submission-active-question">Câu hỏi {activeIndex + 1}</h2>
                <p className="submission-editor-question-status" data-complete={!currentIssues[activeIndex] || undefined}>
                  {!currentIssues[activeIndex] ? "Đủ thông tin" : active.question.content.trim() ? "Thiếu thông tin" : "Chưa nhập nội dung"}
                </p>
              </div>
              <Button type="button" variant="ghost" className="submission-editor-destructive" disabled={busy || validId(active.question.question_id)}
                title={validId(active.question.question_id) ? "Câu đã gửi chưa hỗ trợ xóa riêng" : "Gỡ câu khỏi bản soạn"}
                onClick={() => removal.request({
                  title: `Gỡ câu hỏi ${activeIndex + 1}?`,
                  description: "Nội dung, phương án và ảnh của câu hỏi này sẽ bị gỡ khỏi bản soạn.",
                  confirmLabel: "Gỡ câu hỏi",
                  onConfirm: removeQuestion,
                })}>
                <Trash2 size={16} aria-hidden="true" /> {validId(active.question.question_id) ? "Câu đã gửi" : "Gỡ câu hỏi"}
              </Button>
            </header>
            <SubmissionQuestionEditor key={active.key} value={active.question} disabled={busy}
              confidenceRequired={!id} invalidConfidenceInput={active.badConfidenceInput === true}
              issue={showErrors ? currentIssues[activeIndex] : undefined}
              onConfidenceChange={(confidence, badConfidenceInput) => setEntries(items => items.map(item =>
                item.key === active.key ? { ...item, badConfidenceInput, question: { ...item.question, confidence } } : item))}
              onUploading={pending => setUploads(count => Math.max(0, count + (pending ? 1 : -1)))}
              onChange={update => setEntries(items => items.map(item =>
                item.key === active.key ? { ...item, question: update(item.question) } : item))} />
            <footer className="submission-editor-navigation">
              <Button type="button" variant="ghost" disabled={busy || activeIndex === 0}
                onClick={() => selectQuestion(entries[activeIndex - 1].key)}>
                <ArrowLeft size={16} aria-hidden="true" /> Câu trước
              </Button>
              <Button type="button" variant="secondary" disabled={busy || activeIndex === entries.length - 1}
                onClick={() => selectQuestion(entries[activeIndex + 1].key)}>
                Câu tiếp <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </footer>
          </section>
        ) : <div className="submission-editor-card"><p>Chọn <strong>Thêm câu hỏi</strong> trong mục lục để bắt đầu biên soạn.</p></div>}
      </form>
      {game2Open && (
        <Modal
          title="Mini-game 2: Dự đoán kết quả duyệt"
          pending={save.isPending}
          onClose={() => {
            if (validId(createdWithoutGame2)) {
              navigate(`/submissions/${createdWithoutGame2}`, { replace: true });
            } else {
              setGame2Open(false);
            }
          }}
        >
          {validId(createdWithoutGame2) ? (
            <div className="game-panel-stack">
              <p className="notice notice-success" role="status">
                Bộ câu hỏi đã được gửi thành công (#{createdWithoutGame2}), nhưng chưa thể gửi dự đoán số câu được duyệt.
              </p>
              {game2Error && <ErrorNotice message={game2Error} />}
              <div className="form-actions">
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => navigate(`/submissions/${createdWithoutGame2}`, { replace: true })}
                >
                  Xem bộ câu hỏi
                </button>
              </div>
            </div>
          ) : (
            <form className="rewards-form" onSubmit={submitWithGame2}>
              <p className="x-post-meta">
                Dự đoán chính xác cả hai số để nhận thêm <strong>0,5 điểm công khai</strong> khi giảng viên chốt phiên.
              </p>
              <label>
                Số câu do AI (LLM) được duyệt (tối đa: {llmTotal})
                <input
                  type="number"
                  min={0}
                  max={llmTotal}
                  required
                  disabled={save.isPending}
                  value={predLlm}
                  onChange={(event) => setPredLlm(event.target.value)}
                />
              </label>
              <label>
                Số câu tự biên soạn được duyệt (tối đa: {humanTotal})
                <input
                  type="number"
                  min={0}
                  max={humanTotal}
                  required
                  disabled={save.isPending}
                  value={predHuman}
                  onChange={(event) => setPredHuman(event.target.value)}
                />
              </label>
              {game2Error && <ErrorNotice message={game2Error} />}
              {save.isError && <ErrorNotice message={errorMessage(save.error)} />}
              <div className="form-actions">
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={save.isPending}
                  onClick={() => setGame2Open(false)}
                >
                  Bỏ qua dự đoán
                </button>
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={save.isPending}
                >
                  {save.isPending ? "Đang gửi…" : "Xác nhận gửi & dự đoán"}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
      {removal.dialog}
      {discard.dialog}
    </AcademicPage>
  );
}
