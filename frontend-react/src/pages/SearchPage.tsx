import { useLoaderData, type LoaderFunctionArgs } from "react-router";
import { MovieRow } from "../components/MovieCard";
import { Pager, pageParam } from "../components/Pager";
import { Message } from "../components/States";
import { fetchMovies } from "../lib/boot";
import { useTitle } from "../lib/useTitle";

const LIMIT = 24;
const TYPES = [["", "Tất cả"], ["bo", "Phim bộ"], ["le", "Phim lẻ"], ["3d", "Phim 3D"], ["hh", "Hoạt hình"]] as const;

/** /tim-kiem?q=ten-phim&loai=bo&trang=2 (tìm không cần gõ dấu) */
export async function loadSearch({ request }: LoaderFunctionArgs) {
  const params = new URL(request.url).searchParams;
  const q = (params.get("q") ?? "").trim().slice(0, 100);
  const type = TYPES.some(([key]) => key === params.get("loai")) ? params.get("loai")! : "";
  const page = pageParam(params);
  return { q, type, page, result: q ? await fetchMovies({ q, type, limit: LIMIT, page }) : null };
}

export function SearchPage() {
  const { q, type, page, result } = useLoaderData<typeof loadSearch>();
  useTitle(q ? `Tìm "${q}"` : "Tìm kiếm");
  const href = (loai: string, trang?: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (loai) params.set("loai", loai);
    if (trang) params.set("trang", String(trang));
    return `/tim-kiem?${params}`;
  };
  return (
    <>
      <section className="sh wrap">
        <h1>{q ? `Kết quả cho “${q}”` : "Tìm phim"}</h1>
        <form action="/tim-kiem" method="get" role="search">
          <input name="q" defaultValue={q} placeholder="Nhập tên phim, tên gốc hoặc thể loại..." aria-label="Tên phim" maxLength={100} autoFocus />
          {type && <input type="hidden" name="loai" value={type} />}
          <button className="btn p">Tìm</button>
        </form>
        <div className="chips">{TYPES.map(([key, label]) => <a key={key} className={`chip ${key === type ? "on" : ""}`} href={href(key)}>{label}</a>)}</div>
      </section>
      {!result && <p className="wrap muted">Gõ tên phim rồi bấm Tìm. Không cần gõ dấu, ví dụ "mua ha da lat".</p>}
      {result && !result.items.length && <Message>Không tìm thấy phim nào khớp “{q}”.</Message>}
      {result && result.items.length > 0 && (
        <>
          <MovieRow title={`${result.total} phim`} items={result.items} />
          <Pager page={page} pages={Math.ceil(result.total / LIMIT)} href={(n) => href(type, n)} />
        </>
      )}
    </>
  );
}
