import { useRef, useState, type ReactNode } from 'react';

interface EdgeSwipeBackProps {
  onBack: () => void;
  enabled?: boolean;
  className?: string;
  children: ReactNode;
}

const EDGE_WIDTH_PX = 40;
const TRIGGER_DISTANCE_PX = 68;

export function EdgeSwipeBack({
  onBack,
  enabled = true,
  className = '',
  children,
}: EdgeSwipeBackProps) {
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);

  const touchRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    locked: 'h' | 'v' | null;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    locked: null,
  });

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!enabled) return;
    const touch = e.touches[0];
    if (touch.clientX > EDGE_WIDTH_PX) {
      touchRef.current.active = false;
      return;
    }
    touchRef.current = {
      active: true,
      startX: touch.clientX,
      startY: touch.clientY,
      locked: null,
    };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!enabled || !touchRef.current.active) return;
    const touch = e.touches[0];
    const dx = touch.clientX - touchRef.current.startX;
    const dy = touch.clientY - touchRef.current.startY;

    if (!touchRef.current.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (dx > 0 && Math.abs(dx) > Math.abs(dy)) {
        touchRef.current.locked = 'h';
        setDragging(true);
      } else {
        touchRef.current.locked = 'v';
        touchRef.current.active = false;
        return;
      }
    }

    if (touchRef.current.locked === 'h') {
      setDragX(Math.max(0, dx));
    }
  };

  const handleTouchEnd = () => {
    if (!touchRef.current.active) {
      setDragging(false);
      setDragX(0);
      return;
    }
    touchRef.current.active = false;
    setDragging(false);
    if (dragX >= TRIGGER_DISTANCE_PX) {
      setDragX(0);
      onBack();
      return;
    }
    setDragX(0);
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      style={{
        transform: dragX > 0 ? `translateX(${dragX}px)` : undefined,
        transition: dragging ? 'none' : 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
      }}
      className={className}
    >
      {children}
    </div>
  );
}
