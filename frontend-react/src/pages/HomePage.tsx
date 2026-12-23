import { useEffect, useState } from "react";
import { useLoaderData } from "react-router";
import { Art } from "../components/Art";
import { ContinueCard, WideStrip } from "../components/MovieCard";
import { Slider } from "../components/Slider";
import { Message, SkeletonStrip } from "../components/States";
import { api } from "../lib/api";
import { fetchMovies, fetchSchedule } from "../lib/boot";
import { DAYS, today } from "../lib/format";
import { useRecentHistory } from "../lib/history";
import { TYPE_LABEL } from "../lib/movie";
import { CATEGORIES, moviePath, TOP_VIEWED, watchPath } from "../lib/paths";
import type { MovieSummary } from "../lib/types";

const PER_ROW = 10; // mỗi mục, còn lại xem ở trang "Xem tất cả"
const TYPES = CATEGORIES.filter((c) => c.type);

// Các danh sách phải khớp với phần index.html trong _fill_boot (backend/app/main.py) để dùng được dữ liệu nhúng sẵn
export async function loadHome() {
  // Link cũ dạng /#phim-1 hoặc /#xem-1-2-3: chuyển sang đường dẫn mới
  const old = location.hash.match(/^#(phim|xem)-(\d+)(?:-(\d+)-(\d+))?$/);
  const movie = old && (await api<MovieSummary>(`/api/movies/${old[2]}`).catch(() => null));
  if (movie) location.replace(old[1] === "phim" ? moviePath(movie.slug) : watchPath(movie.slug, Number(old[3]) || 1, Number(old[4]) || 1));
  const [featured, viewed, newest, ...byType] = await Promise.all([
    fetchMovies({ sort: "top", limit: 4 }),
    fetchMovies({ sort: "views", limit: PER_ROW }),
    fetchMovies({ sort: "new", limit: PER_ROW }),
    ...TYPES.map((c) => fetchMovies({ type: c.type, sort: "new", limit: PER_ROW })),
  ]);
  return { featured: featured.items, viewed: viewed.items, newest: newest.items, byType: byType.map((list) => list.items) };
}

export function HomePage() {
  const { featured, viewed, newest, byType } = useLoaderData<typeof loadHome>();
  if (!featured.length) return <Message>Chưa có phim nào. Hãy thêm phim bằng trang crawler.</Message>;
  return (
    <>
      <Hero movies={featured} />
      <ContinueRow />
      <Row title="Top xem nhiều" items={viewed} more={TOP_VIEWED} ranked />
      <Schedule />
      <Row title="Phim mới cập nhật" items={newest} more="/phim-moi" />
      {TYPES.map((c, i) => byType[i]!.length > 0 && <Row key={c.path} title={c.label} items={byType[i]!} more={c.path} />)}
    </>
  );
}

function Row({ title, items, more, ranked }: { title: string; items: MovieSummary[]; more: string; ranked?: boolean }) {
  return (
    <section className="row wrap">
      <div className="head"><h2>{title}</h2><a href={more}>Xem tất cả ›</a></div>
      <WideStrip items={items} ranked={ranked} />
    </section>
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
  const [items] = useRecentHistory(PER_ROW);
  if (!items?.length) return null;
  return (
    <section className="row wrap">
      <div className="head"><h2>Xem tiếp</h2><a href="/tai-khoan/lich-su">Lịch sử xem ›</a></div>
      <Slider>{items.map((m) => <ContinueCard key={m.id} item={m} />)}</Slider>
    </section>
  );
}

function Schedule() {
  const [day, setDay] = useState(today);
  const [items, setItems] = useState<MovieSummary[] | null>(null);
  useEffect(() => {
    let gone = false;
    fetchSchedule(day).then((x) => !gone && setItems(x.slice(0, PER_ROW)), () => !gone && setItems([]));
    return () => { gone = true; };
  }, [day]);
  return (
    <section className="row wrap">
      <div className="head"><h2>Lịch chiếu trong tuần</h2><a href="/lich-chieu">Xem cả tuần ›</a></div>
      <div className="days">{DAYS.map((d, i) => <button key={d} type="button" className={i === day ? "on" : ""} aria-pressed={i === day} onClick={() => setDay(i)}>{d}</button>)}</div>
      {!items && <SkeletonStrip />}
      {items && (items.length ? <WideStrip key={items.map((m) => m.id).join()} items={items} /> : <p className="empty">Không có phim chiếu ngày này.</p>)}
    </section>
  );
}
