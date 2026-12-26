import React, { useEffect, useState } from 'react';

interface NumberInputProps {
  value: number;
  onValueChange: (next: number) => void;
  min?: number;
  step?: number;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  id?: string;
}

/**
 * Numeric input that keeps a local text draft so users can clear the field and
 * type a fresh value without it snapping to the minimum on every keystroke.
 * Only finite parsed values are propagated; empty/invalid drafts are discarded
 * on blur by restoring the last committed value.
 */
export const NumberInput: React.FC<NumberInputProps> = ({
  value,
  onValueChange,
  min,
  step = 'any',
  placeholder,
  className,
  ariaLabel,
  id,
}) => {
  const [draft, setDraft] = useState<string>(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setDraft(next);
    if (next.trim() === '') return;
    const parsed = Number(next);
    if (!Number.isFinite(parsed)) return;
    if (min !== undefined && parsed < min) return;
    onValueChange(parsed);
  };

  const handleBlur = () => {
    const parsed = Number(draft);
    if (draft.trim() === '' || !Number.isFinite(parsed) || (min !== undefined && parsed < min)) {
      setDraft(String(value));
      return;
    }
    onValueChange(parsed);
    setDraft(String(parsed));
  };

  return (
    <input
      id={id}
      type="number"
      inputMode="decimal"
      step={step}
      min={min}
      value={draft}
      onChange={handleChange}
      onBlur={handleBlur}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className={className}
    />
  );
};
