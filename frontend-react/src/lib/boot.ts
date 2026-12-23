import { api, ApiError } from "./api";
import type { MovieDetail, MovieList, MovieSummary } from "./types";

/**
 * Dữ liệu công khai backend nhúng sẵn trong trang (_fill_boot trong backend/app/main.py) để vẽ ngay, khỏi chờ API.
 * Khoá phải khớp với backend; lệch khoá thì tự gọi API như thường.
 */
const boot: Record<string, unknown> = (() => {
  try {
    return JSON.parse(document.getElementById("p3-boot")?.textContent ?? "{}");
  } catch {
    return {};
  }
})();

/** Lấy từ dữ liệu nhúng nếu có, không thì gọi API. Mỗi phần nhúng chỉ dùng một lần, lần sau lấy dữ liệu mới. */
async function bootOr<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (!Object.hasOwn(boot, key)) return load();
  const value = boot[key] as T;
  delete boot[key];
  return value;
}

export interface ListOptions {
  type?: string;
  q?: string;
  sort?: "new" | "top" | "views";
  page?: number;
  limit?: number;
}

export function fetchMovies(options: ListOptions): Promise<MovieList> {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(options)) if (v !== undefined && v !== "") params.set(k, String(v));
  params.sort();
  return bootOr(`list:${params}`, () => api<MovieList>(`/api/movies?${params}`));
}

/** null nếu không có phim này (đã xoá hoặc đang ẩn). */
export function fetchMovie(slug: string): Promise<MovieDetail | null> {
  return bootOr(`movie:${slug}`, async () => {
    try {
      return await api<MovieDetail>(`/api/movies/slug/${encodeURIComponent(slug)}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  });
}

/** day: 0 = Thứ 2 ... 6 = Chủ nhật. */
export async function fetchSchedule(day: number): Promise<MovieSummary[]> {
  const res = await bootOr(`day:${day}`, () => api<{ items: MovieSummary[] }>(`/api/schedule?day=${day}`));
  return res.items;
}
