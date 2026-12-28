import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";

export function Button({ asChild, variant = "secondary", className = "", ...props }:
  ComponentProps<"button"> & { asChild?: boolean; variant?: "primary" | "secondary" | "ghost" }) {
  const Component = asChild ? Slot : "button";
  return <Component data-slot="button" className={`button button-${variant} ${className}`} {...props} />;
}
