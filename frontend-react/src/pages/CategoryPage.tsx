import { useLoaderData, type LoaderFunctionArgs } from "react-router";
import { MovieGrid, MovieRow } from "../components/MovieCard";
import { Pager, pageParam } from "../components/Pager";
import { Message } from "../components/States";
import { fetchMovies, fetchSchedule } from "../lib/boot";
import { DAYS, today } from "../lib/format";
import { CATEGORIES, TOP_VIEWED } from "../lib/paths";
import { useTitle } from "../lib/useTitle";

const LIMIT = 24;

export async function loadCategory({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "");
  const category = CATEGORIES.find((c) => c.path === path);
  const page = pageParam(url.searchParams);
  const list = await fetchMovies({ type: category?.type, sort: path === TOP_VIEWED ? "views" : "new", limit: LIMIT, page });
  const title = path === TOP_VIEWED ? "Top xem nhiều" : path === "/phim-moi" ? "Phim mới cập nhật" : category!.label;
  return { title, ...list };
}

export function CategoryPage() {
  const { title, page, items, total } = useLoaderData<typeof loadCategory>();
  useTitle(title);
  return (
    <>
      <div style={{ height: 12 }} />
      <MovieRow title={<>{title} <small className="note">({total} phim)</small></>} items={items} />
      {!items.length && <Message>Chưa có phim nào trong mục này.</Message>}
      <Pager page={page} pages={Math.ceil(total / LIMIT)} href={(n) => `?trang=${n}`} />
    </>
  );
}

// Một ngày lỗi thì chỉ ngày đó trống, không hỏng cả trang
export const loadSchedule = () => Promise.all(DAYS.map((_, day) => fetchSchedule(day).catch(() => [])));

export function SchedulePage() {
  const days = useLoaderData<typeof loadSchedule>();
  useTitle("Lịch chiếu trong tuần");
  return (
    <>
      <div style={{ height: 12 }} />
      {days.map((items, i) => (
        <section key={i} className="row wrap">
          <div className="head"><h2>{DAYS[i]}{i === today() && <> <small className="note">(hôm nay)</small></>}</h2></div>
          {items.length ? <MovieGrid items={items} /> : <p className="muted">Không có phim chiếu ngày này.</p>}
        </section>
      ))}
    </>
  );
}
