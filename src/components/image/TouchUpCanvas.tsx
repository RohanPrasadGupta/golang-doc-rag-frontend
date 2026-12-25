import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { clamp } from "../../lib/image/types";

export type TouchUpTool = "restore" | "erase";

interface TouchUpCanvasProps {
  src: string;
  originalSrc: string;
  tool: TouchUpTool;
  brushSize: number;
  disabled?: boolean;
  onCommit: (blob: Blob) => void;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load the touch-up image."));
    image.src = src;
  });
}

export default function TouchUpCanvas({
  src,
  originalSrc,
  tool,
  brushSize,
  disabled = false,
  onCommit,
}: TouchUpCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const originalRef = useRef<HTMLImageElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function prepare() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const [working, original] = await Promise.all([
        loadImage(src),
        loadImage(originalSrc),
      ]);
      if (cancelled) return;
      canvas.width = working.naturalWidth;
      canvas.height = working.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(working, 0, 0);
      originalRef.current = original;
      setReady(true);
    }
    setReady(false);
    void prepare().catch(() => {
      if (!cancelled) setReady(false);
    });
    return () => {
      cancelled = true;
    };
  }, [originalSrc, src]);

  const pointFromEvent = useCallback((event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }, []);

  const imageRadius = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.clientWidth < 1) return Math.max(2, brushSize);
    return Math.max(2, brushSize * (canvas.width / canvas.clientWidth));
  }, [brushSize]);

  const paintAt = useCallback(
    (x: number, y: number) => {
      const canvas = canvasRef.current;
      const original = originalRef.current;
      if (!canvas || !original) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const radius = imageRadius();

      if (tool === "erase") {
        ctx.save();
        ctx.globalCompositeOperation = "destination-out";
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(original, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    },
    [imageRadius, tool],
  );

  const paintStroke = useCallback(
    (from: { x: number; y: number }, to: { x: number; y: number }) => {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const distance = Math.hypot(dx, dy);
      const step = Math.max(1, imageRadius() / 3);
      const steps = Math.max(1, Math.ceil(distance / step));
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        paintAt(from.x + dx * t, from.y + dy * t);
      }
    },
    [imageRadius, paintAt],
  );

  const commit = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (blob) onCommit(blob);
    }, "image/png");
  }, [onCommit]);

  return (
    <div className="checkerboard relative inline-block max-h-[min(70vh,36rem)] max-w-full overflow-hidden rounded-lg border border-border">
      <canvas
        ref={canvasRef}
        aria-label={tool === "restore" ? "Restore brush canvas" : "Remove brush canvas"}
        className="block max-h-[min(70vh,36rem)] max-w-full touch-none"
        onPointerDown={(event) => {
          if (disabled || !ready) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drawingRef.current = true;
          const point = pointFromEvent(event);
          lastPointRef.current = point;
          paintAt(point.x, point.y);
        }}
        onPointerMove={(event) => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const rect = canvas.getBoundingClientRect();
          setCursor({
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
          });
          if (!drawingRef.current || disabled || !ready) return;
          const point = pointFromEvent(event);
          const last = lastPointRef.current ?? point;
          paintStroke(last, point);
          lastPointRef.current = point;
        }}
        onPointerUp={() => {
          if (!drawingRef.current) return;
          drawingRef.current = false;
          lastPointRef.current = null;
          commit();
        }}
        onPointerCancel={() => {
          drawingRef.current = false;
          lastPointRef.current = null;
        }}
        onPointerLeave={() => setCursor(null)}
      />
      {cursor && (
        <span
          className="pointer-events-none absolute rounded-full border border-primary bg-primary/15"
          style={{
            width: brushSize * 2,
            height: brushSize * 2,
            left: cursor.x,
            top: cursor.y,
            transform: "translate(-50%, -50%)",
          }}
        />
      )}
      {!ready && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="spinner" aria-hidden="true" />
        </span>
      )}
    </div>
  );
}

export function clampBrushSize(value: number): number {
  return clamp(Math.round(value), 6, 96);
}
