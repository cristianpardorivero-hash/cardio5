/**
 * Utility functions to obfuscate Personally Identifiable Information (PII) like RUTs
 * in URLs to comply with Chilean Privacy Laws (Ley 19.628).
 * Uses URL-safe Base64 encoding.
 */

export function encodeUrlPii(id: string): string {
  if (!id) return '';
  try {
    const base64 = typeof window === 'undefined'
      ? Buffer.from(id).toString('base64')
      : btoa(id);
    return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch (e) {
    return id; // fallback si hay error en SSR de caracteres raros
  }
}

export function decodeUrlPii(encoded: string): string {
  if (!encoded) return '';
  try {
    let str = encoded.replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) { str += '='; }
    return typeof window === 'undefined'
      ? Buffer.from(str, 'base64').toString('utf8')
      : atob(str);
  } catch (e) {
    return encoded; // Si falla la decodificación, puede que ya era un ID crudo
  }
}
