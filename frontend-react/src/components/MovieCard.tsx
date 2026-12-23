import type { ReactNode } from "react";
import { watchedPercent } from "../lib/history";
import { clock } from "../lib/format";
import { episodeLabel, isSingle, TYPE_LABEL } from "../lib/movie";
import { moviePath, watchPath } from "../lib/paths";
import type { HistoryItem, MovieSummary, Progress } from "../lib/types";
import { Art } from "./Art";
import { Slider } from "./Slider";

export function MovieCard({ movie: m }: { movie: MovieSummary }) {
  const episodes = isSingle(m) ? 0 : m.episode_total;
  return (
    <a className="card" href={moviePath(m.slug)}>
      <div className="poster">
        <Art movie={m} width={200} height={300} label />
        <span className="badge">{m.quality || "HD"}</span>
        {!!episodes && <span className="ep">{episodes} tập</span>}
        <span className="sub">{m.id % 2 ? "Vietsub" : "Thuyết minh"}</span>
      </div>
      <h3>{m.title}</h3>
      <small>{m.year || ""} · <span className="star">★ {m.rating || 0}</span></small>
    </a>
  );
}

export const MovieGrid = ({ items }: { items: MovieSummary[] }) => (
  <div className="grid">{items.map((m) => <MovieCard key={m.id} movie={m} />)}</div>
);

/** Một hàng phim có tiêu đề. more: đường dẫn "Xem tất cả". */
export function MovieRow({ title, items, more }: { title: ReactNode; items: MovieSummary[]; more?: string }) {
  return (
    <section className="row wrap">
      <div className="head"><h2>{title}</h2>{more && <a href={more}>Xem tất cả ›</a>}</div>
      <MovieGrid items={items} />
    </section>
  );
}

/** Thẻ ngang ở trang chủ. rank: số thứ hạng, hiện thay cho nhãn chất lượng và số tập. */
export function WideCard({ movie: m, rank }: { movie: MovieSummary; rank?: number }) {
  const episodes = isSingle(m) ? 0 : m.episode_total;
  return (
    <a className="wide" href={moviePath(m.slug)} title={m.title}>
      <Art movie={m} width={480} height={270} />
      {rank ? <span className="rank">{rank}</span> : (
        <>
          <span className="badge">{m.quality || "HD"}</span>
          {!!episodes && <span className="ep">{episodes} tập</span>}
        </>
      )}
      <div><h3>{m.title}</h3><small>{TYPE_LABEL[m.type]} · ★ {m.rating || 0}</small></div>
    </a>
  );
}

/** Các thẻ ngang xếp một hàng. */
export const WideStrip = ({ items, ranked = false }: { items: MovieSummary[]; ranked?: boolean }) => (
  <Slider>{items.map((m, i) => <WideCard key={m.id} movie={m} rank={ranked ? i + 1 : undefined} />)}</Slider>
);

export function ProgressBar({ progress }: { progress?: Progress }) {
  const percent = watchedPercent(progress);
  return percent ? <span className="prog"><i style={{ width: `${percent}%` }} /></span> : null;
}

/** Thẻ ngang "Xem tiếp": mở đúng tập đã xem, trình phát tự tua tới chỗ xem dở. */
export function ContinueCard({ item: m, onRemove }: { item: HistoryItem; onRemove?: () => void }) {
  const p = m.last;
  const done = !!p.duration && p.position >= p.duration - 15;
  return (
    <a className="wide" href={watchPath(m.slug, p.season, p.episode)} title={m.title}>
      <Art movie={m} width={480} height={270} />
      {onRemove && (
        <button type="button" className="hrm" title="Xoá khỏi lịch sử" onClick={(e) => { e.preventDefault(); onRemove(); }}>✕ Xoá</button>
      )}
      <div>
        <h3>{m.title}</h3>
        <small>{isSingle(m) ? "FULL" : episodeLabel(m, p.season, p.episode)}</small>
        <span className="left">{done ? "Đã xem hết" : `Đã xem ${clock(p.position)}${p.duration ? ` / ${clock(p.duration)}` : ""}`}</span>
      </div>
      <ProgressBar progress={p} />
    </a>
  );
}
