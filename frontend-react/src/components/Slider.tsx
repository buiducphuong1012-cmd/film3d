import { useEffect, useRef, useState, type ReactNode } from "react";
import { icons } from "./icons";

/** Hàng thẻ ngang có nút trái/phải. Nút tự ẩn khi đã ở đầu/cuối hàng hoặc hàng không đủ dài. Cảm ứng thì vuốt. */
export function Slider({ children }: { children: ReactNode }) {
  const strip = useRef<HTMLDivElement>(null);
  const [can, setCan] = useState({ left: false, right: false });

  function update() {
    const el = strip.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setCan((old) => (old.left === left && old.right === right ? old : { left, right }));
  }
  useEffect(() => {
    const observer = new ResizeObserver(update);
    observer.observe(strip.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(update, [children]);

  /** Lướt đúng số thẻ đang thấy trọn vẹn, thẻ bị cắt ở mép sẽ thành thẻ đầu tiên. */
  function slide(direction: 1 | -1) {
    const el = strip.current!;
    const card = el.firstElementChild as HTMLElement;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    const step = card.offsetWidth + gap;
    const count = Math.max(1, Math.floor((el.clientWidth + gap) / step));
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * count * step, behavior: calm ? "auto" : "smooth" });
  }
  return (
    <div className="slider">
      <div ref={strip} className="strip cw" onScroll={update}>{children}</div>
      <button type="button" className="pv" aria-label="Xem các phim trước" disabled={!can.left} onClick={() => slide(-1)}>{icons.left}</button>
      <button type="button" className="nt" aria-label="Xem các phim tiếp theo" disabled={!can.right} onClick={() => slide(1)}>{icons.right}</button>
    </div>
  );
}
