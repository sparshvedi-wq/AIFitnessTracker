// Numbers as people type them: "62.5" or "62,5" (a decimal comma, as many
// keyboards offer). A number passes through; anything else is NaN.
export function readDecimal(value) {
  if (typeof value === 'number') return value
  const text = String(value ?? '').trim()
  return /^\d+(?:[.,]\d+)?$/.test(text) ? Number(text.replace(',', '.')) : NaN
}
