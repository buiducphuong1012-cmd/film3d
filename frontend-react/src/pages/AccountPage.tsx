import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useLocation } from "react-router";
import { ContinueCard, MovieCard } from "../components/MovieCard";
import { NotificationLink } from "../components/NotificationLink";
import { useSession } from "../components/Session";
import { Message, SkeletonCards } from "../components/States";
import { useToast } from "../components/Toast";
import { api, post } from "../lib/api";
import { useRecentHistory } from "../lib/history";
import type { HistoryItem, ListName, Me, MovieSummary, Notification } from "../lib/types";
import { useTitle } from "../lib/useTitle";

const TABS: { path: string; label: string; view: (me: Me) => ReactNode }[] = [
  { path: "/tai-khoan", label: "Thông tin", view: (me) => <Info me={me} /> },
  { path: "/tai-khoan/da-luu", label: "Phim đã lưu", view: (me) => <SavedList key="saved" me={me} list="saved" empty={'Chưa lưu phim nào. Bấm "Lưu phim" ở trang phim để xem lại sau.'} /> },
  { path: "/tai-khoan/yeu-thich", label: "Yêu thích", view: (me) => <SavedList key="liked" me={me} list="liked" empty="Chưa có phim yêu thích." /> },
  { path: "/tai-khoan/theo-doi", label: "Nhận thông báo", view: (me) => <SavedList key="follows" me={me} list="follows" empty={'Chưa theo dõi phim nào. Bấm "Nhận thông báo" ở trang phim để được báo khi có tập mới.'} /> },
  { path: "/tai-khoan/lich-su", label: "Đã xem gần đây", view: () => <History /> },
  { path: "/thong-bao", label: "Thông báo", view: () => <NotificationList /> },
];

export function AccountPage() {
  const { me, ready, openAuth } = useSession();
  const path = useLocation().pathname.replace(/\/$/, "");
  const tab = TABS.find((t) => t.path === path);
  useTitle(tab?.label ?? "Tài khoản");

  if (!tab) return <Message>Không tìm thấy trang.</Message>;
  if (!ready) return <div className="wrap" style={{ paddingTop: 24 }}><SkeletonCards count={6} /></div>;
  if (!me) {
    return (
      <div className="wrap empty" style={{ textAlign: "center" }}>
        <p>Bạn cần đăng nhập để xem trang này.</p>
        <button type="button" className="btn p" onClick={() => openAuth()}>Đăng nhập</button>
      </div>
    );
  }
  return (
    <div className="wrap acc">
      <div className="top">
        <span className="big">{(me.name[0] ?? "?").toUpperCase()}</span>
        <div><h1>{me.name}</h1><span className="muted">{me.email} · tham gia {new Date(me.created_at).toLocaleDateString("vi-VN")}</span></div>
      </div>
      <nav className="tabs">
        {TABS.map((t) => <a key={t.path} href={t.path} className={t === tab ? "on" : ""}>{t.label}{t.path === "/thong-bao" && me.unread > 0 && ` · ${me.unread}`}</a>)}
      </nav>
      {tab.view(me)}
    </div>
  );
}

function Info({ me }: { me: Me }) {
  const { refresh } = useSession();
  const toast = useToast();

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name")).trim();
    try {
      await post("/api/me/profile", { name });
      await refresh();
      toast("Đã lưu");
    } catch (err) {
      toast((err as Error).message);
    }
  }
  async function savePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    if (values.get("new") !== values.get("again")) return toast("Hai mật khẩu mới không khớp");
    try {
      await post("/api/me/password", { old_password: values.get("old"), new_password: values.get("new") });
      form.reset();
      toast("Đã đổi mật khẩu");
    } catch (err) {
      toast((err as Error).message);
    }
  }
  const stats = [["Phim đã lưu", me.saved.length], ["Yêu thích", me.liked.length], ["Nhận thông báo", me.follows.length], ["Thông báo chưa đọc", me.unread]] as const;
  return (
    <>
      <div className="af">
        <form onSubmit={saveProfile}>
          <h2>Thông tin</h2>
          <label>Email<input value={me.email} disabled /></label>
          <label>Tên hiển thị<input name="name" maxLength={40} required defaultValue={me.name} /></label>
          <button className="btn p">Lưu thay đổi</button>
        </form>
        <form onSubmit={savePassword}>
          <h2>Đổi mật khẩu</h2>
          <label>Mật khẩu hiện tại<input name="old" type="password" required autoComplete="current-password" /></label>
          <label>Mật khẩu mới (ít nhất 6 ký tự)<input name="new" type="password" required minLength={6} autoComplete="new-password" /></label>
          <label>Nhập lại mật khẩu mới<input name="again" type="password" required minLength={6} autoComplete="new-password" /></label>
          <button className="btn p">Đổi mật khẩu</button>
        </form>
      </div>
      <div className="stats" style={{ marginTop: 22, maxWidth: "none" }}>
        {stats.map(([label, n]) => <div key={label} className="stat"><small>{label}</small><b>{n}</b></div>)}
      </div>
    </>
  );
}

function SavedList({ me, list, empty }: { me: Me; list: ListName; empty: string }) {
  const { toggle } = useSession();
  const toast = useToast();
  const [items, setItems] = useState<MovieSummary[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let gone = false;
    api<{ items: MovieSummary[] }>(`/api/me/${list}`).then((r) => !gone && setItems(r.items), (err: Error) => !gone && setError(err.message));
    return () => { gone = true; };
  }, [list]);

  async function remove(id: number) {
    try {
      await toggle(list, id);
      toast("Đã bỏ khỏi danh sách");
    } catch (err) {
      toast((err as Error).message);
    }
  }
  if (error) return <p className="empty">{error}</p>;
  if (!items) return <SkeletonCards count={6} />;
  const shown = items.filter((m) => me[list].includes(m.id));
  if (!shown.length) return <p className="empty">{empty}</p>;
  return (
    <div className="grid" style={{ marginTop: 16 }}>
      {shown.map((m) => (
        <div key={m.id} className="itm">
          <MovieCard movie={m} />
          <button type="button" className="rm" onClick={() => remove(m.id)}>Bỏ khỏi danh sách</button>
        </div>
      ))}
    </div>
  );
}

function History() {
  const toast = useToast();
  const [items, setItems] = useRecentHistory(60);
  async function remove(movie: HistoryItem) {
    try {
      await api(`/api/me/history/${movie.id}`, { method: "DELETE" });
      setItems((list) => list && list.filter((m) => m.id !== movie.id));
      toast("Đã xoá khỏi lịch sử xem");
    } catch (err) {
      toast((err as Error).message);
    }
  }
  if (!items) return <SkeletonCards count={6} />;
  if (!items.length) return <p className="empty">Chưa xem phim nào. Phim bạn xem sẽ hiện ở đây để xem tiếp.</p>;
  return <div className="strip hgrid" style={{ marginTop: 16 }}>{items.map((m) => <ContinueCard key={m.id} item={m} onRemove={() => remove(m)} />)}</div>;
}

function NotificationList() {
  const { me, refresh } = useSession();
  const toast = useToast();
  const [items, setItems] = useState<Notification[] | null>(null);
  const [error, setError] = useState("");
  const unread = me?.unread; // đọc hết từ menu chuông thì danh sách này cũng cập nhật theo
  const load = useCallback(() => {
    api<{ items: Notification[] }>("/api/me/notifications/list?limit=100").then((r) => setItems(r.items), (err: Error) => setError(err.message));
  }, []);
  useEffect(load, [load, unread]);

  async function readAll() {
    try {
      await post("/api/me/notifications/read", { ids: [] });
      await refresh();
    } catch (err) {
      toast((err as Error).message);
    }
  }
  if (error) return <p className="empty">{error}</p>;
  if (!items) return <SkeletonCards count={6} />;
  if (!items.length) return <p className="empty">Chưa có thông báo. Bấm "Nhận thông báo" ở trang phim để được báo khi có tập mới.</p>;
  return (
    <>
      {!!unread && <button type="button" className="btn o sm" onClick={readAll}>Đánh dấu tất cả đã đọc</button>}
      <div className="nlist">{items.map((n) => <NotificationLink key={n.id} item={n} />)}</div>
    </>
  );
}
