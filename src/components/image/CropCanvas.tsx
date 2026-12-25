import {
  useCallback,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { clamp, type CropRect } from "../../lib/image/types";

interface CropCanvasProps {
  src: string;
  crop: CropRect;
  onCropChange: (crop: CropRect) => void;
  disabled?: boolean;
}

type DragMode =
  | { type: "move"; startX: number; startY: number; origin: CropRect }
  | { type: "resize"; handle: ResizeHandle; origin: CropRect }
  | { type: "create"; startX: number; startY: number };

type ResizeHandle = "nw" | "ne" | "sw" | "se";

const MIN_SIZE = 0.05;

function normalizeRect(a: CropRect): CropRect {
  const x = clamp(a.x, 0, 1);
  const y = clamp(a.y, 0, 1);
  const width = clamp(a.width, MIN_SIZE, 1 - x);
  const height = clamp(a.height, MIN_SIZE, 1 - y);
  return { x, y, width, height };
}

export default function CropCanvas({
  src,
  crop,
  onCropChange,
  disabled = false,
}: CropCanvasProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragMode | null>(null);

  const pointFromEvent = useCallback((event: ReactPointerEvent) => {
    const frame = frameRef.current;
    if (!frame) return { x: 0, y: 0 };
    const rect = frame.getBoundingClientRect();
    return {
      x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
      y: clamp((event.clientY - rect.top) / rect.height, 0, 1),
    };
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Some environments do not support pointer capture.
    }
    const point = pointFromEvent(event);
    const handle = (event.target as HTMLElement).dataset.handle as
      | ResizeHandle
      | undefined;
    if (handle) {
      setDrag({ type: "resize", handle, origin: crop });
      return;
    }
    if (event.shiftKey) {
      const inside =
        point.x >= crop.x &&
        point.x <= crop.x + crop.width &&
        point.y >= crop.y &&
        point.y <= crop.y + crop.height;
      if (inside) {
        setDrag({
          type: "move",
          startX: point.x,
          startY: point.y,
          origin: crop,
        });
        return;
      }
    }
    setDrag({ type: "create", startX: point.x, startY: point.y });
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag || disabled) return;
    const point = pointFromEvent(event);

    if (drag.type === "move") {
      const dx = point.x - drag.startX;
      const dy = point.y - drag.startY;
      onCropChange(
        normalizeRect({
          x: clamp(drag.origin.x + dx, 0, 1 - drag.origin.width),
          y: clamp(drag.origin.y + dy, 0, 1 - drag.origin.height),
          width: drag.origin.width,
          height: drag.origin.height,
        }),
      );
      return;
    }

    if (drag.type === "create") {
      const x = Math.min(drag.startX, point.x);
      const y = Math.min(drag.startY, point.y);
      onCropChange(
        normalizeRect({
          x,
          y,
          width: Math.abs(point.x - drag.startX),
          height: Math.abs(point.y - drag.startY),
        }),
      );
      return;
    }

    const origin = drag.origin;
    let x = origin.x;
    let y = origin.y;
    let right = origin.x + origin.width;
    let bottom = origin.y + origin.height;
    if (drag.handle.includes("w")) x = point.x;
    if (drag.handle.includes("e")) right = point.x;
    if (drag.handle.includes("n")) y = point.y;
    if (drag.handle.includes("s")) bottom = point.y;
    onCropChange(
      normalizeRect({
        x: Math.min(x, right),
        y: Math.min(y, bottom),
        width: Math.abs(right - x),
        height: Math.abs(bottom - y),
      }),
    );
  };

  const endDrag = () => setDrag(null);

  return (
    <div
      ref={frameRef}
      role="application"
      aria-label="Crop canvas"
      className="checkerboard relative inline-block max-h-72 max-w-full touch-none overflow-hidden rounded-lg border border-border"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <img
        src={src}
        alt="Crop source"
        draggable={false}
        className="block max-h-72 max-w-full select-none"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-ink/35"
        style={{
          clipPath: `polygon(0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${crop.x * 100}% ${crop.y * 100}%, ${crop.x * 100}% ${(crop.y + crop.height) * 100}%, ${(crop.x + crop.width) * 100}% ${(crop.y + crop.height) * 100}%, ${(crop.x + crop.width) * 100}% ${crop.y * 100}%, ${crop.x * 100}% ${crop.y * 100}%)`,
        }}
      />
      <div
        className="absolute border-2 border-primary"
        style={{
          left: `${crop.x * 100}%`,
          top: `${crop.y * 100}%`,
          width: `${crop.width * 100}%`,
          height: `${crop.height * 100}%`,
        }}
      >
        {(["nw", "ne", "sw", "se"] as const).map((handle) => (
          <span
            key={handle}
            data-handle={handle}
            className={[
              "absolute h-3 w-3 rounded-sm border border-primary bg-surface-raised",
              handle === "nw" && "-left-1.5 -top-1.5 cursor-nwse-resize",
              handle === "ne" && "-right-1.5 -top-1.5 cursor-nesw-resize",
              handle === "sw" && "-bottom-1.5 -left-1.5 cursor-nesw-resize",
              handle === "se" && "-bottom-1.5 -right-1.5 cursor-nwse-resize",
            ]
              .filter(Boolean)
              .join(" ")}
          />
        ))}
      </div>
    </div>
  );
}
