import { isAxiosError } from "axios";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorNotice, Loading } from "../../components/Feedback";
import { EmptyState, QueryError } from "../../components/SocialFeedback";
import { api, type ApiEnvelope, errorMessage, unwrap } from "../../lib/api";
import { routeId } from "../../lib/cursor";
import { AcademicPage, SubjectSelect } from "./components";
import { getAcademic, useSubjects } from "./api";

type Topic = { id: number; name: string; active: boolean; version: number };
type Changes = Pick<Topic, "name" | "active">;

function TopicForm({
  topic,
  pending,
  onSave,
}: {
  topic?: Topic;
  pending: boolean;
  onSave: (changes: Changes, version?: number) => void;
}) {
  const [name, setName] = useState(topic?.name || "");
  const [version, setVersion] = useState(topic?.version);
  const changed = topic && topic.version !== version;
  const [active, setActive] = useState(topic?.active ?? true);
  return (
    <form
      className="surface rewards-panel rewards-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim() && name.trim().length <= 100 && !pending && !changed) onSave({ name: name.trim(), active }, version);
      }}
    >
      <label>
        {topic ? "Tên chủ đề" : "Tên chủ đề mới"}
        <input
          required
          maxLength={100}
          value={name}
          disabled={pending}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className="check-label">
        <input
          type="checkbox"
          checked={active}
          disabled={pending}
          onChange={(event) => setActive(event.target.checked)}
        />
        Đang hoạt động
      </label>
      {changed && (
        <div role="status">
          <p>Máy chủ hiện lưu “{topic.name}” ({topic.active ? "đang hoạt động" : "ngừng hoạt động"}). Bản soạn của bạn vẫn được giữ.</p>
          <button type="button" className="button button-secondary" onClick={() => setVersion(topic.version)}>
            Xác nhận dùng phiên bản mới
          </button>
        </div>
      )}
      <button
        className="button button-primary"
        disabled={
          pending || !!changed ||
          !name.trim() ||
          (name.trim() === topic?.name && active === topic?.active)
        }
      >
        {topic ? "Lưu chủ đề" : "Tạo chủ đề"}
      </button>
    </form>
  );
}

function ManageTopics({ subjectId }: { subjectId: number }) {
  const client = useQueryClient();
  const path = `/lecturer/subjects/${subjectId}/topics`;
  const key = ["academic", "lecturer-topics", subjectId];
  const [created, setCreated] = useState(0);
  const [saved, setSaved] = useState<Record<number, number>>({});
  const topics = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getAcademic<Topic[]>(path, undefined, signal),
  });
  const save = useMutation({
    mutationFn: async ({
      changes,
      topic,
    }: {
      changes: Changes;
      topic?: Topic;
    }) =>
      unwrap(
        topic
          ? await api.put<ApiEnvelope<Topic>>(`${path}/${topic.id}`, {
              ...changes,
              version: topic.version,
            })
          : await api.post<ApiEnvelope<Topic>>(path, changes),
      ),
    onSuccess: async (_data, { topic }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({
          queryKey: ["academic", "topics"],
          predicate: ({ queryKey }) => Number(queryKey[2]) === subjectId,
        }),
        client.invalidateQueries({
          queryKey: ["academic", "exam-stock", subjectId],
        }),
      ]);
      if (!topic) setCreated((count) => count + 1);
      else setSaved((previous) => ({ ...previous, [topic.id]: (previous[topic.id] || 0) + 1 }));
    },
    onError: (error) => {
      if (isAxiosError(error) && [409, 412].includes(error.response?.status ?? 0))
        void topics.refetch();
    },
  });
  if (topics.isPending) return <Loading label="Đang tải chủ đề…" />;
  if (topics.isError && !topics.data)
    return (
      <QueryError error={topics.error} retry={() => void topics.refetch()} />
    );
  return (
    <>
      <TopicForm
        key={created}
        pending={save.isPending}
        onSave={(changes) => save.mutate({ changes })}
      />
      {save.isError && <ErrorNotice message={errorMessage(save.error)} />}
      {save.isSuccess && <p role="status">Đã lưu chủ đề.</p>}
      {!topics.data?.length ? (
        <EmptyState title="Chưa có chủ đề" />
      ) : (
        <div className="rewards-grid">
          {topics.data.map((topic) => (
            <TopicForm
              key={`${topic.id}:${saved[topic.id] || 0}`}
              topic={topic}
              pending={save.isPending}
              onSave={(changes, version) => {
                if (version !== undefined) save.mutate({ changes, topic: { ...topic, version } });
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}
export function TopicsPage() {
  const [subject, setSubject] = useState("");
  const subjects = useSubjects();
  const subjectId = routeId(subject);
  return (
    <AcademicPage title="Quản lý chủ đề">
      <div className="academic-filters">
        <SubjectSelect
          subjects={subjects.data}
          value={subject}
          onChange={setSubject}
        />
      </div>
      {subjects.isError && (
        <QueryError
          error={subjects.error}
          retry={() => void subjects.refetch()}
        />
      )}
      {subjectId && <ManageTopics key={subjectId} subjectId={subjectId} />}
    </AcademicPage>
  );
}
