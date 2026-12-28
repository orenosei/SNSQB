import { useId, type FormEvent } from "react";
import { Search } from "lucide-react";

export function SearchForm({
  label,
  value,
  onChange,
  onSubmit,
  placeholder,
  required = false,
  maxLength,
  compact = false,
  searchInput = false,
  submitLabel = "Tìm kiếm",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  placeholder: string;
  required?: boolean;
  maxLength?: number;
  compact?: boolean;
  searchInput?: boolean;
  submitLabel?: string;
}) {
  const id = useId();
  const field = (
    <>
      <label className="sr-only" htmlFor={id}>{label}</label>
      <input
        id={id}
        type={searchInput ? "search" : undefined}
        className="search-form-input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        maxLength={maxLength}
      />
    </>
  );

  return (
    <form
      className={compact ? "x-search-pill x-search-form-compact" : "surface search-form"}
      onSubmit={onSubmit}
      role="search"
      aria-label="Tra cứu nội dung"
    >
      {compact ? (
        <>
          <button className="x-icon-btn" type="submit" aria-label={submitLabel}>
            <Search className="x-search-pill-icon" size={18} aria-hidden="true" />
          </button>
          {field}
        </>
      ) : (
        <>
          <div className="search-form-field">
            <Search size={20} aria-hidden="true" />
            {field}
          </div>
          <button className="button button-primary" type="submit">
            Tìm kiếm
          </button>
        </>
      )}
    </form>
  );
}
