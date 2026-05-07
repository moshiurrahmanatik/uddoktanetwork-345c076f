import { ReactNode, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Props = {
  children: ReactNode;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  threshold?: number;
  className?: string;
};

export function SwipeableCard({ children, onSwipeLeft, onSwipeRight, threshold = 80, className }: Props) {
  const startX = useRef<number | null>(null);
  const [dx, setDx] = useState(0);
  const [animating, setAnimating] = useState(false);

  const onStart = (x: number) => { startX.current = x; setAnimating(false); };
  const onMove = (x: number) => {
    if (startX.current === null) return;
    setDx(x - startX.current);
  };
  const onEnd = () => {
    if (startX.current === null) return;
    setAnimating(true);
    if (dx > threshold && onSwipeRight) onSwipeRight();
    else if (dx < -threshold && onSwipeLeft) onSwipeLeft();
    setDx(0);
    startX.current = null;
  };

  const opacity = 1 - Math.min(Math.abs(dx) / 250, 0.4);

  return (
    <div
      className={cn("touch-pan-y select-none", className)}
      style={{ transform: `translateX(${dx}px) rotate(${dx / 40}deg)`, opacity, transition: animating ? "transform 0.3s, opacity 0.3s" : undefined }}
      onTouchStart={(e) => onStart(e.touches[0].clientX)}
      onTouchMove={(e) => onMove(e.touches[0].clientX)}
      onTouchEnd={onEnd}
      onMouseDown={(e) => onStart(e.clientX)}
      onMouseMove={(e) => { if (e.buttons === 1) onMove(e.clientX); }}
      onMouseUp={onEnd}
      onMouseLeave={() => { if (startX.current !== null) onEnd(); }}
    >
      {children}
    </div>
  );
}
