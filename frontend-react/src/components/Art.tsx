import { useId, type ReactNode } from "react";
import type { MovieSummary } from "../lib/types";

const STYLES = ["city", "hill", "planet", "sun", "wave", "moon"];

/** Ảnh phim. Phim chưa có ảnh thì vẽ một hình SVG theo màu của phim. Khung ngang ưu tiên banner vì poster dọc sẽ bị cắt nhiều. */
export function Art({ movie, width: w, height: h, label = false }: { movie: MovieSummary; width: number; height: number; label?: boolean }) {
  const id = useId();
  const src = w > h ? movie.banner_url || movie.poster_url : movie.poster_url || movie.banner_url;
  if (src) return <img src={src} alt={movie.title} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />;

  const hue = movie.style?.hue ?? (movie.id * 47) % 360;
  const dark = `hsl(${(hue + 40) % 360} 60% 18%)`;
  const light = `hsl(${(hue + 200) % 360} 70% 65%)`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={movie.title}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={`hsl(${hue} 70% 55%)`} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      <rect width={w} height={h} fill={`url(#${id})`} />
      {shapes(movie.style?.art || STYLES[movie.id % 6]!, w, h, light, dark)}
      {label && (
        <text x={w / 2} y={h * 0.9} textAnchor="middle" fontFamily="Be Vietnam Pro,sans-serif" fontWeight="900" fontSize={w / 11} fill="#fff">
          {movie.title.toUpperCase().slice(0, 18)}
        </text>
      )}
    </svg>
  );
}

function shapes(style: string, w: number, h: number, light: string, dark: string): ReactNode {
  switch (style) {
    case "city":
      return (
        <>
          {Array.from({ length: 9 }, (_, i) => {
            const height = h * (0.25 + ((i * 37) % 50) / 100);
            return <rect key={i} x={(i * w) / 9} y={h - height} width={w / 9 - 3} height={height} fill="#0008" />;
          })}
          <circle cx={w * 0.7} cy={h * 0.28} r={w * 0.12} fill={light} opacity=".8" />
        </>
      );
    case "hill":
      return (
        <>
          <circle cx={w * 0.3} cy={h * 0.3} r={w * 0.14} fill={light} opacity=".85" />
          <path d={`M0 ${h * 0.7} Q${w * 0.3} ${h * 0.45} ${w * 0.6} ${h * 0.68} T${w} ${h * 0.6} V${h} H0Z`} fill="#0006" />
          <path d={`M0 ${h * 0.82} Q${w * 0.4} ${h * 0.62} ${w} ${h * 0.8} V${h} H0Z`} fill="#000a" />
        </>
      );
    case "planet":
      return (
        <>
          <circle cx={w * 0.55} cy={h * 0.38} r={w * 0.26} fill={light} />
          <ellipse cx={w * 0.55} cy={h * 0.38} rx={w * 0.42} ry={w * 0.07} fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="3" />
          {Array.from({ length: 14 }, (_, i) => <circle key={i} cx={(i * 71) % w} cy={(i * 53) % (h * 0.8)} r="1.5" fill="#fff" />)}
        </>
      );
    case "sun":
      return (
        <>
          <circle cx={w * 0.5} cy={h * 0.55} r={w * 0.3} fill={light} />
          <rect y={h * 0.62} width={w} height={h * 0.38} fill="#0009" />
        </>
      );
    case "wave":
      return (
        <>
          <circle cx={w * 0.75} cy={h * 0.22} r={w * 0.08} fill={light} />
          {[0, 1, 2].map((i) => {
            const y = h * (0.55 + i * 0.12);
            return <path key={i} d={`M0 ${y} Q${w * 0.25} ${y - h * 0.05} ${w * 0.5} ${y} T${w} ${y} V${h} H0Z`} fill="#000" opacity={0.25 + i * 0.2} />;
          })}
        </>
      );
    case "moon":
      return (
        <>
          <circle cx={w * 0.62} cy={h * 0.3} r={w * 0.2} fill={light} />
          <circle cx={w * 0.7} cy={h * 0.26} r={w * 0.18} fill={dark} />
          <path d={`M0 ${h} L${w * 0.2} ${h * 0.6} L${w * 0.35} ${h * 0.75} L${w * 0.55} ${h * 0.5} L${w * 0.8} ${h * 0.78} L${w} ${h * 0.65} V${h}Z`} fill="#000a" />
        </>
      );
    default:
      return null;
  }
}
