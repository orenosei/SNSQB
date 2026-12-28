import { isAxiosError } from "axios";
import { useId, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { Button } from "@/components/teaching/ui/button";
import { Input } from "@/components/teaching/ui/input";
import { ManagementFormDialog } from "@/components/teaching/ui/management-form-dialog";
import { ErrorNotice } from "../../components/Feedback";
import { useDiscardConfirmation } from "../../components/ConfirmDialog";
import { QueryError } from "../../components/SocialFeedback";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { errorMessage } from "../../lib/api";
import { validId } from "../../lib/cursor";
import { useSubjects } from "../academic/api";
import { createClass, enrollStudents, refreshClasses } from "./api";

export function CreateClassDialog({ onClose }: { onClose: () => void }) {
  const [code, setCode] = useState("");
  const [subject, setSubject] = useState("");
  const discard = useDiscardConfirmation(!!code.trim() || !!subject, onClose);
  const subjectField = useId();
  const subjects = useSubjects();
  const client = useQueryClient();
  const navigate = useNavigate();
  const save = useMutation({
    mutationFn: () => createClass({ class_code: code.trim(), subject_id: Number(subject) }),
    onSuccess: async result => {
      await refreshClasses(client);
      onClose();
      if (validId(result?.course_class_id)) navigate(`/lecturer/course-classes/${result.course_class_id}`);
    },
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!save.isPending && code.trim() && code.trim().length <= 50 &&
      subjects.data?.some(item => item.subject_id === Number(subject))) save.mutate();
  }
  return (
    <ManagementFormDialog title="Tạo lớp học phần" pending={save.isPending} onClose={discard.close} onSubmit={submit}
      actions={<>
        <Button type="button" disabled={save.isPending} onClick={discard.close}>Hủy</Button>
        <Button type="submit" variant="primary" disabled={save.isPending || subjects.isPending || subjects.isError || !subject}>
          {save.isPending ? "Đang tạo…" : "Tạo lớp"}
        </Button>
      </>}>
      <p className="management-meta">Lớp thuộc học kỳ đang kích hoạt. Bạn là giảng viên phụ trách.</p>
      <label className="management-field">
        Mã lớp học phần
        <Input autoFocus required maxLength={50} value={code} disabled={save.isPending} onChange={event => setCode(event.target.value)} />
      </label>
      <div className="management-field">
        <label htmlFor={subjectField}>Môn học</label>
        <SelectMenu id={subjectField} ariaLabel="Môn học" placeholder="Chọn môn học" variant="compact" required
          value={subject} disabled={save.isPending || subjects.isPending || subjects.isError} onChange={setSubject}
          options={(subjects.data ?? []).map(item => ({ value: String(item.subject_id), label: `${item.code} · ${item.name}` }))} />
      </div>
      {subjects.isError && <QueryError error={subjects.error} retry={() => void subjects.refetch()} />}
      {subjects.isSuccess && !subjects.data?.length && <p className="notice">Chưa có môn học để tạo lớp.</p>}
      {save.isError && <ErrorNotice message={isAxiosError(save.error) && save.error.response?.status === 409
        ? "Mã lớp đã tồn tại trong học kỳ đang kích hoạt."
        : errorMessage(save.error)} />}
      {discard.dialog}
    </ManagementFormDialog>
  );
}

export function EnrollDialog({ classId, classCode, onClose }: {
  classId: number;
  classCode?: string;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState("");
  const hint = useId();
  const entered = draft.split(/[\s,;]+/).filter(Boolean);
  const codes = [...new Set(entered)];
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: () => enrollStudents(classId, codes),
    onSuccess: async () => { await refreshClasses(client); },
  });
  const discard = useDiscardConfirmation(!!draft.trim() && !save.isSuccess, onClose);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!save.isPending && codes.length) save.mutate();
  }
  return (
    <ManagementFormDialog title={`Thêm sinh viên vào lớp ${classCode || `#${classId}`}`} pending={save.isPending}
      onClose={discard.close} onSubmit={submit} actions={<>
        <Button type="button" disabled={save.isPending} onClick={discard.close}>Hủy</Button>
        <Button type="submit" variant="primary" disabled={!codes.length || save.isPending || save.isSuccess}>
          {save.isPending ? "Đang ghi danh…" : codes.length ? `Thêm ${codes.length} sinh viên` : "Thêm sinh viên"}
        </Button>
      </>}>
      <label className="management-field">
        Danh sách mã số sinh viên
        <textarea autoFocus required rows={5} value={draft} disabled={save.isPending} aria-describedby={hint}
          placeholder={"Ví dụ: 20230001, 20230002\n20230003"}
          onChange={event => { setDraft(event.target.value); save.reset(); }} />
      </label>
      <p className="management-meta" id={hint}>Phân cách MSSV bằng xuống dòng, dấu phẩy hoặc khoảng trắng.</p>
      <div className="management-meta management-enroll-count" role="status">
        <p>Đã nhận diện <strong>{codes.length} MSSV không trùng lặp</strong>.</p>
        {entered.length > codes.length && <p>Đã bỏ {entered.length - codes.length} mục nhập lặp.</p>}
      </div>
      {save.isError && <ErrorNotice message={errorMessage(save.error)} />}
      {save.isSuccess && (
        <div role="status" className="notice notice-success management-enroll-count">
          <div>
            <strong>Kết quả ghi danh</strong>
            <p>
              Đã thêm: {save.data?.total_enrolled ?? "—"} · Đã có trong lớp:{" "}
              {save.data?.already_enrolled_count ?? "—"} · Không tìm thấy:{" "}
              {save.data?.not_found_count ?? "—"}
            </p>
            {!!save.data?.not_found_codes?.length && <p>Kiểm tra lại: {save.data.not_found_codes.join(", ")}</p>}
          </div>
        </div>
      )}
      {discard.dialog}
    </ManagementFormDialog>
  );
}
