import type { ComponentProps } from "react";

export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return <input data-slot="input" className={`teaching-input ${className}`} {...props} />;
}
