import React, { useEffect, useRef, useState } from 'react';
import { useResumeAgent } from '../store/useResumeAgentStore';
import { UserProfile } from '../types/app';
import { FloatingUtilityCluster, UserAvatar, WindowDots } from './shared/AppChrome';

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

export const UserSelectView: React.FC = () => {
  const { profiles, selectProfile, createProfile, deleteProfile, navigate } = useResumeAgent();
  const [creatingSlot, setCreatingSlot] = useState(false);
  const [deleteTargetProfile, setDeleteTargetProfile] = useState<UserProfile | null>(null);
  const [newProfileName, setNewProfileName] = useState('');
  const [avatarDataUrl, setAvatarDataUrl] = useState<string>('');
  const [rawImageEl, setRawImageEl] = useState<HTMLImageElement | null>(null);
  const [isCroppingAvatar, setIsCroppingAvatar] = useState(false);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffset, setCropOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const cropCanvasRef = useRef<HTMLCanvasElement>(null);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    startX: number;
    startY: number;
  } | null>(null);

  const totalSlots = Math.max(12, profiles.length);
  const emptyCount = Math.max(0, totalSlots - profiles.length);
  const previewInitial = Array.from(newProfileName.trim())[0]?.toUpperCase() || 'P';

  useEffect(() => {
    if (!isCroppingAvatar || !rawImageEl || !cropCanvasRef.current) return;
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

    // Circular mask overlay so user sees exact circular avatar boundary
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
  }, [isCroppingAvatar, rawImageEl, cropZoom, cropOffset]);

  const handleOpenCreate = () => {
    setNewProfileName(`Personal ${profiles.length + 1}`);
    setAvatarDataUrl('');
    setRawImageEl(null);
    setIsCroppingAvatar(false);
    setCropZoom(1);
    setCropOffset({ x: 0, y: 0 });
    setCreatingSlot(true);
  };

  const handleCloseCreate = () => {
    setCreatingSlot(false);
    setAvatarDataUrl('');
    setRawImageEl(null);
    setIsCroppingAvatar(false);
    setCropZoom(1);
    setCropOffset({ x: 0, y: 0 });
    if (avatarInputRef.current) avatarInputRef.current.value = '';
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const img = await loadImageFile(file);
      setRawImageEl(img);
      setCropZoom(1);
      setCropOffset({ x: 0, y: 0 });
      setAvatarDataUrl(renderCroppedDataUrl(img, 1, { x: 0, y: 0 }));
      setIsCroppingAvatar(true);
    } catch {
      setToastMsg('头像读取失败，请更换图片重试');
      setTimeout(() => setToastMsg(null), 2000);
    }
  };

  const handleZoomChange = (nextZoomRaw: number) => {
    const nextZoom = Math.max(1, Math.min(3, Number(nextZoomRaw.toFixed(2))));
    setCropZoom(nextZoom);
    if (rawImageEl) {
      setCropOffset((prev) => clampCropOffset(rawImageEl, nextZoom, prev.x, prev.y));
    }
  };

  const handleApplyCrop = () => {
    if (!rawImageEl) return;
    setAvatarDataUrl(renderCroppedDataUrl(rawImageEl, cropZoom, cropOffset));
    setIsCroppingAvatar(false);
  };

  const handleConfirmCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const finalAvatar =
      isCroppingAvatar && rawImageEl
        ? renderCroppedDataUrl(rawImageEl, cropZoom, cropOffset)
        : avatarDataUrl;
    const created = createProfile(newProfileName, finalAvatar || undefined);
    handleCloseCreate();
    setNewProfileName('');
    selectProfile(created.id, 'folder-stack');
  };

  const handleRefresh = () => {
    setToastMsg('用户档案列表已同步');
    setTimeout(() => setToastMsg(null), 1600);
  };

  const handleRequestDeleteProfile = (profile: UserProfile) => {
    if (profiles.length <= 1) {
      setToastMsg('至少保留一个用户档案，无法删除');
      setTimeout(() => setToastMsg(null), 2000);
      return;
    }
    setDeleteTargetProfile(profile);
  };

  const handleConfirmDeleteProfile = () => {
    if (!deleteTargetProfile) return;
    const targetName = deleteTargetProfile.name;
    const removed = deleteProfile(deleteTargetProfile.id);
    setDeleteTargetProfile(null);
    if (removed) {
      setToastMsg(`已删除用户档案「${targetName}」`);
    } else {
      setToastMsg('至少保留一个用户档案，无法删除');
    }
    setTimeout(() => setToastMsg(null), 2000);
  };

  return (
    <div className="min-h-screen w-full relative bg-light-surface dark:bg-dark-surface">
      {/* Top-Right Window Controls */}
      <WindowDots className="fixed top-5 right-6 z-20" />

      {/* Main User Selection & Creation Canvas */}
      <main className="w-full min-h-screen flex flex-col items-center justify-start relative px-gutter-xl pt-24 pb-28">
        <section aria-label="用户档案选择" className="flex flex-col items-center">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-10 gap-y-8 items-start">
            {profiles.map((profile) => (
              <div key={profile.id} className="relative group flex flex-col items-center">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRequestDeleteProfile(profile);
                  }}
                  aria-label={`删除档案 ${profile.name}`}
                  title={`删除档案「${profile.name}」`}
                  className="absolute -top-1 -right-1 z-10 w-6 h-6 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-error hover:text-white hover:border-light-error dark:hover:bg-dark-error dark:hover:text-dark-on-error dark:hover:border-dark-error shadow-sm opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-all duration-150 flex items-center justify-center cursor-pointer"
                >
                  <span
                    className="material-symbols-outlined text-[13px]! w-[13px]! h-[13px]! leading-none! flex items-center justify-center"
                    aria-hidden="true"
                  >
                    close
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => selectProfile(profile.id, 'folder-stack')}
                  className="flex flex-col items-center gap-2.5 focus-visible:outline-none cursor-pointer"
                >
                  <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low transition-transform duration-150 group-hover:scale-105 group-focus-visible:ring-2 group-focus-visible:ring-cerulean flex items-center justify-center">
                    <UserAvatar
                      profile={profile}
                      className="w-full h-full"
                      textSizeClass="text-headline-md"
                    />
                  </div>
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface group-hover:text-badge-teal transition-colors">
                    {profile.name}
                  </span>
                </button>
              </div>
            ))}

            {Array.from({ length: emptyCount }).map((_, idx) => (
              <button
                key={`empty-slot-${idx}`}
                type="button"
                onClick={handleOpenCreate}
                aria-label="新建用户档案"
                className="group flex flex-col items-center gap-2.5 focus-visible:outline-none cursor-pointer"
              >
                <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex items-center justify-center transition-colors duration-150 group-hover:border-light-primary dark:group-hover:border-dark-primary group-hover:bg-light-surface-container-low dark:group-hover:bg-dark-surface-container-low group-focus-visible:ring-2 group-focus-visible:ring-cerulean">
                  <span
                    className="material-symbols-outlined text-title-md text-light-outline-variant dark:text-dark-outline-variant opacity-0 group-hover:opacity-100 group-hover:text-light-primary dark:group-hover:text-dark-primary transition-opacity"
                    aria-hidden="true"
                  >
                    add
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {toastMsg && (
          <div className="mt-8 px-4 py-1.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm text-badge-teal">
            {toastMsg}
          </div>
        )}
      </main>

      {/* Create Profile Inline Dialog */}
      {creatingSlot && (
        <div
          className="fixed inset-0 z-40 bg-black/35 flex items-center justify-center p-4"
          onClick={handleCloseCreate}
        >
          <form
            onSubmit={handleConfirmCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[90vh] overflow-y-auto no-scrollbar rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-6 shadow-lg flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                新建用户档案
              </h2>
              <button
                type="button"
                onClick={handleCloseCreate}
                className="w-7 h-7 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-md">close</span>
              </button>
            </div>

            {/* Avatar Upload Option (with Crop Editor & Initial + Solid Background Fallback) */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-4 py-1">
                <button
                  type="button"
                  onClick={() =>
                    rawImageEl ? setIsCroppingAvatar((v) => !v) : avatarInputRef.current?.click()
                  }
                  aria-label={rawImageEl ? '调整头像裁切区域' : '选择上传头像图片'}
                  className="relative group w-16 h-16 rounded-full overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-high dark:bg-dark-surface-container-high shrink-0 flex items-center justify-center cursor-pointer"
                >
                  {avatarDataUrl ? (
                    <img
                      src={avatarDataUrl}
                      alt="用户头像预览"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-headline text-headline-md font-semibold text-light-on-surface dark:text-dark-on-surface select-none">
                      {previewInitial}
                    </span>
                  )}
                  <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      {rawImageEl ? 'crop' : 'photo_camera'}
                    </span>
                  </span>
                </button>

                <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        upload
                      </span>
                      <span>{avatarDataUrl ? '更换头像' : '上传头像'}</span>
                    </button>
                    {rawImageEl && (
                      <button
                        type="button"
                        onClick={() => setIsCroppingAvatar((v) => !v)}
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full border font-label text-label-sm cursor-pointer transition-colors ${
                          isCroppingAvatar
                            ? 'border-cerulean bg-cerulean/10 text-cerulean'
                            : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          crop
                        </span>
                        <span>{isCroppingAvatar ? '收起裁切' : '调整裁切'}</span>
                      </button>
                    )}
                    {avatarDataUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarDataUrl('');
                          setRawImageEl(null);
                          setIsCroppingAvatar(false);
                          if (avatarInputRef.current) avatarInputRef.current.value = '';
                        }}
                        className="px-2 py-1 rounded-full font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error cursor-pointer"
                      >
                        恢复默认
                      </button>
                    )}
                  </div>
                  <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant leading-snug">
                    {rawImageEl
                      ? '可随时点击“调整裁切”拖动或缩放头像区域'
                      : '未上传时默认以档案名称首字母 + 纯底色作为头像'}
                  </p>
                </div>
              </div>

              {/* Interactive Circular Crop Viewport */}
              {isCroppingAvatar && rawImageEl && (
                <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 flex flex-col items-center gap-2.5">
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
                    className="w-44 h-44 rounded-lg cursor-grab active:cursor-grabbing touch-none select-none border border-light-outline-variant dark:border-dark-outline-variant"
                  />

                  <div className="w-full flex items-center gap-2 px-1">
                    <button
                      type="button"
                      onClick={() => handleZoomChange(cropZoom - 0.15)}
                      aria-label="缩小图像"
                      className="w-6 h-6 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex items-center justify-center cursor-pointer hover:bg-light-surface-container dark:hover:bg-dark-surface-container shrink-0"
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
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
                      aria-label="调整头像缩放"
                      className="flex-1 accent-cerulean cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => handleZoomChange(cropZoom + 0.15)}
                      aria-label="放大图像"
                      className="w-6 h-6 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex items-center justify-center cursor-pointer hover:bg-light-surface-container dark:hover:bg-dark-surface-container shrink-0"
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        add
                      </span>
                    </button>
                    <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums w-9 text-right shrink-0">
                      {cropZoom.toFixed(1)}x
                    </span>
                  </div>

                  <div className="w-full flex items-center justify-between gap-2 pt-0.5">
                    <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      拖动图像调整位置
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCropZoom(1);
                          setCropOffset({ x: 0, y: 0 });
                        }}
                        className="px-2.5 py-1 rounded-full font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                      >
                        重置
                      </button>
                      <button
                        type="button"
                        onClick={handleApplyCrop}
                        className="px-3 py-1 rounded-full bg-cerulean text-white font-label text-label-sm hover:opacity-90 cursor-pointer"
                      >
                        应用裁切
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="new-profile-name"
                className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                档案名称
              </label>
              <input
                id="new-profile-name"
                type="text"
                autoFocus
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                placeholder="例如：Shawn · 技术岗"
                className="w-full px-3.5 py-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
              />
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleCloseCreate}
                className="px-4 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-5 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 cursor-pointer"
              >
                创建并进入
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Profile Confirmation Dialog */}
      {deleteTargetProfile && (
        <div
          className="fixed inset-0 z-40 bg-black/35 flex items-center justify-center p-4"
          onClick={() => setDeleteTargetProfile(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-profile-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-5 shadow-lg flex flex-col gap-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant shrink-0 flex items-center justify-center">
                <UserAvatar
                  profile={deleteTargetProfile}
                  className="w-full h-full"
                  textSizeClass="text-body-md"
                />
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <h2
                  id="delete-profile-title"
                  className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate"
                >
                  删除用户档案
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {deleteTargetProfile.name}
                </p>
              </div>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
              确认删除「{deleteTargetProfile.name}」的本地档案数据吗？删除后将无法恢复。
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTargetProfile(null)}
                className="px-4 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteProfile}
                className="px-4 py-1.5 rounded-full bg-light-error dark:bg-dark-error text-white dark:text-dark-on-error font-label text-label-md hover:opacity-90 cursor-pointer"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Left Crosshair + Dashed Line Decoration */}
      <div className="hidden sm:flex items-center gap-3 fixed left-6 bottom-5 z-20">
        <button
          type="button"
          onClick={handleOpenCreate}
          aria-label="新增档案"
          title="新增档案"
          className="w-7 h-7 rounded-full text-light-on-surface dark:text-dark-on-surface flex items-center justify-center hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            add
          </span>
        </button>
        <div className="w-40 border-t border-dashed border-light-outline-variant dark:border-dark-outline-variant" />
      </div>

      {/* Bottom-Center Add User Action */}
      <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-20">
        <button
          type="button"
          onClick={handleOpenCreate}
          aria-label="创建新用户"
          title="创建新用户"
          className="w-10 h-10 rounded-full bg-badge-teal text-white flex items-center justify-center shadow-sm hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            add
          </span>
        </button>
      </div>

      {/* Bottom-Right Floating Utility Circles */}
      <FloatingUtilityCluster
        onYellow={handleOpenCreate}
        yellowTitle="新建用户"
        onGreen={handleRefresh}
        greenTitle="刷新用户列表"
        onRed={() => navigate('home')}
        redTitle="返回首页"
        onBlue={() => navigate('settings-ai')}
      />
    </div>
  );
};