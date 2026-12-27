/** Kiểu dữ liệu API trả về. Tên trường khớp với backend/app và docs/MONGODB.md. */
export type MovieType = "bo" | "le" | "3d" | "hh";

export interface Episode {
  number: number;
  name?: string;
  duration_min?: number;
  video_url?: string;
  /** Tập cũ không có, khi đó lấy ngày của phần. */
  release_date?: string;
  /** Loại nguồn và tên kênh đăng video gốc. Tập cũ có thể không có. */
  origin_site?: "facebook" | "youtube" | "other";
  origin_channel?: string;
}

export interface Season {
  number: number;
  release_date?: string;
  episodes: Episode[];
}

/** Phim trong danh sách (không kèm từng tập). */
export interface MovieSummary {
  id: number;
  slug: string;
  title: string;
  origin_title?: string;
  type: MovieType;
  year?: number;
  genres?: string[];
  quality?: string;
  rating?: number;
  description?: string;
  poster_url?: string;
  banner_url?: string;
  views?: number;
  likes?: number;
  style?: { hue?: number; art?: string };
  schedule_days?: number[];
  next_season?: { number?: number; stage?: string; progress?: number } | null;
  season_count?: number;
  episode_total?: number;
}

/** Một phim, kèm danh sách phần và tập. */
export interface MovieDetail extends MovieSummary {
  seasons: Season[];
}

export interface MovieList {
  items: MovieSummary[];
  total: number;
  page: number;
  limit: number;
}

/** Vị trí đã xem của một tập, tính bằng giây. */
export interface Progress {
  season: number;
  episode: number;
  position: number;
  duration: number;
  updated_at: string;
}

export type HistoryItem = MovieSummary & { last: Progress };

export interface Comment {
  id: string;
  name: string;
  content: string;
  role: string;
  created_at: string;
}

export type ListName = "saved" | "liked" | "follows";

export interface Me {
  id: string;
  email: string;
  name: string;
  created_at: string;
  saved: number[];
  liked: number[];
  follows: number[];
  unread: number;
}

export interface Notification {
  id: string;
  movie_id: number;
  movie_slug: string;
  movie_title: string;
  season: number | null;
  episode: number | null;
  text: string;
  read: boolean;
  created_at: string;
}
