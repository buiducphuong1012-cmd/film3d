import { useEffect, useState, type ReactNode } from "react";
import { useLoaderData, type LoaderFunctionArgs } from "react-router";
import { Art } from "../components/Art";
import { Comments } from "../components/Comments";
import { EpisodeThumb } from "../components/EpisodeThumb";
import { icons } from "../components/icons";
import { ListButton } from "../components/ListButton";
import { MovieRow } from "../components/MovieCard";
import { ReportButton } from "../components/ReportButton";
import { useSession } from "../components/Session";
import { Message } from "../components/States";
import { useToast } from "../components/Toast";
import { fetchMovie, fetchMovies } from "../lib/boot";
import { clock, compactNumber, dateText } from "../lib/format";
import { fetchProgress } from "../lib/history";
import { episodeLabel, episodeName, isSingle, TYPE_LABEL } from "../lib/movie";
import { CATEGORIES, watchPath } from "../lib/paths";
import type { MovieDetail, MovieSummary, Progress } from "../lib/types";
import { useTitle } from "../lib/useTitle";

export async function loadMovie({ params }: LoaderFunctionArgs) {
  const movie = await fetchMovie(params.slug!);
  if (!movie) return null;
  const same = await fetchMovies({ type: movie.type, limit: 7 }).then((r) => r.items, () => []);
  return { movie, related: same.filter((m) => m.id !== movie.id).slice(0, 6) };
}

export function MoviePage() {
  const data = useLoaderData<typeof loadMovie>();
  useTitle(data?.movie.title ?? "Không tìm thấy phim");
  if (!data) return <Message>Không tìm thấy phim. Có thể phim đã bị xoá hoặc đang được cập nhật.</Message>;
  return <MovieView key={data.movie.id} movie={data.movie} related={data.related} />;
}

function MovieView({ movie: m, related }: { movie: MovieDetail; related: MovieSummary[] }) {
  const toast = useToast();
  const seasons = m.seasons;
  const first = seasons[0]!, last = seasons.at(-1)!;
  const lastEpisode = last.episodes.at(-1)!;
  const jump = (n: number) => {
    const el = document.getElementById(`ss-${n}`) as HTMLDetailsElement | null;
    if (!el) return;
    el.open = true;
    el.scrollIntoView({ behavior: "smooth" });
  };
  const next = m.next_season;
  return (
    <>
      <section className="dt">
        <div className="art"><Art movie={m} width={1600} height={800} /></div>
        <div className="wrap">
          <div>
            <div className="chips">
              <span className="chip g">↻ Tự động cập nhật phần mới</span>
              <span className="chip">{isSingle(m) ? "Hoàn thành" : "Đang cập nhật"}</span>
              <span className="muted" style={{ fontSize: 14 }}>{m.year || ""}</span>
            </div>
            <h1 className="serif">{m.title}</h1>
            {m.origin_title && <CopyTitle text={m.origin_title} />}
            <div className="chips" style={{ marginTop: 10 }}>
              {m.genres?.length ? m.genres.map((g) => <a key={g} className="chip" href={`/tim-kiem?q=${encodeURIComponent(g)}`}>{g}</a>) : <span className="chip">Đang cập nhật</span>}
              <a className="chip" href={CATEGORIES.find((c) => c.type === m.type)?.path ?? "/phim-moi"}>{TYPE_LABEL[m.type]}</a>
              <span className="chip">{m.quality || "HD"}</span>
            </div>
            <p className="desc">{m.description}</p>
            <Stats movie={m} />
            <Rating />
            <div className="acts">
              <ResumeButton movie={m} />
              <a className="btn c" href={watchPath(m.slug, last.number, lastEpisode.number)}>{icons.spark}Xem tập mới nhất <small>{episodeLabel(m, last.number, lastEpisode.number)}</small></a>
              <a className="btn o" href={watchPath(m.slug, first.number, first.episodes[0]!.number)}>{icons.play}Xem từ đầu</a>
            </div>
            <div className="acts">
              <ListButton list="saved" movieId={m.id} />
              <ListButton list="liked" movieId={m.id} />
              <ListButton list="follows" movieId={m.id} />
              <ReportButton target={{ movieId: m.id, label: m.title }} />
            </div>
          </div>
          <div className="cover">
            <Art movie={m} width={800} height={500} />
            {!m.poster_url && !m.banner_url && <span className="ct">{m.title}</span>}
            <span className="ss">SS{last.number}</span>
          </div>
        </div>
      </section>
      <div className="wrap">
        {next && (
          <div className="proc">
            <div>
              <b>Phần {next.number ?? last.number + 1} đang được xử lý</b>
              <small className="muted">Sẽ có trên Phim3D ngay khi hoàn tất. Bấm "Nhận thông báo" để được báo.</small>
            </div>
            <div className="pb">
              <div>{next.stage || "Đang lồng tiếng"}<span>{next.progress ?? 0}%</span></div>
              <div className="pbar"><i style={{ width: `${next.progress ?? 0}%` }} /></div>
            </div>
          </div>
        )}
        <div className="lbar">
          <h2>Danh sách tập</h2>
          {seasons.map((s) => <button key={s.number} type="button" onClick={() => jump(s.number)}>Phần {s.number}</button>)}
        </div>
        {seasons.toReversed().map((s) => (
          <details key={s.number} className="season" id={`ss-${s.number}`} open={s === last}>
            <summary>
              <span className="n">{s.number}</span>
              <span className="tt">
                <b>Phần {s.number}</b>
                {s === last && <><span className="chip g chip s">Mới nhất</span> </>}
                <span className="chip chip s">Bản dịch 6.0</span>
                <small>{s.episodes.length} tập · Ra mắt {dateText(s.release_date)}</small>
              </span>
              <span className="cv">{icons.down}</span>
            </summary>
            {s.episodes.map((e) => (
              <a key={e.number} className="erow" href={watchPath(m.slug, s.number, e.number)}>
                <span className="i">{e.number}</span>
                <EpisodeThumb movie={m} season={s.number} episode={e} />
                <div><span className="chip chip s">NGUỒN RIÊNG</span><h3>{episodeName(m, e)}</h3><time>{dateText(e.release_date || s.release_date)}</time></div>
              </a>
            ))}
          </details>
        ))}
        <div className="sec">
          <h2 style={{ justifyContent: "space-between" }}>
            <span style={{ display: "contents", color: "var(--acc)" }}>{icons.user}</span>
            <span style={{ flex: 1 }}>Bài viết về phim này</span>
            <button type="button" className="btn o sm" onClick={() => toast("Trình soạn bài viết sẽ có ở bản sau.")}>{icons.pen}Viết bài về phim này</button>
          </h2>
          <p className="muted" style={{ fontSize: 14, margin: 0 }}>Chưa có bài viết nào. Review, hỏi đáp hay rủ mọi người cùng xem nhé!</p>
        </div>
        <Comments movieId={m.id} />
      </div>
      {related.length > 0 && <MovieRow title="Có thể bạn thích" items={related} />}
    </>
  );
}

function CopyTitle({ text }: { text: string }) {
  const toast = useToast();
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      toast("Đã chép tên gốc");
    } catch {
      toast("Không chép được, bạn bôi đen để chép nhé.");
    }
  }
  return <button type="button" className="link" onClick={copy}>⧉ Chép tên gốc: {text}</button>;
}

function Stats({ movie: m }: { movie: MovieDetail }) {
  const episodes = m.seasons.flatMap((s) => s.episodes);
  const minutes = episodes.reduce((sum, e) => sum + (e.duration_min ?? 0), 0);
  const stats: [string, ReactNode][] = [
    ["Điểm đánh giá", <><span className="star">★</span> {m.rating || 0}</>],
    ["Yêu thích", <><span style={{ color: "#f472b6" }}>♥</span> {compactNumber(m.likes ?? 0)}</>],
    ["Số phần", m.seasons.length],
    ["Số tập", episodes.length],
    ["Thời lượng", minutes >= 60 ? `${Math.round(minutes / 60)} giờ` : `${minutes} phút`],
    ["Lượt xem", compactNumber(m.views ?? 0)],
  ];
  return <div className="stats">{stats.map(([label, value]) => <div key={label} className="stat"><small>{label}</small><b>{value}</b></div>)}</div>;
}

/** Chấm sao chỉ hiện trên máy người xem, backend chưa lưu điểm. */
function Rating() {
  const [stars, setStars] = useState(0);
  return (
    <div className="rate" id="rate">
      Chấm điểm phim:{" "}
      {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className={n <= stars ? "on" : ""} aria-label={`${n} sao`} onClick={() => setStars(n)}>★</button>)}
      <span>{stars ? `Bạn chấm ${stars} sao` : "Chưa có ai chấm"}</span>
    </div>
  );
}

/** Nút "Xem tiếp" khi người đã đăng nhập xem dở phim này. */
function ResumeButton({ movie: m }: { movie: MovieDetail }) {
  const signedIn = !!useSession().me;
  const [last, setLast] = useState<Progress>();
  useEffect(() => {
    if (!signedIn) return setLast(undefined);
    let gone = false;
    void fetchProgress(m.id).then((items) => !gone && setLast(items[0]));
    return () => { gone = true; };
  }, [signedIn, m.id]);
  if (!last) return null;
  return (
    <a className="btn p" href={watchPath(m.slug, last.season, last.episode)}>
      {icons.play}Xem tiếp <small>{isSingle(m) ? "" : `${episodeLabel(m, last.season, last.episode)} · `}{clock(last.position)}</small>
    </a>
  );
}
