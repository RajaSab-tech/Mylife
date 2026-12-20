import DOMPurify from 'dompurify';

/** Sanitize HTML before rendering anywhere (defense in depth against XSS). */
export function sanitizeHtml(dirty: string): string {
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'u', 's', 'p', 'br', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'h3', 'h4'],
    ALLOWED_ATTR: [],
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
  });
}

/** Neutralize CSV formula injection (Excel/Sheets CWE-1236) and properly quote cells. */
export function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  str = str.replace(/"/g, '""');
  return `"${str}"`;
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const safeName = sanitizeFilename(filename.endsWith('.csv') ? filename : `${filename}.csv`);
  const content = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, safeName);
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sanitizeFilename(filename);
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Prevent path traversal and unsafe filename characters. */
export function sanitizeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'file';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.{2,}/g, '.');
  return cleaned.slice(0, 120) || 'document';
}

export const ALLOWED_DOCUMENT_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB

export function validateFileUpload(
  file: File,
  allowedTypes: string[],
  maxBytes: number,
): { ok: true } | { ok: false; error: string } {
  if (!file) return { ok: false, error: 'No file selected.' };
  if (file.size === 0) return { ok: false, error: 'File appears to be empty.' };
  if (file.size > maxBytes) {
    return { ok: false, error: `File exceeds the ${(maxBytes / (1024 * 1024)).toFixed(0)} MB limit.` };
  }
  if (!allowedTypes.includes(file.type)) {
    return { ok: false, error: 'Unsupported file type. Upload PDF, PNG, JPG, WEBP, TXT, DOC, or DOCX.' };
  }
  return { ok: true };
}

export interface PasswordStrength {
  score: number; // 0..4
  label: 'Very weak' | 'Weak' | 'Fair' | 'Strong' | 'Very strong';
  feedback: string[];
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const feedback: string[] = [];
  let score = 0;
  if (password.length >= 10) score += 1;
  else feedback.push('Use at least 10 characters');
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  else feedback.push('Mix uppercase and lowercase letters');
  if (/\d/.test(password)) score += 1;
  else feedback.push('Add at least one number');
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  else feedback.push('Add a symbol (!@#$%...)');

  const labels: PasswordStrength['label'][] = ['Very weak', 'Weak', 'Fair', 'Strong', 'Very strong'];
  return { score, label: labels[score], feedback };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Simple client-side attempt rate limiter for PIN & login forms. */
const attemptsMap = new Map<string, { count: number; lockedUntil: number }>();

export function checkRateLimit(key: string, maxAttempts = 5, windowMs = 60_000): { allowed: boolean; waitSec: number } {
  const now = Date.now();
  const entry = attemptsMap.get(key);
  if (!entry) return { allowed: true, waitSec: 0 };
  if (entry.lockedUntil > now) {
    return { allowed: false, waitSec: Math.ceil((entry.lockedUntil - now) / 1000) };
  }
  if (entry.count >= maxAttempts) {
    entry.lockedUntil = now + windowMs;
    attemptsMap.set(key, entry);
    return { allowed: false, waitSec: Math.ceil(windowMs / 1000) };
  }
  return { allowed: true, waitSec: 0 };
}

export function recordFailedAttempt(key: string, maxAttempts = 5, lockoutMs = 60_000): void {
  const now = Date.now();
  const entry = attemptsMap.get(key) ?? { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= maxAttempts) {
    entry.lockedUntil = now + lockoutMs;
  }
  attemptsMap.set(key, entry);
}

export function resetRateLimit(key: string): void {
  attemptsMap.delete(key);
}

/** Compress image to data URL safely (only for local vault mode or previews). */
export function readImageAsDataUrl(file: File, maxWidth = 1000, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image content.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}
