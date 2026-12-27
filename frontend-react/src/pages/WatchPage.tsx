import { useEffect, useRef, useState } from "react";
import { Link, useLoaderData, useNavigate, type LoaderFunctionArgs } from "react-router";
import { Art } from "../components/Art";
import { Comments } from "../components/Comments";
import { EpisodeThumb } from "../components/EpisodeThumb";
import { icons } from "../components/icons";
import { ListButton } from "../components/ListButton";
import { ReportButton } from "../components/ReportButton";
import { useSession } from "../components/Session";
import { Message } from "../components/States";
import { useToast } from "../components/Toast";
import { post } from "../lib/api";
import { fetchMovie } from "../lib/boot";
import { compactNumber, dateText } from "../lib/format";
import { fetchProgress, saveProgress } from "../lib/history";
import { durationText, episodeLabel, episodeName, findEpisode, isSingle, nextEpisode, originText, type EpisodeRef } from "../lib/movie";
import { moviePath, watchPath } from "../lib/paths";
import type { MovieDetail, Progress } from "../lib/types";
import { useTitle } from "../lib/useTitle";
import { AutoNextSwitch } from "../player/AutoNextSwitch";
import type { Source } from "../player/engine";
import { Player } from "../player/Player";
import { useAutoNext, useTheater } from "../player/prefs";

let current: MovieDetail | null = null;

/** /xem/<slug>/phan-<n>/tap-<n>, không ghi phần/tập thì mở tập đầu tiên. */
export async function loadWatch({ params }: LoaderFunctionArgs) {
  const spot = (params["*"] ?? "").match(/^(?:phan-(\d+)\/tap-(\d+)\/?)?$/);
  if (!spot) return { movie: null };
  const slug = params.slug!;
  let movie: MovieDetail | null;
  if (current?.slug === slug) {
    // Đổi tập trong trang: lấy lại phim để có tập vừa thêm và bỏ tập vừa ẩn, nhưng mạng lỗi hoặc chậm quá 3 giây thì dùng dữ liệu đang có
    const known = current;
    movie = await Promise.race([fetchMovie(slug).catch(() => known), new Promise<MovieDetail>((ok) => setTimeout(ok, 3000, known))]);
  } else {
    movie = await fetchMovie(slug);
  }
  current = movie;
  return { movie, season: spot[1] ? Number(spot[1]) : undefined, episode: spot[2] ? Number(spot[2]) : undefined };
}

export function WatchPage() {
  const { movie, season, episode } = useLoaderData<typeof loadWatch>();
  const at = movie && findEpisode(movie, season, episode);
  useTitle(!movie ? "Không tìm thấy phim" : at ? `${movie.title} - ${episodeLabel(movie, at.season.number, at.episode.number)}` : movie.title);
  if (!movie) return <Message>Không tìm thấy phim. Có thể phim đã bị xoá hoặc đang được cập nhật.</Message>;
  if (!at) {
    return (
      <Message>
        Không tìm thấy tập này. Có thể tập đang tạm ẩn hoặc đã đổi số.<br /><br />
        <a className="btn o sm" href={moviePath(movie.slug)}>Xem danh sách tập</a>
      </Message>
    );
  }
  return <WatchView movie={movie} at={at} />;
}

const keyOf = ({ season, episode }: EpisodeRef) => `${season.number}-${episode.number}`;

function WatchView({ movie: m, at }: { movie: MovieDetail; at: EpisodeRef }) {
  const { season, episode } = at;
  const navigate = useNavigate();
  const toast = useToast();
  const [autoNext, setAutoNext] = useAutoNext();
  const [theater, setTheater] = useTheater();
  useEffect(() => {
    document.body.classList.toggle("theater", theater);
    return () => document.body.classList.remove("theater");
  }, [theater]);
  const { source, progress } = useSource(m, at);
  useCountView(m.id, keyOf(at));

  const link = (r: EpisodeRef) => watchPath(m.slug, r.season.number, r.episode.number);
  const label = episodeLabel(m, season.number, episode.number);
  const origin = originText(episode);
  const next = nextEpisode(m, at);
  const nextLink = next && { href: link(next), label: episodeLabel(m, next.season.number, next.episode.number) };

  function toggleAutoNext() {
    setAutoNext(!autoNext);
    toast(autoNext ? "Đã tắt tự chuyển tập" : "Hết tập sẽ tự chuyển sang tập tiếp theo");
  }
  return (
    <>
      <div className="wtop"><div className="h"><b>{m.title}</b><small>{label}</small></div></div>
      <div className="wrap">
        {episode.video_url && source ? (
          <Player
            source={source} switching={source.key !== keyOf(at)} next={nextLink}
            theater={theater} onToggleTheater={() => setTheater(!theater)}
            autoNext={autoNext} onToggleAutoNext={toggleAutoNext} onPlayNext={() => nextLink && navigate(nextLink.href)}
          />
        ) : (
          <div className="pl load" style={{ cursor: "default" }}>
            <div className="art"><Art movie={m} width={1600} height={900} /></div>
            <div className="ov"><b>{m.title}</b>{label}</div>
            {!episode.video_url && <div className="nxo" role="status"><b>Tập này chưa có video</b><div className="cd">Bạn quay lại sau nhé.</div></div>}
          </div>
        )}
        <div className="wb">
          <div>
            <a className="bc" href={moviePath(m.slug)}>{m.title} ›</a>
            <h1>{label}</h1>
            <div className="meta">
              <span>{icons.server} Máy chủ riêng</span><span className="chip g chip s">Bản dịch 6.0</span><span>{durationText(episode.duration_min)}</span>
              <span>Phát hành {dateText(episode.release_date || season.release_date)}</span><span>{compactNumber(m.views ?? 0)} lượt xem</span>
              {origin && <span>Nguồn: {origin}</span>}
            </div>
            <p style={{ color: "#d7e0e1" }}>{m.description}</p>
            <div className="acts">
              <ListButton list="saved" movieId={m.id} />
              <ListButton list="follows" movieId={m.id} />
              <a className="btn o sm" href={moviePath(m.slug)}>Tất cả các tập</a>
              {nextLink && <Link className="btn c sm" to={nextLink.href} onClick={scrollTop}>{icons.next}Tập tiếp theo</Link>}
              {nextLink && <AutoNextSwitch className="btn o sm" on={autoNext} onToggle={toggleAutoNext} />}
              <ReportButton target={{ movieId: m.id, season: season.number, episode: episode.number, label: `${m.title} · Phần ${season.number} · Tập ${episode.number}` }} />
            </div>
          </div>
          <EpisodeList movie={m} at={at} progress={progress} link={link} />
        </div>
        <Comments movieId={m.id} season={season.number} episode={episode.number} />
      </div>
    </>
  );
}

/** Bấm chọn tập khác thì về đầu trang, trừ khi đang toàn màn hình. */
function scrollTop() {
  if (!document.fullscreenElement) scrollTo(0, 0);
}

function EpisodeList({ movie: m, at, progress, link }: { movie: MovieDetail; at: EpisodeRef; progress: Progress[]; link: (r: EpisodeRef) => string }) {
  const { season } = at;
  const index = m.seasons.indexOf(season);
  const previous = m.seasons[index - 1], following = m.seasons[index + 1];
  const seasonLink = (s: typeof season) => link({ season: s, episode: s.episodes[0]! });
  const arrow = (s: typeof previous, label: string, icon: typeof icons.left) =>
    s ? <Link to={seasonLink(s)} aria-label={label} onClick={scrollTop}>{icon}</Link> : <a className="x" aria-label={label} aria-disabled="true">{icon}</a>;
  return (
    <aside className="sp">
      <div className="top">
        {arrow(previous, "Phần trước", icons.left)}
        <div><b>Phần {season.number}</b><small>{season.episodes.length} tập · Đang xem</small></div>
        {arrow(following, "Phần sau", icons.right)}
      </div>
      <div className="ssr">
        {m.seasons.map((s) => <Link key={s.number} to={seasonLink(s)} className={s === season ? "on" : ""} onClick={scrollTop}>Phần {s.number}</Link>)}
      </div>
      <div className="el">
        {season.episodes.map((e) => {
          const on = e === at.episode;
          return (
            <Link key={`${season.number}-${e.number}`} className={`ei ${on ? "on" : ""}`} to={link({ season, episode: e })} aria-current={on ? "true" : undefined} onClick={scrollTop}>
              <EpisodeThumb movie={m} season={season.number} episode={e} playing={on} progress={progress.find((p) => p.season === season.number && p.episode === e.number)} />
              <div>
                <div className="cs">
                  <span className="chip chip s">NGUỒN RIÊNG</span><span className="chip y chip s">{m.id % 2 ? "PHỤ ĐỀ" : "THUYẾT MINH"}</span>
                  {on && <span className="now">Đang xem</span>}
                </div>
                <h3>{episodeName(m, e)}</h3>
                <time>{dateText(e.release_date || season.release_date)}</time>
              </div>
            </Link>
          );
        })}
      </div>
      {following
        ? <Link className="nx" to={seasonLink(following)} onClick={scrollTop}>▷ Xem Phần {following.number} · {following.episodes.length} tập</Link>
        : !isSingle(m) && m.next_season && <div className="nx muted">Phần {m.next_season.number ?? season.number + 1} đang được xử lý</div>}
    </aside>
  );
}

/**
 * Nguồn video của tập đang mở, có sẵn vị trí xem dở. Chờ biết người xem là ai và đã xem tới đâu rồi mới trả về,
 * trong lúc chờ vẫn là nguồn của tập trước.
 */
function useSource(m: MovieDetail, at: EpisodeRef) {
  const { me, ready } = useSession();
  const signedIn = !!me;
  const canSave = useRef(signedIn);
  useEffect(() => { canSave.current = signedIn; }, [signedIn]);

  const [source, setSource] = useState<Source | null>(null);
  const [progress, setProgress] = useState<Progress[]>([]);
  const key = keyOf(at), url = at.episode.video_url;
  const movieId = m.id, seasonNo = at.season.number, episodeNo = at.episode.number;
  useEffect(() => {
    if (!ready) return;
    let gone = false;
    void (signedIn ? fetchProgress(movieId) : Promise.resolve([])).then((items) => {
      if (gone) return;
      setProgress(items);
      if (!url) return setSource(null);
      const last = items.find((p) => p.season === seasonNo && p.episode === episodeNo);
      // Mới xem vài giây hoặc đã xem gần hết thì phát từ đầu
      const resume = last && last.position > 5 && (!last.duration || last.position < last.duration - 15) ? last.position : 0;
      const save: Source["save"] = (position, duration, keepalive) => {
        if (canSave.current) saveProgress(movieId, seasonNo, episodeNo, position, duration, keepalive);
      };
      // Đăng nhập giữa chừng: chỉ cập nhật tiến độ, không mở lại video đang xem
      setSource((old) => (old?.key === key ? old : { key, url, resume, save }));
    });
    return () => { gone = true; };
  }, [ready, signedIn, movieId, seasonNo, episodeNo, key, url]);
  return { source, progress };
}

/** Cộng một lượt xem mỗi lần mở một tập. */
function useCountView(movieId: number, key: string) {
  const counted = useRef("");
  useEffect(() => {
    if (counted.current === key) return; // StrictMode chạy effect hai lần khi phát triển
    counted.current = key;
    post(`/api/movies/${movieId}/view`).catch(() => {});
  }, [movieId, key]);
}
