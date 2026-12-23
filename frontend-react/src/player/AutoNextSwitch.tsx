interface Props {
  on: boolean;
  onToggle: () => void;
  className?: string;
}

/** Công tắc "Tự chuyển tập": trên video, trong khung cuối tập và dưới tên tập, cả ba dùng chung một trạng thái. */
export const AutoNextSwitch = ({ on, onToggle, className = "" }: Props) => (
  <button type="button" className={`aut ${className}`} role="switch" aria-checked={on} aria-label="Tự chuyển tập" title="Tự chuyển sang tập tiếp theo khi xem hết" onClick={onToggle}>
    <span>Tự chuyển tập</span><i />
  </button>
);
