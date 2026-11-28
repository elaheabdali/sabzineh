"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { ArrowLeft, ArrowRight, Crop, ImagePlus, X } from "lucide-react";
import { cn } from "../cn";

export interface UploadFileItem {
  id: string;
  file: File;
  previewUrl: string;
  /** 0–100 while "uploading"; undefined when idle. Week 1 simulates progress locally. */
  progress?: number;
  error?: string;
}

export interface UploaderProps {
  files: UploadFileItem[];
  onFilesChange: (files: UploadFileItem[]) => void;
  maxFiles?: number;
  maxSizeMB?: number;
  accept?: string;
  label?: string;
}

const DEFAULT_ACCEPT = "image/jpeg,image/png,image/webp";

/**
 * Full uploader shell (vendor product form, admin banners):
 * drag-and-drop, multiple files, previews, reorder-safe ids,
 * per-file type/size errors with retry (remove + re-add), progress
 * slot, Phase 3 reorder controls (move earlier / later buttons,
 * keyboard- and screen-reader-friendly), and a Phase 5 square-crop
 * dialog (zoom + pan sliders, canvas-rendered, no dependency).
 * Uploading itself is the consumer's job (it owns the endpoint);
 * this component manages selection, order and the File objects.
 */
export function Uploader({
  files,
  onFilesChange,
  maxFiles = 8,
  maxSizeMB = 5,
  accept = DEFAULT_ACCEPT,
  label = "Upload images",
}: UploaderProps) {
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = (incoming: FileList | File[]) => {
    const accepted = accept.split(",").map((t) => t.trim());
    const next: UploadFileItem[] = [];
    for (const file of Array.from(incoming)) {
      if (files.length + next.length >= maxFiles) break;
      if (!accepted.includes(file.type)) {
        next.push({
          id: crypto.randomUUID(),
          file,
          previewUrl: "",
          error: `Unsupported type: ${file.type || "unknown"}. Use JPG, PNG or WebP.`,
        });
        continue;
      }
      if (file.size > maxSizeMB * 1024 * 1024) {
        next.push({
          id: crypto.randomUUID(),
          file,
          previewUrl: "",
          error: `File is larger than ${maxSizeMB} MB.`,
        });
        continue;
      }
      next.push({ id: crypto.randomUUID(), file, previewUrl: URL.createObjectURL(file) });
    }
    onFilesChange([...files, ...next]);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    addFiles(event.dataTransfer.files);
  };

  const onInput = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) addFiles(event.target.files);
    event.target.value = "";
  };

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= files.length) return;
    const next = [...files];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onFilesChange(next);
  };

  const [cropId, setCropId] = useState<string | null>(null);
  const cropItem = files.find((f) => f.id === cropId && !f.error && f.previewUrl);

  const applyCrop = (item: UploadFileItem, cropped: File) => {
    URL.revokeObjectURL(item.previewUrl);
    onFilesChange(
      files.map((f) =>
        f.id === item.id
          ? { ...f, file: cropped, previewUrl: URL.createObjectURL(cropped), progress: undefined }
          : f,
      ),
    );
    setCropId(null);
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        role="button"
        tabIndex={0}
        aria-label={label}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-cream-200 bg-cream-50 px-4 py-8 text-center",
          dragOver && "border-leaf-600 bg-leaf-50",
        )}
      >
        <ImagePlus className="size-8 text-leaf-700" aria-hidden="true" />
        <p className="text-sm font-medium text-ink-900">{label}</p>
        <p className="text-xs text-neutral-600">
          Drag and drop, or click to browse — up to {maxFiles} images, {maxSizeMB} MB each (JPG, PNG, WebP).
        </p>
        <input ref={inputRef} type="file" accept={accept} multiple hidden onChange={onInput} />
      </div>
      {files.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Selected images">
          {files.map((item, index) => (
            <li key={item.id} className="relative overflow-hidden rounded-xl border border-cream-200 bg-white">
              {item.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.previewUrl} alt={item.file.name} className="aspect-square w-full object-cover" />
              ) : (
                <div className="flex aspect-square items-center justify-center bg-cream-100 p-2 text-center text-xs text-red-700">
                  {item.error ?? "Preview unavailable"}
                </div>
              )}
              {typeof item.progress === "number" ? (
                <div
                  className="absolute inset-x-0 bottom-0 h-1 bg-leaf-200"
                  role="progressbar"
                  aria-valuenow={item.progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="h-full bg-leaf-700" style={{ width: `${item.progress}%` }} />
                </div>
              ) : null}
              <p className="truncate px-2 py-1 text-xs text-neutral-600">{item.file.name}</p>
              <span className="absolute start-1 top-1 flex gap-1">
                <button
                  type="button"
                  aria-label={`Move ${item.file.name} earlier`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  className="cursor-pointer rounded-full bg-white p-1 shadow hover:bg-cream-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${item.file.name} later`}
                  disabled={index === files.length - 1}
                  onClick={() => move(index, 1)}
                  className="cursor-pointer rounded-full bg-white p-1 shadow hover:bg-cream-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                </button>
              </span>
              <span className="absolute end-1 top-1 flex gap-1">
                {item.previewUrl && !item.error ? (
                  <button
                    type="button"
                    aria-label={`Crop ${item.file.name}`}
                    onClick={() => setCropId(item.id)}
                    className="cursor-pointer rounded-full bg-white p-1 shadow hover:bg-cream-100"
                  >
                    <Crop className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
                <button
                  type="button"
                  aria-label={`Remove ${item.file.name}`}
                  onClick={() =>
                    onFilesChange(files.filter((f) => f.id !== item.id))
                  }
                  className="cursor-pointer rounded-full bg-white p-1 shadow hover:bg-cream-100"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {cropItem ? (
        <ImageCropDialog
          item={cropItem}
          onApply={(cropped) => applyCrop(cropItem, cropped)}
          onClose={() => setCropId(null)}
        />
      ) : null}
    </div>
  );
}

/**
 * Square crop dialog: zoom + horizontal/vertical pan sliders over a
 * live preview; Apply renders the selected square to an 800×800
 * canvas and hands back a JPEG File. Dependency-free by design.
 */
function ImageCropDialog({
  item,
  onApply,
  onClose,
}: {
  item: UploadFileItem;
  onApply: (file: File) => void;
  onClose: () => void;
}) {
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [ox, setOx] = useState(0);
  const [oy, setOy] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setNatural({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = item.previewUrl;
  }, [item.previewUrl]);

  // Crop square in source pixels: the shorter side at zoom 1,
  // shrinking as zoom grows; pan offsets move its centre within the
  // slack on each axis.
  const side = natural ? Math.min(natural.w, natural.h) / zoom : 0;
  const sx = natural ? Math.min(Math.max((natural.w - side) / 2 + ox * ((natural.w - side) / 2), 0), natural.w - side) : 0;
  const sy = natural ? Math.min(Math.max((natural.h - side) / 2 + oy * ((natural.h - side) / 2), 0), natural.h - side) : 0;

  const apply = () => {
    if (!natural || side === 0) return;
    setBusy(true);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 800;
      canvas.height = 800;
      const ctx = canvas.getContext("2d");
      if (!ctx) return setBusy(false);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, 800, 800);
      canvas.toBlob(
        (blob) => {
          setBusy(false);
          if (!blob) return;
          const name = item.file.name.replace(/\.[^.]+$/, "") + "-cropped.jpg";
          onApply(new File([blob], name, { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.9,
      );
    };
    img.src = item.previewUrl;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Crop ${item.file.name}`}
    >
      <div className="flex w-full max-w-md flex-col gap-4 rounded-2xl bg-white p-5">
        <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-cream-100">
          {natural && side > 0 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.previewUrl}
              alt=""
              className="absolute max-w-none"
              style={{
                width: `${(natural.w / side) * 100}%`,
                height: `${(natural.h / side) * 100}%`,
                left: `${-(sx / side) * 100}%`,
                top: `${-(sy / side) * 100}%`,
              }}
            />
          ) : null}
        </div>
        <label className="flex items-center gap-3 text-sm">
          <span className="w-16 shrink-0">Zoom</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-full"
            aria-label="Zoom"
          />
        </label>
        <label className="flex items-center gap-3 text-sm">
          <span className="w-16 shrink-0">Horizontal</span>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.01}
            value={ox}
            onChange={(e) => setOx(Number(e.target.value))}
            className="w-full"
            aria-label="Horizontal position"
          />
        </label>
        <label className="flex items-center gap-3 text-sm">
          <span className="w-16 shrink-0">Vertical</span>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.01}
            value={oy}
            onChange={(e) => setOy(Number(e.target.value))}
            className="w-full"
            aria-label="Vertical position"
          />
        </label>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full bg-cream-100 px-4 py-2 text-sm font-bold text-ink-900 hover:bg-cream-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={busy || !natural}
            className="cursor-pointer rounded-full bg-leaf-700 px-4 py-2 text-sm font-bold text-white hover:bg-leaf-800 disabled:opacity-50"
          >
            Apply crop
          </button>
        </div>
      </div>
    </div>
  );
}
