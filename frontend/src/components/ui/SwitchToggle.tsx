export function SwitchToggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <label className={`x-switch-row ${disabled ? "x-switch-disabled" : ""}`}>
      <span>{label}</span>
      <span className="x-switch-control">
        <input
          type="checkbox"
          role="switch"
          className="sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span
          className={`x-switch-track ${checked ? "x-switch-on" : ""}`}
          aria-hidden="true"
        >
          <span className="x-switch-thumb" />
        </span>
      </span>
    </label>
  );
}
