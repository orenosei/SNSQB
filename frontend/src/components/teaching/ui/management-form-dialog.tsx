import type { FormEventHandler, ReactNode } from "react";
import { TeachingDialog } from "./dialog";
import "../../../styles/teaching-management.css";

export function ManagementFormDialog({ title, pending, onClose, onSubmit, actions, children }: {
  title: string;
  pending: boolean;
  onClose: () => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  actions: ReactNode;
  children: ReactNode;
}) {
  return (
    <TeachingDialog title={title} pending={pending} onClose={onClose}
      className="teaching-management-ui teaching-management-dialog">
      <form className="management-dialog-form" onSubmit={onSubmit}>
        <div className="management-dialog-body">{children}</div>
        <div className="management-dialog-footer">{actions}</div>
      </form>
    </TeachingDialog>
  );
}
