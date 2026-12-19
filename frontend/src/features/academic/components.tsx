import type { ReactNode } from "react";
import { CheckCircle2, GraduationCap } from "lucide-react";
import { useLocation } from "react-router";
import { imageUrl } from "../../components/Avatar";
import { Loading } from "../../components/Feedback";
import { QueryError } from "../../components/SocialFeedback";
import { StickyHeader } from "../../components/ui/StickyHeader";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { TabBar } from "../../components/ui/TabBar";
import { useProfile } from "../profile/api";
import type { QuestionOption, SubjectResponse } from "./types";

function academicHeaderTitle(pathname: string) {
  if (pathname.startsWith("/question-bank")) return "Ngân hàng câu hỏi";
  if (pathname.startsWith("/practice-catalog")) return "Kho luyện tập";
  if (pathname.startsWith("/practice/")) return "Luyện tập";
  if (pathname.startsWith("/submissions")) return "Bộ câu hỏi của tôi";
  if (pathname.startsWith("/lecturer/reviews")) return "Duyệt câu hỏi";
  if (pathname.startsWith("/lecturer/exams")) return "Đề thi";
  if (pathname.startsWith("/lecturer/topics")) return "Chủ đề môn học";
  return "Không gian học tập";
}

export function AcademicPage({
  title,
  backTo,
  onBack,
  rightAction,
  tabsOnly = false,
  children,
}: {
  title?: string;
  backTo?: string;
  onBack?: () => void;
  rightAction?: ReactNode;
  tabsOnly?: boolean;
  children: ReactNode;
}) {
  const me = useProfile();
  const { pathname } = useLocation();
  const isLecturer = me.data?.role === "LECTURER";

  const tabs = [
    { id: "bank", label: "Ngân hàng", to: "/question-bank" },
    { id: "practice", label: "Luyện tập", to: "/practice-catalog" },
    { id: "submissions", label: "Đóng góp", to: "/submissions" },
    ...(isLecturer && !tabsOnly
      ? [
          { id: "reviews", label: "Duyệt", to: "/lecturer/reviews" },
          { id: "exams", label: "Đề thi", to: "/lecturer/exams" },
          { id: "topics", label: "Chủ đề", to: "/lecturer/topics" },
          {
            id: "classes",
            label: "Lớp học",
            to: "/lecturer/course-classes",
          },
        ]
      : []),
  ];

  return (
    <div className="academic-page">
      <StickyHeader
        title={title ?? academicHeaderTitle(pathname)}
        backTo={backTo}
        onBack={onBack}
        rightAction={rightAction}
        tabsOnly={tabsOnly}
      >
        {!backTo && !onBack && (
          <TabBar tabs={tabs} ariaLabel="Không gian học tập" />
        )}
      </StickyHeader>
      {children}
    </div>
  );
}
export function LecturerOnly({ children }: { children: ReactNode }) {
  const me = useProfile();
  if (me.isPending) return <Loading label="Đang kiểm tra quyền truy cập…" />;
  if (me.isError)
    return <QueryError error={me.error} retry={() => void me.refetch()} />;
  return me.data?.role === "LECTURER" ? (
    <>{children}</>
  ) : (
    <div className="page-error">
      <div className="notice" role="alert">
        <GraduationCap size={20} />
        Chức năng này dành cho giảng viên.
      </div>
    </div>
  );
}
export const sessionStatus = {
  PENDING: "Chờ duyệt",
  REVIEWING: "Đang duyệt",
  RESOLVED: "Đã xử lý",
};
export const questionStatus = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
};
export const rejectionLabels: Record<string, string> = {
  DUPLICATE: "Trùng câu hỏi",
  INCORRECT_ANSWER: "Đáp án không đúng",
  AMBIGUOUS_OR_INCOMPLETE: "Nội dung mơ hồ hoặc chưa đầy đủ",
  OUT_OF_SCOPE: "Ngoài phạm vi",
  LOW_QUALITY: "Chất lượng chưa đạt",
  OTHER: "Lý do khác",
  UNSPECIFIED: "Không nêu lý do",
  ERROR_REPORT_CONFIRMED: "Từ chối do báo lỗi đã được xác nhận",
  AUTO_REJECTED_ON_COMPLETION: "Tự động từ chối khi hoàn tất phiên",
};

export function QuestionRejectionReason({ code, reason }: { code?: string; reason?: string }) {
  const label = code ? rejectionLabels[code] || code : undefined;
  if (!label && !reason) return null;
  return <p className="academic-help">{[label, reason].filter(Boolean).join(" · ")}</p>;
}

export function StatusBadge({ value, inline = false }: { value?: string; inline?: boolean }) {
  const labels: Record<string, string> = {
    ...sessionStatus,
    ...questionStatus,
  };
  return (
    <span
      className={`academic-badge${inline ? " academic-badge-inline" : ""} status-${value?.toLowerCase() || "unknown"}`}
    >
      {value ? labels[value] || value : "Chưa có trạng thái"}
    </span>
  );
}
export function SubjectSelect({
  subjects,
  value,
  onChange,
  required = false,
  label = "Môn học",
  disabled = false,
  compact = false,
}: {
  subjects?: SubjectResponse[];
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  label?: string;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "x-academic-filter" : "academic-select"}>
      {!compact && <span>{label}</span>}
      <SelectMenu
        variant={compact ? "pill" : "default"}
        ariaLabel={label}
        value={value}
        onChange={onChange}
        disabled={disabled}
        placeholder={required ? "Chọn môn học" : "Tất cả môn học"}
        options={[
          { value: "", label: required ? "Chọn môn học" : "Tất cả môn học" },
          ...(compact && value && !subjects?.some((subject) => String(subject.subject_id) === value)
            ? [{ value, label: "Môn học đã chọn" }] : []),
          ...(subjects?.map((subject) => ({
            value: String(subject.subject_id),
            label: subject.code && subject.name
              ? `${subject.code} · ${subject.name}`
              : subject.name || subject.code || "Môn học",
          })) || []),
        ]}
      />
    </div>
  );
}
export function QuestionContent({
  content,
  images,
  options,
  reveal = false,
}: {
  content?: string;
  images?: string[];
  options?: QuestionOption[];
  reveal?: boolean;
}) {
  return (
    <div className="question-content">
      <p className="question-statement">
        {content || "Chưa có nội dung câu hỏi."}
      </p>
      {!!images?.length && (
        <div className="question-images">
          {images.map((value, index) =>
            imageUrl(value) ? (
              <a
                href={imageUrl(value)}
                key={index}
                target="_blank"
                rel="noopener noreferrer"
              >
                <img
                  src={imageUrl(value)}
                  alt={`Hình minh họa câu hỏi ${index + 1}`}
                  loading="lazy"
                />
              </a>
            ) : null,
          )}
        </div>
      )}
      {options?.map((option, index) => (
        <div
          className={`question-option ${reveal && option.is_correct ? "option-correct" : ""}`}
          key={`${option.key}-${index}`}
        >
          <span className="option-key">{option.key || index + 1}</span>
          <div>
            <p>{option.text}</p>
            {imageUrl(option.media_url) && (
              <img
                src={imageUrl(option.media_url)}
                alt={`Hình phương án ${option.key || index + 1}`}
                loading="lazy"
              />
            )}
          </div>
          {reveal && option.is_correct && (
            <CheckCircle2
              size={18}
              aria-label="Đáp án đúng do tác giả cung cấp"
            />
          )}
        </div>
      ))}
    </div>
  );
}
