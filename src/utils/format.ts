export function formatMoney(amount: number): string {
  return `$${amount.toLocaleString()}`;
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
