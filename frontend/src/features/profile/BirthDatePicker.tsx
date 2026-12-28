import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { vi } from "react-day-picker/locale";
import { Calendar } from "../../components/teaching/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/teaching/ui/popover";

const dateFormatter = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function BirthDatePicker({ value, onChange }: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const parsedDate = new Date(`${value}T00:00:00`);
  const selected = Number.isNaN(parsedDate.getTime()) ? undefined : parsedDate;
  const today = new Date();
  const startYear = Math.min(1900, selected?.getFullYear() ?? 1900);
  const currentYear = today.getFullYear();
  const [visibleMonth, setVisibleMonth] = useState(selected ?? today);
  const [yearInput, setYearInput] = useState(String(visibleMonth.getFullYear()));
  const year = Number(yearInput);
  const validYear = yearInput.length === 4 && year >= startYear && year <= currentYear;

  function changeMonth(month: Date) {
    setVisibleMonth(month);
    setYearInput(String(month.getFullYear()));
  }

  function changeYear(value: string) {
    const digits = value.replace(/[^0-9]/g, "").slice(0, 4);
    setYearInput(digits);
    const nextYear = Number(digits);
    if (digits.length === 4 && nextYear >= startYear && nextYear <= currentYear) {
      const month = nextYear === currentYear
        ? Math.min(visibleMonth.getMonth(), today.getMonth())
        : visibleMonth.getMonth();
      setVisibleMonth(new Date(nextYear, month));
    }
  }

  function changeOpen(nextOpen: boolean) {
    if (nextOpen) changeMonth(selected ?? today);
    setOpen(nextOpen);
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>
        <button
          id="date_of_birth"
          type="button"
          className="x-select-trigger"
          aria-labelledby="birth-date-label birth-date-value"
        >
          <span id="birth-date-value">
            {selected ? dateFormatter.format(selected) : "Chọn ngày sinh"}
          </span>
          <CalendarDays size={18} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="profile-birth-date-popover"
        aria-label="Chọn ngày sinh"
        align="start"
        sideOffset={6}
        collisionPadding={12}
      >
        <label className="profile-birth-date-year">
          Năm sinh
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={yearInput}
            aria-invalid={!validYear}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => changeYear(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
          />
        </label>
        <Calendar
          mode="single"
          showOutsideDays={false}
          required
          locale={vi}
          labels={{
            labelPrevious: () => "Tháng trước",
            labelNext: () => "Tháng sau",
            labelDayButton: (date, modifiers) =>
              [dateFormatter.format(date), modifiers.today && "Hôm nay", modifiers.selected && "Đã chọn"]
                .filter(Boolean)
                .join(", "),
          }}
          weekStartsOn={1}
          navLayout="around"
          formatters={{ formatCaption: (date) => `Tháng ${date.getMonth() + 1}` }}
          startMonth={new Date(startYear, 0)}
          endMonth={today}
          disabled={validYear ? { after: today } : true}
          month={visibleMonth}
          onMonthChange={changeMonth}
          selected={selected}
          onSelect={(date) => {
            if (!date) return;
            const year = String(date.getFullYear()).padStart(4, "0");
            const month = String(date.getMonth() + 1).padStart(2, "0");
            const day = String(date.getDate()).padStart(2, "0");
            onChange(`${year}-${month}-${day}`);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
