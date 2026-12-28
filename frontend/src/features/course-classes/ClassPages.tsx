import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { ArrowLeft, CalendarDays, ChevronRight, FileCheck2, Plus, School, Search, UserPlus, UsersRound } from "lucide-react";
import { Badge } from "@/components/teaching/ui/badge";
import { Button } from "@/components/teaching/ui/button";
import { Input } from "@/components/teaching/ui/input";
import { Loading, ListSkeleton, ErrorNotice } from "../../components/Feedback";
import { EmptyState, QueryError } from "../../components/SocialFeedback";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { useBackTarget } from "../../lib/useBackTarget";
import { routeId, validId } from "../../lib/cursor";
import { AcademicPage } from "../academic/components";
import { useProfile } from "../profile/api";
import { useAssignedClasses, useClassDetail, useRoster } from "./api";
import { CreateClassDialog, EnrollDialog } from "./ClassDialogs";
import type { CourseClassResponse } from "./types";

const classesPath = "/lecturer/course-classes";

const enrollmentDateFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function formatEnrollmentDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Chưa có thời gian";
  const { day, month, year, hour, minute } = Object.fromEntries(
    enrollmentDateFormat.formatToParts(date).map(({ type, value: part }) => [type, part]),
  );
  return `${day}/${month}/${year} · ${hour}:${minute}`;
}

function SemesterBadge({ active }: { active?: boolean }) {
  return typeof active === "boolean" ? (
    <Badge className={active ? "management-active-badge" : ""}>{active ? "Hiện tại" : "Lịch sử"}</Badge>
  ) : null;
}

function ClassSummary({ classes }: { classes: CourseClassResponse[] }) {
  const current = classes.every(item => typeof item.active_semester === "boolean")
    ? classes.filter(item => item.active_semester).length
    : undefined;
  const enrolled = classes.every(item => item.total_students != null)
    ? classes.reduce((total, item) => total + (item.total_students ?? 0), 0)
    : undefined;
  return (
    <section className="management-panel management-summary" aria-label="Thống kê tất cả lớp được phân công">
      <ul>
        {[
          { name: "Tổng số lớp", value: classes.length, Icon: School },
          { name: "Lớp học kỳ hiện tại", value: current, Icon: CalendarDays },
          { name: "Lượt ghi danh", value: enrolled, Icon: UsersRound },
        ].map(({ name, value, Icon }) => (
          <li key={name}>
            <span className="management-icon" aria-hidden="true"><Icon size={19} /></span>
            <strong>{value ?? "—"}</strong>
            <span className="management-summary-label">{name}</span>
          </li>
        ))}
      </ul>
  
    </section>
  );
}

export function ClassesPage() {
  const [params, setParams] = useSearchParams();
  const scope = params.get("scope") || "current";
  const semester = params.get("semester") || "";
  const filter = params.get("q") || "";
  function update(values: Record<string, string>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true, state: { preserveMainFocus: true } });
  }
  const suffix = params.size ? `?${params}` : "";
  const backTo = `${classesPath}${suffix}`;
  const catalog = useAssignedClasses(undefined, true);
  const query = useAssignedClasses(routeId(semester), scope !== "current");
  const semesters = new Map<number, string>();
  for (const item of catalog.data ?? []) {
    if (validId(item.semester_id)) semesters.set(item.semester_id, item.semester_name || String(item.semester_id));
  }
  const [creating, setCreating] = useState(false);
  const search = filter.trim().toLocaleLowerCase("vi");
  const classes = (query.data ?? []).filter(item =>
    (scope !== "history" || item.active_semester === false) &&
    [item.class_code, item.subject_code, item.subject_name, item.semester_name]
      .some(value => value?.toLocaleLowerCase("vi").includes(search)),
  );
  return (
    <AcademicPage title="Lớp học phần" className="teaching-management-ui management-page management-class-page"
      rightAction={<Button variant="primary" onClick={() => setCreating(true)}>
        <Plus size={17} aria-hidden="true" /> Tạo lớp học phần
      </Button>}>
      <div className="management-content">
        {catalog.data && <ClassSummary classes={catalog.data} />}
        {catalog.isError && scope === "current" && <QueryError error={catalog.error} retry={() => void catalog.refetch()} />}
        <div className="management-toolbar">
          <div className="management-search">
            <Search size={17} aria-hidden="true" />
            <Input type="search" aria-label="Tìm trong danh sách lớp" placeholder="Mã lớp, môn học hoặc học kỳ…"
              value={filter} onChange={event => update({ q: event.target.value })} />
          </div>
          <div className="management-filters">
            <SelectMenu ariaLabel="Phạm vi lớp" variant="compact" value={scope}
              onChange={value => update({ scope: value, semester: "" })}
              options={[
                { value: "current", label: "Lớp hiện tại" },
                { value: "history", label: "Lớp lịch sử" },
                { value: "all", label: "Tất cả lớp" },
              ]} />
            <SelectMenu ariaLabel="Học kỳ" variant="compact" value={semester}
              onChange={value => update({ scope: "all", semester: value })} disabled={!semesters.size}
              options={[
                { value: "", label: "Không lọc theo học kỳ" },
                ...Array.from(semesters, ([id, label]) => ({ value: String(id), label })),
              ]} />
          </div>
        </div>
        {query.isPending ? <ListSkeleton label="Đang tải lớp học phần…" />
          : query.isError ? <QueryError error={query.error} retry={() => void query.refetch()} />
          : !classes.length ? <EmptyState title={filter ? "Không tìm thấy lớp phù hợp" : "Chưa có lớp học phần"}
              action={filter ? <Button onClick={() => update({ q: "" })}>Xóa bộ lọc</Button>
                : <Button variant="primary" onClick={() => setCreating(true)}>Tạo lớp học phần</Button>} />
          : (
            <div className="management-panel management-table-scroll">
              <table className="management-table">
                <caption className="sr-only">Lớp học phần do bạn phụ trách</caption>
                <thead><tr>
                  <th scope="col">Lớp / Môn học</th>
                  <th scope="col">Học kỳ</th>
                  <th scope="col" className="management-number">Sinh viên</th>
                  <th scope="col"><span className="sr-only">Chi tiết</span></th>
                </tr></thead>
                <tbody>
                  {classes.map((item, index) => {
                    const id = item.course_class_id;
                    const to = validId(id) ? `${classesPath}/${id}${suffix}` : undefined;
                    const name = item.class_code || (validId(id) ? `Lớp #${id}` : "—");
                    return (
                      <tr key={id ?? index}>
                        <td>
                          <div className="management-identity">
                            <span className="management-icon"><School size={18} aria-hidden="true" /></span>
                            <div>
                              <strong>{to ? <Link to={to} state={{ backTo }}>{name}</Link> : name}</strong>
                              <span className="management-meta">{[item.subject_code, item.subject_name].filter(Boolean).join(" · ") || "—"}</span>
                            </div>
                          </div>
                        </td>
                        <td><div className="management-semester">
                          <span>{item.semester_name || "—"}</span><SemesterBadge active={item.active_semester} />
                        </div></td>
                        <td className="management-number">{item.total_students ?? "—"}</td>
                        <td className="management-row-action">
                          {to && <Link className="x-icon-btn" to={to} state={{ backTo }} aria-label={`Mở lớp ${item.class_code || id}`}>
                            <ChevronRight size={18} aria-hidden="true" />
                          </Link>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
      </div>
      {creating && <CreateClassDialog onClose={() => setCreating(false)} />}
    </AcademicPage>
  );
}

export function ClassDetailPage() {
  const { courseClassId } = useParams();
  const id = routeId(courseClassId);
  return id ? <ClassDetail key={id} id={id} /> : (
    <AcademicPage title="Lớp học phần" backTo={classesPath}>
      <ErrorNotice message="Mã lớp học phần không hợp lệ." />
    </AcademicPage>
  );
}

function ClassDetail({ id }: { id: number }) {
  const [params] = useSearchParams();
  const suffix = params.size ? `?${params}` : "";
  const backTo = useBackTarget(`${classesPath}${suffix}`, [classesPath]);
  const query = useClassDetail(id);
  const course = query.data;
  const me = useProfile();
  const owned = !query.isError && validId(course?.lecturer_id) && course.lecturer_id === me.data?.user_id;
  const roster = useRoster(id, owned);
  const [filter, setFilter] = useState("");
  const [enrolling, setEnrolling] = useState(false);
  const search = filter.trim().toLocaleLowerCase("vi");
  const students = (roster.data ?? []).filter(student =>
    [student.student_code, student.full_name, student.email]
      .some(value => value?.toLocaleLowerCase("vi").includes(search)),
  );
  const showMajor = roster.data?.some(student => student.major?.trim());
  if (query.isPending || query.isError || !course) {
    return (
      <AcademicPage title={`Lớp #${id}`} backTo={backTo} className="teaching-management-ui management-page">
        <div className="management-content">
          {query.isPending ? <Loading label="Đang tải thông tin lớp…" />
            : <QueryError error={query.error} retry={() => void query.refetch()} />}
        </div>
      </AcademicPage>
    );
  }
  const createExam = owned && validId(course.subject_id)
    ? `/lecturer/exams/new?subject_id=${course.subject_id}&course_class_id=${id}`
    : "/lecturer/exams/new";
  const totalStudents = roster.data?.length ?? course.total_students;
  return (
    <div className="teaching-management-ui management-page management-class-page">
      <div className="management-content">
        <section className="management-panel management-class-overview" aria-labelledby="management-class-heading">
          <div className="management-class-heading">
            <Link to={backTo} className="x-icon-btn" aria-label="Quay lại"><ArrowLeft size={20} aria-hidden="true" /></Link>
            <span className="management-icon"><School size={21} aria-hidden="true" /></span>
            <div className="management-class-title">
              <div>
                <h1 id="management-class-heading">{course.class_code || `Lớp #${id}`}</h1>
                <SemesterBadge active={course.active_semester} />
              </div>
              <p className="management-meta">{[course.subject_code, course.subject_name].filter(Boolean).join(" · ") || "—"}</p>
            </div>
            <div className="management-class-actions">
              <Button asChild><Link to={createExam} state={{ backTo: `${classesPath}/${id}${suffix}` }}>
                <FileCheck2 size={16} aria-hidden="true" /> Tạo đề thi
              </Link></Button>
              {owned && <Button variant="primary" onClick={() => setEnrolling(true)}><UserPlus size={16} aria-hidden="true" /> Thêm sinh viên</Button>}
            </div>
          </div>
          <dl className="management-class-facts">
            <div><dt>Học kỳ</dt><dd>{course.semester_name || "—"}</dd></div>
            <div><dt>Giảng viên phụ trách</dt><dd>{course.lecturer_name || "—"}</dd></div>
            <div><dt>Sinh viên đã ghi danh</dt><dd className="management-class-figures">{course.total_students ?? "—"}</dd></div>
          </dl>
        </section>
        {!owned ? <p className="notice">Chỉ giảng viên phụ trách mới có thể quản lý danh sách sinh viên tại đây.</p> : (
          <section className="management-panel management-roster" aria-labelledby="management-roster-heading">
            <div className="management-toolbar">
              <h2 id="management-roster-heading">
                Danh sách sinh viên
                {totalStudents != null && <span className="management-meta management-class-figures">({totalStudents})</span>}
              </h2>
              <div className="management-search">
                <Search size={17} aria-hidden="true" />
                <Input type="search" aria-label="Tìm sinh viên trong lớp" placeholder="MSSV, họ tên hoặc email…"
                  value={filter} onChange={event => setFilter(event.target.value)} />
              </div>
            </div>
            {roster.isPending ? <Loading label="Đang tải danh sách sinh viên…" />
              : roster.isError ? <QueryError error={roster.error} retry={() => void roster.refetch()} />
              : !students.length ? <EmptyState title={filter ? "Không có sinh viên phù hợp" : "Lớp chưa có sinh viên"}
                  description={filter ? undefined : "Thêm sinh viên bằng danh sách mã số sinh viên."} />
              : <div className="management-table-scroll">
                  <table className="management-table">
                    <caption className="sr-only">Danh sách sinh viên lớp {course.class_code}</caption>
                    <thead><tr>
                      <th scope="col">MSSV</th>
                      <th scope="col">Họ tên</th>
                      <th scope="col">Lớp sinh hoạt</th>
                      {showMajor && <th scope="col">Chuyên ngành</th>}
                      <th scope="col">Ngày ghi danh</th>
                    </tr></thead>
                    <tbody>
                      {students.map((student, index) => (
                        <tr key={student.user_id ?? index}>
                          <td className="management-student-code">{student.student_code || "—"}</td>
                          <td><strong>{validId(student.user_id)
                            ? <Link to={`/users/${student.user_id}`}>{student.full_name || "—"}</Link>
                            : student.full_name || "—"}</strong>
                            <span className="management-meta">{student.email || "—"}</span>
                          </td>
                          <td>{student.class_name || "—"}</td>
                          {showMajor && <td>{student.major || "—"}</td>}
                          <td className="management-class-figures">
                            {student.enrolled_at ? <time dateTime={student.enrolled_at}>{formatEnrollmentDate(student.enrolled_at)}</time> : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>}
          </section>
        )}
      </div>
      {enrolling && owned && <EnrollDialog classId={id} classCode={course.class_code} onClose={() => setEnrolling(false)} />}
    </div>
  );
}
