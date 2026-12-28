import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { useState, type ReactElement } from "react";
import { overlayPortalHost } from "../../../lib/overlay";

export function Tooltip({ label, children }: { label: string; children: ReactElement }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <TooltipPrimitive.Provider delayDuration={300}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild ref={setAnchor}>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal container={anchor ? overlayPortalHost(anchor) : undefined}>
          <TooltipPrimitive.Content className="teaching-tooltip" sideOffset={6} collisionPadding={8} hideWhenDetached>
            {label}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
