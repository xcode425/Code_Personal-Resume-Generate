import React, { useEffect, useRef, useState } from 'react';
import { useResumeAgent } from '../../store/useResumeAgentStore';
import { UserAvatar } from './AppChrome';

const CROP_VIEW_SIZE = 176;
const CROP_EXPORT_SIZE = 256;

function clampCropOffset(
  img: HTMLImageElement,
  zoom: number,
  x: number,
  y: number
): { x: number; y: number } {
  const baseScale = Math.max(CROP_VIEW_SIZE / img.naturalWidth, CROP_VIEW_SIZE / img.naturalHeight);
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
  const baseScale = Math.max(CROP_VIEW_SIZE / img.naturalWidth, CROP_VIEW_SIZE / img.naturalHeight);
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
  return canvas.toDataURL('image/jpeg', 0.88);
}

function loadImageFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('无法读取图片文件'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('图片读取为空'));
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

export const AvatarEditorCard: React.FC<{
  onNotice?: (message: string) => void;
}> = ({ onNotice }) => {
  const { activeProfile, updateProfileAvatar } = useResumeAgent();
  const [collapsed, setCollapsed] = useState(false);
  const [rawImageEl, setRawImageEl] = useState<HTMLImageElement | null>(null);
  const [isCropping, setIsCropping] = useState(false);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffset, setCropOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cropCanvasRef = useRef<HTMLCanvasElement>(null);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    startX: number;
    startY: number;
  } | null>(null);

  // Reset pending crop state when switching user profile
  useEffect(() => {
    setRawImageEl(null);
    setIsCropping(false);
    setCropZoom(1);
    setCropOffset({ x: 0, y: 0 });
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [activeProfile.id]);

  // Render circular crop viewport preview
  useEffect(() => {
    if (!isCropping || !rawImageEl || !cropCanvasRef.current) return;
    const canvas = cropCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CROP_VIEW_SIZE, CROP_VIEW_SIZE);
    const baseScale = Math.max(
      CROP_VIEW_SIZE / rawImageEl.naturalWidth,
      CROP_VIEW_SIZE / rawImageEl.naturalHeight
    );
    const drawnW = rawImageEl.naturalWidth * baseScale * cropZoom;
    const drawnH = rawImageEl.naturalHeight * baseScale * cropZoom;
    const clamped = clampCropOffset(rawImageEl, cropZoom, cropOffset.x, cropOffset.y);
    const drawX = (CROP_VIEW_SIZE - drawnW) / 2 + clamped.x;
    const drawY = (CROP_VIEW_SIZE - drawnH) / 2 + clamped.y;

    ctx.drawImage(rawImageEl, drawX, drawY, drawnW, drawnH);

    const radius = CROP_VIEW_SIZE / 2 - 4;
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
  }, [isCropping, rawImageEl, cropZoom, cropOffset]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const img = await loadImageFile(file);
      setRawImageEl(img);
      setCropZoom(1);
      setCropOffset({ x: 0, y: 0 });
      setCollapsed(false);
      setIsCropping(true);
    } catch {
      setErrorMsg('头像读取失败，请选择 PNG、JPG 或 WebP 图片重试');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleZoomChange = (nextZoomRaw: number) => {
    const nextZoom = Math.max(1, Math.min(3, Number(nextZoomRaw.toFixed(2))));
    setCropZoom(nextZoom);
    if (rawImageEl) {
      setCropOffset((prev) => clampCropOffset(rawImageEl, nextZoom, prev.x, prev.y));
    }
  };

  const handleSaveCroppedAvatar = () => {
    if (!rawImageEl) return;
    const croppedUrl = renderCroppedDataUrl(rawImageEl, cropZoom, cropOffset);
    updateProfileAvatar(croppedUrl);
    setIsCropping(false);
    onNotice?.('个人头像已更新并同步至档案');
  };

  const handleCancelCrop = () => {
    setIsCropping(false);
    setRawImageEl(null);
    setCropZoom(1);
    setCropOffset({ x: 0, y: 0 });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleResetAvatar = () => {
    updateProfileAvatar(undefined);
    handleCancelCrop();
    onNotice?.('已恢复默认首字母头像');
  };

  const displayName =
    activeProfile.basicFields.find((f) => f.label === '姓名')?.value?.trim() || activeProfile.name;

  return (
    <article
      aria-label="个人头像设置"
      className="p-4 sm:p-5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60">
        <div className="flex items-center gap-2">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            个人头像
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-label-sm">
            {activeProfile.avatarUrl ? '自定义图片' : '默认首字母'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="inline-flex items-center gap-1 text-label-md text-badge-teal hover:underline cursor-pointer whitespace-nowrap"
        >
          <span>{collapsed ? '展开' : '折叠'}</span>
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            {collapsed ? 'expand_more' : 'expand_less'}
          </span>
        </button>
      </div>

      {!collapsed && (
        <div className="flex flex-col gap-3.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-4 py-3.5 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface">
            <div className="flex items-center gap-4 min-w-0">
              <button
                type="button"
                onClick={() =>
                  rawImageEl ? setIsCropping((v) => !v) : fileInputRef.current?.click()
                }
                aria-label={rawImageEl ? '调整头像裁切区域' : '点击更换个人头像'}
                title={rawImageEl ? '点击调整裁切' : '点击上传新头像'}
                className="relative group w-16 h-16 rounded-full overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-high dark:bg-dark-surface-container-high shrink-0 flex items-center justify-center cursor-pointer"
              >
                <UserAvatar
                  profile={activeProfile}
                  className="w-full h-full"
                  textSizeClass="text-headline-md"
                />
                <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                  <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                    {rawImageEl ? 'crop' : 'photo_camera'}
                  </span>
                </span>
              </button>

              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                  {displayName}
                </span>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                  {activeProfile.avatarUrl
                    ? '当前使用自定义上传头像，将同步显示在导航栏与档案卡片中。'
                    : `未上传头像时默认显示首字母「${activeProfile.initials}」与纯色背景。`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-badge-teal font-label text-label-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  photo_camera
                </span>
                <span>{activeProfile.avatarUrl ? '更换头像' : '上传头像'}</span>
              </button>

              {rawImageEl && (
                <button
                  type="button"
                  onClick={() => setIsCropping((v) => !v)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border font-label text-label-sm cursor-pointer transition-colors whitespace-nowrap ${
                    isCropping
                      ? 'border-cerulean bg-cerulean/10 text-cerulean'
                      : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    crop
                  </span>
                  <span>{isCropping ? '收起裁切' : '调整裁切'}</span>
                </button>
              )}

              {activeProfile.avatarUrl && (
                <button
                  type="button"
                  onClick={handleResetAvatar}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:border-light-error/50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    restart_alt
                  </span>
                  <span>恢复默认</span>
                </button>
              )}
            </div>
          </div>

          {errorMsg && (
            <p className="text-body-sm text-light-error dark:text-dark-error px-1">{errorMsg}</p>
          )}

          {isCropping && rawImageEl && (
            <div className="rounded border border-cerulean/60 bg-light-surface dark:bg-dark-surface p-4 flex flex-col sm:flex-row items-center gap-5">
              <canvas
                ref={cropCanvasRef}
                width={CROP_VIEW_SIZE}
                height={CROP_VIEW_SIZE}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  dragStartRef.current = {
                    pointerX: e.clientX,
                    pointerY: e.clientY,
                    startX: cropOffset.x,
                    startY: cropOffset.y,
                  };
                }}
                onPointerMove={(e) => {
                  if (!dragStartRef.current || !rawImageEl) return;
                  const dx = e.clientX - dragStartRef.current.pointerX;
                  const dy = e.clientY - dragStartRef.current.pointerY;
                  setCropOffset(
                    clampCropOffset(
                      rawImageEl,
                      cropZoom,
                      dragStartRef.current.startX + dx,
                      dragStartRef.current.startY + dy
                    )
                  );
                }}
                onPointerUp={() => {
                  dragStartRef.current = null;
                }}
                onPointerCancel={() => {
                  dragStartRef.current = null;
                }}
                onWheel={(e) => {
                  e.preventDefault();
                  handleZoomChange(cropZoom + (e.deltaY < 0 ? 0.1 : -0.1));
                }}
                className="w-44 h-44 rounded-lg cursor-grab active:cursor-grabbing touch-none select-none border border-light-outline-variant dark:border-dark-outline-variant shrink-0"
              />

              <div className="flex-1 w-full flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                    裁切头像区域
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    拖动左侧预览图调整位置，滑动或滚轮缩放大小后点击「保存头像」。
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleZoomChange(cropZoom - 0.15)}
                    aria-label="缩小头像"
                    className="w-7 h-7 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface flex items-center justify-center cursor-pointer hover:bg-light-surface-container dark:hover:bg-dark-surface-container shrink-0"
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      remove
                    </span>
                  </button>
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.05}
                    value={cropZoom}
                    onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
                    aria-label="调整头像缩放比例"
                    className="flex-1 accent-cerulean cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => handleZoomChange(cropZoom + 0.15)}
                    aria-label="放大头像"
                    className="w-7 h-7 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface flex items-center justify-center cursor-pointer hover:bg-light-surface-container dark:hover:bg-dark-surface-container shrink-0"
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      add
                    </span>
                  </button>
                  <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums w-10 text-right shrink-0">
                    {cropZoom.toFixed(1)}x
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCropZoom(1);
                      setCropOffset({ x: 0, y: 0 });
                    }}
                    className="px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                  >
                    重置位置
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelCrop}
                    className="px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCroppedAvatar}
                    className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      check
                    </span>
                    <span>保存头像</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
};