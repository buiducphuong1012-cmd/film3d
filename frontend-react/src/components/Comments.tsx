import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, post } from "../lib/api";
import { timeAgo } from "../lib/format";
import type { Comment } from "../lib/types";
import { icons } from "./icons";
import { useSession } from "./Session";
import { useToast } from "./Toast";

const COLORS = ["#c2410c", "#7c3aed", "#0e7490", "#be185d", "#4d7c0f", "#b45309"];

/** Bình luận của phim. Có season, episode thì bình luận gửi kèm tập đang xem. */
export function Comments({ movieId, season, episode }: { movieId: number; season?: number; episode?: number }) {
  const { me } = useSession();
  const toast = useToast();
  const [data, setData] = useState<{ items: Comment[]; total: number } | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    api<{ items: Comment[]; total: number }>(`/api/movies/${movieId}/comments`).then(
      (d) => { setData(d); setFailed(false); },
      () => setFailed(true),
    );
  }, [movieId]);
  useEffect(load, [load]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    const name = me?.name ?? String(values.get("name")).trim();
    const content = String(values.get("content")).trim();
    if (!name || !content) return;
    try {
      await post(`/api/movies/${movieId}/comments`, { name, content, season, episode });
      (form.elements.namedItem("content") as HTMLTextAreaElement).value = "";
      toast("Đã gửi bình luận");
      load();
    } catch {
      toast("Gửi bình luận không thành công.");
    }
  }

  return (
    <div className="sec">
      <h2>{icons.chat}Bình luận <span className="c">{data?.total ? `· ${data.total}` : ""}</span></h2>
      <form className="cf" onSubmit={submit}>
        <div id="cwho">
          {me
            ? <p className="muted" style={{ margin: 0, fontSize: 14 }}>Bình luận với tên <b>{me.name}</b></p>
            : <input name="name" maxLength={40} placeholder="Tên của bạn (hoặc đăng nhập)" required aria-label="Tên" />}
        </div>
        <textarea name="content" maxLength={1000} placeholder="Viết bình luận..." required aria-label="Nội dung bình luận" />
        <button className="btn c sm">Gửi bình luận</button>
      </form>
      {failed && <p className="note">Không tải được bình luận.</p>}
      {!failed && data?.items.map((c, i) => <CommentItem key={c.id} comment={c} color={COLORS[i % COLORS.length]!} />)}
      {!failed && data?.items.length === 0 && (
        <p className="muted" style={{ textAlign: "center", fontSize: 14, marginTop: 22 }}>Chưa có bình luận nào. Hãy là người đầu tiên!</p>
      )}
    </div>
  );
}

function CommentItem({ comment: c, color }: { comment: Comment; color: string }) {
  const [liked, setLiked] = useState(false); // chỉ hiện trên máy người xem, backend chưa có lượt thích bình luận
  const admin = c.role === "admin";
  return (
    <div className="cm">
      <span className="av" style={{ background: admin ? "#d8325a" : color }}>{c.name[0]}</span>
      <div>
        <header><b>{c.name}</b>{admin && <span className="chip r chip s">QUẢN TRỊ</span>}<span>{timeAgo(c.created_at)}</span></header>
        <p>{c.content}</p>
        <button type="button" className={`lk ${liked ? "on" : ""}`} onClick={() => setLiked(!liked)}>👍 Thích{liked ? " · 1" : ""}</button>
      </div>
    </div>
  );
}
