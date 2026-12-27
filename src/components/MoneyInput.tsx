import { useEffect, useState } from 'react';
import { parseMoneyInput } from '../utils/format';

interface MoneyInputProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  placeholder?: string;
}

// A text input that accepts "3.2M"/"500k" shorthand as well as plain numbers (a native
// <input type="number"> can't - typing a letter is simply rejected). Shows the raw text
// while focused so partial input like "3." isn't fought with, and snaps to the parsed
// number (or reverts to the last valid value) on blur.
export function MoneyInput({ value, onChange, min = 0, placeholder }: MoneyInputProps) {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(String(value));
  }, [value, focused]);

  return (
    <input
      type="text"
      inputMode="decimal"
      placeholder={placeholder}
      value={text}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        setText(e.target.value);
        const parsed = parseMoneyInput(e.target.value);
        if (parsed !== null) onChange(Math.max(min, parsed));
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = parseMoneyInput(text);
        if (parsed === null) setText(String(value));
      }}
    />
  );
}
