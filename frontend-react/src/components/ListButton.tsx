import type { ListName } from "../lib/types";
import { icons } from "./icons";
import { useSession } from "./Session";
import { useToast } from "./Toast";

const TEXT = {
  saved: { off: "Lưu phim", on: "Đã lưu", icon: icons.book, added: "Đã lưu phim", removed: "Đã bỏ lưu" },
  liked: { off: "Thích", on: "Đã thích", icon: icons.heart, added: "Đã thêm vào yêu thích", removed: "Đã bỏ thích" },
  follows: {
    off: "Nhận thông báo", on: "Đang nhận thông báo", icon: icons.bell,
    added: "Bạn sẽ nhận thông báo khi có tập mới", removed: "Đã tắt thông báo phim này",
  },
};

/** Nút Lưu phim / Thích / Nhận thông báo. */
export function ListButton({ list, movieId }: { list: ListName; movieId: number }) {
  const { me, openAuth, toggle } = useSession();
  const toast = useToast();
  const text = TEXT[list];
  const on = !!me?.[list].includes(movieId);

  async function click() {
    if (!me) return openAuth(`Đăng nhập để ${text.off.toLowerCase()}.`);
    try {
      toast((await toggle(list, movieId)) ? text.added : text.removed);
    } catch (err) {
      toast((err as Error).message);
    }
  }
  return (
    <button type="button" className={`btn o sm ${on ? "on" : ""}`} aria-pressed={on} onClick={click}>
      {text.icon}<span>{on ? text.on : text.off}</span>
    </button>
  );
}
