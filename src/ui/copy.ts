/** Copies to the clipboard; false when the browser blocks it, so the caller shows the text to copy by hand. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
