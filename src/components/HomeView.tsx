import React, { useState } from 'react';
import { HERO_ILLUSTRATION_URL } from '../data/seedData';
import { useResumeAgent } from '../store/useResumeAgentStore';
import { WindowDots } from './shared/AppChrome';

export const HomeView: React.FC = () => {
  const { navigate, theme, toggleTheme } = useResumeAgent();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="min-h-screen w-full relative overflow-hidden bg-light-surface dark:bg-dark-surface flex flex-col items-center justify-center">
      {/* Top-Right Window Controls (Floating, No Divider) */}
      <div className="fixed top-5 right-6 z-20 flex items-center gap-3">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="切换深浅色主题"
          title={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
          className="w-6 h-6 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center justify-center hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[14px]">
            {theme === 'dark' ? 'dark_mode' : 'light_mode'}
          </span>
        </button>
        <WindowDots />
      </div>

      {/* Main Pre-User Welcome Canvas (Dead-Center Across Full Page) */}
      <main className="w-full min-h-screen flex flex-col items-center justify-center relative px-gutter-xl pb-28 sm:pb-36">
        <section
          aria-labelledby="home-hero-title"
          className="w-full max-w-4xl mx-auto flex flex-col items-center text-center gap-4 sm:gap-8 lg:gap-12 -mt-10 sm:-mt-16 relative z-10"
        >
          <div className="flex flex-col items-center gap-gutter-md transform sm:scale-125 lg:scale-150 origin-center">
            <h1
              id="home-hero-title"
              className="font-headline text-display-md font-bold text-light-on-surface dark:text-dark-on-surface tracking-tight leading-tight text-balance"
            >
              你的经历，
              <br />
              值得更好的表达。
            </h1>
            <p className="font-title text-title-md font-semibold text-badge-crimson">
              Your experience deserves to shine.
            </p>
          </div>

          <div className="flex flex-col items-center mt-10 sm:mt-[16vh]">
            <button
              type="button"
              onClick={() => navigate('user-select')}
              title="直接进入用户选择界面"
              className="inline-flex items-center justify-center w-60 sm:w-64 h-11 px-10 rounded-full bg-cerulean text-white hover:bg-[#2B6791] dark:bg-[#5CA8DC] dark:text-[#0C1821] dark:hover:bg-[#71B6E5] font-label text-label-lg font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean dark:focus-visible:ring-[#5CA8DC] cursor-pointer shadow-sm"
            >
              <span>写好自己</span>
            </button>
          </div>
        </section>
      </main>

      {/* Bottom-Left Crosshair + Dashed Line Decoration (Fixed) */}
      <div className="fixed left-6 bottom-5 z-20 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('profile-library', { category: 'basic' })}
          aria-label="新增档案"
          title="新增档案"
          className="w-7 h-7 rounded-full text-light-on-surface dark:text-dark-on-surface flex items-center justify-center hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            add
          </span>
        </button>
        <div className="w-28 sm:w-40 border-t border-dashed border-light-outline-variant dark:border-dark-outline-variant" />
      </div>

      {/* Bottom-Right Settings Button (Fixed, No Divider) */}
      <div className="fixed right-6 bottom-5 z-20">
        <button
          type="button"
          onClick={() => navigate('settings-ai')}
          aria-label="应用设置"
          title="应用设置"
          className="w-8 h-8 rounded-full bg-tool-blue text-white flex items-center justify-center transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            settings
          </span>
        </button>
      </div>

      {/* Fixed Bottom Editorial Illustration (Dead-Center, Cropped to Top Half) */}
      {!heroImgFailed && (
        <div className="fixed bottom-0 left-0 right-0 pointer-events-none flex justify-center overflow-hidden z-0">
          <img
            src={HERO_ILLUSTRATION_URL}
            alt="极简设计卡片插画：Less Space Form"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="w-full max-w-4xl h-auto object-contain select-none transform translate-y-1/3 dark:opacity-80"
          />
        </div>
      )}
    </div>
  );
};
