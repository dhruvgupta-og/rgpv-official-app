// Filling in the profile (name, email, branch...) is optional, so content is never
// blocked behind it. Kept as a function so existing callers don't need to change.
export async function ensureProfileComplete(_onIncomplete?: () => void) {
  return true;
}
