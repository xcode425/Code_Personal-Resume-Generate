import React, { useEffect, useRef, useState } from 'react';

const CROP_VIEW_SIZE = 224;
const MINI_PREVIEW_SIZE = 80;
const CROP_EXPORT_SIZE = 256;

function clampCropOffset(
  img: HTMLImageElement,
  zoom: number,
  x: number,
  y: number
): { x: number; y: number } {
  const baseScale = Math.max(
    CROP_VIEW_SIZE / img.naturalWidth,
    CROP_VIEW_SIZE / img.naturalHeight
  );
  const drawnW = img.naturalWidth * baseScale * zoom;
  const drawnH = img.naturalHeight * baseScale * zoom;
  const maxX = Math.max(0, (drawnW - CROP_VIEW_SIZE) / 2);
  const maxY = Math.max(0, (drawnH - CROP_VIEW_SIZE) / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  };
}

function renderCroppedDataUrl(
  img: HTMLImageElement,
  zoom: number,
  offset: { x: number; y: number }
): string {
  const baseScale = Math.max(
    CROP_VIEW_SIZE / img.naturalWidth,
    CROP_VIEW_SIZE / img.naturalHeight
  );
  const drawnW = img.naturalWidth * baseScale * zoom;
  const drawnH = img.naturalHeight * baseScale * zoom;
  const clamped = clampCropOffset(img, zoom, offset.x, offset.y);

  const canvas = document.createElement('canvas');
  canvas.width = CROP_EXPORT_SIZE;
  canvas.height = CROP_EXPORT_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return img.src;

  const ratio = CROP_EXPORT_SIZE / CROP_VIEW_SIZE;
  const outW = drawnW * ratio;
  const outH = drawnH * ratio;
  const outX = (CROP_EXPORT_SIZE - outW) / 2 + clamped.x * ratio;
  const outY = (CROP_EXPORT_SIZE - outH) / 2 + clamped.y * ratio;
  ctx.drawImage(img, outX, outY, outW, outH);
  return canvas.toDataURL('image/jpeg', 0.9);
}

export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('无法读取图片'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('图片内容为空'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('图片解码失败'));
      img.onload = () => resolve(img);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = () => reject(new Error('图片加载失败'));
    img.onload = () => resolve(img);
    img.src = url;
  });
}

export const AiAvatarCropModal: React.FC<{
  imageEl: HTMLImageElement;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
}> = ({ imageEl, onCancel, onConfirm }) => {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const cropCanvasRef = useRef<HTMLCanvasElement>(null);
  const miniCanvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{
    pointerX: number;
    pointerY: number;
    startX: number;
    startY: number;
  } | null>(null);

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [imageEl]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  useEffect(() => {
    const baseScale = Math.max(
      CROP_VIEW_SIZE / imageEl.naturalWidth,
      CROP_VIEW_SIZE / imageEl.naturalHeight
    );
    const drawnW = imageEl.naturalWidth * baseScale * zoom;
    const drawnH = imageEl.naturalHeight * baseScale * zoom;
    const clamped = clampCropOffset(imageEl, zoom, offset.x, offset.y);
    const drawX = (CROP_VIEW_SIZE - drawnW) / 2 + clamped.x;
    const drawY = (CROP_VIEW_SIZE - drawnH) / 2 + clamped.y;

    if (cropCanvasRef.current) {
      const ctx = cropCanvasRef.current.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, CROP_VIEW_SIZE, CROP_VIEW_SIZE);
        ctx.drawImage(imageEl, drawX, drawY, drawnW, drawnH);

        const radius = CROP_VIEW_SIZE / 2 - 6;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, CROP_VIEW_SIZE, CROP_VIEW_SIZE);
        ctx.arc(CROP_VIEW_SIZE / 2, CROP_VIEW_SIZE / 2, radius, 0, Math.PI * 2, true);
        ctx.fillStyle = 'rgba(17, 20, 21, 0.56)';
        ctx.fill('evenodd');
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.arc(CROP_VIEW_SIZE / 2, CROP_VIEW_SIZE / 2, radius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    if (miniCanvasRef.current) {
      const mctx = miniCanvasRef.current.getContext('2d');
      if (mctx) {
        mctx.clearRect(0, 0, MINI_PREVIEW_SIZE, MINI_PREVIEW_SIZE);
        const ratio = MINI_PREVIEW_SIZE / CROP_VIEW_SIZE;
        mctx.drawImage(
          imageEl,
          drawX * ratio,
          drawY * ratio,
          drawnW * ratio,
          drawnH * ratio
        );
      }
    }
  }, [imageEl, zoom, offset]);

  const handleZoomChange = (rawZoom: number) => {
    const nextZoom = Math.max(1, Math.min(3, Number(rawZoom.toFixed(2))));
    setZoom(nextZoom);
    setOffset((prev) => clampCropOffset(imageEl, nextZoom, prev.x, prev.y));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="裁切自定义 API 头像"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface shadow-2xl p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-light-outline-variant dark:border-dark-outline-variant">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-cerulean text-title-md" aria-hidden="true">
              crop
            </span>
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              选择 API 头像裁切范围
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="关闭裁切弹窗"
            className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer transition-colors"
          >
            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-6">
          <canvas
            ref={cropCanvasRef}
            width={CROP_VIEW_SIZE}
            height={CROP_VIEW_SIZE}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = {
                pointerX: e.clientX,
                pointerY: e.clientY,
                startX: offset.x,
                startY: offset.y,
              };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current) return;
              const dx = e.clientX - dragRef.current.pointerX;
              const dy = e.clientY - dragRef.current.pointerY;
              setOffset(
                clampCropOffset(
                  imageEl,
                  zoom,
                  dragRef.current.startX + dx,
                  dragRef.current.startY + dy
                )
              );
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
            onPointerCancel={() => {
              dragRef.current = null;
            }}
            onWheel={(e) => {
              e.preventDefault();
              handleZoomChange(zoom + (e.deltaY < 0 ? 0.1 : -0.1));
            }}
            className="w-56 h-56 rounded-xl cursor-grab active:cursor-grabbing touch-none select-none border border-light-outline-variant dark:border-dark-outline-variant shrink-0 bg-light-surface-container dark:bg-dark-surface-container"
          />

          <div className="flex-1 w-full flex flex-col gap-4">
            <div className="flex items-center gap-3 p-3 rounded-xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low">
              <canvas
                ref={miniCanvasRef}
                width={MINI_PREVIEW_SIZE}
                height={MINI_PREVIEW_SIZE}
                className="w-10 h-10 rounded-full border border-light-outline-variant dark:border-dark-outline-variant shrink-0"
              />
              <div className="flex flex-col">
                <span className="font-label text-label-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                  实时头像效果
                </span>
                <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  拖动画面调整位置，滚轮或滑块缩放
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleZoomChange(zoom - 0.15)}
                aria-label="缩小裁切画面"
                className="w-7 h-7 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface flex items-center justify-center cursor-pointer hover:bg-light-surface-container dark:hover:bg-dark-surface-container shrink-0"
              >
                <span
                  className="material-symbols-outlined text-[15px]! w-[15px]! h-[15px]! leading-none! flex items-center justify-center"
                  aria-hidden="true"
                >
                  remove
                </span>
              </button>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
                aria-label="调整裁切缩放比例"
                className="flex-1 accent-cerulean cursor-pointer"
              />
              <button
                type="button"
                onClick={() => handleZoomChange(zoom + 0.15)}
                aria-label="放大裁切画面"
                className="w-7 h-7 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface flex items-center justify-center cursor-pointer hover:bg-light-surface-container dark:hover:bg-dark-surface-container shrink-0"
              >
                <span
                  className="material-symbols-outlined text-[15px]! w-[15px]! h-[15px]! leading-none! flex items-center justify-center"
                  aria-hidden="true"
                >
                  add
                </span>
              </button>
              <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums w-10 text-right shrink-0">
                {zoom.toFixed(1)}x
              </span>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className="px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
              >
                重置位置
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer transition-colors"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => onConfirm(renderCroppedDataUrl(imageEl, zoom, offset))}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 cursor-pointer transition-opacity"
          >
            <span
              className="material-symbols-outlined text-[16px]! w-[16px]! h-[16px]! leading-none! flex items-center justify-center"
              aria-hidden="true"
            >
              check
            </span>
            <span>应用头像</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const AiAvatarPreviewModal: React.FC<{
  avatarUrl: string;
  isActive: boolean;
  onClose: () => void;
  onUseAsCurrent: () => void;
  onRecrop: () => void;
  onUploadNew: () => void;
}> = ({ avatarUrl, isActive, onClose, onUseAsCurrent, onRecrop, onUploadNew }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="自定义 API 头像实际预览"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface shadow-2xl p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-light-outline-variant dark:border-dark-outline-variant">
          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            自定义 API 头像实际预览
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭预览"
            className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer transition-colors"
          >
            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="flex flex-col items-center gap-4">
          <div className="w-40 h-40 rounded-full overflow-hidden border-2 border-light-outline-variant dark:border-dark-outline-variant shadow-md bg-light-surface-container-low dark:bg-dark-surface-container-low">
            <img src={avatarUrl} alt="自定义 API 头像大图预览" className="w-full h-full object-cover" />
          </div>

          {/* 实际对话流效果预览 */}
          <div className="w-full p-3.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-2">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              对话流实际显示效果
            </span>
            <div className="flex items-start gap-2.5">
              <img
                src={avatarUrl}
                alt="对话头像微缩预览"
                className="w-7 h-7 rounded-full object-cover border border-light-outline-variant dark:border-dark-outline-variant shrink-0 mt-0.5"
              />
              <div className="px-3 py-2 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-body-sm text-light-on-surface dark:text-dark-on-surface">
                已结合你的档案与目标岗位要求完成一页极简版简历优化，请查看右侧实时预览。
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRecrop}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer transition-colors"
            >
              <span
                className="material-symbols-outlined text-[14px]! w-[14px]! h-[14px]! leading-none! flex items-center justify-center"
                aria-hidden="true"
              >
                crop
              </span>
              <span>重新裁切</span>
            </button>
            <button
              type="button"
              onClick={onUploadNew}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-badge-teal hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer transition-colors"
            >
              <span
                className="material-symbols-outlined text-[14px]! w-[14px]! h-[14px]! leading-none! flex items-center justify-center"
                aria-hidden="true"
              >
                upload
              </span>
              <span>更换图片</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {!isActive && (
              <button
                type="button"
                onClick={onUseAsCurrent}
                className="px-4 py-1.5 rounded-full bg-cerulean text-white font-label text-label-sm hover:opacity-90 cursor-pointer transition-opacity"
              >
                设为当前头像
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90 cursor-pointer transition-opacity"
            >
              完成
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
