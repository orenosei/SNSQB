import type { AiApplyRequest, AiApplyResponse, AiRefineRequest, AiRefineResponse, BankConflictRequest, DuplicateMatchResponse } from "../../lib/contracts/v2";
import { useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Database, FilePenLine, Flag, GitCompareArrows, Lightbulb, Sparkles } from "lucide-react";
import { TeachingDialog } from "@/components/teaching/ui/dialog";
import { Badge } from "@/components/teaching/ui/badge";
import { Modal } from "../../components/Modal";
import { ConfirmDialog, useDiscardConfirmation } from "../../components/ConfirmDialog";
import { OverflowActions } from "../../components/ui/OverflowActions";
import { useToast } from "../../components/ui/Toast";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { QueryError } from "../../components/SocialFeedback";
import { api, ApiError, type ApiEnvelope, errorMessage, unwrap } from "../../lib/api";
import { validId } from "../../lib/cursor";
import { errorReportsKey, getDuplicateMatches, refreshQuestionViews, resolveBankConflict } from "./api";
import type { DuplicateWarning } from "./types";
import { QuestionContent } from "./components";
import { ReviewQuestionPreview, type ReviewQuestion } from "./ReviewQuestionPreview";

export const duplicateKindLabels: Record<string, string> = {
  EXACT: "Trùng hoàn toàn",
  ANSWER_CONFLICT: "Mâu thuẫn đáp án",
  SIMILAR: "Tương tự",
};

export const duplicateScopeLabels: Record<string, string> = {
  SAME_SESSION: "Cùng phiên",
  QUESTION_BANK: "Ngân hàng câu hỏi",
};

export function QuestionReport({ questionId, initialDescription }: { questionId: number; initialDescription?: string }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState("");
  const discardReport = useDiscardConfirmation(description !== (initialDescription ?? ""), () => setOpen(false));
  const client = useQueryClient();
  const report = useMutation({
    mutationFn: async () =>
      unwrap(
        await api.put<ApiEnvelope<unknown>>(`/questions/${questionId}/report`, {
          description: description.trim(),
        }),
      ),
    onSuccess: () => {
      setOpen(false);
      toast.success("Đã lưu báo lỗi.");
      return Promise.all([
        client.invalidateQueries({ queryKey: ["academic", "practice"] }),
        client.invalidateQueries({ queryKey: errorReportsKey }),
      ]);
    },
  });
  return (
    <>
      <OverflowActions label="Tùy chọn câu hỏi">
        {(close) => (
          <button
            type="button"
            onClick={() => {
              close();
              setDescription(initialDescription ?? "");
              report.reset();
              setOpen(true);
            }}
          >
            <Flag size={16} aria-hidden="true" />
            Báo lỗi câu hỏi
          </button>
        )}
      </OverflowActions>
      {open && (
        <Modal
          title="Báo lỗi câu hỏi"
          pending={report.isPending}
          onClose={discardReport.close}
        >
          <form
            className="rewards-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (description.trim() && !report.isPending) report.mutate();
            }}
          >
            <label>
              Mô tả lỗi{" "}
              <textarea
                rows={4}
                maxLength={500}
                required
                disabled={report.isPending}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </label>
            <button
              className="button button-primary"
              disabled={!description.trim() || report.isPending}
            >
              Gửi báo lỗi
            </button>
            {report.isError && (
              <ErrorNotice message={errorMessage(report.error)} />
            )}
          </form>
          {discardReport.dialog}
        </Modal>
      )}
    </>
  );
}

function availableBankAction(match?: DuplicateMatchResponse) {
  if (!match || match.withdrawn || (match.review_requested && match.bank_action === "REQUEST_REVIEW"))
    return undefined;
  return match.bank_action;
}

const percent = new Intl.NumberFormat("vi-VN", { style: "percent" });

function warningScore(warning: DuplicateWarning) {
  const score = warning.similarity_score;
  if (score == null || !Number.isFinite(score) || score < 0 || score > 1 ||
    warning.tier === "RULE_BASED" || warning.tier === "P_HASH") return undefined;
  return score;
}

function ComparisonQuestion({ question, original = false }: { question: ReviewQuestion; original?: boolean }) {
  const answerKey = question.correct_answer?.trim();
  const options = answerKey && !question.options?.some(option => option.is_correct === true)
    ? question.options?.map(option => option.key === answerKey ? { ...option, is_correct: true } : option)
    : question.options;
  return (
    <div className="moderation-preview comparison-preview">
      <QuestionContent content={question.content} images={question.image_urls} options={options} reveal markedAnswerLabel={original ? "Đề xuất" : "Đã lưu"} />
      {!options?.length && <p className="comparison-missing">Chưa có phương án trả lời.</p>}
      {question.explanation?.trim() ? (
        <div className="moderation-explanation comparison-explanation">
          <h4><Lightbulb size={17} aria-hidden="true" /> Lời giải</h4>
          <p>{question.explanation}</p>
        </div>
      ) : <p className="comparison-missing">Chưa có lời giải.</p>}
    </div>
  );
}

export function DuplicateMatches({
  sessionId,
  original,
  warnings,
  questionId,
  renderWarningEvidence,
  canRetry,
  readOnly,
  onClose,
}: {
  sessionId: number;
  original?: ReviewQuestion;
  warnings?: DuplicateWarning[];
  questionId: number;
  renderWarningEvidence: (warning: DuplicateWarning, match: ReviewQuestion | undefined, index: number) => ReactNode;
  canRetry: boolean;
  readOnly: boolean;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const toast = useToast();
  const [target, setTarget] = useState<{ matchId: number; action: BankConflictRequest["action"] }>();
  const [reason, setReason] = useState("");
  const [matchId, setMatchId] = useState<number>();
  const matches = useQuery({
    queryKey: ["academic", "duplicate-matches", sessionId, questionId],
    queryFn: ({ signal }) => getDuplicateMatches(sessionId, questionId, signal),
  });
  const retry = useMutation({
    mutationFn: async () =>
      unwrap(
        await api.post<ApiEnvelope<unknown>>(
          `/lecturer/questions/${questionId}/retry-duplicate-check`,
        ),
      ),
    onSuccess: () => refreshQuestionViews(client),
  });
  const resolve = useMutation({
    mutationFn: ({ matchId, action, reason }: BankConflictRequest & { matchId: number }) =>
      resolveBankConflict(sessionId, questionId, matchId, { action, reason }),
    onSuccess: () => {
      toast.success("Đã ghi nhận xử lý câu hỏi trong ngân hàng.");
      setTarget(undefined);
    },
    onSettled: () => refreshQuestionViews(client),
  });

  if (target) {
    const withdraw = target.action === "WITHDRAW";
    const label = withdraw ? "Thu hồi câu ngân hàng" : "Gửi đề nghị xem xét";
    const current = matches.data?.find(item => item.question_id === target.matchId);
    const available = !readOnly && !matches.isError && availableBankAction(current) === target.action;
    return (
      <Modal key="resolve" title={label} className="moderation-dialog moderation-rejection-dialog" onClose={() => setTarget(undefined)} pending={resolve.isPending}>
        <div className="moderation-dialog-body">
          <p>{withdraw
            ? "Câu hỏi sẽ bị thu hồi khỏi ngân hàng. Quyết định duyệt câu đang xem được xử lý riêng."
            : "Giảng viên phụ trách sẽ nhận đề nghị xem xét câu hỏi trong ngân hàng."}</p>
          <form className="rewards-form" onSubmit={event => {
            event.preventDefault();
            if (available && !matches.isFetching && !resolve.isPending && reason.trim() && reason.trim().length <= 500)
              resolve.mutate({ ...target, reason: reason.trim() });
          }}>
            <label>Lý do xử lý
              <textarea rows={3} required maxLength={500} value={reason} disabled={resolve.isPending}
                onChange={event => setReason(event.target.value)} />
            </label>
            {resolve.error && <ErrorNotice message={errorMessage(resolve.error)} />}
            {!available && !resolve.isPending && <p role="status">Thao tác này hiện không còn khả dụng.</p>}
            <button className="button button-primary" disabled={!available || !reason.trim() || matches.isFetching || resolve.isPending}>
              Xác nhận {withdraw ? "thu hồi" : "gửi đề nghị"}
            </button>
          </form>
        </div>
      </Modal>
    );
  }

  const detailsById = new Map((matches.isError ? [] : matches.data ?? []).map(match => [match.question_id, match]));
  const warningsById = new Map<number, DuplicateWarning[]>();
  for (const warning of warnings ?? []) {
    const id = warning.similar_question_id;
    if (!validId(id)) continue;
    const entries = warningsById.get(id) ?? [];
    entries.push(warning);
    warningsById.set(id, entries);
  }
  const resultIds = [...new Set([...detailsById.keys(), ...warningsById.keys()])];
  const selectedId = matchId !== undefined && resultIds.includes(matchId) ? matchId : resultIds.at(0);
  const item = selectedId === undefined ? undefined : detailsById.get(selectedId);
  const itemWarnings = selectedId === undefined ? [] : warningsById.get(selectedId) ?? [];
  const hasPreview = !!(item?.content?.trim() || item?.image_urls?.length || item?.options?.length || item?.explanation?.trim());
  const kinds = [...new Set(itemWarnings.flatMap(warning => warning.kind ? [warning.kind] : []))];
  const scopes = [...new Set(itemWarnings.flatMap(warning => warning.scope ? [warning.scope] : []))];
  const scores = [...new Set(itemWarnings.map(warningScore).filter(score => score !== undefined))];
  const tone = kinds.includes("EXACT") ? "exact" : kinds.some(kind => kind === "SIMILAR" || kind === "ANSWER_CONFLICT") ? "warning" : undefined;
  const warningsWithoutId = (warnings ?? []).filter(warning => !validId(warning.similar_question_id));
  const bankAction = readOnly ? undefined : availableBankAction(item);
  return (
    <TeachingDialog key="matches" title="Đối sánh câu hỏi"
      titleIcon={<span className="comparison-title-icon"><GitCompareArrows size={20} aria-hidden="true" /></span>}
      reviewClassName="comparison-dialog" onClose={onClose} pending={retry.isPending}>
      <div className="moderation-dialog-body comparison-body">
        {(resultIds.length > 1 || kinds.length > 0 || scores.length > 0) && (
          <div className="comparison-toolbar">
            {resultIds.length > 1 && <div className="comparison-navigation">
              {resultIds.length > 3 && <span className="comparison-result-count">{resultIds.length} kết quả</span>}
              <div role="tablist" aria-label={`Kết quả đối sánh (${resultIds.length})`} className="comparison-tabs">
              {resultIds.map((id, index) => {
                const tabScore = (warningsById.get(id) ?? []).map(warningScore).find(value => value !== undefined);
                return (
                  <button key={id} id={`comparison-tab-${id}`} type="button" role="tab"
                    aria-selected={id === selectedId} aria-controls="review-match-panel" tabIndex={id === selectedId ? 0 : -1}
                    onClick={() => setMatchId(id)}
                    onKeyDown={event => {
                      let next: number;
                      switch (event.key) {
                        case "ArrowLeft": next = (index + resultIds.length - 1) % resultIds.length; break;
                        case "ArrowRight": next = (index + 1) % resultIds.length; break;
                        case "Home": next = 0; break;
                        case "End": next = resultIds.length - 1; break;
                        default: return;
                      }
                      event.preventDefault();
                      setMatchId(resultIds[next]);
                      event.currentTarget.parentElement?.querySelectorAll("button")[next]?.focus();
                    }}>
                    #{id}{id !== selectedId && tabScore !== undefined && <span> · {percent.format(tabScore)}</span>}
                  </button>
                );
              })}
              </div>
            </div>}
            {(kinds.length > 0 || scores.length > 0) && (
              <div className="comparison-summary" data-tone={tone} role="status">
                {kinds.map(kind => <Badge key={kind} className="comparison-kind" data-warning-kind={kind}>
                  {duplicateKindLabels[kind] || "Cần đối chiếu"}
                </Badge>)}
                {scores.length > 0 && <strong className="comparison-score" title="Độ tương đồng">
                  <span className="sr-only">Độ tương đồng </span>{scores.map(value => percent.format(value)).join(" · ")}
                </strong>}
              </div>
            )}
          </div>
        )}
        {retry.isSuccess && <p role="status">Đã đưa yêu cầu vào hàng chờ. Tải lại phiên để kiểm tra trạng thái mới.</p>}
        {retry.isError && <ErrorNotice message={errorMessage(retry.error)} />}
        <div className="comparison-columns">
          {original && <section aria-labelledby="review-match-original">
            <header className="comparison-column-header">
              <span className="comparison-column-icon"><FilePenLine size={17} aria-hidden="true" /></span>
              <div><h3 id="review-match-original">Câu hỏi đang duyệt</h3><span>#{questionId}</span></div>
            </header>
            <ComparisonQuestion question={original} original />
          </section>}
          <section id="review-match-panel" key={selectedId} role={resultIds.length > 1 ? "tabpanel" : undefined}
            aria-labelledby={resultIds.length > 1 ? `comparison-tab-${selectedId}` : "review-match-selected"}>
            <header className="comparison-column-header">
              <span className="comparison-column-icon"><Database size={17} aria-hidden="true" /></span>
              <div>
                <h3 id="review-match-selected">Câu hỏi đối sánh</h3>
                {selectedId !== undefined && <span>#{selectedId}{scopes.length > 0 && ` · ${scopes.map(scope => duplicateScopeLabels[scope] || scope).join(" · ")}`}</span>}
              </div>
            </header>
            {matches.isPending && <Loading label="Đang tải câu đối sánh…" />}
            {matches.isError && (
              <QueryError error={matches.error} retry={() => void matches.refetch()} pending={matches.isFetching} />
            )}
            {matches.isSuccess && selectedId === undefined && (
              <p role="status">{warningsWithoutId.length ? "Cảnh báo đối sánh thiếu mã câu hỏi." : "Chưa có câu đối sánh."}</p>
            )}
            {matches.isSuccess && selectedId !== undefined && !hasPreview && (
              <p role="status">Máy chủ chưa trả chi tiết câu đối sánh này.</p>
            )}
            {item && hasPreview && <ComparisonQuestion question={item} />}
            {itemWarnings.map((warning, idx) => renderWarningEvidence(warning, item, idx))}
            {item?.withdrawn && <p>Đã thu hồi khỏi ngân hàng</p>}
            {item?.review_requested && <p>Đã gửi đề nghị xem xét</p>}
          </section>
        </div>
        {warningsWithoutId.map((warning, idx) => renderWarningEvidence(warning, undefined, idx))}
      </div>
      {(canRetry || bankAction) && <footer className="moderation-dialog-footer comparison-footer">
        {canRetry && (
          <button type="button" className="button button-secondary" disabled={retry.isPending || retry.isSuccess}
            onClick={() => retry.mutate()}>Yêu cầu dò trùng lại</button>
        )}
        {item && bankAction && (
          <button type="button" className="button button-secondary" disabled={matches.isFetching || matches.isError || resolve.isPending}
            onClick={() => {
              setReason("");
              resolve.reset();
              setTarget({ matchId: item.question_id, action: bankAction });
            }}>
            {bankAction === "WITHDRAW" ? "Thu hồi câu ngân hàng" : "Đề nghị xem xét câu ngân hàng"}
          </button>
        )}
      </footer>}
    </TeachingDialog>
  );
}

function refinementStatus(error: unknown) {
  return isAxiosError(error) ? error.response?.status : undefined;
}

function refinementError(error: unknown, applying: boolean) {
  switch (refinementStatus(error)) {
    case 403:
      return applying
        ? "Bạn không có quyền xử lý đề xuất AI của câu hỏi này."
        : "Không thể tinh chỉnh. Kiểm tra quyền duyệt lớp hoặc nội dung yêu cầu.";
    case 404:
      return "Câu hỏi không còn khả dụng.";
    case 409:
      return applying
        ? "Phiên đã chốt hoặc đề xuất đã được xử lý. Hãy kiểm tra lại phiên duyệt."
        : "Phiên đã chốt kết quả duyệt.";
    case 412:
      return "Câu hỏi đã thay đổi. Hãy tải lại phiên và tạo đề xuất mới.";
    case 422:
      return "Hãy xác nhận đã tự rà soát cảnh báo BTProp trước khi áp dụng.";
    default:
      return errorMessage(error);
  }
}

export function RefineQuestion({
  questionId,
  original,
  readOnly,
  onClose,
  refreshReview,
}: {
  questionId: number;
  original: ReviewQuestion;
  readOnly: boolean;
  onClose: () => void;
  refreshReview: () => Promise<unknown>;
}) {
  const [prompt, setPrompt] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [proposal, setProposal] = useState<AiRefineResponse>();
  const [unavailable, setUnavailable] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const sending = useRef(false);
  const client = useQueryClient();
  const propose = useMutation({
    mutationFn: async (body: AiRefineRequest) =>
      unwrap(await api.post<ApiEnvelope<AiRefineResponse>>(
        `/questions/${questionId}/ai-refine`, body, { timeout: 90000 },
      )),
    onSuccess: (result) => {
      setProposal(result);
      setAcknowledged(false);
    },
    onError: (error) => {
      if ([404, 409].includes(refinementStatus(error) ?? 0)) setUnavailable(true);
    },
    onSettled: () => { sending.current = false; },
  });
  const resolve = useMutation({
    mutationFn: async (body: AiApplyRequest) => {
      const result = unwrap(await api.post<ApiEnvelope<AiApplyResponse>>(
        `/questions/${questionId}/ai-apply`, body,
      ));
      if (result?.status !== (body.approve ? "APPLIED" : "DISCARDED") ||
          (result.question_id != null && result.question_id !== questionId)) {
        setUnavailable(true);
        throw new ApiError("Máy chủ chưa xác nhận kết quả phù hợp. Hãy kiểm tra lại phiên duyệt.");
      }
      return result;
    },
    onSuccess: async (_result, decision) => {
      setProposal(undefined);
      setAcknowledged(false);
      if (decision.approve) {
        await Promise.allSettled([refreshReview(), refreshQuestionViews(client)]);
        onClose();
      }
    },
    onError: (error) => {
      const status = refinementStatus(error);
      if (status === 422) setAcknowledged(false);
      if (status != null && [400, 403, 404, 409, 412].includes(status)) setUnavailable(true);
    },
    onSettled: () => { sending.current = false; },
  });
  const reload = useMutation({
    mutationFn: refreshReview,
    onSuccess: () => {
      setProposal(undefined);
      setAcknowledged(false);
      setUnavailable(false);
      resolve.reset();
    },
  });
  const busy = propose.isPending || resolve.isPending || reload.isPending;
  const locked = readOnly || unavailable;
  const audit = proposal?.hallucination_audit;
  const suggestion = proposal?.suggested_question;
  const editLogId = proposal?.edit_log_id;
  const canApply = !!suggestion?.content?.trim() && !suggestion.refusal_reason && acknowledged;
  const changed = suggestion && [
    suggestion.content !== undefined && suggestion.content !== original.content && "Nội dung",
    suggestion.options !== undefined && JSON.stringify(suggestion.options) !== JSON.stringify(original.options) && "Phương án và đáp án",
    suggestion.explanation !== undefined && suggestion.explanation !== original.explanation && "Giải thích",
  ].filter(Boolean);

  function decide(approve: boolean) {
    if (busy || sending.current || locked || !validId(editLogId) || (approve && !canApply)) return;
    sending.current = true;
    propose.reset();
    resolve.mutate({ edit_log_id: editLogId, approve, audit_acknowledged: acknowledged });
  }

  return (
    <Modal title="Tinh chỉnh câu hỏi bằng AI" className="moderation-dialog moderation-dialog-wide" onClose={onClose} pending={busy}>
      <div className="moderation-dialog-body">
        <form className="rewards-form moderation-ai-form" onSubmit={(event) => {
          event.preventDefault();
          const instruction = prompt.trim();
          if (busy || sending.current || locked || !instruction || instruction.length > 1000) return;
          sending.current = true;
          resolve.reset();
          propose.mutate({
            prompt: instruction,
            ...(validId(editLogId) && { previous_edit_log_id: editLogId }),
          });
        }}>
          <label>
            Yêu cầu tinh chỉnh{" "}
            <textarea
              required
              rows={3}
              maxLength={1000}
              disabled={busy}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
            />
          </label>
          <button className="button button-primary" disabled={busy || locked || !prompt.trim()}>
            <Sparkles size={16} aria-hidden="true" /> {propose.isPending ? "Đang tạo đề xuất…" : validId(editLogId) ? "Tiếp tục tinh chỉnh" : "Tạo đề xuất"}
          </button>
        </form>
        {propose.error && <ErrorNotice message={refinementError(propose.error, false)} />}
        {resolve.error && <ErrorNotice message={refinementError(resolve.error, true)} />}
        {refinementStatus(resolve.error) === 412 && (
          <button className="button button-secondary" disabled={busy} onClick={() => reload.mutate()}>
            Tải câu hỏi hiện tại
          </button>
        )}
        {reload.error && <ErrorNotice message={errorMessage(reload.error)} />}
        {readOnly && <p role="status">Phiên đã chốt kết quả duyệt.</p>}
        {resolve.isSuccess && resolve.data.status === "DISCARDED" && <p role="status">Đã loại bỏ đề xuất.</p>}
        <div className={`moderation-comparison${proposal ? "" : " moderation-comparison-single"}`}>
          <section>
            <h3>Câu hỏi gốc</h3>
            <ReviewQuestionPreview question={original} />
          </section>
          {proposal && (
            <section>
              <h3>Bản đề xuất</h3>
              {suggestion?.refusal_reason && <p role="status">{suggestion.refusal_reason}</p>}
              {(suggestion?.content || suggestion?.options?.length) ? <ReviewQuestionPreview question={suggestion} /> : suggestion?.explanation && <p>{suggestion.explanation}</p>}
              {!!changed?.length && <p>Trường thay đổi: {changed.join(", ")}</p>}
              {!validId(editLogId) && <ErrorNotice message="Máy chủ chưa trả mã đề xuất đã lưu." />}
            </section>
          )}
        </div>
        {proposal && (
          <section className="moderation-audit">
            <h3>Kiểm định BTProp</h3>
            {audit?.confidence_score != null && <p>Độ tin cậy: {new Intl.NumberFormat("vi-VN", { style: "percent" }).format(audit.confidence_score)}</p>}
            {audit?.belief_tree_depth != null && <p>Độ sâu cây kiểm định: {audit.belief_tree_depth}</p>}
            {audit?.is_hallucinated === true && <p role="alert">Kiểm định phát hiện nội dung có thể sai.</p>}
            {audit?.is_hallucinated === false && <p>BTProp không đánh dấu ảo giác.</p>}
            {audit?.is_hallucinated == null && <p>Máy chủ chưa xác nhận kết quả kiểm định ảo giác.</p>}
            {audit?.violations?.map((item, index) => (
              <p key={index}>{[item.severity, item.type, item.node_statement, item.detail].filter(Boolean).join(" · ")}</p>
            ))}
            {validId(editLogId) && suggestion?.content && !suggestion.refusal_reason && (
              <label className="check-label">
                <input type="checkbox" checked={acknowledged} disabled={busy || locked}
                  onChange={(event) => setAcknowledged(event.target.checked)} />
                Tôi đã đọc đề xuất và kết quả kiểm định.
              </label>
            )}
          </section>
        )}
      </div>
      {validId(editLogId) && (
        <div className="moderation-dialog-footer moderation-dialog-decisions">
          <button className="button button-secondary" disabled={busy || locked} onClick={() => setRejecting(true)}>
            Từ chối đề xuất
          </button>
          <button className="button button-primary" disabled={busy || locked || !canApply} onClick={() => decide(true)}>
            Áp dụng đề xuất
          </button>
        </div>
      )}
      {rejecting && <ConfirmDialog
        title="Từ chối đề xuất AI?"
        description="Đề xuất này sẽ được ghi nhận là đã từ chối. Nội dung câu hỏi hiện tại vẫn được giữ."
        confirmLabel="Từ chối đề xuất"
        onConfirm={() => { setRejecting(false); decide(false); }}
        onClose={() => setRejecting(false)}
      />}
    </Modal>
  );
}
