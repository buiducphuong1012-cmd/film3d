import { api } from "../lib/api";
import { timeAgo } from "../lib/format";
import { watchPath } from "../lib/paths";
import type { Notification } from "../lib/types";

export function NotificationLink({ item, className = "" }: { item: Notification; className?: string }) {
  function markRead() {
    if (item.read) return;
    // keepalive: trang chuyển đi ngay khi bấm, vẫn phải gửi xong
    api("/api/me/notifications/read", { method: "POST", keepalive: true, body: JSON.stringify({ ids: [item.id] }) }).catch(() => {});
  }
  return (
    <a className={`${className} ${item.read ? "" : "unread"}`} href={watchPath(item.movie_slug, item.season ?? 1, item.episode ?? 1)} onClick={markRead}>
      <b>{item.movie_title}</b>{item.text}<br /><small>{timeAgo(item.created_at)}</small>
    </a>
  );
}
