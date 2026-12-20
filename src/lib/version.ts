export const APP_VERSION = '1.2.0';

export interface AppVersionMeta {
  version: string;
  minSupportedVersion: string;
  publishedAt: string;
  releaseNotes: string;
}

export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

/** Always bypasses HTTP and service-worker caches to inspect the live server version. */
export async function fetchServerVersion(): Promise<AppVersionMeta | null> {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<AppVersionMeta>;
    if (!data.version) return null;
    return {
      version: String(data.version),
      minSupportedVersion: String(data.minSupportedVersion ?? '1.0.0'),
      publishedAt: String(data.publishedAt ?? ''),
      releaseNotes: String(data.releaseNotes ?? ''),
    };
  } catch {
    return null;
  }
}
