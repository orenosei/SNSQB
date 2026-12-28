import type { AiApplyRequest, AiApplyResponse, AiRefineRequest, AiRefineResponse, BankConflictRequest, DuplicateMatchResponse } from "../../lib/contracts/v2";
import { useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Flag, Sparkles } from "lucide-react";
import { TeachingDialog } from "@/components/teaching/ui/dialog";
import { Badge } from "@/components/teaching/ui/badge";
import { Modal } from "../../components/Modal";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { OverflowActions } from "../../components/ui/OverflowActions";
import { useToast } from "../../components/ui/Toast";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { QueryError } from "../../components/SocialFeedback";
import { api, ApiError, type ApiEnvelope, errorMessage, unwrap } from "../../lib/api";
import { validId } from "../../lib/cursor";
import { errorReportsKey, getAcademic, refreshQuestionViews, resolveBankConflict } from "./api";
import type { DuplicateWarning } from "./types";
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
          onClose={() => setOpen(false)}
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
  const [matchIndex, setMatchIndex] = useState(0);
  const matches = useQuery({
    queryKey: ["academic", "duplicate-matches", sessionId, questionId],
    queryFn: ({ signal }) =>
      getAcademic<DuplicateMatchResponse[]>(
        `/lecturer/sessions/${sessionId}/questions/${questionId}/duplicate-matches`,
        undefined,
        signal,
      ),
  });
  const retry = useMutation({
    mutationFn: async () =>
      unwrap(
        await api.post<ApiEnvelope<unknown>>(
          `/lecturer/questions/${questionId}/retry-duplicate-check`,
        ),
      ),
    onSuccess: async () => {
      await Promise.allSettled([matches.refetch(), refreshQuestionViews(client)]);
    },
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
          <p>Thao tác áp dụng cho câu đã có trong ngân hàng. Quyết định duyệt câu đề xuất được thực hiện riêng.</p>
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

  const results = matches.data ?? [];
  const selectedMatch = Math.min(matchIndex, results.length - 1);
  const item = results[selectedMatch];
  const itemWarnings = validId(item?.question_id)
    ? (warnings ?? []).filter(warning => warning.similar_question_id === item.question_id)
    : [];
  const kinds = [...new Set(itemWarnings.flatMap(warning => warning.kind ? [warning.kind] : []))];
  const scopes = [...new Set(itemWarnings.flatMap(warning => warning.scope ? [warning.scope] : []))];
  const similarities = [...new Set(itemWarnings.flatMap(warning => {
    const score = warning.similarity_score;
    return score != null && Number.isFinite(score) && score >= 0 && score <= 1 &&
      !(warning.kind === "EXACT" && score === 0)
      ? [new Intl.NumberFormat("vi-VN", { style: "percent" }).format(score)]
      : [];
  }))];
  const warningsWithoutResult = matches.isSuccess || matches.isError
    ? (warnings ?? []).filter(warning => !results.some(result =>
      validId(result.question_id) && result.question_id === warning.similar_question_id))
    : [];
  const retryButton = canRetry && (
    <button className="button button-secondary moderation-match-retry" disabled={retry.isPending || retry.isSuccess}
      onClick={() => retry.mutate()}>
      Yêu cầu dò trùng lại
    </button>
  );
  return (
    <TeachingDialog key="matches" title="Đối sánh câu hỏi" reviewClassName="moderation-dialog-wide" onClose={onClose} pending={retry.isPending}>
      <div className="moderation-dialog-body">
        {results.length > 1 && (
          <div className="moderation-match-toolbar">
            <div className="moderation-match-picker">
              <SelectMenu
                variant="compact"
                ariaLabel="Kết quả đối sánh"
                value={String(selectedMatch)}
                onChange={value => setMatchIndex(Number(value))}
                options={results.map((match, index) => ({
                  value: String(index),
                  label: `Kết quả ${index + 1}/${results.length}${validId(match.question_id) ? ` · Câu #${match.question_id}` : ""}`,
                }))}
              />
            </div>
            {retryButton}
          </div>
        )}
        {retry.isSuccess && <p role="status">Đã đưa yêu cầu vào hàng chờ. Tải lại phiên để kiểm tra trạng thái mới.</p>}
        {retry.isError && <ErrorNotice message={errorMessage(retry.error)} />}
        {matches.isPending && <Loading label="Đang tải câu đối sánh…" />}
        {matches.isError && (
          <QueryError
            error={matches.error}
            retry={() => void matches.refetch()}
          />
        )}
        {matches.isSuccess && !matches.data?.length && (
          <p>Chưa có câu đối sánh.</p>
        )}
        {item && <div className="moderation-comparison">
          {original && <section>
            <h3>Câu hỏi đang duyệt <span>#{questionId}</span></h3>
            <ReviewQuestionPreview question={original} compareTo={item} />
          </section>}
          <section>
            <h3>Câu hỏi đối sánh {validId(item.question_id) && <span>#{item.question_id}</span>}</h3>
            {!!(kinds.length || scopes.length || similarities.length) && (
              <div className="moderation-match-meta" role="status">
                {kinds.map(kind => <Badge key={kind} data-warning-kind={kind}>
                  {duplicateKindLabels[kind] || "Cần đối chiếu"}
                </Badge>)}
                {scopes.map(scope => <span key={scope} className="moderation-meta">
                  {duplicateScopeLabels[scope] || "Nguồn đối sánh"}
                </span>)}
                {!!similarities.length && <span className="moderation-meta">Độ tương đồng {similarities.join(" · ")}</span>}
              </div>
            )}
            <ReviewQuestionPreview question={item} compareTo={original} />
            {itemWarnings.map((warning, idx) => renderWarningEvidence(warning, item, idx))}
            {item.withdrawn && <p>Đã thu hồi khỏi ngân hàng</p>}
            {item.review_requested && <p>Đã gửi đề nghị xem xét</p>}
            {!readOnly && validId(item.question_id) && availableBankAction(item) && (
              <button className="button button-secondary" disabled={matches.isFetching || matches.isError || resolve.isPending}
                onClick={() => {
                  const action = availableBankAction(item);
                  if (!validId(item.question_id) || !action) return;
                  setReason("");
                  resolve.reset();
                  setTarget({ matchId: item.question_id, action });
                }}>
                {item.bank_action === "WITHDRAW" ? "Thu hồi câu ngân hàng" : "Đề nghị xem xét câu ngân hàng"}
              </button>
            )}
          </section>
        </div>}
        {warningsWithoutResult.map((warning, idx) => renderWarningEvidence(warning, undefined, idx))}
        {results.length <= 1 && retryButton}
      </div>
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
          <button className="button button-secondary" disabled={busy || locked} onClick={() => decide(false)}>
            Từ chối đề xuất
          </button>
          <button className="button button-primary" disabled={busy || locked || !canApply} onClick={() => decide(true)}>
            Áp dụng đề xuất
          </button>
        </div>
      )}
    </Modal>
  );
}
