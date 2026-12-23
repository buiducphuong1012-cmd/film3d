/** "vừa xong", "5 phút trước"... quá 7 ngày thì hiện ngày. */
export function timeAgo(iso: string): string {
  const date = new Date(iso);
  const s = (Date.now() - date.getTime()) / 1000;
  if (s < 60) return "vừa xong";
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  if (s < 604800) return `${Math.floor(s / 86400)} ngày trước`;
  return date.toLocaleDateString("vi-VN");
}

/** 1234 -> "1,2K", 2500000 -> "2,5 triệu" */
export function compactNumber(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(".", ",")} triệu`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace(".", ",")}K`;
  return String(n);
}

/** Giây -> "1:02:03" hoặc "2:03" */
export function clock(seconds: number): string {
  const x = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(x / 3600), m = Math.floor((x % 3600) / 60);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${h ? `${h}:${two(m)}` : m}:${two(x % 60)}`;
}

/** "2026-12-23" -> "23/12/2026" */
export const dateText = (iso = "") => iso.split("-").reverse().join("/");

export const DAYS = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];
/** 0 = Thứ 2 ... 6 = Chủ nhật */
export const today = () => (new Date().getDay() + 6) % 7;
