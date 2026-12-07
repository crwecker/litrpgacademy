// Post-sign-in redirect target: same-site paths only, so a crafted link can't bounce users elsewhere.
// Parse against a placeholder origin and keep the value only if it stays on that origin: URL parsers
// drop tabs and newlines and treat backslashes as slashes, so prefix checks alone can be fooled
// (e.g. "/\t/evil.com" becomes "//evil.com").
export function safeNext(value: FormDataEntryValue | string | null | undefined): string {
  const next = typeof value === 'string' ? value : ''
  if (!next.startsWith('/')) return '/me'
  try {
    const base = 'https://same-site.invalid'
    const url = new URL(next, base)
    return url.origin === base ? `${url.pathname}${url.search}${url.hash}` : '/me'
  } catch {
    return '/me'
  }
}
