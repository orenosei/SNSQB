import type { ComponentProps } from "react";

export function Alert({ role = "alert", ...props }: ComponentProps<"div">) {
  return <div data-slot="alert" role={role} {...props} />;
}

export function AlertTitle(props: ComponentProps<"strong">) {
  return <strong data-slot="alert-title" {...props} />;
}

export function AlertDescription(props: ComponentProps<"p">) {
  return <p data-slot="alert-description" {...props} />;
}
