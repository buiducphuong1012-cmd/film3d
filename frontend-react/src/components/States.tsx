import type { ReactNode } from "react";

export const Message = ({ children }: { children: ReactNode }) => <p className="wrap empty">{children}</p>;

export const SkeletonCards = ({ count = 12 }: { count?: number }) => (
  <div className="grid">
    {Array.from({ length: count }, (_, i) => <div key={i}><div className="sk sk-p" /><div className="sk sk-l" /></div>)}
  </div>
);

export const SkeletonStrip = () => (
  <div className="strip cw">{Array.from({ length: 4 }, (_, i) => <div key={i} className="sk sk-w" />)}</div>
);

export const PageSkeleton = () => (
  <div className="skw" role="status" aria-label="Đang tải">
    <div className="wrap"><div className="sk sk-h" /><SkeletonCards /></div>
  </div>
);
