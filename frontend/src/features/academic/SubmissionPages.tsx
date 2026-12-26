import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { Modal } from "../../components/Modal";
import {
  EmptyState,
  LoadMore,
  QueryError,
} from "../../components/SocialFeedback";
import { OverflowActions } from "../../components/ui/OverflowActions";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { api, type ApiEnvelope, errorMessage, unwrap } from "../../lib/api";
import { formatTime, routeId, validId } from "../../lib/cursor";
import { useBackTarget } from "../../lib/useBackTarget";
import type {
  MySubmissionDetailResponse,
  SubmissionSessionSummaryDto,
  ProposeSessionRequest,
  UpdateSubmissionSessionRequest,
} from "./types";
import {
  useSubmissions,
  useSubjects,
  useSubmission,
  useEnrolledCourseClasses,
  proposeSession,
  updateSubmission,
  deleteSubmission,
  refreshAcademic,
} from "./api";
import { AcademicPage, QuestionContent, QuestionRejectionReason, StatusBadge, SubjectSelect } from "./components";
import { QuestionSetRow } from "./QuestionSetRow";
import { DiscussionToggle } from "../posts/DiscussionToggle";
import {
  emptyQuestion,
  imageLines,
  QuestionEditor,
  toDraft,
  validateQuestion,
  type QuestionDraft,
} from "./QuestionEditor";

function submissionContext(session: SubmissionSessionSummaryDto) {
  return [
    session.class_code ? `Lớp ${session.class_code}` : undefined,
    session.semester_name ? `Học kỳ ${session.semester_name}` : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function SubmissionsPage() {
  const [params, setParams] = useSearchParams();
  const subject = params.get("subject") || "";
  const status = params.get("status") || "";
  const q = (params.get("q") || "").trim().slice(0, 200);
  const subjects = useSubjects();
  const query = useSubmissions(
    routeId(subject),
    ["PENDING", "REVIEWING", "RESOLVED"].includes(status) ? status : undefined,
    true,
    q || undefined,
  );
  const items = query.data?.pages.flatMap((page) => page.contents || []) || [];
  return (
    <AcademicPage tabsOnly>
      <div className="x-academic-toolbar">
        <SubjectSelect
          compact
          subjects={subjects.data}
          value={subject}
          onChange={(value) =>
            setParams({
              ...(value ? { subject: value } : {}),
              ...(status ? { status } : {}),
              ...(q ? { q } : {}),
            })
          }
        />
        <div className="x-academic-filter">
          <SelectMenu
            variant="pill"
            ariaLabel="Trạng thái"
            value={status}
            onChange={(value) =>
              setParams({
                ...(subject ? { subject } : {}),
                ...(value ? { status: value } : {}),
                ...(q ? { q } : {}),
              })
            }
            options={[
              { value: "", label: "Tất cả trạng thái" },
              { value: "PENDING", label: "Chờ duyệt" },
              { value: "REVIEWING", label: "Đang duyệt" },
              { value: "RESOLVED", label: "Đã xử lý" },
            ]}
          />
        </div>
        <Link className="button button-primary" to="/submissions/new">
          <Plus size={17} aria-hidden="true" />
          Tạo bộ câu hỏi
        </Link>
      </div>
      <form key={q} className="academic-filters" onSubmit={(event) => {
        event.preventDefault();
        const value = String(new FormData(event.currentTarget).get("q") || "").trim();
        const next = new URLSearchParams(params);
        if (value) next.set("q", value);
        else next.delete("q");
        setParams(next);
      }}>
        <label className="field">Tìm phiên của mình
          <input type="search" name="q" maxLength={200} defaultValue={q} />
        </label>
        <button type="submit" className="button button-secondary">Tìm phiên</button>
      </form>
      {subjects.error && (
        <QueryError
          error={subjects.error}
          retry={() => void subjects.refetch()}
        />
      )}
      {query.isPending ? (
        <Loading label="Đang tải bộ câu hỏi…" />
      ) : (
        <>
          {!items.length && !query.isError && (
            <EmptyState title="Chưa có bộ câu hỏi phù hợp" />
          )}
          <div className="x-post-list">
            {items.map((session, index) => (
              <QuestionSetRow
                key={session.session_id || index}
                title={session.title || session.session_code || "Bộ câu hỏi"}
                description={session.content}
                subject={session.subject_name}
                questionCount={session.question_counts}
                metadata={[submissionContext(session), <StatusBadge value={session.status} inline />, formatTime(session.created_at)]}
                action={validId(session.session_id) ? {
                  to: `/submissions/${session.session_id}`,
                  backTo: params.size ? `/submissions?${params}` : "/submissions",
                  label: "Xem bộ câu hỏi",
                } : undefined}
              />
            ))}
          </div>
          {query.isError && (
            <QueryError
              error={query.error}
              retry={() => void query.refetch()}
            />
          )}
          <LoadMore
            hasNext={!!query.hasNextPage}
            pending={query.isFetchingNextPage}
            load={() => void query.fetchNextPage()}
          />
        </>
      )}
      <p className="academic-help">
        Chỉ bộ câu hỏi đang chờ duyệt mới được chỉnh sửa hoặc xóa.
      </p>
    </AcademicPage>
  );
}
export function SubmissionDetailPage() {
  const { sessionId } = useParams();
  const id = routeId(sessionId);
  const backTo = useBackTarget("/submissions");
  const query = useSubmission(id);
  const context = query.data ? submissionContext(query.data) : "";
  const [confirm, setConfirm] = useState(false);
  const client = useQueryClient();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: () => deleteSubmission(id!),
    onSuccess: async () => {
      setConfirm(false);
      navigate(backTo, { replace: true });
      await refreshAcademic(client);
    },
  });
  if (!id)
    return (
      <AcademicPage backTo={backTo}>
        <ErrorNotice message="Mã bộ câu hỏi không hợp lệ." />
      </AcademicPage>
    );
  return (
    <AcademicPage title="Chi tiết bộ câu hỏi" backTo={backTo}>
      {query.isPending ? (
        <Loading />
      ) : query.error || !query.data ? (
        <QueryError error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          <div className="academic-heading">
            <div>
              <p className="eyebrow text-brand">{query.data.subject_name}</p>
              <h2>{query.data.title || "Bộ câu hỏi"}</h2>
              <p className="muted">{query.data.session_code}</p>
            </div>
            <div className="x-submission-actions">
              <Link className="button button-primary" to={`/practice/${id}`}>
                Mở luyện tập
              </Link>
              {query.data.status === "PENDING" && (
                <OverflowActions label="Tùy chọn bộ câu hỏi">
                  {(close) => (
                    <>
                      <Link to={`/submissions/${id}/edit`} onClick={close}>
                        <Pencil size={16} aria-hidden="true" />
                        Chỉnh sửa bộ câu hỏi
                      </Link>
                      <button
                        type="button"
                        className="x-overflow-danger"
                        onClick={() => {
                          close();
                          mutation.reset();
                          setConfirm(true);
                        }}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                        Xóa bộ câu hỏi
                      </button>
                    </>
                  )}
                </OverflowActions>
              )}
            </div>
          </div>
          <div className="surface submission-summary">
            <p>{query.data.content}</p>
            <p className="muted text-sm">
              {context && <>{context} · </>}
              <StatusBadge value={query.data.status} inline />
            </p>
            <p className="muted text-sm">
              {query.data.reviewed_by_lecturer
                ? `Giảng viên duyệt: ${query.data.reviewed_by_lecturer}`
                : "Chưa có thông tin người duyệt"}{" "}
              · {formatTime(query.data.created_at)}
            </p>
            {query.data.status !== "PENDING" && (
              <p className="academic-help">
                Bộ câu hỏi không ở trạng thái chờ duyệt hoặc chưa có thông tin
                trạng thái. Chỉnh sửa và xóa hiện không khả dụng.
              </p>
            )}
          </div>
          <div className="question-stack">
            {query.data.questions?.map((question, index) => (
              <article
                className="surface question-detail"
                key={question.question_id || index}
              >
                <div className="section-title">
                  <h2>Câu {index + 1}</h2>
                  <span className="muted text-sm">
                    {question.source === "LLM"
                      ? "Do AI/LLM tạo"
                      : question.source === "HOMO_SAPIENS"
                        ? "Tự biên soạn"
                        : "Chưa có nguồn"}
                    {question.confidence_score !== undefined
                      ? ` · Tự tin ${question.confidence_score}/4`
                      : ""}
                  </span>
                </div>
                <QuestionRejectionReason code={question.rejection_code} reason={question.rejection_reason} />
                <QuestionContent
                  content={question.content}
                  images={question.image_urls}
                  options={question.options}
                  reveal
                />
                {question.explanation && (
                  <div className="answer-feedback">
                    <strong>Lời giải do tác giả cung cấp</strong>
                    <p>{question.explanation}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        </>
      )}
      {query.data && <DiscussionToggle id={id} type="SESSION"/>}
      {confirm && (
        <ConfirmDialog
          title="Xóa bộ câu hỏi?"
          description="Toàn bộ phiên đề xuất, câu hỏi và ảnh liên quan sẽ bị xóa. Chỉ bộ đang chờ duyệt mới được phép xóa."
          confirmLabel="Xóa bộ câu hỏi"
          pending={mutation.isPending}
          error={mutation.isError ? errorMessage(mutation.error) : undefined}
          onClose={() => setConfirm(false)}
          onConfirm={() => mutation.mutate()}
        />
      )}
    </AcademicPage>
  );
}
export function SubmissionEditorPage() {
  const { sessionId } = useParams();
  const id = routeId(sessionId);
  const query = useSubmission(id);
  const title = sessionId ? "Chỉnh sửa bộ câu hỏi" : "Tạo bộ câu hỏi";
  const backTo = id ? `/submissions/${id}` : "/submissions";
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
  return (
    <AcademicPage title={title} backTo={backTo}>
      <SubmissionForm key={id || "new"} initial={query.data} id={id} />
    </AcademicPage>
  );
}
function SubmissionForm({
  initial,
  id,
}: {
  initial?: MySubmissionDetailResponse;
  id?: number;
}) {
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
      semester_name: initial.semester_name,
    });
  }
  const [initialQuestions] = useState(() => initial?.questions?.map(toDraft) ?? []);
  const [questions, setQuestions] = useState<QuestionDraft[]>(
    () => id ? initialQuestions : [emptyQuestion()],
  );
  const sendQuestions = !id || JSON.stringify(questions) !== JSON.stringify(initialQuestions);
  const minimumQuestions = 3;
  const [validation, setValidation] = useState("");
  const [uploads, setUploads] = useState(0);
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
  function validateSubmission(): boolean {
    if (
      save.isPending ||
      uploads > 0 ||
      (needsClass && (classes.isPending || classes.isError))
    )
      return false;
    setValidation("");
    if (!title.trim()) {
      setValidation("Nhập tiêu đề bộ câu hỏi.");
      const titleInput = document.getElementById("session-title");
      titleInput?.scrollIntoView({ behavior: "smooth", block: "center" });
      titleInput?.focus();
      return false;
    }
    if (
      needsClass &&
      (!validId(Number(courseClass)) || !canPropose(selectedClass))
    ) {
      setValidation(
        "Chọn lớp học phần được phép đề xuất trong học kỳ hiện tại.",
      );
      return false;
    }
    if (sendQuestions) {
      for (const [index, question] of questions.entries()) {
        const message = validateQuestion(question);
        if (message) {
          setValidation(`Câu ${index + 1}: ${message}`);
          return false;
        }
      }
      if (questions.length < minimumQuestions) {
        setValidation(`Bộ câu hỏi cần ít nhất ${minimumQuestions} câu khi gửi hoặc cập nhật danh sách.`);
        return false;
      }
      if (!id) {
        const missingConfidence = questions.findIndex(question => question.confidence.trim() === "");
        if (missingConfidence >= 0) {
          setValidation(`Câu ${missingConfidence + 1}: Nhập mức tự tin từ 0 đến 4.`);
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
  return (
    <>
      {classes.error && (
        <QueryError
          error={classes.error}
          retry={() => void classes.refetch()}
          pending={classes.isFetching}
        />
      )}
      {classes.isSuccess && !eligibleClasses?.length && (
        <div className="notice" role="status">
          Không có lớp học phần được phép đề xuất trong học kỳ hiện tại.
          {id
            ? " Bạn vẫn có thể sửa nội dung và giữ nguyên lớp hiện tại."
            : " Chỉ có thể gửi đề xuất khi máy chủ xác nhận quyền của lớp."}
        </div>
      )}
      <form
        onSubmit={submit}
        className="academic-form"
        aria-label={id ? "Sửa bộ câu hỏi" : "Tạo bộ câu hỏi"}
      >
        <fieldset
          className="surface submission-form-header"
          disabled={save.isPending}
        >
          <div className="field">
            <label htmlFor="session-title">Tiêu đề bộ câu hỏi</label>
            <input
              id="session-title"
              value={title}
              required
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <label className="academic-select">
            <span>Lớp học phần</span>
            <SelectMenu
              ariaLabel="Lớp học phần"
              required={!id || !!initial?.course_class_id}
              value={courseClass}
              disabled={classes.isPending || classes.isError}
              onChange={setCourseClass}
              options={[
                {
                  value: "",
                  label: id && !initial?.course_class_id
                    ? "Giữ nguyên lớp hiện tại"
                    : "Chọn lớp học phần",
                },
                ...choices.filter((item) => validId(item.course_class_id)).map((item) => ({
                  value: String(item.course_class_id),
                  label: [
                    item.class_code || `Lớp ${item.course_class_id}`,
                    item.subject_code || item.subject_name || "Chưa có tên môn",
                    item.semester_name || "Chưa rõ học kỳ",
                    item.active_semester === false ? "Lớp lịch sử" : item.active_semester === true ? "Lớp hiện tại" : undefined,
                    !canPropose(item) ? "Không thể gửi đề xuất mới" : undefined,
                  ].filter(Boolean).join(" · "),
                  disabled:
                      !canPropose(item) &&
                      item.course_class_id !== initial?.course_class_id,
                })),
              ]}
            />
          </label>
          <div className="field">
            <label htmlFor="session-description">Mô tả bộ câu hỏi</label>
            <textarea
              id="session-description"
              value={description}
              rows={2}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="session-source">Nguồn tham khảo (tùy chọn)</label>
            <input
              type="url"
              id="session-source"
              value={source}
              placeholder={
                id ? "Chỉ nhập khi muốn thay đổi nguồn tham khảo" : "https://…"
              }
              onChange={(event) => setSource(event.target.value)}
            />
          </div>
          <div className="game-source-counts" aria-label="Số câu hỏi theo nguồn">
            <span className="game-source-pill">AI: {llmTotal}</span>
            <span className="game-source-pill">Tự soạn: {humanTotal}</span>
          </div>
        </fieldset>
        <p className="academic-help">Gửi hoặc cập nhật danh sách cần ít nhất {minimumQuestions} câu hỏi.</p>
        {questions.map((question, index) => (
          <div
            className="surface question-draft-card"
            key={question.question_id || `new-${index}`}
          >
            <QuestionEditor
              value={question}
              index={index}
              disabled={save.isPending || uploads > 0}
              onUploading={(pending) =>
                setUploads((count) => Math.max(0, count + (pending ? 1 : -1)))
              }
              onChange={(updated) =>
                setQuestions((items) =>
                  items.map((item, position) =>
                    position === index ? updated : item,
                  ),
                )
              }
            />
            <button
              type="button"
              className="text-button remove-question"
              disabled={
                save.isPending || uploads > 0 || validId(question.question_id)
              }
              title={
                validId(question.question_id)
                  ? "Câu đã gửi chưa hỗ trợ xóa riêng"
                  : "Gỡ câu khỏi bản soạn"
              }
              onClick={() =>
                setQuestions((items) =>
                  items.filter((_, position) => position !== index),
                )
              }
            >
              <Trash2 size={15} />
              {validId(question.question_id)
                ? "Câu đã gửi chưa hỗ trợ xóa riêng"
                : `Gỡ câu ${index + 1}`}
            </button>
          </div>
        ))}
        <button
          type="button"
          className="button button-secondary add-question"
          disabled={save.isPending || uploads > 0}
          onClick={() => setQuestions((items) => [...items, emptyQuestion()])}
        >
          <Plus size={17} />
          Thêm câu hỏi
        </button>
        {validation && <ErrorNotice message={validation} />}
        {save.isError && <ErrorNotice message={errorMessage(save.error)} />}
        <div className="form-actions">
          <Link
            to={id ? `/submissions/${id}` : "/submissions"}
            className="button button-secondary"
          >
            Trở về
          </Link>
          {!id && (
            <button
              type="button"
              className="button button-secondary"
              disabled={
                save.isPending ||
                uploads > 0 ||
                (needsClass &&
                  (classes.isPending ||
                    classes.isError ||
                    !eligibleClasses?.length))
              }
              onClick={openGame2}
            >
              Gửi và dự đoán
            </button>
          )}
          <button
            className="button button-primary"
            disabled={
              save.isPending ||
              uploads > 0 ||
              (needsClass &&
                (classes.isPending ||
                  classes.isError ||
                  !eligibleClasses?.length))
            }
          >
            {save.isPending
              ? "Đang gửi…"
              : id
                ? "Lưu bộ câu hỏi"
                : "Gửi đề xuất"}
          </button>
        </div>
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
                Bộ câu hỏi đã được gửi thành công (#{createdWithoutGame2}), nhưng chưa thể gửi dự đoán Game 2.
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
    </>
  );
}
