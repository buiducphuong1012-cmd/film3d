import { useState } from "react";
import { Outlet, useLocation, useSearchParams } from "react-router";
import { CATEGORIES } from "../lib/paths";
import { AccountMenu } from "./AccountMenu";
import { icons } from "./icons";
import { SessionProvider } from "./Session";
import { ToastProvider } from "./Toast";

// Link giữa các trang dùng <a> thường (tải lại trang) cho tới khi mọi trang đã chuyển sang React,
// vì trang đích có thể vẫn là bản cũ do backend trả về.
export function Layout() {
  return (
    <ToastProvider>
      <SessionProvider>
        <Header />
        <main id="app"><Outlet /></main>
        <Footer />
      </SessionProvider>
    </ToastProvider>
  );
}

function Header() {
  const [menu, setMenu] = useState(false);
  const path = useLocation().pathname.replace(/(.)\/$/, "$1");
  const [params] = useSearchParams();
  const link = (to: string, label: string) => (
    <a key={to} href={to} className={path === to ? "on" : ""} aria-current={path === to ? "page" : undefined}>{label}</a>
  );
  return (
    <header>
      <div className="wrap">
        <button type="button" className="menu" aria-label="Mở menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 5h14M3 10h14M3 15h14" /></svg>
        </button>
        <a className="logo" href="/">Phim<b>3D</b></a>
        <nav className={menu ? "open" : ""}>
          {link("/", "Trang chủ")}
          {CATEGORIES.map((c) => link(c.path, c.label))}
        </nav>
        <form className="search" action="/tim-kiem" method="get" role="search" onSubmit={(e) => { if (!String(new FormData(e.currentTarget).get("q") ?? "").trim()) e.preventDefault(); }}>
          {icons.search}
          <input name="q" type="search" defaultValue={params.get("q") ?? ""} placeholder="Tìm tên phim..." aria-label="Tìm phim" maxLength={100} />
        </form>
        <AccountMenu />
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer>
      <div className="wrap">
        <div><a className="logo" href="/">Phim<b>3D</b></a><p>Xem phim bộ, phim lẻ, phim 3D và hoạt hình, cập nhật tập mới mỗi ngày.</p></div>
        <div><h4>Danh mục</h4>{CATEGORIES.filter((c) => c.type).map((c) => <a key={c.path} href={c.path}>{c.label}</a>)}</div>
        <div><h4>Hỗ trợ</h4><a href="/">Hỏi đáp</a><a href="/">Liên hệ</a><a href="/">Điều khoản</a></div>
      </div>
    </footer>
  );
}
