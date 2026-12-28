import { isAxiosError } from "axios";
import { useEffect, useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { BookOpen, Download, Layers, Pencil, Plus, Search } from "lucide-react";
import { Button } from "@/components/teaching/ui/button";
import { Checkbox } from "@/components/teaching/ui/checkbox";
import { Input } from "@/components/teaching/ui/input";
import { Tooltip } from "@/components/teaching/ui/tooltip";
import { ManagementFormDialog } from "@/components/teaching/ui/management-form-dialog";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { useConfirmAction, useDiscardConfirmation } from "../../components/ConfirmDialog";
import { EmptyState, QueryError } from "../../components/SocialFeedback";
import { api, type ApiEnvelope, errorMessage, unwrap } from "../../lib/api";
import { routeId, validId } from "../../lib/cursor";
import { useAssignedClasses } from "../course-classes/api";
import { AcademicExportDialog } from "./AcademicExportDialog";
import { AcademicPage } from "./components";
import { getAcademic, useSubjects } from "./api";

type Topic = { id: number; name: string; active: boolean; version: number };
type Changes = Pick<Topic, "name" | "active">;

function TopicForm({ topic, pending, error, onSave, onCancel }: {
  topic?: Topic;
  pending: boolean;
  error?: string;
  onCancel: () => void;
  onSave: (changes: Changes, version?: number) => void;
}) {
  const [name, setName] = useState(topic?.name || "");
  const [version, setVersion] = useState(topic?.version);
  const [active, setActive] = useState(topic?.active ?? true);
  const activeId = useId();
  const changed = topic && topic.version !== version;
  const discard = useDiscardConfirmation(name !== (topic?.name || "") || active !== (topic?.active ?? true), onCancel);
  const deactivate = useConfirmAction();
  return (
    <ManagementFormDialog title={topic ? "Chỉnh sửa chủ đề" : "Tạo chủ đề"} pending={pending} onClose={discard.close}
      onSubmit={event => {
        event.preventDefault();
        if (!name.trim() || name.trim().length > 100 || pending || changed) return;
        const save = () => onSave({ name: name.trim(), active }, version);
        if (topic?.active && !active) deactivate.request({
          title: "Ngừng hoạt động chủ đề?",
          description: "Chủ đề sẽ được lưu ở trạng thái ngừng hoạt động. Bạn có thể kích hoạt lại trong phần quản lý môn học.",
          confirmLabel: "Ngừng hoạt động",
          onConfirm: save,
        });
        else save();
      }}
      actions={<>
        <Button type="button" disabled={pending} onClick={discard.close}>Hủy</Button>
        <Button type="submit" variant="primary" disabled={pending || !!changed || !name.trim() || (name.trim() === topic?.name && active === topic?.active)}>
          {pending ? "Đang lưu…" : topic ? "Lưu chủ đề" : "Tạo chủ đề"}
        </Button>
      </>}>
      <label className="management-field">
        {topic ? "Tên chủ đề" : "Tên chủ đề mới"}
        <Input required maxLength={100} value={name} disabled={pending} onChange={event => setName(event.target.value)} />
      </label>
      <label className="management-check" htmlFor={activeId}>
        <Checkbox id={activeId} checked={active} disabled={pending} onCheckedChange={value => setActive(value === true)} />
        Đang hoạt động
      </label>
      {error && <ErrorNotice message={error} />}
      {changed && (
        <div className="management-conflict" role="status">
          <p>Tên chủ đề hiện tại là “{topic.name}” ({topic.active ? "đang hoạt động" : "ngừng hoạt động"}). Bản soạn của bạn vẫn được giữ.</p>
          <Button type="button" onClick={() => setVersion(topic.version)}>Xác nhận dùng phiên bản mới</Button>
        </div>
      )}
      {discard.dialog}
      {deactivate.dialog}
    </ManagementFormDialog>
  );
}

function ManageTopics({ subjectId }: { subjectId: number }) {
  const [editor, setEditor] = useState<number | "new">();
  const [notice, setNotice] = useState(false);
  const client = useQueryClient();
  const path = `/lecturer/subjects/${subjectId}/topics`;
  const key = ["academic", "lecturer-topics", subjectId] as const;
  const topics = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getAcademic<Topic[]>(path, undefined, signal),
  });
  const save = useMutation({
    mutationFn: async ({ changes, topic }: { changes: Changes; topic?: Topic }) =>
      unwrap(topic
        ? await api.put<ApiEnvelope<Topic>>(`${path}/${topic.id}`, { ...changes, version: topic.version })
        : await api.post<ApiEnvelope<Topic>>(path, changes)),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({
          queryKey: ["academic", "topics"],
          predicate: ({ queryKey }) => Number(queryKey[2]) === subjectId,
        }),
        client.invalidateQueries({ queryKey: ["academic", "exam-stock", subjectId] }),
      ]);
      setEditor(undefined);
      setNotice(true);
    },
    onError: error => {
      if (isAxiosError(error) && [409, 412].includes(error.response?.status ?? 0)) void topics.refetch();
    },
  });
  const current = topics.data?.find(topic => topic.id === editor);
  const canOpenEditor = !topics.isPending && !(topics.isError && !topics.data);
  function open(value: number | "new") {
    save.reset();
    setNotice(false);
    setEditor(value);
  }
  return (
    <section className="management-panel subject-topics" aria-labelledby="subject-topics-heading">
      <header className="subject-topics-header">
        <h2 id="subject-topics-heading">
          Chủ đề
          {topics.data && <span className="management-meta">({topics.data.length})</span>}
        </h2>
        <Button variant="primary" disabled={!canOpenEditor} onClick={() => open("new")}>
          <Plus size={17} aria-hidden="true" /> Tạo chủ đề
        </Button>
      </header>
      {notice && <p role="status" className="notice notice-success">Đã lưu chủ đề.</p>}
      {topics.isError && topics.data && <QueryError error={topics.error} retry={() => void topics.refetch()} />}
      {topics.isPending ? <Loading label="Đang tải chủ đề…" />
        : topics.isError && !topics.data ? <QueryError error={topics.error} retry={() => void topics.refetch()} />
        : !topics.data?.length ? <EmptyState title="Chưa có chủ đề" />
        : <ul className="management-topic-list" aria-label="Chủ đề của môn học">
            {topics.data.map(topic => (
              <li key={topic.id}>
                <div className="subject-topic-name">
                  <Layers size={16} aria-hidden="true" />
                  <strong>{topic.name}</strong>
                </div>
                <span className="subject-topic-status" data-active={topic.active}>
                  {topic.active ? "Hoạt động" : "Ngừng hoạt động"}
                </span>
                <Tooltip label="Chỉnh sửa">
                  <button type="button" className="x-icon-btn" aria-label={`Chỉnh sửa ${topic.name}`} onClick={() => open(topic.id)}>
                    <Pencil size={17} aria-hidden="true" />
                  </button>
                </Tooltip>
              </li>
            ))}
          </ul>}
      {canOpenEditor && (editor === "new" || current) && (
        <TopicForm key={editor} topic={current} pending={save.isPending} error={save.isError ? errorMessage(save.error) : undefined}
          onCancel={() => { save.reset(); setEditor(undefined); }}
          onSave={(changes, version) => {
            if (current && version === undefined) return;
            save.mutate({ changes, topic: current ? { ...current, version: version! } : undefined });
          }} />
      )}
    </section>
  );
}

function SubjectOverview({ id, name, code, classCount, canExport }: {
  id: number;
  name: string;
  code?: string;
  classCount?: number;
  canExport: boolean;
}) {
  const [exporting, setExporting] = useState(false);
  return (
    <section className="management-panel subject-overview" aria-labelledby="subject-name">
      <div className="subject-overview-heading">
        <span className="management-icon"><BookOpen size={22} aria-hidden="true" /></span>
        <div className="subject-overview-copy">
          {code && <p className="subject-code">{code}</p>}
          <h2 id="subject-name">{name}</h2>
          {classCount !== undefined && <p className="management-meta">{classCount} lớp học phần kỳ hiện tại</p>}
        </div>
      </div>
      {canExport && <Button onClick={() => setExporting(true)}><Download size={16} aria-hidden="true" /> Xuất tài liệu</Button>}
      {exporting && canExport && <AcademicExportDialog
        fixedSubject={{ id, label: code && code !== name ? `${code} · ${name}` : name }}
        onClose={() => setExporting(false)} />}
    </section>
  );
}

function SubjectDetail({ id, name, code, classCount, canExport, catalogError }: {
  id: number;
  name: string;
  code?: string;
  classCount?: number;
  canExport: boolean;
  catalogError?: { error: unknown; retry: () => void };
}) {
  return (
    <>
      <SubjectOverview id={id} name={name} code={code} classCount={classCount} canExport={canExport} />
      {catalogError && <QueryError error={catalogError.error} retry={catalogError.retry} />}
      <ManageTopics subjectId={id} />
    </>
  );
}

export function TopicsPage() {
  const [params, setParams] = useSearchParams();
  const assignments = useAssignedClasses();
  const subjects = new Map<number, { code?: string; name?: string; count: number }>();
  for (const course of assignments.data ?? []) {
    if (!validId(course.subject_id)) continue;
    const previous = subjects.get(course.subject_id);
    subjects.set(course.subject_id, {
      code: previous?.code || course.subject_code,
      name: previous?.name || course.subject_name,
      count: (previous?.count ?? 0) + 1,
    });
  }

  const subjectId = routeId(params.get("subject_id") ?? undefined);
  const firstId = subjects.keys().next().value;
  const assigned = subjectId === undefined ? undefined : subjects.get(subjectId);
  // Older links may point to subjects outside the current list. Keep sending those
  // through the existing topics endpoint, which decides access server-side.
  const catalog = useSubjects(subjectId !== undefined && !assigned && !assignments.isPending);
  const subject = assigned ?? catalog.data?.find(item => item.subject_id === subjectId);
  const subjectName = subject?.name || subject?.code || `Môn #${subjectId}`;
  const filter = params.get("q") ?? "";
  const search = filter.trim().toLocaleLowerCase("vi");
  const visible = [...subjects].filter(([, item]) =>
    !search || [item.code, item.name].some(value => value?.toLocaleLowerCase("vi").includes(search)));

  useEffect(() => {
    if (subjectId !== undefined || firstId === undefined) return;
    const next = new URLSearchParams(params);
    next.set("subject_id", String(firstId));
    setParams(next, { replace: true, state: { preserveMainFocus: true } });
  }, [firstId, params, setParams, subjectId]);

  function updateFilter(value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set("q", value);
    else next.delete("q");
    setParams(next, { replace: true, state: { preserveMainFocus: true } });
  }

  function selectSubject(id: number) {
    if (id === subjectId) return;
    const next = new URLSearchParams(params);
    next.set("subject_id", String(id));
    setParams(next, { state: { preserveMainFocus: true } });
  }

  return (
    <AcademicPage title="Môn học" className="teaching-management-ui management-page">
      <div className="management-content subject-workspace">
        <aside className="management-panel subject-master" aria-label="Môn học được phân công">
          <div className="management-search">
            <Search size={17} aria-hidden="true" />
            <Input type="search" aria-label="Tìm môn học" placeholder="Tìm theo mã hoặc tên môn…" value={filter}
              onChange={event => updateFilter(event.target.value)} />
          </div>
          {assignments.isPending ? <Loading label="Đang tải môn học được phân công…" />
            : assignments.isError && !assignments.data ? <QueryError error={assignments.error} retry={() => void assignments.refetch()} />
            : !visible.length ? <div className="subject-list-empty">
                <p className="management-meta">{search ? "Không tìm thấy môn phù hợp." : "Chưa có môn học được phân công trong kỳ hiện tại."}</p>
                {search && <Button variant="ghost" onClick={() => updateFilter("")}>Xóa tìm kiếm</Button>}
              </div>
            : <ul className="subject-list">
                {visible.map(([id, item]) => (
                  <li key={id}>
                    <button type="button" className="subject-list-item" aria-current={id === subjectId ? "true" : undefined}
                      onClick={() => selectSubject(id)}>
                      <span className="management-icon"><BookOpen size={18} aria-hidden="true" /></span>
                      <span className="subject-list-copy">
                        {item.code && <span className="subject-code">{item.code}</span>}
                        <strong>{item.name || item.code || "Môn học"}</strong>
                        <span className="management-meta">{item.count} lớp kỳ hiện tại</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>}
        </aside>
        <div className="subject-detail">
          {subjectId !== undefined ? (
            <SubjectDetail key={subjectId} id={subjectId} name={subjectName} code={subject?.code}
              classCount={assignments.data ? assigned?.count ?? 0 : undefined} canExport={!!assigned}
              catalogError={catalog.isError && !assigned ? { error: catalog.error, retry: () => void catalog.refetch() } : undefined} />
          ) : firstId === undefined && !assignments.isPending && !assignments.isError && (
            <EmptyState title="Chưa có môn học để quản lý" />
          )}
        </div>
      </div>
    </AcademicPage>
  );
}
