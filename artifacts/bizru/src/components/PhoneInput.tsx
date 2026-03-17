import { useRef } from "react";

interface Props {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}

function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const d = digits.startsWith("7") ? digits.slice(1) : digits.startsWith("8") ? digits.slice(1) : digits;
  const n = d.slice(0, 10);
  if (n.length === 0) return "";
  let result = "+7 (";
  if (n.length <= 3) return result + n;
  result += n.slice(0, 3) + ") ";
  if (n.length <= 6) return result + n.slice(3);
  result += n.slice(3, 6) + "-";
  if (n.length <= 8) return result + n.slice(6);
  result += n.slice(6, 8) + "-";
  return result + n.slice(8, 10);
}

export default function PhoneInput({ value, onChange, placeholder = "+7 (___) ___-__-__", className = "", autoFocus }: Props) {
  const ref = useRef<HTMLInputElement>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    if (raw === "" || raw === "+") { onChange(""); return; }
    onChange(formatPhone(raw));
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && ref.current) {
      const v = ref.current.value;
      if (v === "+7 (" || v === "+7") { onChange(""); e.preventDefault(); }
    }
  }

  function handleFocus() {
    if (!value && ref.current) {
      ref.current.value = "+7 (";
      onChange("+7 (");
    }
  }

  function handleBlur() {
    if (value === "+7 (" || value === "+7") onChange("");
  }

  return (
    <input
      ref={ref}
      type="tel"
      value={value}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onFocus={handleFocus}
      onBlur={handleBlur}
      placeholder={placeholder}
      className={className}
      autoFocus={autoFocus}
    />
  );
}
