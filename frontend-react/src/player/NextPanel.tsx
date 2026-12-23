import { useEffect, useEffectEvent, useState } from "react";
import { Link } from "react-router";
import { icons } from "../components/icons";
import { useToast } from "../components/Toast";
import { AutoNextSwitch } from "./AutoNextSwitch";

export interface NextLink {
  href: string;
  label: string;
}

interface Props {
  next: NextLink;
  auto: boolean;
  onToggleAuto: () => void;
  /** Sắp mở tập tiếp theo. */
  onPlay: () => void;
  /** Hết giờ đếm ngược: tự mở tập tiếp theo. */
  onTimeout: () => void;
  onClose: () => void;
}

/** Khung "Tập tiếp theo", chỉ hiện khi hết video. Bật tự chuyển tập thì đếm ngược 5 giây. */
export function NextPanel({ next, auto, onToggleAuto, onPlay, onTimeout, onClose }: Props) {
  const toast = useToast();
  return (
    <div className="nxo">
      <small>Tập tiếp theo</small>
      <b>{next.label}</b>
      <AutoNextSwitch on={auto} onToggle={onToggleAuto} />
      {auto && <Countdown onDone={onTimeout} />}
      <div className="nb">
        <Link className="btn p sm" to={next.href} onClick={(e) => { if (!(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) onPlay(); }}>{icons.play}Xem ngay</Link>
        <button type="button" className="btn o sm" onClick={() => { if (auto) toast("Đã huỷ tự chuyển tập"); onClose(); }}>{auto ? "Huỷ" : "Đóng"}</button>
      </div>
    </div>
  );
}

function Countdown({ onDone }: { onDone: () => void }) {
  const [left, setLeft] = useState(5);
  const done = useEffectEvent(onDone);
  useEffect(() => {
    if (left <= 0) return done();
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);
  return <div className="cd">Tự chuyển sau <span>{left}</span> giây</div>;
}
