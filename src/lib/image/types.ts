export type OutputFormat = "image/png" | "image/jpeg" | "image/webp";

export type FitMode = "contain" | "cover" | "stretch";

export type AlignPoint =
  | "top-left"
  | "top"
  | "top-right"
  | "left"
  | "center"
  | "right"
  | "bottom-left"
  | "bottom"
  | "bottom-right";

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageSize {
  width: number;
  height: number;
}

export interface ProcessOptions {
  crop: CropRect | null;
  align: AlignPoint;
  width: number | null;
  height: number | null;
  fit: FitMode;
  format: OutputFormat;
  quality: number;
  targetKb: number | null;
  fillColor: string;
}

export interface ProcessResult {
  blob: Blob;
  width: number;
  height: number;
  quality: number;
  sizeWarning: string | null;
}

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export const FULL_CROP: CropRect = { x: 0, y: 0, width: 1, height: 1 };

export const ALIGN_POINTS: AlignPoint[] = [
  "top-left",
  "top",
  "top-right",
  "left",
  "center",
  "right",
  "bottom-left",
  "bottom",
  "bottom-right",
];

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function extensionForFormat(format: OutputFormat): string {
  if (format === "image/jpeg") return "jpg";
  if (format === "image/webp") return "webp";
  return "png";
}

export function isRasterImage(file: File): string | null {
  const name = file.name.toLowerCase();
  const ok =
    file.type === "image/png" ||
    file.type === "image/jpeg" ||
    file.type === "image/webp" ||
    name.endsWith(".png") ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".webp");
  return ok ? null : "Only PNG, JPEG, or WebP images are supported.";
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function alignFactors(align: AlignPoint): { x: number; y: number } {
  const x = align.endsWith("left") ? 0 : align.endsWith("right") ? 1 : 0.5;
  const y = align.startsWith("top") ? 0 : align.startsWith("bottom") ? 1 : 0.5;
  return { x, y };
}
