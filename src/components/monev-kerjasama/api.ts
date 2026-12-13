export const MONEV_API_URL =
  'https://script.google.com/macros/s/AKfycbzaC9pXqmaUot3YkyY6802rp9py77CNwuPrHaIVGYMYYlxHhu7SAVYd_RR6decdLg4k/exec';

export const MONEV_TOKEN_KEY = 'monev_t';

export interface MonevApiResponse<T = any> {
  ok: boolean;
  data?: T;
  me?: any;
  token?: string;
  error?: string;
  drive_id?: string;
  nama?: string;
  mime?: string;
  base64?: string;
  imported?: any;
}

/**
 * Call Google Apps Script Web App endpoint.
 * IMPORTANT: Do NOT set 'Content-Type: application/json' header so browser
 * sends a simple text/plain POST request without CORS preflight (OPTIONS),
 * which Google Apps Script does not support.
 */
export async function monevApi<T = any>(
  action: string,
  extra: Record<string, any> = {},
  token?: string,
): Promise<MonevApiResponse<T>> {
  const payload = {
    ...extra,
    action,
    token: token ?? (typeof window !== 'undefined' ? localStorage.getItem(MONEV_TOKEN_KEY) || '' : ''),
  };

  const res = await fetch(MONEV_API_URL, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  return res.json();
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file'));
    reader.readAsDataURL(file);
  });
}

export function parseCsvFile(file?: File | null): Promise<Record<string, string>[]> {
  return new Promise((resolve) => {
    if (!file) {
      resolve([]);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const lines = String(reader.result || '')
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .filter((x) => x.trim());
      if (!lines.length) {
        resolve([]);
        return;
      }
      const headers = (lines.shift() || '').split(',');
      const rows = lines.map((ln) => {
        const obj: Record<string, string> = {};
        const cells = ln.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/);
        headers.forEach((k, i) => {
          obj[k.trim()] = (cells[i] || '').replace(/^"|"$/g, '').trim();
        });
        return obj;
      });
      resolve(rows);
    };
    reader.onerror = () => resolve([]);
    reader.readAsText(file);
  });
}

export function triggerBase64Download(mime: string, base64: string, filename: string) {
  const a = document.createElement('a');
  a.href = `data:${mime};base64,${base64}`;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
