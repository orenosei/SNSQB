import { nextSearchOffset } from "../search/api";
import { useAssignedClasses } from "../course-classes/api";
import type { BankConflictRequest, DuplicateMatchResponse, Game5Counts, Game5Detail, PageGroup, PageSubmission, Report, ReviewErrorRequest } from "../../lib/contracts/v2";
import {
  useInfiniteQuery,
  useQuery,
  type QueryClient,
} from "@tanstack/react-query";
import { api, ApiError, type ApiEnvelope, unwrap } from "../../lib/api";
import { nextCursor, validId } from "../../lib/cursor";
import type { GlobalSearchResponseDto } from "../social/types";
import type {
  SubjectResponse,
  CourseClassOptionResponse,
  ProposeSessionRequest,
  ProposeSessionResponse,
  UpdateSubmissionSessionRequest,
  MySubmissionDetailResponse,
  SubmissionsResponse,
  SessionQuestionsResponse,
  AnswerQuestionRequest,
  AnswerQuestionResponse,
  RateQuestionRequest,
  RateQuestionResponse,
  QuestionStatisticsResponse,
  QuestionRatingsResponse,
  PendingSessionsResponse,
  SessionDetailReviewResponse,
  ApproveQuestionsResponse,
  EditQuestionRequest,
  EditQuestionResponse,
  GenerateExamRequest,
  ExamDetailResponse,
  ExamListResponse,
  ExportResponse,
} from "./types";

export const academicKey = ["academic"] as const;
export const getAcademic = async <T>(
  path: string,
  params?: Record<string, unknown>,
  signal?: AbortSignal,
) => unwrap(await api.get<ApiEnvelope<T>>(path, { params, signal }));
const post = async <T>(path: string, body?: unknown) =>
  unwrap(await api.post<ApiEnvelope<T>>(path, body));
export type ErrorReportFilters = {
  status: NonNullable<Report["status"]>;
  class_id?: number;
  q?: string;
  page: number;
};

export const errorReportsKey = ["academic", "error-reports"] as const;

export const getErrorReportGroups = (filters: ErrorReportFilters, signal: AbortSignal) =>
  getAcademic<PageGroup>("/games/error-reports", filters, signal).then(requireResult);

export const getErrorReportCounts = (signal: AbortSignal) =>
  getAcademic<Game5Counts>("/games/error-reports/counts", undefined, signal).then(requireResult);

export const getMyErrorReports = (page: number, signal: AbortSignal) =>
  getAcademic<PageSubmission>("/games/error-reports/mine", { page }, signal).then(requireResult);

export async function getDuplicateMatches(sessionId: number, questionId: number, signal: AbortSignal) {
  const matches = await getAcademic<DuplicateMatchResponse[]>(
    `/lecturer/sessions/${sessionId}/questions/${questionId}/duplicate-matches`,
    undefined,
    signal,
  );
  if (!Array.isArray(matches) || !matches.every(
    (match): match is DuplicateMatchResponse & { question_id: number } => validId(match?.question_id),
  )) {
    throw new ApiError("Một số kết quả đối sánh chưa đầy đủ. Vui lòng tải lại.");
  }
  return matches;
}

export const resolveBankConflict = (
  sessionId: number, questionId: number, matchId: number, body: BankConflictRequest,
) => post<void>(
  `/lecturer/sessions/${sessionId}/questions/${questionId}/duplicate-matches/${matchId}/resolve`,
  body,
);

export async function refreshQuestionViews(client: QueryClient) {
  await Promise.all([
    refreshAcademic(client),
    client.invalidateQueries({ queryKey: ["search"] }),
  ]);
}

export const getErrorReportDetail = (questionId: number, signal: AbortSignal) =>
  getAcademic<Game5Detail>(`/games/error-reports/${questionId}`, undefined, signal).then(requireResult);

export const reviewErrorReport = (questionId: number, decision: ReviewErrorRequest) =>
  post<string>(`/games/error-reports/${questionId}/review`, decision);

export const useSubjects = (enabled = true) =>
  useQuery({
    queryKey: ["academic", "subjects"],
    enabled,
    queryFn: ({ signal }) =>
      getAcademic<SubjectResponse[]>("/subjects", undefined, signal),
  });
export const useEnrolledCourseClasses = () =>
  useQuery({
    queryKey: ["academic", "enrolled-course-classes"],
    queryFn: ({ signal }) =>
      getAcademic<CourseClassOptionResponse[]>(
        "/sessions/my-enrolled-course-classes",
        undefined,
        signal,
      ),
  });
export function useBankSearch(query: string, type: "QUESTION" | "SESSION", limit = 10) {
  return useInfiniteQuery({
    queryKey: ["academic", "search", query, type, limit],
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) =>
      getAcademic<GlobalSearchResponseDto>(
        "/search",
        { query: query.trim() || undefined, type, after: pageParam, limit },
        signal,
      ),
    getNextPageParam: (last, _pages, cursor) => nextSearchOffset(last, cursor),
  });
}
export function useSubmissions(subject?: number, status?: string, enabled = true, q?: string) {
  return useInfiniteQuery({
    queryKey: ["academic", "submissions", subject, status, q],
    enabled,
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) =>
      getAcademic<SubmissionsResponse>(
        "/sessions/my-submissions",
        {
          subject_id: subject,
          status: status || undefined,
          q,
          after: pageParam,
          limit: 10,
        },
        signal,
      ),
    getNextPageParam: (last, _pages, cursor) => nextCursor(last, cursor),
  });
}
export const useSubmission = (id?: number) =>
  useQuery({
    queryKey: ["academic", "submission", id],
    enabled: validId(id),
    queryFn: ({ signal }) =>
      getAcademic<MySubmissionDetailResponse>(
        `/sessions/my-submissions/${id}`,
        undefined,
        signal,
      ),
  });
export const proposeSession = (body: ProposeSessionRequest) =>
  post<ProposeSessionResponse>("/sessions/propose", body);
export const updateSubmission = async (
  id: number,
  body: UpdateSubmissionSessionRequest,
) =>
  unwrap(
    await api.put<ApiEnvelope<unknown>>(`/sessions/my-submissions/${id}`, body),
  );
export const deleteSubmission = async (id: number) =>
  unwrap(
    await api.delete<ApiEnvelope<unknown>>(`/sessions/my-submissions/${id}`),
  );

export const practiceKey = (id?: number) =>
  ["academic", "practice", id] as const;
export const usePractice = (id?: number) =>
  useQuery({
    queryKey: practiceKey(id),
    enabled: validId(id),
    queryFn: ({ signal }) =>
      getAcademic<SessionQuestionsResponse>(
        `/sessions/${id}/questions`,
        undefined,
        signal,
      ),
  });
export const answerQuestion = (id: number, body: AnswerQuestionRequest) =>
  post<AnswerQuestionResponse>(`/questions/${id}/answer`, body);
export const rateQuestion = (id: number, body: RateQuestionRequest) =>
  post<RateQuestionResponse>(`/questions/${id}/rate`, body);
export const useQuestionStats = (id?: number) =>
  useQuery({
    queryKey: ["academic", "stats", id],
    enabled: validId(id),
    queryFn: ({ signal }) =>
      getAcademic<QuestionStatisticsResponse>(
        `/questions/${id}/statistics`,
        undefined,
        signal,
      ),
  });
export const useRatings = (id?: number) =>
  useInfiniteQuery({
    queryKey: ["academic", "ratings", id],
    enabled: validId(id),
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) =>
      getAcademic<QuestionRatingsResponse>(
        `/questions/${id}/ratings`,
        { after: pageParam, limit: 10 },
        signal,
      ),
    getNextPageParam: (last, _pages, cursor) => nextCursor(last, cursor),
  });

export function usePendingReviews(filters: {
  courseClass?: number;
  q?: string;
  sort?: "created_at";
  before?: number;
  after?: number;
}) {
  return useQuery({
    queryKey: ["academic", "reviews", filters],
    queryFn: ({ signal }) =>
      getAcademic<PendingSessionsResponse>(
        "/lecturer/sessions/reviewable",
        {
          course_class_id: filters.courseClass,
          q: filters.q,
          before: filters.before,
          after: filters.after,
          limit: 10,
          sort_by: filters.sort,
        },
        signal,
      ),
  });
}
// This GET changes state to REVIEWING. Invoke only after an explicit lecturer action,
// with no automatic query retries, prefetch, mount or focus refetch.
export const openReview = (id: number) =>
  getAcademic<SessionDetailReviewResponse>(`/lecturer/sessions/${id}`);
export const approveQuestions = (ids: number[]) =>
  post<ApproveQuestionsResponse>("/lecturer/sessions/approve", { question_ids: ids });
export const rejectQuestions = (ids: number[], reason: string, rejectionCode?: string) =>
  post<unknown>("/lecturer/sessions/reject", {
    question_ids: ids,
    ...(reason.trim() ? { reason: reason.trim() } : {}),
    ...(rejectionCode ? { rejection_code: rejectionCode } : {}),
  });
export const completeReview = (id: number) =>
  post<unknown>(`/lecturer/sessions/${id}/complete-review`);
export const editQuestion = async (id: number, body: EditQuestionRequest) =>
  unwrap(
    await api.put<ApiEnvelope<EditQuestionResponse>>(`/lecturer/questions/${id}`, body),
  );

export const useMyClasses = useAssignedClasses;
export const useExams = (subject?: number, before?: number, after?: number) =>
  useQuery({
    queryKey: ["academic", "exams", subject, before, after],
    queryFn: ({ signal }) =>
      getAcademic<ExamListResponse>(
        "/lecturer/exams/my-exams",
        { subject_id: subject, before, after, limit: 10 },
        signal,
      ),
  });
export const useExam = (id?: number) =>
  useQuery({
    queryKey: ["academic", "exam", id],
    enabled: validId(id),
    queryFn: ({ signal }) =>
      getAcademic<ExamDetailResponse>(`/lecturer/exams/${id}`, undefined, signal),
  });
export const generateExam = (body: GenerateExamRequest) =>
  post<ExamDetailResponse>("/lecturer/exams/generate", body);
export const exportExam = (
  id: number,
  format: "pdf" | "xlsx",
  include_answer_key: boolean,
) =>
  getAcademic<ExportResponse>(`/lecturer/exams/${id}/export`, {
    format,
    include_answer_key,
  });
export const exportQuestionBank = (
  subject_id: number,
  format: "pdf" | "xlsx",
  include_answer: boolean,
) =>
  getAcademic<ExportResponse>("/lecturer/questions/export", {
    subject_id,
    format,
    include_answer,
  });

export async function refreshAcademic(client: QueryClient) {
  await client.invalidateQueries({ queryKey: academicKey });
  await client.invalidateQueries({ queryKey: ["profile", "me"] });
}
export function requireResult<T>(result: T | undefined): T {
  if (!result)
    throw new ApiError(
      "Thông tin cho thao tác này chưa đầy đủ. Vui lòng tải lại.",
    );
  return result;
}
