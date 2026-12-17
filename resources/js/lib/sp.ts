// Runtime config injected by the server (resources/views/app.blade.php).
// base = "/acme" for a workspace, "/super" for the platform admin; "" when served from the site root.
export type SPConfig = { mode: 'tenant' | 'super'; slug: string | null; base: string }

const fallback: SPConfig = { mode: 'tenant', slug: null, base: '' }
export const SP: SPConfig = ((window as any).__SP__ as SPConfig) ?? fallback

/** Prefix a root-relative path (/book/x, /api/me) with the workspace base. */
export const withBase = (path: string) => (SP.base + path).replace(/\/{2,}/g, '/')
