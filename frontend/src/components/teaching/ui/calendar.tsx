import { useEffect, useRef, type ComponentProps } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { DayButton, DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { Button } from "./button";

function CalendarDayButton({ day, modifiers, className, ...props }: ComponentProps<typeof DayButton>) {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  return (
    <Button
      {...props}
      ref={ref}
      variant="ghost"
      className={`shadcn-calendar-day ${className ?? ""}`}
      data-day={day.date.toLocaleDateString()}
      data-selected-single={modifiers.selected && !modifiers.range_start && !modifiers.range_middle && !modifiers.range_end}
      data-range-start={modifiers.range_start}
      data-range-middle={modifiers.range_middle}
      data-range-end={modifiers.range_end}
    />
  );
}

export function Calendar({ components, showOutsideDays = true, ...props }: ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      {...props}
      showOutsideDays={showOutsideDays}
      components={{
        Root: ({ rootRef, ...rootProps }) => <div {...rootProps} ref={rootRef} data-slot="calendar" />,
        Chevron: ({ orientation, size = 16, ...iconProps }) => {
          const Icon = orientation === "left" ? ChevronLeft : orientation === "right" ? ChevronRight : ChevronDown;
          return <Icon {...iconProps} size={size} aria-hidden="true" />;
        },
        DayButton: CalendarDayButton,
        ...components,
      }}
    />
  );
}
