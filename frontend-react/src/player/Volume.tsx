import { useEffect, useState, type CSSProperties } from "react";
import { icons } from "../components/icons";

/** Âm lượng dạng thanh dọc, thay nút loa và thanh ngang của trình duyệt (CSS .vv ẩn phần gốc). */
export function Volume({ video: v }: { video: HTMLVideoElement }) {
  const read = () => (v.muted ? 0 : Math.round(v.volume * 100));
  const [level, setLevel] = useState(read);
  useEffect(() => {
    const update = () => setLevel(read());
    v.addEventListener("volumechange", update);
    return () => v.removeEventListener("volumechange", update);
  });

  function change(value: number) {
    v.volume = value / 100;
    v.muted = !value;
  }
  function toggle() {
    if (!v.muted && v.volume) {
      v.muted = true;
      return;
    }
    v.muted = false;
    if (!v.volume) v.volume = 0.5;
  }
  const title = level ? "Tắt tiếng" : "Bật tiếng";
  return (
    <div className="vol">
      <button type="button" title={title} aria-label={title} onClick={toggle}>{level ? icons.volume : icons.muted}</button>
      <div className="vp">
        <input
          type="range" min="0" max="100" step="5" value={level} aria-label="Âm lượng" aria-orientation="vertical"
          style={{ "--v": `${level}%` } as CSSProperties} onChange={(e) => change(Number(e.target.value))}
        />
      </div>
    </div>
  );
}
