import { Star, Trash2 } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';

const SWIPE_THRESHOLD = 72;

export function SwipeMessageCard({
  children,
  highlighted,
  onClick,
  onSwipeRight,
  onSwipeLeft,
}: {
  children: ReactNode;
  highlighted?: boolean;
  onClick: () => void;
  onSwipeRight: () => void;
  onSwipeLeft: () => void;
}) {
  const startXRef = useRef<number | null>(null);
  const movedRef = useRef(false);
  const [offsetX, setOffsetX] = useState(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    startXRef.current = e.clientX;
    movedRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startXRef.current === null) return;
    const dx = e.clientX - startXRef.current;
    if (Math.abs(dx) > 8) movedRef.current = true;
    const clamped = Math.max(-110, Math.min(110, dx));
    setOffsetX(clamped);
  };

  const finishSwipe = () => {
    if (offsetX >= SWIPE_THRESHOLD) {
      onSwipeRight();
    } else if (offsetX <= -SWIPE_THRESHOLD) {
      onSwipeLeft();
    }
    startXRef.current = null;
    setOffsetX(0);
  };

  return (
    <div className="swipe-wrap">
      {offsetX !== 0 ? (
        <div className={`swipe-bg ${offsetX > 0 ? 'swipe-bg--star' : 'swipe-bg--delete'}`}>
          <span className="row" style={{ gap: 6 }}>
            {offsetX > 0 ? (
              <>
                <Star size={14} fill="currentColor" />
                <span>پین / نشان</span>
              </>
            ) : (
              <>
                <Trash2 size={14} />
                <span>حذف</span>
              </>
            )}
          </span>
        </div>
      ) : null}
      <div
        className={`glass-card glass-card--interactive swipe-card ${highlighted ? 'msg-card--highlighted' : ''}`}
        style={{
          transform: `translateX(${String(offsetX)}px)`,
          transition: startXRef.current === null ? 'transform 0.18s ease' : 'none',
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
        onClick={() => {
          if (!movedRef.current) onClick();
        }}
      >
        {children}
      </div>
    </div>
  );
}
