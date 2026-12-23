import { Fragment } from "react";

/** Các nút chuyển trang: trang đầu, trang cuối và 2 trang hai bên trang hiện tại. */
export function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  const shown = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 2);
  return (
    <nav className="pager" aria-label="Trang">
      {shown.map((n, i) => (
        <Fragment key={n}>
          {i > 0 && n - shown[i - 1]! > 1 && <span>…</span>}
          <a href={href(n)} className={n === page ? "on" : ""} aria-current={n === page ? "page" : undefined}>{n}</a>
        </Fragment>
      ))}
    </nav>
  );
}

/** Đọc ?trang= trên đường dẫn, sai thì coi là trang 1. */
export const pageParam = (params: URLSearchParams) => Math.max(1, parseInt(params.get("trang") ?? "") || 1);
