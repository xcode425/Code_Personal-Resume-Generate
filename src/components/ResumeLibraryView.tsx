import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useResumeAgent } from '../store/useResumeAgentStore';
import { GeneratedResume } from '../types/app';
import { IconNavRail, RightUtilityStrip, UserAvatar } from './shared/AppChrome';

interface TemplateBadgeItem {
  id: string;
  name: string;
  badgeType: 'char' | 'icon';
  badgeValue: string;
  badgeBgClass: string;
}

const DEFAULT_TEMPLATES: TemplateBadgeItem[] = [
  {
    id: 'tpl-campus',
    name: '默认模板',
    badgeType: 'char',
    badgeValue: 'P',
    badgeBgClass: 'bg-badge-teal text-white',
  },
];

const TEMPLATES_STORAGE_KEY = 'resume_agent_common_templates_v2';
const LEGACY_TEMPLATES_STORAGE_KEY = 'resume_agent_common_templates_v1';
const MIN_SIDEBAR_WIDTH = 220;
const DEFAULT_SIDEBAR_WIDTH = 240;
const MAX_SIDEBAR_WIDTH = 420;
const SIDEBAR_WIDTH_STORAGE_KEY = 'resume_library_sidebar_width';
const MIN_PREVIEW_WIDTH = 380;
const MAX_PREVIEW_WIDTH = 880;
const PREVIEW_WIDTH_STORAGE_KEY = 'resume_library_preview_width';

export const ResumeLibraryView: React.FC = () => {
  const {
    activeProfile,
    resumes,
    activeResume,
    setActiveResumeId,
    toggleArchiveResume,
    createNewChat,
    navigate,
    exportFullBackup,
  } = useResumeAgent();

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showArchivedList, setShowArchivedList] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [zoomScale, setZoomScale] = useState<100 | 85 | 75>(100);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const previewSectionRef = useRef<HTMLElement>(null);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY));
      if (Number.isFinite(saved) && saved >= MIN_SIDEBAR_WIDTH && saved <= MAX_SIDEBAR_WIDTH) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_SIDEBAR_WIDTH;
  });
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [previewWidth, setPreviewWidth] = useState<number | null>(() => {
    try {
      const saved = Number(localStorage.getItem(PREVIEW_WIDTH_STORAGE_KEY));
      if (Number.isFinite(saved) && saved >= MIN_PREVIEW_WIDTH && saved <= MAX_PREVIEW_WIDTH) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return null;
  });
  const [isResizingPreview, setIsResizingPreview] = useState(false);

  const [customCategories, setCustomCategories] = useState<Array<{ key: string; label: string }>>([
    { key: 'campus', label: '校招投递' },
    { key: 'experienced', label: '社招精简' },
    { key: 'draft', label: '通用草稿' },
  ]);
  const [editingCategoryKey, setEditingCategoryKey] = useState<string | null>(null);
  const [editingCategoryLabel, setEditingCategoryLabel] = useState('');
  const [templates, setTemplates] = useState<TemplateBadgeItem[]>(() => {
    try {
      const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map((t: TemplateBadgeItem) =>
            t.id === 'tpl-campus' && t.name === '一页极简校招'
              ? { ...t, name: '默认模板' }
              : t
          );
        }
      }
      const legacyRaw = localStorage.getItem(LEGACY_TEMPLATES_STORAGE_KEY);
      if (legacyRaw) {
        const parsedLegacy = JSON.parse(legacyRaw);
        if (Array.isArray(parsedLegacy)) {
          return parsedLegacy
            .filter((t: TemplateBadgeItem) => t.id !== 'tpl-tech' && t.id !== 'tpl-jd')
            .map((t: TemplateBadgeItem) =>
              t.id === 'tpl-campus' && t.name === '一页极简校招'
                ? { ...t, name: '默认模板' }
                : t
            );
        }
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_TEMPLATES;
  });

  useEffect(() => {
    try {
      localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
    } catch {
      // Ignore storage errors
    }
  }, [templates]);

  const handleDeleteTemplate = (templateId: string) => {
    setTemplates((prev) => prev.filter((t) => t.id !== templateId));
  };

  const handleRestoreDefaultTemplates = () => {
    setTemplates(DEFAULT_TEMPLATES);
  };

  const activeResumes = useMemo(() => resumes.filter((r) => !r.archived), [resumes]);
  const archivedResumes = useMemo(() => resumes.filter((r) => Boolean(r.archived)), [resumes]);

  const counts = useMemo(
    () => ({
      all: activeResumes.length,
      archived: archivedResumes.length,
      ...customCategories.reduce((acc, cat) => {
        acc[cat.key] = activeResumes.filter((r) => r.category === cat.key).length;
        return acc;
      }, {} as Record<string, number>),
    }),
    [activeResumes, archivedResumes, customCategories]
  ) as Record<string, number>;

  const filteredResumes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const pool = categoryFilter === 'archived' ? archivedResumes : activeResumes;
    return pool.filter((r) => {
      const catOk =
        categoryFilter === 'all' ||
        categoryFilter === 'archived' ||
        r.category === categoryFilter;
      const qOk =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.role.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [activeResumes, archivedResumes, categoryFilter, searchQuery]);

  const handleAddCategory = () => {
    const newKey = `custom_${Date.now()}`;
    const newLabel = `新投递分类 ${customCategories.length + 1}`;
    setCustomCategories([...customCategories, { key: newKey, label: newLabel }]);
    setCategoryFilter(newKey);
  };

  const handleCommitCategoryRename = (key: string) => {
    const trimmed = editingCategoryLabel.trim();
    if (trimmed) {
      setCustomCategories(
        customCategories.map((c) => (c.key === key ? { ...c, label: trimmed } : c))
      );
    }
    setEditingCategoryKey(null);
  };

  const handleOpenInAiChat = (resume: GeneratedResume) => {
    setActiveResumeId(resume.id);
    navigate('chat');
  };

  const renderBadge = (r: GeneratedResume) => {
    if (r.badgeIcon) {
      return (
        <span className={`w-6 h-6 rounded-full ${r.badgeBgClass} flex items-center justify-center shrink-0`}>
          <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
            {r.badgeIcon}
          </span>
        </span>
      );
    }
    return (
      <span
        className={`w-6 h-6 rounded-full ${r.badgeBgClass} font-label text-label-sm font-semibold flex items-center justify-center shrink-0`}
      >
        {r.badgeChar || 'R'}
      </span>
    );
  };

  return (
    <div className="h-screen min-h-[640px] w-full overflow-y-hidden overflow-x-auto flex bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Column 1: Left Navigation (Icon Rail + Resume Library Sidebar) */}
      <div className="shrink-0 h-full overflow-hidden flex border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface">
        <IconNavRail activeSection="resume-library" />

        {/* Left Resume Library Sidebar */}
        <aside
          aria-label="简历库分类栏"
          style={{ width: `${sidebarWidth}px` }}
          className="relative shrink-0 h-full overflow-hidden bg-light-surface dark:bg-dark-surface flex flex-col justify-between p-gutter-md"
        >
          <div className="flex-1 flex flex-col gap-gutter-md min-h-0 overflow-y-auto no-scrollbar overscroll-contain">
            <div className="flex items-center justify-between px-gutter-xs">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                简历库
              </span>
              <button
                type="button"
                onClick={() => searchInputRef.current?.focus()}
                aria-label="搜索简历"
                className="w-8 h-8 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center justify-center transition-colors hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  search
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={createNewChat}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-full bg-cerulean text-white font-label text-label-md transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                add
              </span>
              <span>新建简历</span>
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                auto_awesome
              </span>
            </button>

            {/* Archived Library Section */}
            <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
              <div className="flex items-center justify-between px-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <div className="flex items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    inventory_2
                  </span>
                  <span className="font-label text-label-sm">归档库</span>
                </div>
                {archivedResumes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowArchivedList((v) => !v)}
                    aria-label={showArchivedList ? '收起归档列表' : '展开归档列表'}
                    className="w-6 h-6 rounded-full hover:bg-light-surface-container dark:hover:bg-dark-surface-container flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      {showArchivedList ? 'expand_more' : 'chevron_right'}
                    </span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setCategoryFilter('archived')}
                aria-current={categoryFilter === 'archived' ? 'true' : undefined}
                className={`w-full px-gutter-sm py-gutter-xs rounded-[10px] flex items-center justify-between gap-gutter-sm text-left text-label-md transition-colors cursor-pointer ${
                  categoryFilter === 'archived'
                    ? 'bg-light-surface-container dark:bg-dark-surface-container font-label text-light-on-surface dark:text-dark-on-surface font-semibold'
                    : 'font-body text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span>已归档简历</span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {counts.archived}
                </span>
              </button>

              {showArchivedList && archivedResumes.length > 0 && (
                <div className="flex flex-col gap-gutter-xs pl-gutter-xs">
                  {archivedResumes.map((resume) => {
                    const isSelected = resume.id === activeResume.id;
                    return (
                      <div
                        key={resume.id}
                        className={`group w-full px-gutter-xs py-gutter-xs rounded-[10px] flex items-center justify-between gap-gutter-xs transition-colors ${
                          isSelected
                            ? 'bg-light-surface-container dark:bg-dark-surface-container'
                            : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setCategoryFilter('archived');
                            setActiveResumeId(resume.id);
                          }}
                          className="flex-1 min-w-0 flex items-center gap-gutter-xs text-left cursor-pointer"
                        >
                          <span
                            className="material-symbols-outlined text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                            aria-hidden="true"
                          >
                            description
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface truncate">
                            {resume.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleArchiveResume(resume.id)}
                          title="取消归档"
                          aria-label={`取消归档 ${resume.title}`}
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-cerulean transition-opacity cursor-pointer shrink-0"
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            unarchive
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Category Filter Group */}
            <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
              <div className="flex items-center justify-between px-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <div className="flex items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    folder_open
                  </span>
                  <span className="font-label text-label-sm">投递分类</span>
                </div>
                <button
                  type="button"
                  onClick={handleAddCategory}
                  title="新增投递分类"
                  aria-label="新增投递分类"
                  className="w-6 h-6 rounded-full hover:bg-light-surface-container dark:hover:bg-dark-surface-container text-badge-teal flex items-center justify-center cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[15px]">add</span>
                </button>
              </div>

              {/* All Resumes Option */}
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                aria-current={categoryFilter === 'all' ? 'true' : undefined}
                className={`w-full px-gutter-sm py-gutter-xs rounded-[10px] flex items-center justify-between gap-gutter-sm text-left text-label-md transition-colors cursor-pointer ${
                  categoryFilter === 'all'
                    ? 'bg-light-surface-container dark:bg-dark-surface-container font-label text-light-on-surface dark:text-dark-on-surface font-semibold'
                    : 'font-body text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span>全部简历</span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {counts.all}
                </span>
              </button>

              {customCategories.map((item) => {
                const isActive = categoryFilter === item.key;
                const isEditing = editingCategoryKey === item.key;
                return (
                  <div
                    key={item.key}
                    onDoubleClick={() => {
                      setEditingCategoryKey(item.key);
                      setEditingCategoryLabel(item.label);
                    }}
                    title="双击可修改分类名称"
                    className={`w-full px-gutter-sm py-gutter-xs rounded-[10px] flex items-center justify-between gap-gutter-sm text-left text-label-md transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-light-surface-container dark:bg-dark-surface-container font-label text-light-on-surface dark:text-dark-on-surface font-semibold'
                        : 'font-body text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                    onClick={() => {
                      if (!isEditing) setCategoryFilter(item.key as any);
                    }}
                  >
                    {isEditing ? (
                      <input
                        type="text"
                        autoFocus
                        value={editingCategoryLabel}
                        onChange={(e) => setEditingCategoryLabel(e.target.value)}
                        onBlur={() => handleCommitCategoryRename(item.key)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCommitCategoryRename(item.key);
                          }
                          if (e.key === 'Escape') {
                            setEditingCategoryKey(null);
                          }
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 px-1.5 py-0.5 rounded border border-cerulean bg-light-surface dark:bg-dark-surface text-label-md text-light-on-surface dark:text-dark-on-surface focus:outline-none"
                      />
                    ) : (
                      <span className="truncate">{item.label}</span>
                    )}
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                      {counts[item.key] || 0}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Template Style Badges */}
            <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
              <div className="flex items-center justify-between px-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <div className="flex items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    style
                  </span>
                  <span className="font-label text-label-sm">常用模板</span>
                </div>
                <button
                  type="button"
                  onClick={createNewChat}
                  title="新增模板或简历"
                  aria-label="新增模板或简历"
                  className="w-6 h-6 rounded-full hover:bg-light-surface-container dark:hover:bg-dark-surface-container text-badge-teal flex items-center justify-center cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[15px]">add</span>
                </button>
              </div>

              {templates.length > 0 ? (
                templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="group w-full flex items-center justify-between gap-gutter-xs px-gutter-xs py-gutter-xs rounded-[10px] hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors"
                  >
                    <div className="flex items-center gap-gutter-sm min-w-0 flex-1">
                      <span
                        className={`w-6 h-6 rounded-full ${tpl.badgeBgClass} font-label text-label-sm flex items-center justify-center shrink-0`}
                      >
                        {tpl.badgeType === 'icon' ? (
                          <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                            {tpl.badgeValue}
                          </span>
                        ) : (
                          tpl.badgeValue
                        )}
                      </span>
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {tpl.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      title={`删除模板「${tpl.name}」`}
                      aria-label={`删除模板 ${tpl.name}`}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error transition-opacity cursor-pointer shrink-0 flex items-center justify-center"
                    >
                      <span
                        className="material-symbols-outlined text-[15px]! w-[15px]! h-[15px]! leading-none! flex items-center justify-center"
                        aria-hidden="true"
                      >
                        delete_outline
                      </span>
                    </button>
                  </div>
                ))
              ) : (
                <div className="px-gutter-xs py-1.5 flex items-center justify-between gap-2 text-label-sm text-light-on-surface-variant/75 dark:text-dark-on-surface-variant/75">
                  <span>暂无常用模板</span>
                  <button
                    type="button"
                    onClick={handleRestoreDefaultTemplates}
                    className="text-badge-teal hover:underline cursor-pointer whitespace-nowrap"
                  >
                    恢复默认
                  </button>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('chat')}
            className="w-full px-gutter-md py-gutter-sm rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md text-center transition-colors hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low cursor-pointer whitespace-nowrap"
          >
            返回 AI 对话
          </button>

          {/* Right Edge Horizontal Resize Handle */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="拖拽调整简历库栏宽度"
            aria-valuemin={MIN_SIDEBAR_WIDTH}
            aria-valuemax={MAX_SIDEBAR_WIDTH}
            aria-valuenow={sidebarWidth}
            title="向右拖拽展示更长分类与模板名称（双击恢复默认宽度）"
            onDoubleClick={() => {
              setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
              try {
                localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(DEFAULT_SIDEBAR_WIDTH));
              } catch {
                // Ignore storage errors
              }
            }}
            onPointerDown={(e) => {
              e.preventDefault();
              const startX = e.clientX;
              const startWidth = sidebarWidth;
              setIsResizingSidebar(true);

              const clampWidth = (clientX: number) =>
                Math.max(
                  MIN_SIDEBAR_WIDTH,
                  Math.min(MAX_SIDEBAR_WIDTH, Math.round(startWidth + (clientX - startX)))
                );

              const handlePointerMove = (moveEvent: PointerEvent) => {
                setSidebarWidth(clampWidth(moveEvent.clientX));
              };

              const handlePointerUp = (upEvent: PointerEvent) => {
                const finalWidth = clampWidth(upEvent.clientX);
                setSidebarWidth(finalWidth);
                setIsResizingSidebar(false);
                try {
                  localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(finalWidth));
                } catch {
                  // Ignore storage errors
                }
                window.removeEventListener('pointermove', handlePointerMove);
                window.removeEventListener('pointerup', handlePointerUp);
                window.removeEventListener('pointercancel', handlePointerUp);
              };

              window.addEventListener('pointermove', handlePointerMove);
              window.addEventListener('pointerup', handlePointerUp);
              window.addEventListener('pointercancel', handlePointerUp);
            }}
            className="flex items-center justify-center w-2 -mr-1 absolute top-0 bottom-0 right-0 z-10 cursor-col-resize group select-none touch-none"
          >
            <span
              className={`w-0.5 h-12 rounded-full transition-colors ${
                isResizingSidebar
                  ? 'bg-cerulean'
                  : 'bg-transparent group-hover:bg-cerulean/70'
              }`}
            />
          </div>
        </aside>
      </div>

      {/* Middle + Right Area */}
      <div className="flex-1 h-full overflow-y-hidden flex bg-light-surface dark:bg-dark-surface">
        {/* Column 2: Compact Master List of Generated Resumes */}
        <main
          aria-label="已生成简历库"
          className="w-80 xl:w-96 shrink-0 h-full overflow-hidden border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex flex-col justify-between px-gutter-lg pt-gutter-lg pb-gutter-md gap-gutter-md"
        >
          <div className="flex-1 flex flex-col gap-gutter-md min-h-0 overflow-hidden">
            <div className="shrink-0 flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <h1 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {categoryFilter === 'archived' ? '归档库' : '已生成简历库'}
                </h1>
                <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-mono-sm tabular-nums">
                  {filteredResumes.length} 份简历
                </span>
              </div>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                点击卡片切换右侧预览
              </span>
            </div>

            <div className="shrink-0 flex items-center justify-between gap-gutter-sm">
              <div className="flex-1 flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
                <span
                  className="material-symbols-outlined text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="按岗位名称、版本号或关键词搜索..."
                  className="w-full border-0 bg-transparent p-0 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-0"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar overscroll-contain flex flex-col gap-gutter-sm pb-gutter-xs">
              {filteredResumes.length === 0 ? (
                <div className="rounded-lg border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col items-center justify-center text-center gap-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="material-symbols-outlined text-headline-sm opacity-60" aria-hidden="true">
                    {categoryFilter === 'archived' && !searchQuery.trim() ? 'inventory_2' : 'search_off'}
                  </span>
                  <p className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    {categoryFilter === 'archived' && !searchQuery.trim() ? '暂无归档简历' : '未找到匹配的简历'}
                  </p>
                  <p className="font-body text-body-sm opacity-80">
                    {categoryFilter === 'archived' && !searchQuery.trim()
                      ? '点击任意简历卡片右上角的归档图标即可移入归档库'
                      : '尝试更换关键词或切换投递分类'}
                  </p>
                </div>
              ) : (
                filteredResumes.map((resume) => {
                  const isSelected = resume.id === activeResume.id;
                  const isMatchTag = resume.statusTag.startsWith('JD');
                  return (
                    <article
                      key={resume.id}
                      onClick={() => setActiveResumeId(resume.id)}
                      className={`rounded-lg border p-gutter-md flex flex-col justify-between gap-gutter-sm cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-cerulean bg-light-surface-container-low dark:bg-dark-surface-container'
                          : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                      }`}
                    >
                      <div className="flex flex-col gap-gutter-xs">
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <div className="flex items-center gap-gutter-xs min-w-0">
                            {renderBadge(resume)}
                            <span className="font-label text-label-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                              {resume.categoryLabel}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className={`px-gutter-sm py-gutter-xs rounded-full font-mono text-mono-sm font-semibold shrink-0 tabular-nums ${
                                isMatchTag
                                  ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                                  : 'bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant'
                              }`}
                            >
                              {resume.statusTag}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleArchiveResume(resume.id);
                              }}
                              title={resume.archived ? '移出归档库' : '移入归档库'}
                              aria-label={resume.archived ? `取消归档 ${resume.title}` : `归档 ${resume.title}`}
                              className="w-7 h-7 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high hover:text-cerulean transition-colors cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                                {resume.archived ? 'unarchive' : 'archive'}
                              </span>
                            </button>
                          </div>
                        </div>
                        <h2 className="font-headline text-title-md font-bold text-light-on-surface dark:text-dark-on-surface truncate pt-gutter-xs">
                          {resume.title}
                        </h2>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                          {resume.summary}
                        </p>
                      </div>
                      <footer className="flex items-center justify-between pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {resume.updatedAt}
                        </span>
                        <div className="flex items-center gap-gutter-sm">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenInAiChat(resume);
                            }}
                            className="font-label text-label-sm font-semibold text-badge-teal shrink-0 hover:underline cursor-pointer"
                          >
                            AI 润色
                          </button>
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                            {resume.pagesLabel}
                          </span>
                        </div>
                      </footer>
                    </article>
                  );
                })
              )}
            </div>
          </div>

          <div className="shrink-0 flex items-center justify-between border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-sm">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              你的经历，值得更好的表达
            </span>
            <button
              type="button"
              onClick={() => navigate('profile-library', { category: 'attachments' })}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-sm transition-colors hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                upload_file
              </span>
              <span>导入新简历</span>
            </button>
          </div>
        </main>

        {/* Column 3: Right Finished A4 Resume Product Preview */}
        <section
          ref={previewSectionRef}
          aria-label="选中简历预览"
          style={previewWidth !== null ? { width: `${previewWidth}px` } : undefined}
          className={`relative flex ${
            previewWidth !== null
              ? 'shrink-0 mr-auto border-r border-light-outline-variant/60 dark:border-dark-outline-variant/60'
              : 'flex-1 min-w-[380px]'
          } h-full overflow-hidden bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-md flex-col items-center gap-gutter-sm`}
        >
          {/* Preview Action Toolbar */}
          <div className="w-full shrink-0 flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                {activeResume.meta}
              </span>
              <button
                type="button"
                onClick={() => setZoomScale((z) => (z === 100 ? 85 : z === 85 ? 75 : 100))}
                className="px-gutter-sm py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer shrink-0"
                title="切换右侧简历等比缩放比例（100% / 85% / 75%）"
              >
                {zoomScale}%
              </button>
            </div>
            <div className="flex items-center gap-gutter-sm shrink-0">
              <button
                type="button"
                onClick={() => toggleArchiveResume(activeResume.id)}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer whitespace-nowrap"
                title={activeResume.archived ? '移出归档库' : '移入归档库'}
              >
                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                  {activeResume.archived ? 'unarchive' : 'archive'}
                </span>
                <span>{activeResume.archived ? '移出归档' : '归档'}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('chat')}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer whitespace-nowrap"
              >
                <span>继续 AI 对话</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                  download
                </span>
                <span>导出 PDF</span>
              </button>
            </div>
          </div>

          {/* Centered A4 Portrait Sheet */}
          <div className="flex-1 w-full min-h-0 overflow-y-auto no-scrollbar overscroll-contain flex justify-center items-start py-1">
            <article
              id="printable-resume-sheet"
              style={{
                aspectRatio: '210 / 297',
                minHeight: 'max(552px, calc(100vh - 88px))',
                maxWidth: '740px',
                zoom: zoomScale / 100,
              }}
              className="w-full bg-light-surface-container-lowest dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-sm p-gutter-lg flex flex-col justify-between gap-gutter-xs transition-all"
            >
              {/* Resume Top Header */}
              <header className="flex items-start justify-between gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs">
                <div className="flex flex-col gap-gutter-xs min-w-0">
                  <h2 className="font-headline text-headline-md font-bold text-light-on-surface dark:text-dark-on-surface">
                    {activeResume.name}
                  </h2>
                  <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {activeResume.role}
                  </p>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-balance">
                    {activeResume.contactLine}
                  </p>
                </div>
                <div className="w-14 h-16 border border-light-outline-variant dark:border-dark-outline-variant shrink-0 overflow-hidden bg-light-surface-container-low">
                  <UserAvatar
                    profile={activeProfile}
                    className="w-full h-full rounded-none"
                    textSizeClass="text-title-md"
                  />
                </div>
              </header>

              {/* Section 1: Education */}
              <section className="flex flex-col gap-gutter-xs">
                <h3 className="font-title text-label-md font-semibold text-cerulean border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs">
                  教育背景
                </h3>
                {activeResume.education.map((edu, i) => (
                  <div key={i} className="grid grid-cols-12 items-center gap-gutter-sm font-body text-body-sm">
                    <span className="col-span-5 font-medium text-light-on-surface dark:text-dark-on-surface">
                      {edu.school}
                    </span>
                    <span className="col-span-5 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {edu.degree}
                    </span>
                    <span className="col-span-2 text-right font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {edu.period}
                    </span>
                  </div>
                ))}
              </section>

              {/* Section 2: Projects / Experience */}
              <section className="flex flex-col gap-gutter-sm">
                <h3 className="font-title text-label-md font-semibold text-cerulean border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs">
                  项目经历
                </h3>
                {activeResume.projects.map((proj, i) => (
                  <div key={i} className="flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <h4 className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                        {proj.title}
                      </h4>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                        {proj.period}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                      {proj.desc}
                    </p>
                    <div className="flex flex-wrap items-center justify-start gap-gutter-xs">
                      {proj.tags.map((tag, ti) => (
                        <span
                          key={ti}
                          className="px-gutter-sm py-0.5 rounded-sm bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </section>

              {/* Bottom 2-Column Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg pt-gutter-xs">
                <section className="lg:col-span-5 flex flex-col gap-gutter-xs">
                  <h3 className="font-title text-label-md font-semibold text-cerulean border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs">
                    专业技能
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                    {activeResume.skills}
                  </p>
                </section>

                <section className="lg:col-span-7 flex flex-col gap-gutter-xs">
                  <h3 className="font-title text-label-md font-semibold text-cerulean border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs">
                    荣誉奖项
                  </h3>
                  {activeResume.awards.map((award, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      <span>{award.title}</span>
                      <span className="font-mono text-mono-sm tabular-nums">{award.year}</span>
                    </div>
                  ))}
                  <h3 className="font-title text-label-md font-semibold text-cerulean border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs pt-gutter-xs">
                    自我评价
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                    {activeResume.selfEval}
                  </p>
                </section>
              </div>
            </article>
          </div>

          {/* Right Edge Bounded Resize Handle */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="向右拉伸或限制拉窄右侧预览宽度"
            aria-valuemin={MIN_PREVIEW_WIDTH}
            aria-valuemax={MAX_PREVIEW_WIDTH}
            aria-valuenow={previewWidth ?? MIN_PREVIEW_WIDTH}
            title={`向右拖拽拉伸，向左拖拽拉窄（最小 ${MIN_PREVIEW_WIDTH}px，双击恢复自适应）`}
            onDoubleClick={() => {
              setPreviewWidth(null);
              try {
                localStorage.removeItem(PREVIEW_WIDTH_STORAGE_KEY);
              } catch {
                // Ignore storage errors
              }
            }}
            onPointerDown={(e) => {
              e.preventDefault();
              const startX = e.clientX;
              const startWidth = previewSectionRef.current
                ? Math.round(previewSectionRef.current.getBoundingClientRect().width)
                : MIN_PREVIEW_WIDTH;
              setIsResizingPreview(true);

              const clampWidth = (clientX: number) =>
                Math.max(
                  MIN_PREVIEW_WIDTH,
                  Math.min(MAX_PREVIEW_WIDTH, Math.round(startWidth + (clientX - startX)))
                );

              const handlePointerMove = (moveEvent: PointerEvent) => {
                setPreviewWidth(clampWidth(moveEvent.clientX));
              };

              const handlePointerUp = (upEvent: PointerEvent) => {
                const finalWidth = clampWidth(upEvent.clientX);
                setPreviewWidth(finalWidth);
                setIsResizingPreview(false);
                try {
                  localStorage.setItem(PREVIEW_WIDTH_STORAGE_KEY, String(finalWidth));
                } catch {
                  // Ignore storage errors
                }
                window.removeEventListener('pointermove', handlePointerMove);
                window.removeEventListener('pointerup', handlePointerUp);
                window.removeEventListener('pointercancel', handlePointerUp);
              };

              window.addEventListener('pointermove', handlePointerMove);
              window.addEventListener('pointerup', handlePointerUp);
              window.addEventListener('pointercancel', handlePointerUp);
            }}
            className="flex items-center justify-center w-2 -mr-1 absolute top-0 bottom-0 right-0 z-10 cursor-col-resize group select-none touch-none"
          >
            <span
              className={`w-0.5 h-12 rounded-full transition-colors ${
                isResizingPreview
                  ? 'bg-cerulean'
                  : 'bg-transparent group-hover:bg-cerulean/70'
              }`}
            />
          </div>
        </section>

        {/* Far-Right Spaced Utility Strip */}
        <RightUtilityStrip
          onYellow={exportFullBackup}
          yellowIcon="ios_share"
          yellowTitle="导出全部简历备份"
          onGreen={() => {
            setCategoryFilter('all');
            setSearchQuery('');
          }}
          greenIcon="refresh"
          greenTitle="重置筛选并刷新列表"
          onRed={() => navigate('chat')}
          redTitle="返回 AI 对话"
          onBlue={() => navigate('settings-export')}
          blueTitle="导出与设置"
        />
      </div>
    </div>
  );
};
