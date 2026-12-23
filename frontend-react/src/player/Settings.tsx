import { useEffect, useEffectEvent } from "react";
import { icons } from "../components/icons";
import { useToast } from "../components/Toast";
import { SEEK_STEPS } from "./prefs";

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

interface Props {
  video: HTMLVideoElement;
  rate: number;
  step: number;
  downloadUrl: string;
  onStep: (seconds: number) => void;
  onClose: () => void;
}

/** Menu ⚙: tốc độ phát, bước tua, hình trong hình, tải video. */
export function Settings({ video, rate, step, downloadUrl, onStep, onClose }: Props) {
  const toast = useToast();
  // Bấm ra ngoài thì đóng. Nút ⚙ tự lo việc bật/tắt.
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element).closest(".vset, [data-vset]")) close();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  async function togglePip() {
    onClose();
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await video.requestPictureInPicture();
    } catch {
      toast("Trình duyệt không hỗ trợ hình trong hình.");
    }
  }
  return (
    <div className="vset">
      <h4>Tốc độ phát</h4>
      <div className="opts">
        {RATES.map((x) => (
          <button key={x} type="button" className={x === rate ? "on" : ""} onClick={() => { video.playbackRate = x; toast(`Tốc độ phát: ${x === 1 ? "bình thường" : `${x}x`}`); }}>
            {x === 1 ? "Bình thường" : `${x}x`}
          </button>
        ))}
      </div>
      <h4 className="kb">Bước tua</h4>
      <div className="opts kb">
        {SEEK_STEPS.map((x) => (
          <button key={x} type="button" className={x === step ? "on" : ""} onClick={() => { onStep(x); toast(`Mỗi lần tua ${x} giây`); }}>{x} giây</button>
        ))}
      </div>
      {document.pictureInPictureEnabled && (
        <button type="button" className="it" onClick={togglePip}>{icons.expand}{document.pictureInPictureElement ? "Thoát hình trong hình" : "Hình trong hình"}</button>
      )}
      <a className="it" href={downloadUrl} target="_blank" rel="noopener" download onClick={onClose}>{icons.down}Tải video</a>
    </div>
  );
}
