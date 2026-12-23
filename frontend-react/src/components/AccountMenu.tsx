import { useEffect, useRef, useState } from "react";
import { api, post } from "../lib/api";
import type { Me, Notification } from "../lib/types";
import { icons } from "./icons";
import { NotificationLink } from "./NotificationLink";
import { useSession } from "./Session";

/** Góc phải đầu trang: nút Đăng nhập, hoặc chuông thông báo và menu tài khoản. */
export function AccountMenu() {
  const { me, ready, maybeSignedIn, openAuth } = useSession();
  const [open, setOpen] = useState<"menu" | "bell" | null>(null);
  const box = useRef<HTMLDivElement>(null);

  // Bấm ra ngoài hoặc phím Esc thì đóng
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("click", onClick);
    addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!me) {
    return (
      <div id="authbox">
        {!ready && maybeSignedIn ? <span className="sk sk-av" /> : <button type="button" className="btn c sm" onClick={() => openAuth()}>Đăng nhập</button>}
      </div>
    );
  }
  const close = () => setOpen(null);
  return (
    <div id="authbox" ref={box}>
      <button type="button" className="ib bell" aria-label="Thông báo" aria-expanded={open === "bell"} onClick={() => setOpen(open === "bell" ? null : "bell")}>
        {icons.bell}
        {me.unread > 0 && <span className="bd">{me.unread > 9 ? "9+" : me.unread}</span>}
      </button>
      <button type="button" className="me" aria-label="Tài khoản" aria-expanded={open === "menu"} onClick={() => setOpen(open === "menu" ? null : "menu")}>
        {(me.name[0] ?? "?").toUpperCase()}
      </button>
      {open === "menu" && <UserMenu me={me} onClose={close} />}
      {open === "bell" && <Notifications onClose={close} />}
    </div>
  );
}

function UserMenu({ me, onClose }: { me: Me; onClose: () => void }) {
  const { logout } = useSession();
  return (
    <div className="dd">
      <div className="hd"><b>{me.name}</b><small>{me.email}</small></div>
      <a href="/tai-khoan">{icons.user}Thông tin tài khoản</a>
      <a href="/tai-khoan/da-luu">{icons.book}Phim đã lưu · {me.saved.length}</a>
      <a href="/tai-khoan/yeu-thich">{icons.heart}Yêu thích · {me.liked.length}</a>
      <a href="/tai-khoan/theo-doi">{icons.bell}Nhận thông báo · {me.follows.length}</a>
      <a href="/tai-khoan/lich-su">{icons.play}Đã xem gần đây</a>
      <button type="button" className="it" onClick={() => { onClose(); void logout(); }}>{icons.login}Đăng xuất</button>
    </div>
  );
}

function Notifications({ onClose }: { onClose: () => void }) {
  const { refresh } = useSession();
  const [data, setData] = useState<{ items: Notification[]; unread: number } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let gone = false;
    api<{ items: Notification[]; unread: number }>("/api/me/notifications/list?limit=8").then(
      (d) => !gone && setData(d),
      (err: Error) => !gone && setError(err.message),
    );
    return () => { gone = true; };
  }, []);

  if (!data) return <div className="dd"><p className="empty" style={{ padding: 16 }}>{error || "Đang tải..."}</p></div>;

  async function readAll() {
    await post("/api/me/notifications/read", { ids: [] }).catch(() => {});
    await refresh();
    onClose();
  }
  return (
    <div className="dd">
      <div className="hd"><b>Thông báo</b><small>{data.unread ? `${data.unread} chưa đọc` : "Không có thông báo mới"}</small></div>
      {data.items.map((n) => (
        <NotificationLink key={n.id} item={n} className="n" />
      ))}
      {!data.items.length && <p className="muted" style={{ padding: 10, fontSize: 14 }}>Bấm "Nhận thông báo" ở trang phim để được báo khi có tập mới.</p>}
      <div className="ft">
        <a href="/thong-bao">Xem tất cả</a>
        {data.unread > 0 && <button type="button" onClick={readAll}>Đánh dấu đã đọc</button>}
      </div>
    </div>
  );
}
