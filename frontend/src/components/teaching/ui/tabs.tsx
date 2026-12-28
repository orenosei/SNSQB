import * as TabsPrimitive from "@radix-ui/react-tabs";
import type { ComponentProps } from "react";

export const Tabs = TabsPrimitive.Root;
export const TabsContent = TabsPrimitive.Content;

export function TabsList({ className = "", ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List className={`x-tabs teaching-subtabs ${className}`} {...props} />;
}

export function TabsTrigger({ children, className = "", ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger className={`x-tab ${className}`} {...props}>
      <span className="x-tab-inner">
        {children}
        <span className="x-tab-indicator" aria-hidden="true" />
      </span>
    </TabsPrimitive.Trigger>
  );
}
