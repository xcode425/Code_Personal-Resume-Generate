import React, { useState } from 'react';
import { CATEGORY_CONFIGS } from '../data/seedData';
import { useResumeAgent } from '../store/useResumeAgentStore';
import { CategoryConfig } from '../types/app';
import { FloatingUtilityCluster, UserAvatar, WindowDots } from './shared/AppChrome';

export const FolderStackView: React.FC = () => {
  const { activeProfile, categoryCounts, navigate } = useResumeAgent();
  const [syncLabel, setSyncLabel] = useState<string | null>(null);

  const getDynamicSummary = (cfg: CategoryConfig): { summary: string; meta: string } => {
    if (cfg.key === 'basic') {
      const name = activeProfile.basicFields.find((f) => f.label === '姓名')?.value || activeProfile.name;
      const city = activeProfile.basicFields.find((f) => f.label === '所在城市')?.value || '';
      const email = activeProfile.basicFields.find((f) => f.label === '电子邮箱')?.value || '';
      return {
        summary: [name, city, email].filter(Boolean).join(' · ') || cfg.stackSummary,
        meta: `${categoryCounts.basic} 项字段`,
      };
    }

    if (cfg.key === 'attachments') {
      const attTitles = activeProfile.attachments.slice(0, 3).map((a) => a.title);
      return {
        summary: attTitles.join(' · ') || cfg.stackSummary,
        meta: `${categoryCounts.attachments} 项附件`,
      };
    }

    const entries = activeProfile.entriesByCategory[cfg.key];
    if (!entries.length) {
      return { summary: `暂无${cfg.zhName}记录 · 点击展开详情或前往编辑`, meta: '0 条记录' };
    }
    const first = entries[0];
    return {
      summary: `${first.title || first.meta} · ${first.text}`.slice(0, 76),
      meta: entries.length === 1 ? first.right : `${entries.length} 项记录`,
    };
  };

  return (
    <div className="min-h-screen w-full relative desk-dot-grid overflow-x-hidden">
      {/* Top-Right Window Controls */}
      <WindowDots className="fixed top-5 right-6 z-30" />



      {/* Main 3-Zone Workspace: Far-Left User Identity + Center Stacked Folders */}
      <main className="w-full min-h-screen pl-gutter-lg pr-6 sm:pr-24 pt-8 pb-24 flex flex-col lg:flex-row items-start gap-gutter-xl">
        {/* Far-Left User Identity & Archive Overview Column */}
        <aside aria-label="当前用户档案" className="w-full lg:w-60 shrink-0 flex flex-col gap-gutter-md pt-4">
          <div className="flex flex-row lg:flex-col items-center gap-gutter-sm bg-light-surface/95 dark:bg-dark-surface/95 border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md shadow-sm">
            <div className="w-20 h-20 rounded-full overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low shrink-0 flex items-center justify-center">
              <UserAvatar
                profile={activeProfile}
                className="w-full h-full"
                textSizeClass="text-headline-md"
              />
            </div>
            <div className="flex flex-col items-start lg:items-center text-left lg:text-center gap-1 flex-1 lg:flex-initial">
              <span className="font-mono text-title-md font-bold text-light-on-surface dark:text-dark-on-surface">
                {activeProfile.name}
              </span>
              <button
                type="button"
                onClick={() => navigate('user-select')}
                className="font-mono text-label-sm text-badge-teal hover:underline cursor-pointer"
              >
                切换用户档案
              </button>
            </div>
            <button
              type="button"
              onClick={() => navigate('profile-library', { category: 'basic' })}
              className="mt-1 inline-flex items-center gap-2 px-5 py-1.5 rounded-full bg-badge-teal text-white font-mono text-label-md font-semibold transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                folder_shared
              </span>
              <span>FOR ME</span>
            </button>
          </div>

          {/* Pinned Mini Sticky Note Tip */}
          <div className="hidden lg:block relative mini-sticky rounded-[2px] p-3.5 text-light-primary mt-1">
            <span aria-hidden="true" className="sticky-pin absolute -top-1.5 left-1/2 -translate-x-1/2" />
            <div className="flex items-center justify-between border-b border-dashed border-light-primary/30 pb-1.5 mb-2">
              <span className="font-mono text-label-sm font-bold tracking-wider">DESK NOTE</span>
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                push_pin
              </span>
            </div>
            <p className="font-body text-label-sm leading-relaxed text-light-primary/90">
              {syncLabel || '悬停任意彩色文件夹页签可预览摘要，点击即可展开完整档案抽屉。'}
            </p>
            <p className="font-body text-label-sm leading-relaxed text-light-primary/90 mt-2 pt-2 border-t border-dashed border-light-primary/25">
              填好个人档案后，即可随时与 AI 对话一键生成定制简历。
            </p>
          </div>
        </aside>

        {/* Center Stacked 11-Category Folders */}
        <section aria-label="信息库分类文件夹堆叠" className="flex-1 w-full min-w-0 pt-2">
          <div className="flex items-end justify-between gap-gutter-md mb-4">
            <div className="flex flex-col">
              <h1 className="font-mono text-headline-md font-bold text-light-on-surface dark:text-dark-on-surface leading-none">
                Choose One File
              </h1>
              <p className="font-mono text-mono-sm text-light-on-surface-variant/75 dark:text-dark-on-surface-variant/75 tracking-[0.12em] uppercase mt-1.5">
                PERSONAL ARCHIVE STACK · {CATEGORY_CONFIGS.length} CATEGORIES
              </p>
            </div>
            <div className="flex items-center gap-2.5">

              <button
                type="button"
                onClick={() => navigate('chat')}
                aria-label="进入简历生成界面"
                title="前往 AI 对话生成简历"
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-cerulean text-white hover:bg-[#2B6791] dark:bg-[#5CA8DC] dark:text-[#0C1821] dark:hover:bg-[#71B6E5] font-label text-label-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer shadow-sm"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  chat_bubble_outline
                </span>
                <span>简历生成</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('profile-library', { category: 'basic' })}
                aria-label="切换至列表填写视图"
                title="切换至列表填写视图"
                className="w-8 h-8 rounded-full bg-tool-yellow text-light-primary flex items-center justify-center transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  format_list_bulleted
                </span>
              </button>
            </div>
          </div>

          <div className="folder-stack">
            {CATEGORY_CONFIGS.map((cfg, index) => {
              const { summary, meta } = getDynamicSummary(cfg);
              const textColor = cfg.textLight ? 'text-white' : 'text-light-primary';
              const isLast = index === CATEGORY_CONFIGS.length - 1;

              return (
                <button
                  key={cfg.key}
                  type="button"
                  onClick={() => navigate('folder-detail', { category: cfg.key })}
                  style={{ zIndex: index + 1 }}
                  className={`folder-item text-left ${textColor} focus-visible:outline-none cursor-pointer`}
                >
                  <div
                    className={`folder-tab ${
                      cfg.tabSide === 'left' ? 'folder-tab-left' : 'folder-tab-center'
                    } ${cfg.folderColorClass}`}
                  >
                    <span className="font-mono text-label-lg font-semibold whitespace-nowrap">
                      {cfg.enName}
                    </span>
                  </div>
                  <div
                    className={`folder-body ${cfg.folderColorClass} ${
                      isLast ? 'flex flex-col justify-between' : ''
                    }`}
                  >
                    <div className={`folder-preview flex items-center justify-between gap-4 font-mono text-mono-sm ${textColor}`}>
                      <span className="shrink-0">{cfg.code}</span>
                      <span className="flex-1 truncate">{summary}</span>
                      <span className="shrink-0 tabular-nums">{meta}</span>
                    </div>
                    {isLast && (
                      <div className="mt-10 pt-4 border-t border-light-primary/15 flex items-center justify-between font-mono text-mono-sm text-light-primary/80">
                        <span>Hover any folder tab to expand · Click to open</span>
                        <span className="tabular-nums">{CATEGORY_CONFIGS.length} Categories</span>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {/* Bottom-Left Crosshair + Dashed Line Decoration */}
      <div className="hidden sm:flex items-center gap-3 fixed left-6 bottom-5 z-20">
        <button
          type="button"
          onClick={() => navigate('profile-library', { category: 'basic' })}
          aria-label="新增资料条目"
          title="新增资料条目"
          className="w-7 h-7 rounded-full text-light-on-surface dark:text-dark-on-surface flex items-center justify-center hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            add
          </span>
        </button>
        <div className="w-40 border-t border-dashed border-light-outline-variant dark:border-dark-outline-variant" />
      </div>

      {/* Bottom-Right Floating Utility Circles */}
      <FloatingUtilityCluster
        onYellow={() => navigate('profile-library', { category: 'basic' })}
        yellowTitle="新建资料"
        onGreen={() => {
          setSyncLabel('档案堆叠视图已刷新同步（共 11 个类目）');
          setTimeout(() => setSyncLabel(null), 2000);
        }}
        greenTitle="刷新文件夹"
        onRed={() => navigate('user-select')}
        redTitle="返回用户选择"
        onBlue={() => navigate('settings-ai')}
      />
    </div>
  );
};