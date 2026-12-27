import type { Episode, MovieDetail, MovieSummary, MovieType, Season } from "./types";

export const TYPE_LABEL: Record<MovieType, string> = { bo: "Phim bộ", le: "Phim lẻ", "3d": "Phim 3D", hh: "Hoạt hình" };

/** Một tập và phần chứa nó. Số phần, số tập là số thật do crawler/admin đặt, có thể không liền nhau (1, 3, 5...). */
export interface EpisodeRef {
  season: Season;
  episode: Episode;
}

export const isSingle = (m: MovieSummary) => m.type === "le";

/** "Phần 1 · Tập 2", phim lẻ là "Phần 1 · FULL" */
export const episodeLabel = (m: MovieSummary, season: number, episode: number) =>
  isSingle(m) ? "Phần 1 · FULL" : `Phần ${season} · Tập ${episode}`;

export const episodeName = (m: MovieSummary, e: Episode) => e.name || (isSingle(m) ? "FULL" : `Tập ${e.number}`);

export function durationText(minutes = 0): string {
  if (!minutes) return "";
  return minutes >= 60 ? `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút` : `${minutes} phút`;
}

/** Tập đầu tiên đang có nếu không ghi số; null nếu không có tập đó (chưa có, đang ẩn hoặc đã đổi số). */
export function findEpisode(m: MovieDetail, season?: number, episode?: number): EpisodeRef | null {
  const s = season === undefined ? m.seasons[0] : m.seasons.find((x) => x.number === season);
  const e = season === undefined ? s?.episodes[0] : s?.episodes.find((x) => x.number === episode);
  return s && e ? { season: s, episode: e } : null;
}

/** Tập kế tiếp: trong cùng phần, hết phần thì sang tập đầu của phần sau. */
export function nextEpisode(m: MovieDetail, { season, episode }: EpisodeRef): EpisodeRef | null {
  const inSeason = season.episodes[season.episodes.indexOf(episode) + 1];
  if (inSeason) return { season, episode: inSeason };
  const nextSeason = m.seasons[m.seasons.indexOf(season) + 1];
  const first = nextSeason?.episodes[0];
  return nextSeason && first ? { season: nextSeason, episode: first } : null;
}

const SITES: Record<string, string> = { facebook: "Facebook", youtube: "YouTube" };

/** Nguồn của tập: "Facebook · Tên kênh". Thiếu phần nào thì bỏ phần đó, không có gì thì trả về chuỗi rỗng. */
export function originText(e: Episode): string {
  return [SITES[e.origin_site ?? ""], e.origin_channel].filter(Boolean).join(" · ");
}
