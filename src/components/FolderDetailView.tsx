import React, { useMemo, useRef, useState } from 'react';
import { AVATAR_URL, CATEGORY_CONFIGS } from '../data/seedData';
import { useResumeAgent } from '../store/useResumeAgentStore';
import { AttachmentItem, BasicField, CategoryConfig, CategoryEntry } from '../types/app';
import { FloatingUtilityCluster, UserAvatar, WindowDots } from './shared/AppChrome';

const STICKY_COLORS = ['sticky-red', 'sticky-green', 'sticky-blue', 'sticky-yellow'] as const;

const ATTACHMENT_FILTERS = [
  '全部',
  '基础信息',
  '教育背景',
  '实习经历',
  '校园经历',
  '项目经历',
  '荣誉奖项',
  '学术发表',
  '其他补充',
];

const FormatPreviewBox: React.FC<{ item: AttachmentItem; isLarge?: boolean }> = ({
  item,
  isLarge = false,
}) => {
  const type = (item.fileType || 'DOC').toUpperCase();
  const [imgErr, setImgErr] = useState(false);

  if (item.isFolder || type === 'FOLDER') {
    const subFiles = item.files || [];
    return (
      <div
        className={`w-full ${
          isLarge ? 'h-48 p-4' : 'h-20 p-2'
        } bg-light-surface-container dark:bg-dark-surface-container relative flex items-center justify-center overflow-hidden`}
      >
        <div className={`relative ${isLarge ? 'w-44 h-28' : 'w-24 h-14 mt-1.5'}`}>
          <div className="absolute -top-2 left-0 w-9 h-2.5 rounded-t-[3px] bg-tool-yellow border border-b-0 border-light-outline/40" />
          <div className="w-full h-full rounded-[3px] rounded-tl-none bg-tool-yellow/85 border border-light-outline/40 shadow-sm p-2 flex flex-col justify-end">
            <div className="flex items-center gap-1 flex-wrap">
              {subFiles.length ? (
                subFiles.slice(0, 3).map((f, i) => {
                  const ext = f.split('.').pop()?.toUpperCase() || 'FILE';
                  const tag = ext.length <= 4 ? ext : 'FILE';
                  return (
                    <span
                      key={i}
                      className="px-1 py-0.5 rounded-[2px] bg-light-surface border border-light-outline-variant/80 font-mono text-[8px] font-bold text-light-primary"
                    >
                      {tag}
                    </span>
                  );
                })
              ) : (
                <span className="font-mono text-[8px] text-light-primary/70">EMPTY</span>
              )}
            </div>
          </div>
        </div>
        <span className="absolute top-1.5 right-1.5 px-1 py-0.5 rounded-[2px] bg-light-primary/85 text-white font-mono text-[8px] font-bold tracking-wider">
          FOLDER
        </span>
      </div>
    );
  }

  if (type === 'IMG') {
    const src = item.imgSrc || AVATAR_URL;
    return (
      <div
        className={`w-full ${
          isLarge ? 'h-48' : 'h-20'
        } bg-light-surface-container dark:bg-dark-surface-container relative overflow-hidden flex items-center justify-center`}
      >
        {!imgErr ? (
          <img
            src={src}
            alt={item.title}
            referrerPolicy="no-referrer"
            onError={() => setImgErr(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="material-symbols-outlined text-headline-md text-cerulean">image</span>
        )}
        <span className="absolute top-1.5 right-1.5 px-1 py-0.5 rounded-[2px] bg-light-primary/85 text-white font-mono text-[8px] font-bold tracking-wider">
          IMG
        </span>
      </div>
    );
  }

  if (type === 'PDF') {
    return (
      <div
        className={`w-full ${
          isLarge ? 'h-48 p-4' : 'h-20 p-2'
        } bg-light-surface-container dark:bg-dark-surface-container relative flex items-center justify-center overflow-hidden`}
      >
        <div
          className={`bg-light-surface dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-sm rounded-[2px] ${
            isLarge ? 'w-44 h-full p-3.5' : 'w-14 h-full p-1.5'
          } flex flex-col justify-between`}
        >
          <div className="flex items-center justify-between gap-1 border-b border-light-outline-variant/70 pb-0.5">
            <span
              className={`block h-1 ${isLarge ? 'w-20' : 'w-6'} rounded-full bg-light-primary/80 dark:bg-dark-primary/80`}
            />
            <span className="px-1 py-0.5 rounded-[2px] bg-tool-red text-white font-mono text-[7px] font-bold leading-none">
              PDF
            </span>
          </div>
          <div className="flex flex-col gap-1 my-auto">
            <span className="block h-0.5 w-full rounded-full bg-light-outline-variant" />
            <span className="block h-0.5 w-5/6 rounded-full bg-light-outline-variant" />
            <span className="block h-0.5 w-4/6 rounded-full bg-light-outline-variant" />
          </div>
          <span className="font-mono text-[6px] text-light-on-surface-variant/70">A4</span>
        </div>
      </div>
    );
  }

  if (type === 'PPT') {
    return (
      <div
        className={`w-full ${
          isLarge ? 'h-48 p-4' : 'h-20 p-2'
        } bg-light-surface-container dark:bg-dark-surface-container relative flex items-center justify-center overflow-hidden`}
      >
        <div
          className={`bg-light-surface dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-sm rounded-[2px] ${
            isLarge ? 'w-72 h-40 p-3.5' : 'w-24 h-full p-1.5'
          } flex flex-col justify-between`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className={`block h-1.5 ${isLarge ? 'w-28' : 'w-10'} rounded-[1px] bg-tool-red/85`} />
            <span className="px-1 py-0.5 rounded-[2px] bg-tool-red text-white font-mono text-[7px] font-bold leading-none">
              PPT
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1 flex-1 mt-1">
            <div className="col-span-2 rounded-[2px] bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60" />
            <div className="rounded-[2px] bg-cerulean/15 border border-cerulean/30" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-full ${
        isLarge ? 'h-48 p-4' : 'h-20 p-2'
      } bg-light-surface-container dark:bg-dark-surface-container relative flex items-center justify-center overflow-hidden`}
    >
      <div
        className={`bg-light-surface dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-sm rounded-[2px] ${
          isLarge ? 'w-44 h-full p-3.5' : 'w-14 h-full p-1.5'
        } flex flex-col items-center justify-center gap-1`}
      >
        <span
          className={`material-symbols-outlined ${isLarge ? 'text-display-sm' : 'text-title-md'} text-cerulean`}
          aria-hidden="true"
        >
          {item.icon || 'description'}
        </span>
        <span className="px-1 py-0.5 rounded-[2px] bg-cerulean text-white font-mono text-[7px] font-bold tracking-wider">
          {type}
        </span>
      </div>
    </div>
  );
};

export const FolderDetailView: React.FC = () => {
  const {
    activeProfile,
    activeCategory,
    setActiveCategory,
    navigate,
    addAttachment,
    toggleAttachmentLink,
    theme,
    toggleTheme,
  } = useResumeAgent();

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [attachmentFilter, setAttachmentFilter] = useState('全部');
  const [defaultLinkOnUpload, setDefaultLinkOnUpload] = useState(true);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [selectedAttachmentDetail, setSelectedAttachmentDetail] = useState<AttachmentItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const cfg = useMemo(
    () => CATEGORY_CONFIGS.find((c) => c.key === activeCategory) || CATEGORY_CONFIGS[0],
    [activeCategory]
  );

  // Build entries for non-attachment categories from activeProfile
  type DisplayCategoryEntry = CategoryEntry & {
    cardFields?: BasicField[];
    hideCardSummary?: boolean;
  };

  const entries = useMemo<DisplayCategoryEntry[]>(() => {
    if (activeCategory === 'basic') {
      const fields = activeProfile.basicFields;
      const name = fields.find((f) => f.label === '姓名')?.value || activeProfile.name || '未填写';
      const phone =
        fields.find((f) => f.label === '手机号码' || f.label === '手机号')?.value || '未填写';
      const email =
        fields.find((f) => f.label === '电子邮箱' || f.label === '邮箱')?.value || '未填写';
      const birth =
        fields.find((f) => f.label === '出生日期' || f.label === '出生年月')?.value || '未填写';

      const summaryCardFields: BasicField[] = [
        { id: 'summary-name', label: '姓名', value: name },
        { id: 'summary-phone', label: '手机号', value: phone },
        { id: 'summary-email', label: '电子邮箱', value: email },
        { id: 'summary-birth', label: '出生年月', value: birth },
      ];

      const primaryCard: DisplayCategoryEntry = {
        id: 'basic-card-1',
        meta: 'BASIC 01 · 基础信息',
        title: '基础信息',
        right: `${fields.length} 项`,
        text: [name, phone, email, birth].filter((v) => v && v !== '未填写').join(' · ') || '暂无字段',
        hideCardSummary: true,
        cardFields: summaryCardFields,
        fields: fields.map((f) => ({
          id: f.id,
          label: f.label,
          value: f.value || '未填写',
        })),
      };
      const customCards: DisplayCategoryEntry[] = (activeProfile.basicCards || []).map(
        (card, idx) => ({
          id: card.id,
          meta: `CUSTOM 0${idx + 1} · ${card.title}`,
          title: card.title,
          right: `${card.fields.length} 项`,
          text:
            card.fields.map((f) => `${f.label}: ${f.value || '未填写'}`).join(' · ') || '暂无字段',
          fields: card.fields,
        })
      );
      return [primaryCard, ...customCards];
    }

    if (activeCategory === 'attachments') return [];
    return activeProfile.entriesByCategory[activeCategory];
  }, [activeCategory, activeProfile]);

  const activeEntry = entries[selectedIdx] || entries[0];

  const filteredAttachments = useMemo(
    () =>
      activeProfile.attachments.filter(
        (item) => attachmentFilter === '全部' || item.category === attachmentFilter
      ),
    [activeProfile.attachments, attachmentFilter]
  );

  const handleSelectCategory = (key: CategoryConfig['key']) => {
    setActiveCategory(key);
    setSelectedIdx(0);
    setSelectedAttachmentDetail(null);
  };

  const handleConfirmNewFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    addAttachment({
      meta: `FOLDER · ${trimmed}`,
      title: trimmed,
      isFolder: true,
      fileType: 'FOLDER',
      icon: 'folder',
      category: attachmentFilter === '全部' ? '其他补充' : attachmentFilter,
      files: ['个人简历_2025.pdf', '作品集说明.pptx'],
      right: '2 个文件',
      linked: defaultLinkOnUpload,
      ftypeKey: 'project',
    });
    setCreatingFolder(false);
    setNewFolderName('');
  };

  const handleFileUpload = (files: FileList | null) => {
    if (!files || !files.length) return;
    Array.from(files).forEach((file) => {
      const name = file.name || '未命名文件';
      const ext = name.split('.').pop()?.toUpperCase() || '';
      let fileType: AttachmentItem['fileType'] = 'DOC';
      let icon = 'description';
      if (['PNG', 'JPG', 'JPEG', 'WEBP', 'GIF'].includes(ext)) {
        fileType = 'IMG';
        icon = 'image';
      } else if (ext === 'PDF') {
        fileType = 'PDF';
        icon = 'picture_as_pdf';
      } else if (['PPT', 'PPTX'].includes(ext)) {
        fileType = 'PPT';
        icon = 'slideshow';
      } else if (['ZIP', 'RAR', '7Z'].includes(ext)) {
        fileType = 'ZIP';
        icon = 'folder_zip';
      }
      const sizeStr = file.size
        ? file.size > 1048576
          ? `${(file.size / 1048576).toFixed(1)} MB`
          : `${Math.max(1, Math.round(file.size / 1024))} KB`
        : '1.0 MB';

      addAttachment({
        meta: `NEW · ${name}`,
        title: name,
        fileType,
        icon,
        category: attachmentFilter === '全部' ? '其他补充' : attachmentFilter,
        right: sizeStr,
        date: new Date().toISOString().slice(0, 10),
        linked: defaultLinkOnUpload,
        ftypeKey: 'other',
      });
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="h-screen w-full relative bg-light-surface dark:bg-dark-surface overflow-hidden">
      {/* Top-Right Window Controls */}
      <WindowDots className="fixed top-5 right-6 z-30" />

      {/* Slim Far-Left User Avatar Rail */}
      <aside
        aria-label="当前用户档案"
        className="fixed top-0 bottom-0 left-0 w-20 pt-8 pb-6 z-20 flex flex-col items-center justify-between border-r border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-light-surface dark:bg-dark-surface"
      >
        <div className="flex flex-col items-center gap-7">
          <button
            type="button"
            onClick={() => navigate('user-select')}
            title={`${activeProfile.name} · 切换用户`}
            className="w-11 h-11 rounded-full overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
          >
            <UserAvatar profile={activeProfile} className="w-full h-full" />
          </button>
          <nav aria-label="档案操作" className="flex flex-col items-center gap-6 pt-2">
            <button
              type="button"
              onClick={() => navigate('folder-stack')}
              aria-label="返回文件夹堆叠"
              title="返回文件夹堆叠"
              className="w-9 h-9 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                grid_view
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('profile-library', { category: activeCategory })}
              aria-label="编辑档案表单"
              title="编辑档案表单"
              className="w-9 h-9 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                edit_note
              </span>
            </button>
          </nav>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="切换主题"
          title="切换浅色/深色主题"
          className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container flex items-center justify-center transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-body-lg">
            {theme === 'dark' ? 'dark_mode' : 'light_mode'}
          </span>
        </button>
      </aside>

      {/* Main Archive Spread Header */}
      <main className="w-full pl-24 sm:pl-28 pr-6 sm:pr-[132px] pt-6 pb-3">
        <header className="flex items-end justify-between gap-gutter-md">
          <div className="flex flex-col">
            <h1 className="font-mono text-display-sm sm:text-display-md font-black text-light-on-surface dark:text-dark-on-surface tracking-tight leading-none">
              {cfg.zhName}
            </h1>
            <p className="font-mono text-mono-md text-light-on-surface-variant/70 dark:text-dark-on-surface-variant/70 tracking-[0.14em] uppercase mt-1.5">
              {cfg.enName}
            </p>
          </div>

          <div className="hidden sm:flex items-center gap-2.5 pb-0.5">
            {activeCategory === 'attachments' ? (
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface cursor-pointer select-none hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors whitespace-nowrap shrink-0">
                  <input
                    type="checkbox"
                    checked={defaultLinkOnUpload}
                    onChange={(e) => setDefaultLinkOnUpload(e.target.checked)}
                    className="rounded border-light-outline text-cerulean focus:ring-cerulean"
                  />
                  <span>默认关联向量库</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setNewFolderName('新建作品集文件夹');
                    setCreatingFolder(true);
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-mono text-mono-sm font-semibold hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                    create_new_folder
                  </span>
                  <span>新建文件夹</span>
                </button>
                <label className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-mono-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer shadow-sm whitespace-nowrap shrink-0">
                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                    upload_file
                  </span>
                  <span>上传附件</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    multiple
                    accept=".pdf,.ppt,.pptx,.doc,.docx,.png,.jpg,.jpeg,.zip"
                    onChange={(e) => handleFileUpload(e.target.files)}
                  />
                </label>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate('profile-library', { category: activeCategory })}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-mono text-mono-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                  add
                </span>
                <span>新增档案</span>
              </button>
            )}
          </div>
        </header>
      </main>

      {/* Fixed Full-Width Open Folder Backing Board Docked Directly to Bottom Edge */}
      <section
        aria-label="档案夹展开详情"
        className="fixed top-28 bottom-0 left-24 sm:left-28 right-6 sm:right-24 z-10 flex flex-row items-stretch gap-0"
      >
        {/* Bold Folder Backing Board */}
        <div
          className={`${cfg.boardClass} flex-1 min-w-0 h-full overflow-y-auto no-scrollbar rounded-t-md rounded-b-none p-gutter-lg shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch`}
        >
          {activeCategory === 'attachments' ? (
            <article className="lg:col-span-12 bg-light-surface dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface rounded-sm shadow-sm flex overflow-hidden">
              {/* Left Binder Punch-Hole Margin */}
              <div
                aria-hidden="true"
                className="w-10 sm:w-12 shrink-0 border-r border-light-outline-variant/60 dark:border-dark-outline-variant/60 py-gutter-lg flex flex-col items-center justify-between bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest"
              >
                <span className="w-3 h-3 rounded-full bg-light-secondary" />
                <span className="w-3 h-3 rounded-full bg-light-secondary" />
                <span className="w-3 h-3 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant" />
                <span className="w-3 h-3 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant" />
                <span className="w-3 h-3 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant" />
                <span className="w-3 h-3 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant" />
                <span className="w-3 h-3 rounded-full bg-light-secondary" />
                <span className="w-3 h-3 rounded-full bg-light-secondary" />
              </div>

              <div className="flex-1 p-gutter-lg sm:p-gutter-xl flex flex-col justify-between gap-gutter-lg overflow-y-auto">
                <div>
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div>
                      <h2 className="font-mono text-headline-md font-bold text-light-on-surface dark:text-dark-on-surface">
                        {cfg.enName}
                      </h2>
                    </div>
                    {selectedAttachmentDetail && (
                      <button
                        type="button"
                        onClick={() => setSelectedAttachmentDetail(null)}
                        className="px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer whitespace-nowrap shrink-0"
                      >
                        返回网格视图
                      </button>
                    )}
                  </div>

                  {/* Filter Bar */}
                  <div className="pb-3.5 mb-4 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-wrap items-center gap-2">
                    {ATTACHMENT_FILTERS.map((cat) => {
                      const active = cat === attachmentFilter;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setAttachmentFilter(cat);
                            setSelectedAttachmentDetail(null);
                          }}
                          className={`px-3 py-1 rounded-full font-mono text-label-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                              : 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>

                  {selectedAttachmentDetail ? (
                    <div className="flex flex-col gap-4">
                      <div className="flex items-center justify-between gap-4 p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              selectedAttachmentDetail.linked ? 'bg-tool-green' : 'bg-light-outline'
                            } shrink-0`}
                          />
                          <div>
                            <p className="font-mono text-mono-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                              {selectedAttachmentDetail.linked
                                ? '已关联至 Resume Agent 向量库'
                                : '未关联（仅本地文件存档）'}
                            </p>
                            <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {selectedAttachmentDetail.linked
                                ? '生成简历时可自动检索引用该文件内容'
                                : '生成简历时不会自动读取该文件'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            toggleAttachmentLink(selectedAttachmentDetail.id);
                            setSelectedAttachmentDetail({
                              ...selectedAttachmentDetail,
                              linked: !selectedAttachmentDetail.linked,
                            });
                          }}
                          className={`px-3.5 py-1.5 rounded-full font-mono text-label-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            selectedAttachmentDetail.linked
                              ? 'bg-badge-teal text-white hover:opacity-90'
                              : 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container'
                          }`}
                        >
                          {selectedAttachmentDetail.linked ? '取消关联' : '设为关联'}
                        </button>
                      </div>

                      <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden">
                        <FormatPreviewBox item={selectedAttachmentDetail} isLarge />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                        <div>
                          <span className="block font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-0.5">
                            文件格式与大小
                          </span>
                          <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface font-semibold tabular-nums">
                            {selectedAttachmentDetail.fileType} · {selectedAttachmentDetail.right}
                          </p>
                        </div>
                        <div>
                          <span className="block font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-0.5">
                            归属类目
                          </span>
                          <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface font-semibold">
                            {selectedAttachmentDetail.category}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                      {filteredAttachments.length ? (
                        filteredAttachments.map((item) =>
                          item.isFolder ? (
                            <div
                              key={item.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => setSelectedAttachmentDetail(item)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') setSelectedAttachmentDetail(item);
                              }}
                              className="flex flex-col text-left rounded-md transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer h-full"
                            >
                              <div className="flex items-end justify-between pl-0 pr-1">
                                <div className="w-20 h-3.5 rounded-t-md bg-[#E8BA38] border border-b-0 border-[#C5981D] flex items-center px-2">
                                  <span className="block w-8 h-1 rounded-full bg-light-primary/25" />
                                </div>
                                <span className="font-mono text-[9px] font-bold text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80 pb-0.5">
                                  FOLDER
                                </span>
                              </div>
                              <div className="flex-1 rounded-md rounded-tl-none bg-[#F4CE5C] border border-[#C5981D] shadow-sm p-2.5 flex flex-col justify-between gap-2 relative">
                                <div className="h-1.5 mx-0.5 -mt-1 rounded-t-[2px] bg-light-surface/90 border-x border-t border-light-outline-variant/60" />
                                <div className="flex items-center gap-1 flex-wrap">
                                  {(item.files || []).slice(0, 3).map((f, idx) => (
                                    <span
                                      key={idx}
                                      className="px-1.5 py-0.5 rounded-[2px] bg-light-surface/90 border border-light-outline-variant/80 font-mono text-[8px] font-bold text-light-primary"
                                    >
                                      {(f.split('.').pop() || 'FILE').toUpperCase()}
                                    </span>
                                  ))}
                                </div>
                                <div className="flex flex-col gap-1.5">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="material-symbols-outlined text-body-sm text-light-primary shrink-0">
                                      folder
                                    </span>
                                    <span className="font-mono text-[11px] font-bold text-light-primary truncate">
                                      {item.title}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-1 pt-1 border-t border-light-primary/15">
                                    <span className="font-mono text-[10px] font-medium text-light-primary/80 tabular-nums">
                                      {item.right}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleAttachmentLink(item.id);
                                      }}
                                      className={`shrink-0 px-1.5 py-0.5 rounded-full font-mono text-[9px] font-semibold cursor-pointer transition-colors ${
                                        item.linked
                                          ? 'bg-light-surface text-light-primary hover:bg-light-surface-container-low'
                                          : 'bg-light-primary/15 text-light-primary/80 hover:bg-light-primary/25'
                                      }`}
                                    >
                                      {item.linked ? '已关联' : '未关联'}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div
                              key={item.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => setSelectedAttachmentDetail(item)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') setSelectedAttachmentDetail(item);
                              }}
                              className="bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface text-left rounded-md border border-light-outline-variant dark:border-dark-outline-variant shadow-sm overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer"
                            >
                              <FormatPreviewBox item={item} />
                              <div className="p-2.5 flex flex-col gap-1.5">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="material-symbols-outlined text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                                    {item.icon || 'description'}
                                  </span>
                                  <span className="font-mono text-[11px] font-semibold truncate">
                                    {item.title}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-1 pt-1 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                                  <span className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
                                    {item.fileType} · {item.right}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleAttachmentLink(item.id);
                                    }}
                                    className={`shrink-0 px-1.5 py-0.5 rounded-full font-mono text-[9px] font-semibold cursor-pointer transition-colors ${
                                      item.linked
                                        ? 'bg-tool-green/25 text-light-on-surface dark:text-dark-on-surface hover:bg-tool-green/40'
                                        : 'bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                    }`}
                                  >
                                    {item.linked ? '已关联' : '未关联'}
                                  </button>
                                </div>
                              </div>
                            </div>
                          )
                        )
                      ) : (
                        <div className="col-span-full py-8 text-center font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          当前分类下暂无文件，可点击右上角「上传附件」或「新建文件夹」添加
                        </div>
                      )}
                    </div>

                    {attachmentFilter === '全部' &&
                      ((activeProfile.attachmentCards || []).length > 0 ||
                        activeProfile.linkCards.length > 0) && (
                        <div className="mt-6 pt-5 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-col gap-5">
                          {(activeProfile.attachmentCards || []).length > 0 && (
                            <div className="flex flex-col gap-2.5">
                              <h3 className="font-mono text-label-md font-bold text-light-on-surface dark:text-dark-on-surface">
                                自定义卡片（{(activeProfile.attachmentCards || []).length}）
                              </h3>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {(activeProfile.attachmentCards || []).map((card) => (
                                  <div
                                    key={card.id}
                                    className="p-3.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-2"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-title text-title-sm font-bold text-light-on-surface dark:text-dark-on-surface">
                                        {card.title}
                                      </span>
                                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                        {card.fields.length} 项
                                      </span>
                                    </div>
                                    {card.fields.length > 0 && (
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {card.fields.map((f) => (
                                          <div
                                            key={f.id}
                                            className="px-2.5 py-1.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-label-sm"
                                          >
                                            <span className="font-bold text-light-on-surface dark:text-dark-on-surface">
                                              {f.label}：
                                            </span>
                                            <span className="text-light-on-surface dark:text-dark-on-surface break-all">
                                              {f.value}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {activeProfile.linkCards.length > 0 && (
                            <div className="flex flex-col gap-2.5">
                              <h3 className="font-mono text-label-md font-bold text-light-on-surface dark:text-dark-on-surface">
                                卡片链接（{activeProfile.linkCards.length}）
                              </h3>
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                {activeProfile.linkCards.map((card) => (
                                  <div
                                    key={card.id}
                                    className="p-3.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-1.5"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="material-symbols-outlined text-body-md text-light-primary dark:text-dark-primary shrink-0">
                                          {card.icon}
                                        </span>
                                        <span className="font-title text-title-sm font-bold text-light-on-surface dark:text-dark-on-surface truncate">
                                          {card.title}
                                        </span>
                                      </div>
                                      <span className="px-2 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[10px] text-badge-teal shrink-0">
                                        {card.badge}
                                      </span>
                                    </div>
                                    <p className="font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface truncate">
                                      {card.url}
                                    </p>
                                    {card.desc && (
                                      <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                                        {card.desc}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                  </>
                  )}
                </div>

                {/* Bottom Sheet Action Row */}
                <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-4">
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    点击右侧彩色竖向页签可切换其他类目
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('profile-library', { category: 'attachments' })}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-tool-red text-white font-mono text-label-md hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      edit
                    </span>
                    <span>管理链接与附件</span>
                  </button>
                </div>
              </div>
            </article>
          ) : (
            <>
              {/* Left Spread: 2-Column Pinned Colored Sticky Notes */}
              <div
                aria-label="档案便签浏览"
                className="lg:col-span-5 h-full overflow-y-auto no-scrollbar pt-3 px-1 pb-2"
              >
                {entries.length ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-start content-start">
                    {entries.map((item, idx) => {
                      const colorClass = STICKY_COLORS[idx % STICKY_COLORS.length];
                      const cardNum = (idx < 9 ? '0' : '') + (idx + 1);
                      const titleParts = item.meta.split('·');
                      const fieldLabel = item.title || (titleParts.length > 1 ? titleParts[1].trim() : item.meta);
                      const isSelected = idx === selectedIdx;
                      const isCompactExperienceCard =
                        activeCategory === 'internships' ||
                        activeCategory === 'campus' ||
                        activeCategory === 'projects';

                      const hasDistinctText =
                        Boolean(item.text) && item.text.trim() !== (item.desc || '').trim();
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedIdx(idx)}
                          className={`relative sticky-note ${colorClass} text-light-primary text-left rounded-[2px] flex flex-col transition-transform duration-150 hover:-translate-y-1 cursor-pointer ${
                            isSelected ? 'ring-2 ring-cerulean' : ''
                          }`}
                        >
                          <span aria-hidden="true" className="sticky-pin absolute -top-1.5 left-1/2 -translate-x-1/2 z-10" />
                          <div className="sticky-divider w-full px-3.5 pt-3.5 pb-2 flex items-center justify-between shrink-0">
                            <span className="font-mono text-title-md font-bold tracking-wider">
                              CARD {cardNum} · {cfg.code}
                            </span>
                            <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                              attach_file
                            </span>
                          </div>
                          <dl className="px-3.5 py-3 w-full grid grid-cols-3 gap-y-2 gap-x-2 font-mono text-mono-sm text-light-primary content-start">
                          <dt className="opacity-80">名称:</dt>
                          <dd className="col-span-2 font-semibold whitespace-normal break-words">
                            {fieldLabel}
                          </dd>
                          {!isCompactExperienceCard && item.meta && (
                            <>
                              <dt className="opacity-80">编号:</dt>
                              <dd className="col-span-2 font-medium whitespace-normal break-words">
                                {item.meta}
                              </dd>
                            </>
                          )}
                          <dt className="opacity-80">时间:</dt>
                          <dd className="col-span-2 font-semibold tabular-nums whitespace-normal break-words">
                            {item.right}
                          </dd>
                          {(isCompactExperienceCard || item.role) && (
                            <>
                              <dt className="opacity-80">担任角色:</dt>
                              <dd className="col-span-2 font-semibold whitespace-normal break-words">
                                {item.role || '未填写'}
                              </dd>
                            </>
                          )}
                          {!isCompactExperienceCard && item.status && (
                            <>
                              <dt className="opacity-80">状态:</dt>
                              <dd className="col-span-2 font-semibold whitespace-normal break-words">
                                {item.status}
                              </dd>
                            </>
                          )}
                          {!isCompactExperienceCard && hasDistinctText && !item.hideCardSummary && (
                            <>
                              <dt className="opacity-80 self-start">概要:</dt>
                              <dd className="col-span-2 font-body text-label-sm leading-relaxed opacity-90 whitespace-normal break-words">
                                {item.text}
                              </dd>
                            </>
                          )}
                          {!isCompactExperienceCard && (item.desc || (!hasDistinctText && item.text)) && (
                            <>
                              <dt className="opacity-80 self-start">详情:</dt>
                              <dd className="col-span-2 font-body text-label-sm leading-relaxed opacity-90 whitespace-normal break-words">
                                {item.desc || item.text}
                              </dd>
                            </>
                          )}
                          {!isCompactExperienceCard && item.bullets && item.bullets.length > 0 && (
                            <>
                              <dt className="opacity-80 self-start">要点:</dt>
                              <dd className="col-span-2 font-body text-label-sm leading-relaxed opacity-90 flex flex-col gap-2">
                                {item.bullets.map((b, bIdx) => (
                                  <span key={bIdx} className="whitespace-normal break-words">
                                    {b}
                                  </span>
                                ))}
                              </dd>
                            </>
                          )}
                          {!isCompactExperienceCard && item.tags && item.tags.length > 0 && (
                            <>
                              <dt className="opacity-80 self-start">标签:</dt>
                              <dd className="col-span-2 flex flex-wrap gap-1.5">
                                {item.tags.map((tag, tIdx) => (
                                  <span
                                    key={tIdx}
                                    className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-accent font-label text-[11px] font-bold text-white"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </dd>
                            </>
                          )}
                          {!isCompactExperienceCard &&
                            (item.cardFields ?? item.fields) &&
                            (item.cardFields ?? item.fields)!.length > 0 && (
                              <>
                                <dt className="opacity-80 self-start">条目:</dt>
                                <dd className="col-span-2 font-body text-label-sm leading-relaxed flex flex-col gap-1">
                                  {(item.cardFields ?? item.fields)!.map((f) => (
                                    <span key={f.id} className="whitespace-normal break-words">
                                      {f.label}：{f.value}
                                    </span>
                                  ))}
                                </dd>
                              </>
                            )}
                        </dl>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="relative sticky-note sticky-yellow text-light-primary rounded-[2px] p-5">
                    <span aria-hidden="true" className="sticky-pin absolute -top-1.5 left-1/2 -translate-x-1/2 z-10" />
                    <p className="font-mono text-label-md font-bold mb-1">EMPTY DRAWER</p>
                    <p className="font-body text-body-sm opacity-85">
                      当前类目暂无档案记录，点击右侧「编辑该类目」添加经历条目。
                    </p>
                  </div>
                )}
              </div>

              {/* Right Spread: White Punched-Hole Paper Sheet */}
              <article className="lg:col-span-7 bg-light-surface dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface rounded-sm shadow-sm flex overflow-hidden">
                <div
                  aria-hidden="true"
                  className="w-10 sm:w-12 shrink-0 border-r border-light-outline-variant/60 dark:border-dark-outline-variant/60 py-gutter-lg flex flex-col items-center justify-between bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest"
                >
                  <span className="w-3 h-3 rounded-full bg-light-secondary" />
                  <span className="w-3 h-3 rounded-full bg-light-secondary" />
                  <span className="w-3 h-3 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant" />
                  <span className="w-3 h-3 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant" />
                  <span className="w-3 h-3 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant" />
                  <span className="w-3 h-3 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant" />
                  <span className="w-3 h-3 rounded-full bg-light-secondary" />
                  <span className="w-3 h-3 rounded-full bg-light-secondary" />
                </div>

                <div className="flex-1 p-gutter-lg sm:p-gutter-xl flex flex-col justify-between gap-gutter-lg overflow-y-auto">
                  <div>
                    <div className="flex items-start justify-between gap-4 mb-gutter-lg">
                      <div>
                        <h2 className="font-mono text-headline-md font-bold text-light-on-surface dark:text-dark-on-surface">
                          {activeEntry?.title || cfg.enName}
                        </h2>
                      </div>
                    </div>

                    {activeEntry ? (
                      <div className="flex flex-col gap-gutter-md">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8 pb-4 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                          {activeEntry.meta && (
                            <div>
                              <span className="block font-mono text-mono-sm font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                                分类编号 / 标签
                              </span>
                              <p className="font-mono text-body-md text-light-on-surface dark:text-dark-on-surface font-semibold">
                                {activeEntry.meta}
                              </p>
                            </div>
                          )}
                          <div>
                            <span className="block font-mono text-mono-sm font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                              {activeEntry.role ? '担任角色' : '归属类目'}
                            </span>
                            <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface font-semibold">
                              {activeEntry.role || cfg.zhName}
                            </p>
                          </div>
                          <div>
                            <span className="block font-mono text-mono-sm font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                              {activeEntry.role ? '起止时间' : '时间 / 状态'}
                            </span>
                            <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface font-semibold tabular-nums">
                              {activeEntry.right}
                            </p>
                          </div>
                          {activeEntry.status && (
                            <div>
                              <span className="block font-mono text-mono-sm font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                                项目状态
                              </span>
                              <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface font-semibold">
                                {activeEntry.status}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="pt-2 flex flex-col gap-3">
                          {activeCategory !== 'basic' &&
                            activeEntry.text &&
                            activeEntry.text.trim() !== (activeEntry.desc || '').trim() && (
                              <div>
                                <span className="block font-mono text-mono-sm font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                                  核心概要
                                </span>
                                <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface leading-relaxed">
                                  {activeEntry.text}
                                </p>
                              </div>
                            )}
                          {((activeCategory !== 'basic' && (activeEntry.desc || !activeEntry.text)) ||
                            (activeCategory === 'basic' && activeEntry.desc)) && (
                            <div>
                              <span className="block font-mono text-mono-sm font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                                {activeEntry.role ? '经历详情' : '详细内容'}
                              </span>
                              <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface leading-relaxed">
                                {activeEntry.desc || '暂无详细内容'}
                              </p>
                            </div>
                          )}
                          {activeEntry.bullets && activeEntry.bullets.length > 0 && (
                            <ul className="flex flex-col gap-3.5 pt-2 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed">
                              {activeEntry.bullets.map((b, i) => (
                                <li key={i} className="py-0.5">{b}</li>
                              ))}
                            </ul>
                          )}
                          {activeEntry.tags && activeEntry.tags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 pt-2">
                              {activeEntry.tags.map((tag, i) => (
                                <span
                                  key={i}
                                  className="inline-flex items-center px-3 py-1 rounded-full bg-accent font-label text-label-sm font-bold text-white"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                          {activeEntry.fields && activeEntry.fields.length > 0 && (
                            <div
                              className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 ${
                                activeCategory !== 'basic'
                                  ? 'pt-2 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50'
                                  : ''
                              }`}
                            >
                              {activeEntry.fields.map((f) => (
                                <div
                                  key={f.id}
                                  className="px-3 py-2 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container"
                                >
                                  <span className="block font-label text-label-sm font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                    {f.label}
                                  </span>
                                  <span className="block text-body-sm text-light-on-surface dark:text-dark-on-surface whitespace-normal break-words">
                                    {f.value}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-6 rounded border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-center font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        暂无该类目档案记录，点击下方「编辑该类目」补充内容。
                      </div>
                    )}
                  </div>

                  {/* Bottom Sheet Action Row */}
                  <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-4">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      点击右侧彩色竖向页签可切换其他类目
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate('profile-library', { category: activeCategory })}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-tool-red text-white font-mono text-label-md hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        edit
                      </span>
                      <span>编辑该类目</span>
                    </button>
                  </div>
                </div>
              </article>
            </>
          )}
        </div>

        {/* Vertical Bookmark Tabs Strip Flush with Right Edge of Folder Board */}
        <div className="shrink-0 flex flex-col z-20 pt-6 pb-6">
          <nav
            aria-label="快速切换档案类目"
            className="tabs-scroll flex-1 min-h-0 overflow-y-auto no-scrollbar flex flex-col items-start gap-2"
          >
            {CATEGORY_CONFIGS.map((tab) => {
              const isActive = tab.key === activeCategory;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleSelectCategory(tab.key)}
                  className={`vertical-tab shrink-0 rounded-l-none ${tab.boardClass} ${
                    tab.textLight ? 'text-white' : 'text-light-primary'
                  } font-mono text-label-sm font-semibold shadow-sm cursor-pointer ${
                    isActive
                      ? 'vertical-tab-active px-3.5 py-5 opacity-100'
                      : 'px-2.5 py-4 opacity-90 hover:opacity-100'
                  }`}
                >
                  {tab.enName}
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {/* Inline New Folder Modal */}
      {creatingFolder && (
        <div
          className="fixed inset-0 z-40 bg-black/35 flex items-center justify-center p-4"
          onClick={() => setCreatingFolder(false)}
        >
          <form
            onSubmit={handleConfirmNewFolder}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-6 shadow-lg flex flex-col gap-4"
          >
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              新建附件文件夹
            </h2>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="folder-name-input"
                className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                文件夹名称（可关联多个文件）
              </label>
              <input
                id="folder-name-input"
                type="text"
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreatingFolder(false)}
                className="px-4 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-label-md text-light-on-surface dark:text-dark-on-surface cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-5 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
              >
                创建
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bottom-Right Floating Utility Circles */}
      <FloatingUtilityCluster
        onYellow={() => navigate('profile-library', { category: activeCategory })}
        yellowTitle="新建资料"
        onGreen={() => {
          setSelectedIdx(0);
          setSelectedAttachmentDetail(null);
        }}
        greenTitle="重置当前预览"
        onRed={() => navigate('folder-stack')}
        redTitle="返回文件夹堆叠"
        onBlue={() => navigate('settings-ai')}
      />
    </div>
  );
};
