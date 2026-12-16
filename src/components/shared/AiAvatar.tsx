import React, { useEffect, useState } from 'react';
import { AppSettings } from '../../types/app';

export interface AiAvatarPreset {
  id: string;
  label: string;
  icon: string;
  bgClass: string;
}

export const AI_AVATAR_PRESETS: AiAvatarPreset[] = [
  {
    id: 'spark',
    label: '星辉默认',
    icon: 'auto_awesome',
    bgClass: 'bg-cerulean text-white',
  },
  {
    id: 'bot',
    label: '智能体',
    icon: 'smart_toy',
    bgClass: 'bg-badge-teal text-white',
  },
  {
    id: 'code',
    label: '极客研发',
    icon: 'code',
    bgClass: 'bg-badge-amber text-light-on-surface',
  },
  {
    id: 'psychology',
    label: '深度推理',
    icon: 'psychology',
    bgClass: 'bg-badge-crimson text-white',
  },
  {
    id: 'bolt',
    label: '极速引擎',
    icon: 'bolt',
    bgClass: 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary',
  },
  {
    id: 'edit',
    label: '简历主编',
    icon: 'edit_note',
    bgClass: 'bg-light-secondary text-white dark:bg-dark-secondary dark:text-dark-on-secondary',
  },
];

export const AiAssistantAvatar: React.FC<{
  aiAvatarId?: AppSettings['aiAvatarId'];
  aiAvatarCustomUrl?: AppSettings['aiAvatarCustomUrl'];
  sizeClass?: string;
  iconSizeClass?: string;
  isError?: boolean;
  isPulsing?: boolean;
  className?: string;
}> = ({
  aiAvatarId = 'spark',
  aiAvatarCustomUrl,
  sizeClass = 'w-7 h-7',
  iconSizeClass = 'text-[15px]! w-[15px]! h-[15px]! leading-none!',
  isError = false,
  isPulsing = false,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [aiAvatarCustomUrl]);

  if (isError) {
    return (
      <div
        className={`${sizeClass} rounded-full bg-light-error text-white flex items-center justify-center shrink-0 ${className}`}
      >
        <span
          className={`material-symbols-outlined ${iconSizeClass} flex items-center justify-center`}
          aria-hidden="true"
        >
          error_outline
        </span>
      </div>
    );
  }

  if (aiAvatarId === 'custom' && aiAvatarCustomUrl && !imgError) {
    return (
      <div
        className={`${sizeClass} rounded-full overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container shrink-0 ${
          isPulsing ? 'animate-pulse' : ''
        } ${className}`}
      >
        <img
          src={aiAvatarCustomUrl}
          alt="API 对话头像"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const preset =
    AI_AVATAR_PRESETS.find((p) => p.id === aiAvatarId) || AI_AVATAR_PRESETS[0];

  return (
    <div
      className={`${sizeClass} rounded-full ${preset.bgClass} flex items-center justify-center shrink-0 ${
        isPulsing ? 'animate-pulse' : ''
      } ${className}`}
    >
      <span
        className={`material-symbols-outlined ${iconSizeClass} flex items-center justify-center`}
        aria-hidden="true"
      >
        {preset.icon}
      </span>
    </div>
  );
};