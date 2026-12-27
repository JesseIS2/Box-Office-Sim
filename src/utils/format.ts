export function formatMoney(amount: number): string {
  return `$${amount.toLocaleString()}`;
}

// Lets a money input accept "3.2M"/"500k" shorthand alongside plain numbers - returns
// null for anything unparseable so the caller can leave the field alone rather than
// coercing it to 0 mid-keystroke.
export function parseMoneyInput(raw: string): number | null {
  const trimmed = raw.trim().replace(/[$,]/g, '');
  if (trimmed === '') return null;
  const match = trimmed.match(/^(-?\d*\.?\d+)\s*([mk])?$/i);
  if (!match) return null;
  const amount = parseFloat(match[1]);
  if (Number.isNaN(amount)) return null;
  const suffix = match[2]?.toLowerCase();
  const multiplier = suffix === 'm' ? 1_000_000 : suffix === 'k' ? 1_000 : 1;
  return Math.round(amount * multiplier);
}

// A person's avatar initials (first letter of up to the first 2 words of their name) -
// used wherever a person gets a circular avatar placeholder instead of real art.
export function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}
