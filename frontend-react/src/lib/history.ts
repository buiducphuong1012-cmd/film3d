import { useEffect, useState } from "react";
import { useSession } from "../components/Session";
import { api } from "./api";
import type { HistoryItem, Progress } from "./types";

/** Lưu vị trí đang xem (giây). keepalive: rời trang rồi trình duyệt vẫn gửi đi. */
export function saveProgress(movieId: number, season: number, episode: number, position: number, duration: number, keepalive = false) {
  const body = { movie_id: movieId, season, episode, position: Math.round(position), duration: Math.round(duration || 0) };
  api("/api/me/history", { method: "PUT", keepalive, body: JSON.stringify(body) }).catch(() => {});
}

/** Các tập đã xem của một phim, xem gần nhất đứng đầu. Lỗi thì coi như chưa xem, không chặn việc xem phim. */
export async function fetchProgress(movieId: number): Promise<Progress[]> {
  try {
    return (await api<{ items: Progress[] }>(`/api/me/history/${movieId}`)).items;
  } catch {
    return [];
  }
}

/** Phim xem gần đây của người đã đăng nhập. null = đang tải. */
export function useRecentHistory(limit: number) {
  const { me, ready } = useSession();
  const signedIn = !!me;
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (!signedIn) return setItems([]);
    let gone = false;
    api<{ items: HistoryItem[] }>(`/api/me/history?limit=${limit}`).then(
      (r) => !gone && setItems(r.items),
      () => !gone && setItems([]),
    );
    return () => { gone = true; };
  }, [ready, signedIn, limit]);
  return [items, setItems] as const;
}

/** Phần trăm đã xem, 0 nếu chưa biết thời lượng. */
export const watchedPercent = (p?: Progress) => (p?.duration ? Math.min(100, Math.round((p.position / p.duration) * 100)) : 0);
