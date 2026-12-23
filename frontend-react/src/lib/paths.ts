import type { MovieType } from "./types";

export const moviePath = (slug: string) => `/phim/${encodeURIComponent(slug)}`;

/** Không có phần/tập: mở tập đầu tiên đang có. */
export const watchPath = (slug: string, season?: number, episode?: number) =>
  `/xem/${encodeURIComponent(slug)}${season === undefined ? "" : `/phan-${season}/tap-${episode ?? 1}`}`;

export const CATEGORIES: { path: string; label: string; type?: MovieType }[] = [
  { path: "/phim-moi", label: "Phim mới" },
  { path: "/phim-bo", label: "Phim bộ", type: "bo" },
  { path: "/phim-le", label: "Phim lẻ", type: "le" },
  { path: "/phim-3d", label: "Phim 3D", type: "3d" },
  { path: "/hoat-hinh", label: "Hoạt hình", type: "hh" },
  { path: "/lich-chieu", label: "Lịch chiếu" },
];

/** Danh sách theo lượt xem, mở từ "Top xem nhiều" ở trang chủ. Không có trong menu. */
export const TOP_VIEWED = "/xem-nhieu";
