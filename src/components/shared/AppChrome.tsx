import React, { useEffect, useState } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { useResumeAgent } from '../../store/useResumeAgentStore';
import { UserProfile } from '../../types/app';

export const UserAvatar: React.FC<{
  profile: UserProfile;
  className?: string;
  textSizeClass?: string;
}> = ({ profile, className = 'w-9 h-9', textSizeClass = 'text-label-sm' }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [profile.avatarUrl]);

  if (profile.avatarUrl && !imgError) {
    return (
      <img
        src={profile.avatarUrl}
        alt={profile.name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${className} rounded-full object-cover`}
      />
    );
  }

  return (
    <span
      className={`${className} rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-headline font-semibold ${textSizeClass} flex items-center justify-center select-none`}
    >
      {profile.initials}
    </span>
  );
};

export const WindowDots: React.FC<{
  className?: string;
}> = ({ className = '' }) => {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (!isTauri()) return;
    const appWindow = getCurrentWindow();
    let unlisten: (() => void) | undefined;
    let disposed = false;
    const syncMaximizeState = () => {
      void appWindow.isMaximized().then(setIsMaximized).catch(() => {});
    };

    syncMaximizeState();
    void appWindow.onResized(syncMaximizeState).then((stopListening) => {
      if (disposed) stopListening();
      else unlisten = stopListening;
    }).catch(() => {});

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  const minimizeWindow = () => {
    if (!isTauri()) return;
    void getCurrentWindow().minimize().catch(() => {});
  };

  const toggleMaximizeWindow = () => {
    if (!isTauri()) return;
    const appWindow = getCurrentWindow();
    void appWindow.toggleMaximize().then(() =>
      appWindow.isMaximized().then(setIsMaximized)
    ).catch(() => {});
  };

  const closeWindow = () => {
    if (!isTauri()) return;
    void getCurrentWindow().close().catch(() => {});
  };

  return (
    <div className={`flex items-center gap-1.5 ${className}`} aria-label="窗口控制">
      <button
        type="button"
        onClick={minimizeWindow}
        aria-label="最小化窗口"
        title="最小化"
        className="w-[22px] h-[22px] rounded-full bg-tool-yellow text-light-primary font-mono text-label-md leading-none flex items-center justify-center hover:opacity-90 cursor-pointer shrink-0"
      >
        -
      </button>
      <button
        type="button"
        onClick={toggleMaximizeWindow}
        aria-label={isMaximized ? '还原窗口' : '最大化窗口'}
        title={isMaximized ? '还原' : '最大化'}
        className="w-[22px] h-[22px] rounded-full bg-tool-red text-white flex items-center justify-center hover:opacity-90 cursor-pointer shrink-0"
      >
        <span
          className="material-symbols-outlined text-[14px]! w-[14px]! h-[14px]! leading-none! flex items-center justify-center"
          aria-hidden="true"
        >
          {isMaximized ? 'fullscreen_exit' : 'fullscreen'}
        </span>
      </button>
      <button
        type="button"
        onClick={closeWindow}
        aria-label="退出程序"
        title="退出程序"
        className="w-[22px] h-[22px] rounded-full bg-light-secondary text-white font-mono text-label-md leading-none flex items-center justify-center hover:opacity-90 cursor-pointer shrink-0"
      >
        x
      </button>
    </div>
  );
};

export const IconNavRail: React.FC<{
  activeSection: 'chat' | 'resume-library' | 'profile-library' | 'settings';
}> = ({ activeSection }) => {
  const { activeProfile, navigate, theme, toggleTheme } = useResumeAgent();

  return (
    <aside
      aria-label="主导航"
      className="w-16 shrink-0 border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex flex-col items-center justify-between py-gutter-md"
    >
      <div className="flex flex-col items-center gap-gutter-lg">
        <button
          type="button"
          onClick={() => navigate('profile-library')}
          aria-label="信息库与经历档案"
          title={`${activeProfile.name} · 信息库与经历档案`}
          className="w-9 h-9 rounded-full overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant block transition-transform duration-150 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer"
        >
          <UserAvatar profile={activeProfile} className="w-full h-full" />
        </button>

        <nav className="flex flex-col items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => navigate('chat')}
            title="AI 生成对话"
            aria-label="AI 生成对话"
            aria-current={activeSection === 'chat' ? 'page' : undefined}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer ${
              activeSection === 'chat'
                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                : 'bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-title-md">chat_bubble_outline</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('resume-library')}
            title="已生成简历库"
            aria-label="已生成简历库"
            aria-current={activeSection === 'resume-library' ? 'page' : undefined}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer ${
              activeSection === 'resume-library'
                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                : 'bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-title-md">description</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('profile-library')}
            title="信息库与经历档案"
            aria-label="信息库与经历档案"
            aria-current={activeSection === 'profile-library' ? 'page' : undefined}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer ${
              activeSection === 'profile-library'
                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                : 'bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-title-md">folder_shared</span>
          </button>
        </nav>
      </div>

      <div className="flex flex-col items-center">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="切换浅色或深色主题"
          title={theme === 'dark' ? '切换为浅色主题' : '切换为深色主题'}
          className="w-10 h-10 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center justify-center transition-colors duration-150 hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md">
            {theme === 'dark' ? 'dark_mode' : 'light_mode'}
          </span>
        </button>
      </div>
    </aside>
  );
};

interface UtilityActionsProps {
  onYellow?: () => void;
  yellowIcon?: string;
  yellowTitle?: string;
  onGreen?: () => void;
  greenIcon?: string;
  greenTitle?: string;
  onRed?: () => void;
  redTitle?: string;
  onBlue?: () => void;
  blueTitle?: string;
}

export const RightUtilityStrip: React.FC<UtilityActionsProps> = ({
  onYellow,
  yellowIcon = 'add',
  yellowTitle = '快速添加',
  onGreen,
  greenIcon = 'refresh',
  greenTitle = '刷新',
  onRed,
  redTitle = '返回上一页',
  onBlue,
  blueTitle = '应用设置',
}) => {
  const { navigate, goBack } = useResumeAgent();

  return (
    <aside
      aria-label="快捷工具栏"
      className="sticky top-0 h-dvh min-h-0 self-start w-24 shrink-0 ml-gutter-md px-2 border-l border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex flex-col items-center justify-between py-gutter-md"
    >
      <WindowDots />

      <div className="flex flex-col items-center gap-2.5">
        <button
          type="button"
          onClick={onYellow || (() => navigate('profile-library'))}
          aria-label={yellowTitle}
          title={yellowTitle}
          className="w-8 h-8 rounded-full bg-tool-yellow text-light-primary flex items-center justify-center transition-opacity duration-150 hover:opacity-90 cursor-pointer"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            {yellowIcon}
          </span>
        </button>
        <button
          type="button"
          onClick={onGreen || (() => {})}
          aria-label={greenTitle}
          title={greenTitle}
          className="w-8 h-8 rounded-full bg-tool-green text-white flex items-center justify-center transition-opacity duration-150 hover:opacity-90 cursor-pointer"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            {greenIcon}
          </span>
        </button>
        <button
          type="button"
          onClick={onRed || goBack}
          aria-label={redTitle}
          title={redTitle}
          className="w-8 h-8 rounded-full bg-tool-red text-white flex items-center justify-center transition-opacity duration-150 hover:opacity-90 cursor-pointer"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            chevron_left
          </span>
        </button>
        <button
          type="button"
          onClick={onBlue || (() => navigate('settings-ai'))}
          aria-label={blueTitle}
          title={blueTitle}
          className="w-8 h-8 rounded-full bg-tool-blue text-white flex items-center justify-center transition-opacity duration-150 hover:opacity-90 cursor-pointer"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            settings
          </span>
        </button>
      </div>
    </aside>
  );
};

export const FloatingUtilityCluster: React.FC<UtilityActionsProps> = ({
  onYellow,
  yellowIcon = 'add',
  yellowTitle = '快速添加',
  onGreen,
  greenIcon = 'refresh',
  greenTitle = '刷新',
  onRed,
  redTitle = '返回',
  onBlue,
  blueTitle = '应用设置',
}) => {
  const { navigate, goBack } = useResumeAgent();

  return (
    <aside aria-label="快捷工具栏" className="fixed right-6 bottom-5 z-20 flex flex-col items-center gap-gutter-sm">
      <button
        type="button"
        onClick={onYellow || (() => navigate('profile-library'))}
        aria-label={yellowTitle}
        title={yellowTitle}
        className="w-8 h-8 rounded-full bg-tool-yellow text-light-primary flex items-center justify-center transition-opacity duration-150 hover:opacity-90 cursor-pointer shadow-sm"
      >
        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
          {yellowIcon}
        </span>
      </button>
      <button
        type="button"
        onClick={onGreen || (() => {})}
        aria-label={greenTitle}
        title={greenTitle}
        className="w-8 h-8 rounded-full bg-tool-green text-white flex items-center justify-center transition-opacity duration-150 hover:opacity-90 cursor-pointer shadow-sm"
      >
        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
          {greenIcon}
        </span>
      </button>
      <button
        type="button"
        onClick={onRed || goBack}
        aria-label={redTitle}
        title={redTitle}
        className="w-8 h-8 rounded-full bg-tool-red text-white flex items-center justify-center transition-opacity duration-150 hover:opacity-90 cursor-pointer shadow-sm"
      >
        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
          chevron_left
        </span>
      </button>
      <button
        type="button"
        onClick={onBlue || (() => navigate('settings-ai'))}
        aria-label={blueTitle}
        title={blueTitle}
        className="w-8 h-8 rounded-full bg-tool-blue text-white flex items-center justify-center transition-opacity duration-150 hover:opacity-90 cursor-pointer shadow-sm"
      >
        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
          settings
        </span>
      </button>
    </aside>
  );
};
