/** Lỗi API: message là câu tiếng Việt backend trả về, hiện thẳng cho người xem được. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function errorText(body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (Array.isArray(detail)) return detail.map((d) => String(d.msg).replace(/^Value error, /, "")).join("; ");
  return typeof detail === "string" && detail ? detail : "Có lỗi xảy ra";
}

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(errorText(body), res.status);
  return body as T;
}

export const post = <T,>(url: string, body?: unknown) =>
  api<T>(url, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
