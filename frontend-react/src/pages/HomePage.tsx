import { useEffect, useState } from "react";
import { useLoaderData } from "react-router";
import { Art } from "../components/Art";
import { ContinueCard, MovieGrid, MovieRow } from "../components/MovieCard";
import { Message, SkeletonCards } from "../components/States";
import { fetchMovies, fetchSchedule } from "../lib/boot";
import { DAYS, today } from "../lib/format";
import { useRecentHistory } from "../lib/history";
import { TYPE_LABEL } from "../lib/movie";
import { CATEGORIES, moviePath, watchPath } from "../lib/paths";
import type { MovieSummary } from "../lib/types";

export async function loadHome() {
  const { items } = await fetchMovies({ limit: 200 });
  // Link cũ dạng /#phim-1 hoặc /#xem-1-2-3: chuyển sang đường dẫn mới
  const old = location.hash.match(/^#(phim|xem)-(\d+)(?:-(\d+)-(\d+))?$/);
  const movie = old && items.find((m) => m.id === Number(old[2]));
  if (movie) location.replace(old[1] === "phim" ? moviePath(movie.slug) : watchPath(movie.slug, Number(old[3]) || 1, Number(old[4]) || 1));
  return items;
}

const by = (key: "rating" | "year" | "views") => (a: MovieSummary, b: MovieSummary) => (b[key] || 0) - (a[key] || 0);

export function HomePage() {
  const movies = useLoaderData<typeof loadHome>();
  if (!movies.length) return <Message>Chưa có phim nào. Hãy thêm phim bằng trang crawler.</Message>;
  const newest = movies.toSorted((a, b) => by("year")(a, b) || by("rating")(a, b));
  return (
    <>
      <Hero movies={movies.toSorted(by("rating")).slice(0, 4)} />
      <ContinueRow />
      <section className="row wrap">
        <div className="head"><h2>Top xem nhiều</h2></div>
        <div className="strip">
          {movies.toSorted(by("views")).slice(0, 8).map((m, i) => (
            <a key={m.id} className="wide" href={moviePath(m.slug)}>
              <Art movie={m} width={480} height={270} />
              <span className="rank">{i + 1}</span>
              <div><h3>{m.title}</h3><small>{TYPE_LABEL[m.type]} · ★ {m.rating || 0}</small></div>
            </a>
          ))}
        </div>
      </section>
      <Schedule />
      <MovieRow title="Phim mới cập nhật" items={newest.slice(0, 12)} more="/phim-moi" />
      {CATEGORIES.filter((c) => c.type).map((c) => {
        const items = movies.filter((m) => m.type === c.type).slice(0, 6);
        return items.length > 0 && <MovieRow key={c.path} title={c.label} items={items} more={c.path} />;
      })}
    </>
  );
}

/** Phim nổi bật, tự đổi sau 6 giây cho tới khi người xem tự chọn. */
function Hero({ movies }: { movies: MovieSummary[] }) {
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const count = movies.length;
  useEffect(() => {
    if (!auto || count < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), 6000);
    return () => clearInterval(timer);
  }, [auto, count]);
  const m = movies[index]!;
  return (
    <section className="hero">
      <div className="art"><Art movie={m} width={1600} height={700} /></div>
      <div className="wrap">
        <div className="tags">
          <span className="tag hot">{m.quality || "HD"}</span><span className="tag">{TYPE_LABEL[m.type]}</span><span className="tag">{m.year}</span>
          <span className="star">★ {m.rating || 0}</span>
        </div>
        <h1>{m.title}</h1>
        <p className="en">{m.origin_title}</p>
        <p className="desc">{m.description}</p>
        <div className="btns">
          <a className="btn p" href={watchPath(m.slug)}><svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 2l11 6-11 6z" fill="currentColor" /></svg>Xem ngay</a>
          <a className="btn s" href={moviePath(m.slug)}>Chi tiết</a>
        </div>
        <div className="dots">
          {movies.map((x, i) => (
            <button key={x.id} type="button" className={i === index ? "on" : ""} aria-label={`Phim nổi bật ${i + 1}`} onClick={() => { setIndex(i); setAuto(false); }} />
          ))}
        </div>
      </div>
    </section>
  );
}

function ContinueRow() {
  const [items] = useRecentHistory(12);
  if (!items?.length) return null;
  return (
    <section className="row wrap">
      <div className="head"><h2>Xem tiếp</h2><a href="/tai-khoan/lich-su">Lịch sử xem ›</a></div>
      <div className="strip cw">{items.map((m) => <ContinueCard key={m.id} item={m} />)}</div>
    </section>
  );
}

function Schedule() {
  const [day, setDay] = useState(today);
  const [items, setItems] = useState<MovieSummary[] | null>(null);
  useEffect(() => {
    let gone = false;
    fetchSchedule(day).then((x) => !gone && setItems(x), () => !gone && setItems([]));
    return () => { gone = true; };
  }, [day]);
  return (
    <section className="row wrap">
      <div className="head"><h2>Lịch chiếu trong tuần</h2><a href="/lich-chieu">Xem cả tuần ›</a></div>
      <div className="days">{DAYS.map((d, i) => <button key={d} type="button" className={i === day ? "on" : ""} aria-pressed={i === day} onClick={() => setDay(i)}>{d}</button>)}</div>
      {!items && <SkeletonCards count={6} />}
      {items && (items.length ? <MovieGrid items={items} /> : <p className="empty">Không có phim chiếu ngày này.</p>)}
    </section>
  );
}
