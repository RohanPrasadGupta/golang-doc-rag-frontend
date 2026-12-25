import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Eraser, ImageIcon, Paintbrush, Undo2 } from "lucide-react";
import SelectField from "../components/SelectField";
import UploadZone from "../components/UploadZone";
import WorkspaceShell from "../components/WorkspaceShell";
import CropCanvas from "../components/image/CropCanvas";
import TouchUpCanvas, {
  clampBrushSize,
  type TouchUpTool,
} from "../components/image/TouchUpCanvas";
import { processImage } from "../api";
import { readImageSize } from "../lib/image/process";
import {
  ALIGN_POINTS,
  FULL_CROP,
  MAX_IMAGE_BYTES,
  extensionForFormat,
  formatBytes,
  isRasterImage,
  type AlignPoint,
  type CropRect,
  type FitMode,
  type ImageSize,
  type OutputFormat,
} from "../lib/image/types";

const PRESETS = [
  { id: "original", label: "Original", width: null, height: null },
  { id: "square", label: "Square 1080", width: 1080, height: 1080 },
  { id: "passport", label: "Passport", width: 413, height: 531 },
  { id: "linkedin", label: "LinkedIn banner", width: 1584, height: 396 },
  { id: "instagram", label: "Instagram", width: 1080, height: 1080 },
  { id: "custom", label: "Custom", width: null, height: null },
] as const;

type PresetId = (typeof PRESETS)[number]["id"];
type EditMode = "crop" | TouchUpTool;

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ImageOptimizerPage() {
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceSize, setSourceSize] = useState<ImageSize | null>(null);
  const [workingBlob, setWorkingBlob] = useState<Blob | null>(null);
  const [workingUrl, setWorkingUrl] = useState<string | null>(null);

  const [removeBg, setRemoveBg] = useState(false);
  const [bgTolerance, setBgTolerance] = useState(46);
  const [bgStatus, setBgStatus] = useState<string | null>(null);
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [autoBgBlob, setAutoBgBlob] = useState<Blob | null>(null);
  const [editMode, setEditMode] = useState<EditMode>("crop");
  const [brushSize, setBrushSize] = useState(24);
  const [touchHistory, setTouchHistory] = useState<Blob[]>([]);

  const [preset, setPreset] = useState<PresetId>("original");
  const [customWidth, setCustomWidth] = useState("1080");
  const [customHeight, setCustomHeight] = useState("1080");
  const [fit, setFit] = useState<FitMode>("cover");
  const [align, setAlign] = useState<AlignPoint>("center");
  const [crop, setCrop] = useState<CropRect>(FULL_CROP);
  const [format, setFormat] = useState<OutputFormat>("image/png");
  const [quality, setQuality] = useState(0.86);
  const [targetKb, setTargetKb] = useState("");
  const [fillColor, setFillColor] = useState("#ffffff");
  const [transparentBg, setTransparentBg] = useState(false);

  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultMeta, setResultMeta] = useState<{
    width: number;
    height: number;
    quality: number;
    sizeWarning: string | null;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const outputSize = useMemo(() => {
    if (!sourceSize) return { width: null as number | null, height: null as number | null };
    if (preset === "original") {
      return {
        width: Math.max(1, Math.round(crop.width * sourceSize.width)),
        height: Math.max(1, Math.round(crop.height * sourceSize.height)),
      };
    }
    if (preset === "custom") {
      const width = Number(customWidth);
      const height = Number(customHeight);
      return {
        width: Number.isFinite(width) && width > 0 ? Math.round(width) : null,
        height: Number.isFinite(height) && height > 0 ? Math.round(height) : null,
      };
    }
    const selected = PRESETS.find((item) => item.id === preset);
    return { width: selected?.width ?? null, height: selected?.height ?? null };
  }, [crop.height, crop.width, customHeight, customWidth, preset, sourceSize]);

  const resetWorkingUrls = useCallback((nextSource: string | null, nextWorking: string | null) => {
    setSourceUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return nextSource;
    });
    setWorkingUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return nextWorking;
    });
    setResultUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      if (workingUrl) URL.revokeObjectURL(workingUrl);
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
    // Revoke leftover object URLs only on unmount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectFile = async (nextFile: File) => {
    setError(null);
    setRemoveBg(false);
    setBgStatus(null);
    setAutoBgBlob(null);
    setEditMode("crop");
    setTouchHistory([]);
    setCrop(FULL_CROP);
    setPreset("original");
    setResultBlob(null);
    setResultMeta(null);

    const nextSourceUrl = URL.createObjectURL(nextFile);
    resetWorkingUrls(nextSourceUrl, nextSourceUrl);
    setFile(nextFile);
    setWorkingBlob(nextFile);
    try {
      setSourceSize(await readImageSize(nextFile));
    } catch {
      setError("Could not read that image.");
    }
  };

  useEffect(() => {
    if (!file) return;
    let cancelled = false;

    const controller = new AbortController();

    async function applyBackground() {
      if (!file) return;
      if (!removeBg) {
        const url = URL.createObjectURL(file);
        setWorkingBlob(file);
        setAutoBgBlob(null);
        setTouchHistory([]);
        setEditMode("crop");
        setWorkingUrl((current) => {
          if (current && current !== sourceUrl) URL.revokeObjectURL(current);
          return url;
        });
        setBgStatus(null);
        return;
      }

      setIsRemovingBg(true);
      setBgStatus("Removing backdrop from the edges…");
      try {
        const result = await processImage(
          file,
          {
            removeBackground: true,
            bgTolerance: Math.min(72, bgTolerance),
            crop: null,
            align: "center",
            width: null,
            height: null,
            fit: "stretch",
            format: "image/png",
            quality: 1,
            targetKb: null,
            fillColor: "#ffffff",
            transparent: true,
          },
          controller.signal,
        );
        if (cancelled) return;
        const url = URL.createObjectURL(result.blob);
        setWorkingBlob(result.blob);
        setAutoBgBlob(result.blob);
        setTouchHistory([]);
        setWorkingUrl((current) => {
          if (current && current !== sourceUrl) URL.revokeObjectURL(current);
          return url;
        });
        setSourceSize(await readImageSize(result.blob));
        setBgStatus("Background removed. Restore missing areas or remove leftovers.");
      } catch (err) {
        if (cancelled || (err instanceof Error && err.name === "AbortError")) {
          return;
        }
        if (!cancelled) {
          setRemoveBg(false);
          setError(
            err instanceof Error
              ? err.message
              : "Background removal failed on the server.",
          );
        }
      } finally {
        if (!cancelled) setIsRemovingBg(false);
      }
    }

    void applyBackground();
    return () => {
      cancelled = true;
      controller.abort();
      setIsRemovingBg(false);
    };
  }, [bgTolerance, file, removeBg, sourceUrl]);

  useEffect(() => {
    if (!workingBlob || !outputSize.width || !outputSize.height) return;
    const controller = new AbortController();
    const handle = window.setTimeout(() => {
      void (async () => {
        setIsProcessing(true);
        setError(null);
        try {
          const parsedTarget = Number(targetKb);
          const result = await processImage(
            workingBlob,
            {
              crop,
              align,
              width: outputSize.width,
              height: outputSize.height,
              fit: preset === "original" ? "stretch" : fit,
              format,
              quality,
              targetKb:
                Number.isFinite(parsedTarget) && parsedTarget > 0
                  ? parsedTarget
                  : null,
              fillColor,
              transparent: transparentBg && format !== "image/jpeg",
            },
            controller.signal,
          );
          const url = URL.createObjectURL(result.blob);
          setResultBlob(result.blob);
          setResultMeta({
            width: result.width,
            height: result.height,
            quality: result.quality,
            sizeWarning: result.sizeWarning,
          });
          setResultUrl((current) => {
            if (current) URL.revokeObjectURL(current);
            return url;
          });
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") {
            return;
          }
          setError(
            err instanceof Error ? err.message : "Failed to process image.",
          );
        } finally {
          if (!controller.signal.aborted) setIsProcessing(false);
        }
      })();
    }, 320);
    return () => {
      window.clearTimeout(handle);
      controller.abort();
      setIsProcessing(false);
    };
  }, [
    align,
    crop,
    fillColor,
    fit,
    transparentBg,
    format,
    outputSize.height,
    outputSize.width,
    preset,
    quality,
    targetKb,
    workingBlob,
  ]);

  const applyWorkingBlob = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    setWorkingBlob(blob);
    setWorkingUrl((current) => {
      if (current && current !== sourceUrl) URL.revokeObjectURL(current);
      return url;
    });
  };

  const handleTouchUp = (blob: Blob) => {
    if (workingBlob) {
      setTouchHistory((current) => [...current.slice(-9), workingBlob]);
    }
    applyWorkingBlob(blob);
    setBgStatus("Touch-up applied");
  };

  const handleUndoTouchUp = () => {
    const previous = touchHistory[touchHistory.length - 1];
    if (!previous) return;
    setTouchHistory((current) => current.slice(0, -1));
    applyWorkingBlob(previous);
    setBgStatus(
      touchHistory.length <= 1
        ? "Background removed. Restore missing areas or remove leftovers."
        : "Touch-up applied",
    );
  };

  const handleResetTouchUp = () => {
    if (!autoBgBlob) return;
    setTouchHistory([]);
    applyWorkingBlob(autoBgBlob);
    setBgStatus("Background removed. Restore missing areas or remove leftovers.");
  };

  const handleDownload = () => {
    if (!resultBlob || !file) return;
    const base = file.name.replace(/\.[^.]+$/, "");
    downloadBlob(
      resultBlob,
      `${base}-optimized.${extensionForFormat(format)}`,
    );
  };

  return (
    <WorkspaceShell
      title="Photo editor"
      description="Crop, resize, and clean up a photo. Background removal works best on a plain studio backdrop."
      sidebarLabel="Source"
      mainLabel="Editor"
      sidebar={
        <>
          <UploadZone
            onUpload={handleSelectFile}
            isUploading={false}
            title="Add a photo"
            hint="Drop a PNG, JPEG, or WebP here"
            accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
            validateFile={isRasterImage}
            buttonLabel="Use this photo"
            busyLabel="Loading…"
            successLabel="Photo loaded."
            maxBytes={MAX_IMAGE_BYTES}
          />
          {file && sourceSize && (
            <>
              <div className="h-px bg-border" />
              <dl className="space-y-2 text-sm">
                <Meta label="File" value={file.name} />
                <Meta label="Original" value={`${sourceSize.width} × ${sourceSize.height} px`} />
                <Meta label="Size" value={formatBytes(file.size)} />
                {resultBlob && resultMeta && (
                  <>
                    <Meta
                      label="Output"
                      value={`${resultMeta.width} × ${resultMeta.height} px`}
                    />
                    <Meta label="Output size" value={formatBytes(resultBlob.size)} />
                  </>
                )}
              </dl>
            </>
          )}
        </>
      }
      main={
        !file || !workingUrl || !sourceUrl ? (
          <div className="empty-state">
            <div className="space-y-2">
              <ImageIcon className="mx-auto h-6 w-6 text-muted" aria-hidden="true" />
              <p className="text-sm font-semibold text-ink">No photo yet</p>
              <p className="max-w-sm text-sm text-muted">
                Add a photo to remove the background, crop, resize, and compress
                it.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pr-0.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted">Adjust the photo, then download the result.</p>
              <button
                type="button"
                onClick={handleDownload}
                disabled={!resultBlob || isProcessing || isRemovingBg}
                className="btn-primary w-full sm:w-auto"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download
              </button>
            </div>

            {error && (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}

            <section className="space-y-3 rounded-xl border border-border bg-surface-tint p-3 sm:p-4">
              <label className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm font-medium text-ink">
                  <Eraser className="h-4 w-4 text-primary" aria-hidden="true" />
                  Remove background
                </span>
                <input
                  type="checkbox"
                  checked={removeBg}
                  disabled={isRemovingBg}
                  onChange={(event) => setRemoveBg(event.target.checked)}
                />
              </label>
              {removeBg && (
                <label className="block space-y-1.5">
                  <span className="section-label">
                    Background match {bgTolerance}
                  </span>
                  <input
                    className="w-full"
                    type="range"
                    min={18}
                    max={72}
                    step={1}
                    value={bgTolerance}
                    disabled={isRemovingBg}
                    onChange={(event) => setBgTolerance(Number(event.target.value))}
                  />
                </label>
              )}
              {bgStatus && (
                <p className="text-xs text-muted" role="status">
                  {isRemovingBg && <span className="spinner mr-2 inline-block" />}
                  {bgStatus}
                </p>
              )}
            </section>

            {removeBg && (
              <section className="space-y-3 rounded-xl border border-border bg-surface-tint p-3 sm:p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className={editMode === "crop" ? "btn-primary px-2.5 py-1.5 text-xs" : "btn-secondary px-2.5 py-1.5 text-xs"}
                    onClick={() => setEditMode("crop")}
                  >
                    Crop
                  </button>
                  <button
                    type="button"
                    className={editMode === "restore" ? "btn-primary px-2.5 py-1.5 text-xs" : "btn-secondary px-2.5 py-1.5 text-xs"}
                    onClick={() => setEditMode("restore")}
                    disabled={isRemovingBg}
                  >
                    <Paintbrush className="h-3.5 w-3.5" aria-hidden="true" />
                    Restore
                  </button>
                  <button
                    type="button"
                    className={editMode === "erase" ? "btn-primary px-2.5 py-1.5 text-xs" : "btn-secondary px-2.5 py-1.5 text-xs"}
                    onClick={() => setEditMode("erase")}
                    disabled={isRemovingBg}
                  >
                    <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                  <button
                    type="button"
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                    onClick={handleUndoTouchUp}
                    disabled={touchHistory.length === 0}
                  >
                    <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Undo
                  </button>
                  <button
                    type="button"
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                    onClick={handleResetTouchUp}
                    disabled={!autoBgBlob || touchHistory.length === 0}
                  >
                    Reset touch-up
                  </button>
                </div>
                {(editMode === "restore" || editMode === "erase") && (
                  <label className="block space-y-1.5">
                    <span className="section-label">Brush size {brushSize}</span>
                    <input
                      className="w-full"
                      type="range"
                      min={6}
                      max={96}
                      step={1}
                      value={brushSize}
                      onChange={(event) =>
                        setBrushSize(clampBrushSize(Number(event.target.value)))
                      }
                    />
                  </label>
                )}
                <p className="text-xs text-muted">
                  Restore paints the original photo back into missing areas.
                  Remove erases leftover backdrop by hand.
                </p>
              </section>
            )}

            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-ink">
                  {editMode === "crop" ? "Crop and align" : "Touch up"}
                </h2>
                {editMode === "crop" && (
                  <button
                    type="button"
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                    onClick={() => setCrop(FULL_CROP)}
                  >
                    Reset crop
                  </button>
                )}
              </div>
              {editMode === "crop" || !sourceUrl ? (
                <CropCanvas
                  src={workingUrl}
                  crop={crop}
                  onCropChange={setCrop}
                  disabled={isRemovingBg}
                />
              ) : (
                <TouchUpCanvas
                  src={workingUrl}
                  originalSrc={sourceUrl}
                  tool={editMode}
                  brushSize={brushSize}
                  disabled={isRemovingBg}
                  onCommit={handleTouchUp}
                />
              )}
              <p className="text-xs text-muted">
                {editMode === "crop"
                  ? "Drag to draw a crop box, use the corner handles to resize, or Shift-drag to move it. Crop position chooses where the photo sits in an exact size."
                  : editMode === "restore"
                    ? "Paint over missing neck, arm, or clothing areas to bring the original pixels back."
                    : "Paint over leftover backdrop to remove those pixels."}
              </p>
              <div className="space-y-1">
                <p className="section-label">Crop position</p>
                <div className="grid w-28 grid-cols-3 gap-1">
                  {ALIGN_POINTS.map((point) => (
                    <button
                      key={point}
                      type="button"
                      aria-label={`Crop position ${point}`}
                      aria-pressed={align === point}
                      onClick={() => setAlign(point)}
                      className={[
                        "h-7 rounded-lg border text-[10px] capitalize",
                        align === point
                          ? "border-primary bg-primary-muted text-primary"
                          : "border-border bg-surface-raised text-muted",
                      ].join(" ")}
                    >
                      {point === "center" ? "C" : point.split("-").map((part) => part[0]).join("")}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1.5">
                <span className="section-label">Size preset</span>
                <SelectField
                  value={preset}
                  ariaLabel="Size preset"
                  options={PRESETS.map((item) => ({
                    value: item.id,
                    label: item.width
                      ? `${item.label} (${item.width}×${item.height})`
                      : item.label,
                  }))}
                  onChange={(value) => setPreset(value as PresetId)}
                />
              </label>
              <label className="space-y-1.5">
                <span className="section-label">Resize</span>
                <SelectField
                  value={fit}
                  disabled={preset === "original"}
                  ariaLabel="Resize"
                  options={[
                    { value: "cover", label: "Cover (crop to fill)" },
                    { value: "contain", label: "Contain (letterbox)" },
                    { value: "stretch", label: "Stretch" },
                  ]}
                  onChange={(value) => setFit(value as FitMode)}
                />
              </label>
              {preset === "custom" && (
                <>
                  <label className="space-y-1.5">
                    <span className="section-label">Width (px)</span>
                    <input
                      className="input-field"
                      type="number"
                      min={1}
                      value={customWidth}
                      onChange={(event) => setCustomWidth(event.target.value)}
                    />
                  </label>
                  <label className="space-y-1.5">
                    <span className="section-label">Height (px)</span>
                    <input
                      className="input-field"
                      type="number"
                      min={1}
                      value={customHeight}
                      onChange={(event) => setCustomHeight(event.target.value)}
                    />
                  </label>
                </>
              )}
              <label className="space-y-1.5">
                <span className="section-label">Format</span>
                <SelectField
                  value={format}
                  ariaLabel="Format"
                  options={[
                    { value: "image/png", label: "PNG" },
                    { value: "image/jpeg", label: "JPEG" },
                    { value: "image/webp", label: "WebP" },
                  ]}
                  onChange={(value) => setFormat(value as OutputFormat)}
                />
              </label>
              <label className="space-y-1.5">
                <span className="section-label">
                  Quality {Math.round(quality * 100)}%
                </span>
                <input
                  className="w-full"
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.01}
                  value={quality}
                  disabled={format !== "image/jpeg"}
                  onChange={(event) => setQuality(Number(event.target.value))}
                />
              </label>
              <label className="space-y-1.5">
                <span className="section-label">Target size (KB, optional)</span>
                <input
                  className="input-field"
                  type="number"
                  min={1}
                  placeholder="e.g. 150"
                  value={targetKb}
                  onChange={(event) => setTargetKb(event.target.value)}
                />
              </label>
              <label className="space-y-1.5">
                <span className="section-label">Fill color</span>
                <input
                  className="h-10 w-full cursor-pointer rounded-lg border border-border bg-surface-raised px-2"
                  type="color"
                  value={fillColor}
                  disabled={transparentBg && format !== "image/jpeg"}
                  onChange={(event) => {
                    setFillColor(event.target.value);
                    setTransparentBg(false);
                  }}
                />
              </label>
              <label className="flex items-center justify-between gap-3 sm:col-span-2">
                <span className="text-sm text-ink">Transparent background</span>
                <input
                  type="checkbox"
                  checked={transparentBg && format !== "image/jpeg"}
                  disabled={format === "image/jpeg"}
                  onChange={(event) => setTransparentBg(event.target.checked)}
                />
              </label>
            </section>

            <section className="grid gap-3 md:grid-cols-2">
              <PreviewCard title="Before" src={sourceUrl} />
              <PreviewCard
                title="After"
                src={resultUrl}
                busy={isProcessing || isRemovingBg}
                caption={
                  resultBlob && resultMeta
                    ? `${resultMeta.width}×${resultMeta.height} · ${formatBytes(resultBlob.size)}`
                    : undefined
                }
              />
            </section>
            {resultMeta?.sizeWarning && (
              <p className="text-sm text-warning">{resultMeta.sizeWarning}</p>
            )}
          </div>
        )
      }
    />
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="section-label">{label}</dt>
      <dd className="truncate font-medium text-ink">{value}</dd>
    </div>
  );
}

function PreviewCard({
  title,
  src,
  busy = false,
  caption,
}: {
  title: string;
  src: string | null;
  busy?: boolean;
  caption?: string;
}) {
  return (
    <figure className="overflow-hidden rounded-xl border border-border bg-surface-raised">
      <figcaption className="flex items-center justify-between border-b border-border px-3 py-2 text-xs font-medium text-muted">
        <span>{title}</span>
        {caption && <span className="tabular-nums text-ink-soft">{caption}</span>}
      </figcaption>
      <div className="checkerboard flex min-h-48 items-center justify-center p-3">
        {busy && !src ? (
          <span className="spinner" aria-hidden="true" />
        ) : src ? (
          <img
            src={src}
            alt={`${title} preview`}
            className="max-h-64 max-w-full object-contain"
          />
        ) : (
          <span className="text-xs text-muted">Waiting for output…</span>
        )}
      </div>
    </figure>
  );
}
