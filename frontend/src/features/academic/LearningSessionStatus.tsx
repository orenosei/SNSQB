import { sessionStatus } from "./components";

export function LearningSessionStatus({ value }: { value: string }) {
  const label = sessionStatus[value as keyof typeof sessionStatus];
  return <span className="learning-session-badge" data-state={value}>{label ?? value}</span>;
}
