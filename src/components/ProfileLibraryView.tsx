import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_CONFIGS } from '../data/seedData';
import { useResumeAgent } from '../store/useResumeAgentStore';
import { AttachmentItem, BasicCard, BasicField, CategoryEntry, CategoryKey } from '../types/app';
import { IconNavRail, RightUtilityStrip } from './shared/AppChrome';
import { AvatarEditorCard } from './shared/AvatarEditorCard';

const FILE_TYPE_FILTER_OPTIONS = [
  { key: 'all', label: '全部' },
  { key: 'basic', label: '基本信息' },
  { key: 'education', label: '教育经历' },
  { key: 'internship', label: '实习经历' },
  { key: 'campus', label: '校园经历' },
  { key: 'project', label: '项目经历' },
  { key: 'award', label: '荣誉奖励' },
  { key: 'paper', label: '论文期刊' },
  { key: 'patent', label: '发明成果专利' },
  { key: 'skill', label: '语言/证书/技能' },
  { key: 'other', label: '其他' },
];

export const ProfileLibraryView: React.FC = () => {
  const {
    activeProfile,
    activeCategory,
    setActiveCategory,
    categoryCounts,
    updateBasicFields,
    updateBasicCards,
    updateAttachmentCards,
    undoLastProfileAction,
    addCategoryEntry,
    updateCategoryEntry,
    deleteCategoryEntry,
    addLinkCard,
    updateLinkCard,
    deleteLinkCard,
    addAttachment,
    updateAttachmentItem,
    toggleAttachmentLink,
    deleteAttachment,
    navigate,
  } = useResumeAgent();

  const [isEditing, setIsEditing] = useState(false);
  const [draftBasicFields, setDraftBasicFields] = useState<BasicField[]>(activeProfile.basicFields);
  const [draftBasicCards, setDraftBasicCards] = useState<BasicCard[]>(activeProfile.basicCards || []);
  const [basicCollapsed, setBasicCollapsed] = useState(false);
  const [collapsedCardIds, setCollapsedCardIds] = useState<Record<string, boolean>>({});
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const resumeUploadInputRef = useRef<HTMLInputElement>(null);

  const handleResumeFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    const supported = ['pdf', 'png', 'jpg', 'jpeg', 'md', 'markdown'];
    if (!ext || !supported.includes(ext)) {
      setUploadMessage('仅支持 PDF、PNG、JPG、Markdown 格式');
      setTimeout(() => setUploadMessage(null), 3000);
      if (resumeUploadInputRef.current) resumeUploadInputRef.current.value = '';
      return;
    }
    const isPdf = ext === 'pdf';
    const isMd = ext === 'md' || ext === 'markdown';
    const sizeStr = file.size
      ? file.size > 1048576
        ? `${(file.size / 1048576).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`
      : '刚刚导入';

    addAttachment({
      title: file.name,
      meta: `已有简历 · ${file.name}`,
      fileType: isPdf ? 'PDF' : isMd ? 'DOC' : 'IMG',
      icon: isPdf ? 'picture_as_pdf' : isMd ? 'description' : 'image',
      category: '其他补充',
      right: sizeStr,
      date: new Date().toISOString().slice(0, 10),
      linked: true,
      desc: `已导入已有简历文件 (${file.name})`,
      ftypeKey: 'other',
    });
    setUploadMessage(`已成功导入: ${file.name}`);
    setTimeout(() => setUploadMessage(null), 3500);
    if (resumeUploadInputRef.current) resumeUploadInputRef.current.value = '';
  };

  // Add field ("添加条目") inline form state inside 基础信息 or a custom card
  const [addingFieldTarget, setAddingFieldTarget] = useState<'basic' | string | null>(null);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldValue, setNewFieldValue] = useState('');

  // Add card ("添加卡片") inline form state for 基本信息
  const [showAddBasicCard, setShowAddBasicCard] = useState(false);
  const [newBasicCardTitle, setNewBasicCardTitle] = useState('');
  const [newBasicCardFieldLabel, setNewBasicCardFieldLabel] = useState('');
  const [newBasicCardFieldValue, setNewBasicCardFieldValue] = useState('');

  // Inline "添加条目" state for experience cards, link cards, file cards, and attachment custom cards
  const [addingCardItemTarget, setAddingCardItemTarget] = useState<{
    scope: 'entry' | 'linkCard' | 'attachmentFile' | 'attachmentCard';
    id: string;
  } | null>(null);
  const [cardItemLabel, setCardItemLabel] = useState('');
  const [cardItemValue, setCardItemValue] = useState('');

  // Add card ("添加卡片") inline form state for 附件管理
  const [showAddAttachmentCard, setShowAddAttachmentCard] = useState(false);
  const [newAttachmentCardTitle, setNewAttachmentCardTitle] = useState('');
  const [newAttachmentCardFieldLabel, setNewAttachmentCardFieldLabel] = useState('');
  const [newAttachmentCardFieldValue, setNewAttachmentCardFieldValue] = useState('');

  // Dynamic category entry add/edit modal state
  const [editingEntry, setEditingEntry] = useState<{
    cat: Exclude<CategoryKey, 'basic' | 'attachments'>;
    existingId?: string;
    meta: string;
    title: string;
    right: string;
    role: string;
    status: string;
    text: string;
    desc: string;
    bullets: string[];
    tags: string[];
    tagInput: string;
  } | null>(null);

  // Quick inline tag & bullet add state in edit mode
  const [inlineTagTargetId, setInlineTagTargetId] = useState<string | null>(null);
  const [inlineTagValue, setInlineTagValue] = useState('');
  const [inlineBulletTargetId, setInlineBulletTargetId] = useState<string | null>(null);
  const [inlineBulletValue, setInlineBulletValue] = useState('');

  // Attachment management state
  const [showAddLinkBar, setShowAddLinkBar] = useState(false);
  const [newLinkTitle, setNewLinkTitle] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkDesc, setNewLinkDesc] = useState('');
  const [fileFilter, setFileFilter] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<AttachmentItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftBasicFields(activeProfile.basicFields);
    setDraftBasicCards(activeProfile.basicCards || []);
    setIsEditing(false);
  }, [activeProfile.id, activeProfile.basicFields, activeProfile.basicCards]);

  useEffect(() => {
    setIsEditing(false);
    setAddingFieldTarget(null);
    setShowAddBasicCard(false);
    setAddingCardItemTarget(null);
    setShowAddAttachmentCard(false);
    setInlineTagTargetId(null);
    setInlineBulletTargetId(null);
  }, [activeCategory]);

  const currentConfig = useMemo(
    () => CATEGORY_CONFIGS.find((c) => c.key === activeCategory) || CATEGORY_CONFIGS[0],
    [activeCategory]
  );

  const handleFieldChange = (id: string, key: 'label' | 'value', val: string) => {
    setDraftBasicFields((prev) =>
      prev.map((f) => (f.id === id ? { ...f, [key]: val } : f))
    );
  };

  const handleRemoveBasicField = (id: string) => {
    setDraftBasicFields((prev) => prev.filter((f) => f.id !== id));
  };

  const handleOpenAddField = (target: 'basic' | string) => {
    setAddingFieldTarget(target);
    setNewFieldLabel('');
    setNewFieldValue('');
    if (target === 'basic') {
      setBasicCollapsed(false);
    } else {
      setCollapsedCardIds((prev) => ({ ...prev, [target]: false }));
    }
  };

  const handleConfirmAddField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingFieldTarget) return;
    const label = newFieldLabel.trim() || '自定义字段';
    const value = newFieldValue.trim();
    const newField: BasicField = {
      id: `custom-${Date.now()}`,
      label,
      value,
      type: 'text',
    };
    if (addingFieldTarget === 'basic') {
      const nextFields = [...draftBasicFields, newField];
      setDraftBasicFields(nextFields);
      updateBasicFields(nextFields);
    } else {
      const nextCards = draftBasicCards.map((card) =>
        card.id === addingFieldTarget ? { ...card, fields: [...card.fields, newField] } : card
      );
      setDraftBasicCards(nextCards);
      updateBasicCards(nextCards);
    }
    setAddingFieldTarget(null);
    setNewFieldLabel('');
    setNewFieldValue('');
    setSaveNotice('字段条目已添加至卡片');
    setTimeout(() => setSaveNotice(null), 2000);
  };

  const handleConfirmAddBasicCard = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newBasicCardTitle.trim() || '扩展信息卡片';
    const initialFields: BasicField[] =
      newBasicCardFieldLabel.trim() || newBasicCardFieldValue.trim()
        ? [
            {
              id: `card-field-${Date.now()}`,
              label: newBasicCardFieldLabel.trim() || '字段名称',
              value: newBasicCardFieldValue.trim(),
              type: 'text',
            },
          ]
        : [];
    const nextCards: BasicCard[] = [
      ...draftBasicCards,
      {
        id: `basic-card-${Date.now()}`,
        title,
        fields: initialFields,
      },
    ];
    setDraftBasicCards(nextCards);
    updateBasicCards(nextCards);
    setShowAddBasicCard(false);
    setNewBasicCardTitle('');
    setNewBasicCardFieldLabel('');
    setNewBasicCardFieldValue('');
    setSaveNotice('新信息卡片已添加');
    setTimeout(() => setSaveNotice(null), 2000);
  };

  const handleCustomCardFieldChange = (
    cardId: string,
    fieldId: string,
    key: 'label' | 'value',
    val: string
  ) => {
    setDraftBasicCards((prev) =>
      prev.map((card) =>
        card.id === cardId
          ? {
              ...card,
              fields: card.fields.map((f) => (f.id === fieldId ? { ...f, [key]: val } : f)),
            }
          : card
      )
    );
  };

  const handleRemoveCustomCardField = (cardId: string, fieldId: string) => {
    setDraftBasicCards((prev) =>
      prev.map((card) =>
        card.id === cardId
          ? { ...card, fields: card.fields.filter((f) => f.id !== fieldId) }
          : card
      )
    );
  };

  const handleRemoveCustomCard = (cardId: string) => {
    setDraftBasicCards((prev) => prev.filter((c) => c.id !== cardId));
  };

  const handleSaveBasic = () => {
    const fieldsChanged =
      JSON.stringify(draftBasicFields) !== JSON.stringify(activeProfile.basicFields);
    const cardsChanged =
      JSON.stringify(draftBasicCards) !== JSON.stringify(activeProfile.basicCards || []);
    if (fieldsChanged) updateBasicFields(draftBasicFields);
    if (cardsChanged) updateBasicCards(draftBasicCards);
    setIsEditing(false);
    setSaveNotice('已保存至信息库 · 刚刚同步');
    setTimeout(() => setSaveNotice(null), 2200);
  };

  const handleResetBasic = () => {
    setDraftBasicFields(activeProfile.basicFields);
    setDraftBasicCards(activeProfile.basicCards || []);
    setIsEditing(false);
    setSaveNotice('已退出编辑并恢复上次保存状态');
    setTimeout(() => setSaveNotice(null), 1800);
  };

  const handleUndoStep = () => {
    if (
      addingFieldTarget !== null ||
      showAddBasicCard ||
      editingEntry !== null ||
      showAddLinkBar ||
      addingCardItemTarget !== null ||
      showAddAttachmentCard
    ) {
      setAddingFieldTarget(null);
      setShowAddBasicCard(false);
      setEditingEntry(null);
      setShowAddLinkBar(false);
      setAddingCardItemTarget(null);
      setShowAddAttachmentCard(false);
      setSaveNotice('已取消当前填写操作');
      setTimeout(() => setSaveNotice(null), 1800);
      return;
    }

    const hasUnsavedDraftChanges =
      isEditing &&
      (JSON.stringify(draftBasicFields) !== JSON.stringify(activeProfile.basicFields) ||
        JSON.stringify(draftBasicCards) !== JSON.stringify(activeProfile.basicCards || []));

    if (hasUnsavedDraftChanges) {
      setDraftBasicFields(activeProfile.basicFields);
      setDraftBasicCards(activeProfile.basicCards || []);
      setSaveNotice('已撤销未保存的表单修改');
      setTimeout(() => setSaveNotice(null), 1800);
      return;
    }

    const undone = undoLastProfileAction();
    if (undone) {
      setSaveNotice('已回退上一步操作');
    } else {
      setSaveNotice('暂无可回退的上一步操作');
    }
    setTimeout(() => setSaveNotice(null), 1800);
  };

  const openNewEntryForm = (cat: Exclude<CategoryKey, 'basic' | 'attachments'>) => {
    setEditingEntry({
      cat,
      meta: `${currentConfig.zhName} · 新条目`,
      title: '',
      right: '2026',
      role: '',
      status: '',
      text: '',
      desc: '',
      bullets: [''],
      tags: [],
      tagInput: '',
    });
  };

  const openEditEntryForm = (
    cat: Exclude<CategoryKey, 'basic' | 'attachments'>,
    entry: CategoryEntry
  ) => {
    setEditingEntry({
      cat,
      existingId: entry.id,
      meta: entry.meta,
      title: entry.title || '',
      right: entry.right,
      role: entry.role || '',
      status: entry.status || '',
      text: entry.text,
      desc: entry.desc || '',
      bullets: entry.bullets ? [...entry.bullets] : [],
      tags: entry.tags ? [...entry.tags] : [],
      tagInput: '',
    });
  };

  const handleAddFormTag = () => {
    if (!editingEntry) return;
    const incoming = editingEntry.tagInput
      .split(/[,，、/]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (!incoming.length) return;
    const merged = Array.from(new Set([...editingEntry.tags, ...incoming]));
    setEditingEntry({ ...editingEntry, tags: merged, tagInput: '' });
  };

  const handleSaveCategoryEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    const titleOrMeta = editingEntry.title.trim() || editingEntry.meta.trim() || '未命名经历';
    const pendingTags = editingEntry.tagInput
      .split(/[,，、/]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const cleanedTags = Array.from(new Set([...editingEntry.tags, ...pendingTags]));
    const cleanedBullets = editingEntry.bullets.map((b) => b.trim()).filter(Boolean);

    const payload = {
      meta: editingEntry.meta.trim() || `${currentConfig.zhName} · ${titleOrMeta}`,
      title: editingEntry.title.trim() || undefined,
      right: editingEntry.right.trim() || '2026',
      role: editingEntry.role.trim() || undefined,
      status: editingEntry.status.trim() || undefined,
      text: editingEntry.text.trim() || editingEntry.desc.trim() || titleOrMeta,
      desc: editingEntry.desc.trim() || undefined,
      bullets: cleanedBullets.length > 0 ? cleanedBullets : undefined,
      tags: cleanedTags.length > 0 ? cleanedTags : undefined,
    };

    if (editingEntry.existingId) {
      const existing = activeProfile.entriesByCategory[editingEntry.cat].find(
        (e) => e.id === editingEntry.existingId
      );
      updateCategoryEntry(editingEntry.cat, {
        ...existing,
        ...payload,
        id: editingEntry.existingId,
      });
    } else {
      addCategoryEntry(editingEntry.cat, payload);
    }
    setEditingEntry(null);
    setSaveNotice('卡片已更新并同步至本地信息库');
    setTimeout(() => setSaveNotice(null), 2000);
  };

  const openCardItemAdder = (
    scope: 'entry' | 'linkCard' | 'attachmentFile' | 'attachmentCard',
    id: string
  ) => {
    setAddingCardItemTarget({ scope, id });
    setCardItemLabel('');
    setCardItemValue('');
  };

  const handleConfirmAddCardItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingCardItemTarget) return;
    const newField: BasicField = {
      id: `item-field-${Date.now()}`,
      label: cardItemLabel.trim() || '补充信息',
      value: cardItemValue.trim(),
      type: 'text',
    };

    if (
      addingCardItemTarget.scope === 'entry' &&
      activeCategory !== 'basic' &&
      activeCategory !== 'attachments'
    ) {
      const target = activeProfile.entriesByCategory[activeCategory].find(
        (item) => item.id === addingCardItemTarget.id
      );
      if (target) {
        updateCategoryEntry(activeCategory, {
          ...target,
          fields: [...(target.fields || []), newField],
        });
      }
    } else if (addingCardItemTarget.scope === 'linkCard') {
      const target = activeProfile.linkCards.find((c) => c.id === addingCardItemTarget.id);
      if (target) {
        updateLinkCard({
          ...target,
          fields: [...(target.fields || []), newField],
        });
      }
    } else if (addingCardItemTarget.scope === 'attachmentFile') {
      const target = activeProfile.attachments.find((f) => f.id === addingCardItemTarget.id);
      if (target) {
        updateAttachmentItem({
          ...target,
          fields: [...(target.fields || []), newField],
        });
      }
    } else if (addingCardItemTarget.scope === 'attachmentCard') {
      const current = activeProfile.attachmentCards || [];
      updateAttachmentCards(
        current.map((c) =>
          c.id === addingCardItemTarget.id ? { ...c, fields: [...c.fields, newField] } : c
        )
      );
    }

    setAddingCardItemTarget(null);
    setCardItemLabel('');
    setCardItemValue('');
    setSaveNotice('字段条目已添加至卡片');
    setTimeout(() => setSaveNotice(null), 2000);
  };

  const handleConfirmAddAttachmentCard = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newAttachmentCardTitle.trim() || '附件说明卡片';
    const initialFields: BasicField[] =
      newAttachmentCardFieldLabel.trim() || newAttachmentCardFieldValue.trim()
        ? [
            {
              id: `att-card-field-${Date.now()}`,
              label: newAttachmentCardFieldLabel.trim() || '说明条目',
              value: newAttachmentCardFieldValue.trim(),
              type: 'text',
            },
          ]
        : [];
    updateAttachmentCards([
      ...(activeProfile.attachmentCards || []),
      {
        id: `att-card-${Date.now()}`,
        title,
        fields: initialFields,
      },
    ]);
    setShowAddAttachmentCard(false);
    setNewAttachmentCardTitle('');
    setNewAttachmentCardFieldLabel('');
    setNewAttachmentCardFieldValue('');
    setSaveNotice('新附件卡片已添加');
    setTimeout(() => setSaveNotice(null), 2000);
  };

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLinkTitle.trim() || !newLinkUrl.trim()) return;
    addLinkCard({
      title: newLinkTitle.trim(),
      badge: '自定义外链',
      url: newLinkUrl.trim().startsWith('http') ? newLinkUrl.trim() : `https://${newLinkUrl.trim()}`,
      desc: newLinkDesc.trim() || '用于简历投递或作品集展示的外部链接。',
      icon: 'link',
    });
    setNewLinkTitle('');
    setNewLinkUrl('');
    setNewLinkDesc('');
    setShowAddLinkBar(false);
  };

  const handleCopyUrl = (id: string, url: string) => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleFilesSelected = (files: FileList | null) => {
    if (!files || !files.length) return;
    const mappedCat =
      FILE_TYPE_FILTER_OPTIONS.find((f) => f.key === fileFilter)?.label || '其他补充';
    Array.from(files).forEach((file) => {
      const name = file.name || '未命名文件';
      const ext = name.split('.').pop()?.toUpperCase() || 'DOC';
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
        category: mappedCat === '全部' ? '其他补充' : mappedCat,
        right: sizeStr,
        date: new Date().toISOString().slice(0, 10),
        linked: true,
        ftypeKey: fileFilter === 'all' ? 'other' : fileFilter,
      });
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDownloadAttachmentSummary = (item: AttachmentItem) => {
    const content = `文件名: ${item.title}\n类型: ${item.fileType}\n大小: ${item.right}\n归属类目: ${item.category}\n向量库关联: ${item.linked ? '已关联' : '未关联'}\n说明: ${item.desc || '本地归档附件'}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.title}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const filteredAttachments = useMemo(
    () =>
      activeProfile.attachments.filter(
        (item) => fileFilter === 'all' || item.ftypeKey === fileFilter
      ),
    [activeProfile.attachments, fileFilter]
  );

  const badgeToneForType = (t: AttachmentItem['fileType']) => {
    if (t === 'PDF') return 'bg-light-error-container text-light-on-error-container';
    if (t === 'IMG') return 'bg-light-secondary-container text-light-on-secondary-container';
    if (t === 'FOLDER') return 'bg-tool-yellow/35 text-light-primary';
    return 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface';
  };

  return (
    <div className="h-screen min-h-[640px] w-full overflow-y-hidden overflow-x-auto flex bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Column 1: Slim Left Icon Rail */}
      <IconNavRail activeSection="profile-library" />

      {/* Column 2: Category Sidebar */}
      <aside
        aria-label="信息库资料类目"
        className="w-60 shrink-0 border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex flex-col justify-between p-gutter-md"
      >
        <div className="flex flex-col gap-gutter-sm min-h-0 overflow-y-auto no-scrollbar">
          <div className="px-3 py-1.5 flex items-center justify-between">
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              资料类目
            </span>
          </div>

          <nav className="flex flex-col gap-1" aria-label="资料类目列表">
            {CATEGORY_CONFIGS.map((cfg) => {
              const isActive = cfg.key === activeCategory;
              return (
                <button
                  key={cfg.key}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cfg.key);
                    setEditingEntry(null);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-full font-label text-label-md transition-colors duration-150 text-left cursor-pointer ${
                    isActive
                      ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-semibold'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <span
                      className={`material-symbols-outlined text-body-lg ${
                        isActive ? 'text-light-primary dark:text-dark-primary' : ''
                      }`}
                      aria-hidden="true"
                    >
                      {cfg.icon}
                    </span>
                    <span className="truncate">{cfg.zhName}</span>
                  </span>
                  <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {categoryCounts[cfg.key]}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom: Upload Existing Resume + Footer */}
        <div className="flex flex-col gap-gutter-sm shrink-0">
          <div className="flex flex-col gap-1">
            <input
              ref={resumeUploadInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.md,.markdown"
              className="hidden"
              onChange={handleResumeFileUpload}
            />
            <button
              type="button"
              onClick={() => resumeUploadInputRef.current?.click()}
              title="支持导入 PDF、PNG、JPG、Markdown 格式简历"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-badge-teal text-white hover:opacity-95 font-label text-label-md font-semibold transition-opacity duration-150 cursor-pointer shadow-sm"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                upload_file
              </span>
              <span>上传已有简历</span>
            </button>
            {uploadMessage && (
              <span className="font-mono text-[11px] text-badge-teal text-center truncate px-1">
                {uploadMessage}
              </span>
            )}
          </div>

          <div className="pt-gutter-md border-t border-dashed border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate('folder-stack')}
              className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-full text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                folder_copy
              </span>
              <span>文件夹堆叠</span>
            </button>
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              v2.4
            </span>
          </div>
        </div>
      </aside>

      {/* Column 3: Main Information Form & Display Workspace */}
      <main className="flex-1 min-w-0 h-screen overflow-y-auto no-scrollbar bg-light-surface dark:bg-dark-surface flex flex-col justify-between">
        <div className="w-full max-w-5xl mx-auto px-6 sm:px-gutter-xl pt-10 sm:pt-14 pb-gutter-lg flex flex-col gap-gutter-lg">
          {/* Mobile Category Selector */}
          <div className="flex md:hidden items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {CATEGORY_CONFIGS.map((cfg) => (
              <button
                key={cfg.key}
                type="button"
                onClick={() => setActiveCategory(cfg.key)}
                className={`px-3 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer ${
                  cfg.key === activeCategory
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {cfg.zhName}
              </button>
            ))}
          </div>

          {/* Top Header */}
          <header className="flex flex-wrap items-end justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-2.5">
                <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                  {currentConfig.zhName}
                </h1>
                <button
                  type="button"
                  onClick={() => navigate('folder-detail', { category: activeCategory })}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="material-symbols-outlined text-[13px]">sticky_note_2</span>
                  <span>便签视图</span>
                </button>
              </div>
              <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {currentConfig.subtitle}
              </p>
            </div>

            {activeCategory === 'attachments' ? (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAddAttachmentCard((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-badge-teal font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    add
                  </span>
                  <span>添加卡片</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddLinkBar((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="material-symbols-outlined text-body-md text-badge-teal" aria-hidden="true">
                    add_link
                  </span>
                  <span>添加链接</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    upload_file
                  </span>
                  <span>上传文件</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border font-label text-label-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isEditing
                      ? 'border-cerulean bg-cerulean/10 text-cerulean'
                      : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
                  }`}
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    {isEditing ? 'check' : 'edit'}
                  </span>
                  <span>{isEditing ? '完成编辑' : '编辑信息'}</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    activeCategory === 'basic'
                      ? setShowAddBasicCard((v) => !v)
                      : openNewEntryForm(activeCategory)
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-badge-teal font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    add
                  </span>
                  <span>添加卡片</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isEditing) {
                      setIsEditing(true);
                      return;
                    }
                    if (activeCategory === 'basic') {
                      handleResetBasic();
                    } else {
                      setIsEditing(false);
                      setSaveNotice('已保存并退出编辑模式');
                      setTimeout(() => setSaveNotice(null), 1800);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border font-label text-label-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isEditing
                      ? 'border-cerulean bg-cerulean/10 text-cerulean'
                      : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
                  }`}
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    {isEditing ? 'check' : 'edit'}
                  </span>
                  <span>{isEditing ? (activeCategory === 'basic' ? '退出编辑' : '完成编辑') : '编辑信息'}</span>
                </button>
              </div>
            )}
          </header>

          {/* View 1: Basic Info Section (Display-Only by Default + Card Field Adder) */}
          {activeCategory === 'basic' && (
            <section className="flex flex-col gap-gutter-md">
              {showAddBasicCard && (
                <form
                  onSubmit={handleConfirmAddBasicCard}
                  className="p-4 rounded-md border border-cerulean bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      新增基本信息卡片
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowAddBasicCard(false)}
                      className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface cursor-pointer"
                    >
                      取消
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      required
                      value={newBasicCardTitle}
                      onChange={(e) => setNewBasicCardTitle(e.target.value)}
                      placeholder="卡片标题（如：求职意向 / 社交账号）"
                      className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                    <input
                      type="text"
                      value={newBasicCardFieldLabel}
                      onChange={(e) => setNewBasicCardFieldLabel(e.target.value)}
                      placeholder="首个字段名称（可选，如：目标岗位）"
                      className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                    <input
                      type="text"
                      value={newBasicCardFieldValue}
                      onChange={(e) => setNewBasicCardFieldValue(e.target.value)}
                      placeholder="字段内容（可选）"
                      className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddBasicCard(false)}
                      className="px-4 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-label-md cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 cursor-pointer"
                    >
                      创建卡片
                    </button>
                  </div>
                </form>
              )}

              {/* Avatar Editor Card */}
              <AvatarEditorCard
                onNotice={(msg) => {
                  setSaveNotice(msg);
                  setTimeout(() => setSaveNotice(null), 2000);
                }}
              />

              {/* Primary Card: 基础信息 */}
              <article className="p-4 sm:p-5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                  <div className="flex items-center gap-2">
                    <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      基础信息
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-label-sm">
                      {draftBasicFields.length} 项
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleOpenAddField('basic')}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-badge-teal font-label text-label-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                        add
                      </span>
                      <span>添加条目</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBasicCollapsed((v) => !v)}
                      className="inline-flex items-center gap-1 text-label-md text-badge-teal hover:underline cursor-pointer whitespace-nowrap"
                    >
                      <span>{basicCollapsed ? '展开' : '折叠'}</span>
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        {basicCollapsed ? 'expand_more' : 'expand_less'}
                      </span>
                    </button>
                  </div>
                </div>

                {addingFieldTarget === 'basic' && (
                  <form
                    onSubmit={handleConfirmAddField}
                    className="p-3.5 rounded-md border border-cerulean bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-wrap items-center gap-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={newFieldLabel}
                      onChange={(e) => setNewFieldLabel(e.target.value)}
                      placeholder="字段名称（如：个人主页 / GitHub）"
                      className="flex-1 min-w-[160px] px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                    <input
                      type="text"
                      required
                      value={newFieldValue}
                      onChange={(e) => setNewFieldValue(e.target.value)}
                      placeholder="字段内容..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setAddingFieldTarget(null)}
                        className="px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-label-sm cursor-pointer"
                      >
                        取消
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90 cursor-pointer"
                      >
                        确认添加
                      </button>
                    </div>
                  </form>
                )}

                {!basicCollapsed && (
                  isEditing ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {draftBasicFields.map((field) => (
                        <div key={field.id} className="flex flex-col gap-1.5">
                          <div className="flex items-center justify-between">
                            <input
                              type="text"
                              value={field.label}
                              onChange={(e) => handleFieldChange(field.id, 'label', e.target.value)}
                              aria-label={`${field.label}字段名称`}
                              className="font-label text-label-md font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant bg-transparent border-0 p-0 focus:ring-0 focus:outline-none w-3/4"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveBasicField(field.id)}
                              aria-label={`移除${field.label}字段`}
                              className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error transition-colors cursor-pointer"
                            >
                              <span
                                className="material-symbols-outlined text-title-md"
                                style={{ fontVariationSettings: "'FILL' 1" }}
                              >
                                do_not_disturb_on
                              </span>
                            </button>
                          </div>
                          <input
                            type={field.type || 'text'}
                            value={field.value}
                            onChange={(e) => handleFieldChange(field.id, 'value', e.target.value)}
                            placeholder={`请输入${field.label}...`}
                            className={`w-full px-3.5 py-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low ${
                              field.mono ? 'font-mono' : 'font-body'
                            } text-body-md text-light-on-surface dark:text-dark-on-surface focus:bg-light-surface dark:focus:bg-dark-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none transition-colors`}
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {draftBasicFields.map((field) => (
                        <div
                          key={field.id}
                          className="px-4 py-3 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface flex flex-col gap-2"
                        >
                          <span className="block font-label text-label-sm font-bold text-light-on-surface dark:text-dark-on-surface leading-snug">
                            {field.label}
                          </span>
                          <span
                            className={`block ${
                              field.mono ? 'font-mono' : 'font-body'
                            } text-body-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed whitespace-normal break-words`}
                          >
                            {field.value || (
                              <span className="text-light-on-surface-variant/60 dark:text-dark-on-surface-variant/60">
                                未填写
                              </span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                )}
              </article>

              {/* Additional Custom Cards under 基本信息 */}
              {draftBasicCards.map((card) => {
                const isCardCollapsed = !!collapsedCardIds[card.id];
                return (
                  <article
                    key={card.id}
                    className="p-4 sm:p-5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                      <div className="flex items-center gap-2">
                        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                          {card.title}
                        </h2>
                        <span className="px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-label-sm">
                          {card.fields.length} 项
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleOpenAddField(card.id)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-badge-teal font-label text-label-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                            add
                          </span>
                          <span>添加条目</span>
                        </button>
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomCard(card.id)}
                            title="删除卡片"
                            className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-body-md">delete_outline</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedCardIds((prev) => ({
                              ...prev,
                              [card.id]: !prev[card.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 text-label-md text-badge-teal hover:underline cursor-pointer whitespace-nowrap"
                        >
                          <span>{isCardCollapsed ? '展开' : '折叠'}</span>
                          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                            {isCardCollapsed ? 'expand_more' : 'expand_less'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {addingFieldTarget === card.id && (
                      <form
                        onSubmit={handleConfirmAddField}
                        className="p-3.5 rounded-md border border-cerulean bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-wrap items-center gap-2.5"
                      >
                        <input
                          type="text"
                          required
                          value={newFieldLabel}
                          onChange={(e) => setNewFieldLabel(e.target.value)}
                          placeholder="字段名称..."
                          className="flex-1 min-w-[160px] px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                        />
                        <input
                          type="text"
                          required
                          value={newFieldValue}
                          onChange={(e) => setNewFieldValue(e.target.value)}
                          placeholder="字段内容..."
                          className="flex-1 min-w-[200px] px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAddingFieldTarget(null)}
                            className="px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-label-sm cursor-pointer"
                          >
                            取消
                          </button>
                          <button
                            type="submit"
                            className="px-4 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90 cursor-pointer"
                          >
                            确认添加
                          </button>
                        </div>
                      </form>
                    )}

                    {!isCardCollapsed && (
                      card.fields.length > 0 ? (
                        isEditing ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            {card.fields.map((field) => (
                              <div key={field.id} className="flex flex-col gap-1.5">
                                <div className="flex items-center justify-between">
                                  <input
                                    type="text"
                                    value={field.label}
                                    onChange={(e) =>
                                      handleCustomCardFieldChange(
                                        card.id,
                                        field.id,
                                        'label',
                                        e.target.value
                                      )
                                    }
                                    className="font-label text-label-md font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant bg-transparent border-0 p-0 focus:ring-0 focus:outline-none w-3/4"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveCustomCardField(card.id, field.id)}
                                    className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error cursor-pointer"
                                  >
                                    <span
                                      className="material-symbols-outlined text-title-md"
                                      style={{ fontVariationSettings: "'FILL' 1" }}
                                    >
                                      do_not_disturb_on
                                    </span>
                                  </button>
                                </div>
                                <input
                                  type="text"
                                  value={field.value}
                                  onChange={(e) =>
                                    handleCustomCardFieldChange(
                                      card.id,
                                      field.id,
                                      'value',
                                      e.target.value
                                    )
                                  }
                                  className="w-full px-3.5 py-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-md text-light-on-surface dark:text-dark-on-surface focus:bg-light-surface dark:focus:bg-dark-surface focus:border-light-primary focus:outline-none transition-colors"
                                />
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            {card.fields.map((field) => (
                              <div
                                key={field.id}
                                className="px-4 py-3 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface flex flex-col gap-2"
                              >
                                <span className="block font-label text-label-sm font-bold text-light-on-surface dark:text-dark-on-surface leading-snug">
                                  {field.label}
                                </span>
                                <span className="block text-body-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed whitespace-normal break-words">
                                  {field.value || (
                                    <span className="text-light-on-surface-variant/60">未填写</span>
                                  )}
                                </span>
                              </div>
                            ))}
                          </div>
                        )
                      ) : (
                        <div className="p-4 rounded border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-center font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          暂无字段，点击右上角「+ 添加条目」向该卡片增加字段信息
                        </div>
                      )
                    )}
                  </article>
                );
              })}
            </section>
          )}

          {/* View 2: Structured Category Cards (Education, Internships, Campus, Projects, etc.) */}
          {activeCategory !== 'basic' && activeCategory !== 'attachments' && (
            <section className="flex flex-col gap-gutter-md">
              {editingEntry && (
                <form
                  onSubmit={handleSaveCategoryEntry}
                  className="p-5 rounded-md border border-cerulean bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {editingEntry.existingId ? '编辑经历卡片' : `新增「${currentConfig.zhName}」卡片`}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingEntry(null)}
                      className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface cursor-pointer"
                    >
                      取消
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        标题 / 名称
                      </label>
                      <input
                        type="text"
                        required
                        value={editingEntry.title}
                        onChange={(e) =>
                          setEditingEntry({ ...editingEntry, title: e.target.value })
                        }
                        placeholder="例如：星辰科技 · AI 产品实习生"
                        className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        起止时间 / 指标标签
                      </label>
                      <input
                        type="text"
                        value={editingEntry.right}
                        onChange={(e) =>
                          setEditingEntry({ ...editingEntry, right: e.target.value })
                        }
                        placeholder="例如：2025.06 - 2025.09"
                        className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-mono text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        担任角色 / 副标题（可选）
                      </label>
                      <input
                        type="text"
                        value={editingEntry.role}
                        onChange={(e) =>
                          setEditingEntry({ ...editingEntry, role: e.target.value })
                        }
                        placeholder="例如：项目负责人"
                        className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        分类编号 / 标签（可选）
                      </label>
                      <input
                        type="text"
                        value={editingEntry.meta}
                        onChange={(e) =>
                          setEditingEntry({ ...editingEntry, meta: e.target.value })
                        }
                        className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-mono text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        当前状态（可选）
                      </label>
                      <input
                        type="text"
                        value={editingEntry.status}
                        onChange={(e) =>
                          setEditingEntry({ ...editingEntry, status: e.target.value })
                        }
                        placeholder="例如：进行中 / 已结束 / 已授权"
                        className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                      />
                    </div>
                    <div className="flex flex-col gap-1 sm:col-span-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          关键词标签（支持逐个添加或逗号/顿号分隔批量添加）
                        </label>
                        {editingEntry.tags.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setEditingEntry({ ...editingEntry, tags: [] })}
                            className="inline-flex items-center gap-0.5 font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                              delete_sweep
                            </span>
                            <span>清空关键词</span>
                          </button>
                        )}
                      </div>
                      <div className="p-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex flex-col gap-2">
                        {editingEntry.tags.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2">
                            {editingEntry.tags.map((tag, idx) => (
                              <span
                                key={`${tag}-${idx}`}
                                className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-full bg-accent font-label text-label-sm font-bold text-white"
                              >
                                <span>{tag}</span>
                                <button
                                  type="button"
                                  aria-label={`删除关键词 ${tag}`}
                                  title={`删除关键词「${tag}」`}
                                  onClick={() =>
                                    setEditingEntry({
                                      ...editingEntry,
                                      tags: editingEntry.tags.filter((_, i) => i !== idx),
                                    })
                                  }
                                  className="w-3.5 h-3.5 rounded-full bg-white/20 hover:bg-light-error text-white transition-colors cursor-pointer flex items-center justify-center shrink-0"
                                >
                                  <span
                                    className="material-symbols-outlined text-[10px]! w-[10px]! h-[10px]! leading-none! flex items-center justify-center"
                                    aria-hidden="true"
                                  >
                                    close
                                  </span>
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editingEntry.tagInput}
                            onChange={(e) =>
                              setEditingEntry({ ...editingEntry, tagInput: e.target.value })
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddFormTag();
                              }
                            }}
                            placeholder="输入关键词标签，如：需求分析、增长裂变、React（按回车或点击添加）"
                            className="flex-1 px-2.5 py-1.5 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                          />
                          <button
                            type="button"
                            onClick={handleAddFormTag}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-badge-teal font-label text-label-sm hover:bg-light-surface-container cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <span className="material-symbols-outlined text-[14px]">add</span>
                            <span>添加标签</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      核心内容 / 概要
                    </label>
                    <input
                      type="text"
                      value={editingEntry.text}
                      onChange={(e) =>
                        setEditingEntry({ ...editingEntry, text: e.target.value })
                      }
                      placeholder="一句话概括核心背景、技能清单或主要成果..."
                      className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        详细成果与职责描述 · 要点详情（支持总体概述与逐条量化要点）
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingEntry({
                            ...editingEntry,
                            bullets: [...editingEntry.bullets, ''],
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-badge-teal font-label text-label-sm hover:bg-light-surface-container cursor-pointer whitespace-nowrap"
                      >
                        <span className="material-symbols-outlined text-[14px]">add</span>
                        <span>添加要点</span>
                      </button>
                    </div>
                    <div className="p-3 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex flex-col gap-2.5">
                      <textarea
                        rows={3}
                        required={!editingEntry.text.trim() && editingEntry.bullets.every((b) => !b.trim())}
                        value={editingEntry.desc}
                        onChange={(e) =>
                          setEditingEntry({
                            ...editingEntry,
                            desc: e.target.value,
                          })
                        }
                        placeholder="描述你的核心行动、协调资源与量化业务成果..."
                        className="px-3 py-2 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                      />
                      {editingEntry.bullets.length > 0 && (
                        <div className="flex flex-col gap-3.5 pt-3 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                          {editingEntry.bullets.map((bullet, bIdx) => (
                            <div key={bIdx} className="flex items-start gap-2">
                              <span className="font-mono text-label-sm text-light-on-surface-variant pt-2.5 w-6 shrink-0">
                                {bIdx + 1}.
                              </span>
                              <textarea
                                rows={2}
                                value={bullet}
                                onChange={(e) => {
                                  const nextBullets = [...editingEntry.bullets];
                                  nextBullets[bIdx] = e.target.value;
                                  setEditingEntry({ ...editingEntry, bullets: nextBullets });
                                }}
                                placeholder={`请输入第 ${bIdx + 1} 条要点详情...`}
                                className="flex-1 px-3 py-1.5 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                              />
                              <button
                                type="button"
                                title="移除该条要点"
                                aria-label={`移除第 ${bIdx + 1} 条要点`}
                                onClick={() =>
                                  setEditingEntry({
                                    ...editingEntry,
                                    bullets: editingEntry.bullets.filter((_, idx) => idx !== bIdx),
                                  })
                                }
                                className="mt-1.5 w-7 h-7 rounded-full flex items-center justify-center text-light-on-surface-variant hover:text-light-error hover:bg-light-surface-container cursor-pointer shrink-0"
                              >
                                <span className="material-symbols-outlined text-body-md">
                                  do_not_disturb_on
                                </span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingEntry(null)}
                      className="px-4 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-label-md cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 cursor-pointer"
                    >
                      保存卡片
                    </button>
                  </div>
                </form>
              )}

              {activeProfile.entriesByCategory[activeCategory].length > 0 ? (
                <div className="grid grid-cols-1 gap-gutter-md">
                  {activeProfile.entriesByCategory[activeCategory].map((item) => {
                    const isAddingToThisCard =
                      addingCardItemTarget?.scope === 'entry' &&
                      addingCardItemTarget.id === item.id;
                    const hasDistinctText =
                      Boolean(item.text) && item.text.trim() !== (item.desc || '').trim();
                    return (
                      <article
                        key={item.id}
                        className="p-4 sm:p-5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                          <div className="flex flex-col gap-1 min-w-0">
                            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface break-words">
                              {item.title || item.meta}
                            </h3>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openCardItemAdder('entry', item.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-badge-teal font-label text-label-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                add
                              </span>
                              <span>添加条目</span>
                            </button>
                            {isEditing && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditEntryForm(activeCategory, item)}
                                  title="编辑"
                                  className="w-7 h-7 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                                >
                                  <span className="material-symbols-outlined text-body-md">edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteCategoryEntry(activeCategory, item.id)}
                                  title="删除"
                                  className="w-7 h-7 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error cursor-pointer"
                                >
                                  <span className="material-symbols-outlined text-body-md">delete_outline</span>
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Structured Metadata Field Boxes (Always Completely Expanded) */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          {item.meta && (
                            <div className="px-4 py-3 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface flex flex-col gap-2">
                              <span className="block font-label text-label-sm font-bold text-light-on-surface dark:text-dark-on-surface leading-snug">
                                分类编号 / 标签
                              </span>
                              <span className="block font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed whitespace-normal break-words">
                                {item.meta}
                              </span>
                            </div>
                          )}
                          {item.right && (
                            <div className="px-4 py-3 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface flex flex-col gap-2">
                              <span className="block font-label text-label-sm font-bold text-light-on-surface dark:text-dark-on-surface leading-snug">
                                起止时间 / 指标标签
                              </span>
                              <span
                                className={`block font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface tabular-nums leading-relaxed whitespace-normal break-words ${
                                  activeCategory === 'publications' ? 'font-bold' : ''
                                }`}
                              >
                                {item.right}
                              </span>
                            </div>
                          )}
                          {item.role && (
                            <div className="px-4 py-3 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface flex flex-col gap-2">
                              <span className="block font-label text-label-sm font-bold text-light-on-surface dark:text-dark-on-surface leading-snug">
                                担任角色 / 副标题
                              </span>
                              <span className="block text-body-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed whitespace-normal break-words">
                                {item.role}
                              </span>
                            </div>
                          )}
                          {item.status && (
                            <div className="px-4 py-3 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface flex flex-col gap-2">
                              <span className="block font-label text-label-sm font-bold text-light-on-surface dark:text-dark-on-surface leading-snug">
                                当前状态
                              </span>
                              <span className="block text-body-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed whitespace-normal break-words">
                                {item.status}
                              </span>
                            </div>
                          )}
                        </div>

                        {hasDistinctText && (
                          <div className="px-4 py-3 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface flex flex-col gap-2">
                            <span className="block font-label text-label-sm font-bold text-light-on-surface dark:text-dark-on-surface leading-snug">
                              核心概要
                            </span>
                            <p className="text-body-md text-light-on-surface dark:text-dark-on-surface leading-relaxed whitespace-normal break-words">
                              {item.text}
                            </p>
                          </div>
                        )}

                        {(item.desc ||
                          (!hasDistinctText && item.text) ||
                          (item.bullets && item.bullets.length > 0) ||
                          (isEditing &&
                            (activeCategory === 'internships' ||
                              activeCategory === 'campus' ||
                              activeCategory === 'projects'))) && (
                          <div className="px-4 py-3 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface flex flex-col gap-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-label text-label-sm font-bold text-light-on-surface dark:text-dark-on-surface">
                                详细成果与职责描述{item.bullets && item.bullets.length > 0 ? ` · 要点详情（${item.bullets.length} 项）` : ''}
                              </span>
                              {isEditing && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInlineBulletTargetId(item.id);
                                    setInlineBulletValue('');
                                  }}
                                  className="inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-badge-teal font-label text-[11px] hover:bg-light-surface-container cursor-pointer whitespace-nowrap"
                                >
                                  <span className="material-symbols-outlined text-[13px]">add</span>
                                  <span>添加要点</span>
                                </button>
                              )}
                            </div>

                            {item.desc && (
                              <p className="text-body-md text-light-on-surface dark:text-dark-on-surface leading-relaxed whitespace-normal break-words">
                                {item.desc}
                              </p>
                            )}

                            {!hasDistinctText && !item.desc && item.text && (
                              <p className="text-body-md text-light-on-surface dark:text-dark-on-surface leading-relaxed whitespace-normal break-words">
                                {item.text}
                              </p>
                            )}

                            {item.bullets && item.bullets.length > 0 && (
                              <ul className="flex flex-col gap-3.5 text-body-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed pt-3 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                                {item.bullets.map((b, i) => (
                                  <li key={i} className="flex items-start justify-between gap-2.5 py-0.5">
                                    {isEditing ? (
                                      <input
                                        type="text"
                                        value={b}
                                        onChange={(e) => {
                                          const nextBullets = [...(item.bullets || [])];
                                          nextBullets[i] = e.target.value;
                                          updateCategoryEntry(activeCategory, {
                                            ...item,
                                            bullets: nextBullets,
                                          });
                                        }}
                                        className="flex-1 px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-sm focus:outline-none focus:border-cerulean"
                                      />
                                    ) : (
                                      <span className="whitespace-normal break-words">{b}</span>
                                    )}
                                    {isEditing && (
                                      <button
                                        type="button"
                                        aria-label={`移除要点 ${i + 1}`}
                                        onClick={() =>
                                          updateCategoryEntry(activeCategory, {
                                            ...item,
                                            bullets: (item.bullets || []).filter((_, idx) => idx !== i),
                                          })
                                        }
                                        className="text-light-on-surface-variant hover:text-light-error cursor-pointer shrink-0 pt-1"
                                      >
                                        <span className="material-symbols-outlined text-body-md">
                                          do_not_disturb_on
                                        </span>
                                      </button>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}

                            {inlineBulletTargetId === item.id && (
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <input
                                  type="text"
                                  value={inlineBulletValue}
                                  onChange={(e) => setInlineBulletValue(e.target.value)}
                                  placeholder="输入新增要点内容..."
                                  className="flex-1 min-w-[200px] px-2.5 py-1 rounded border border-cerulean bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-sm focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => setInlineBulletTargetId(null)}
                                  className="px-2.5 py-1 rounded-full border border-light-outline-variant text-label-sm cursor-pointer"
                                >
                                  取消
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const trimmed = inlineBulletValue.trim();
                                    if (!trimmed) return;
                                    updateCategoryEntry(activeCategory, {
                                      ...item,
                                      bullets: [...(item.bullets || []), trimmed],
                                    });
                                    setInlineBulletTargetId(null);
                                    setInlineBulletValue('');
                                  }}
                                  className="px-3 py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-sm cursor-pointer"
                                >
                                  确认添加
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {((item.tags && item.tags.length > 0) ||
                          activeCategory === 'internships' ||
                          activeCategory === 'campus' ||
                          activeCategory === 'projects') && (
                          <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-label text-label-sm font-bold text-light-on-surface dark:text-dark-on-surface">
                                关键词标签
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {isEditing && (item.tags?.length ?? 0) > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateCategoryEntry(activeCategory, {
                                        ...item,
                                        tags: [],
                                      });
                                      setSaveNotice('已清空该卡片全部关键词');
                                      setTimeout(() => setSaveNotice(null), 1800);
                                    }}
                                    className="inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:border-light-error/50 font-label text-[11px] transition-colors cursor-pointer whitespace-nowrap"
                                  >
                                    <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                                      delete_outline
                                    </span>
                                    <span>清空关键词</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInlineTagTargetId(item.id);
                                    setInlineTagValue('');
                                  }}
                                  className="inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-badge-teal font-label text-[11px] hover:bg-light-surface-container cursor-pointer whitespace-nowrap"
                                >
                                  <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                                    add
                                  </span>
                                  <span>添加标签</span>
                                </button>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {(item.tags || []).map((tag, idx) => (
                                <span
                                  key={`${tag}-${idx}`}
                                  className={`inline-flex items-center py-1 rounded-full bg-accent font-label text-label-sm font-bold text-white transition-all ${
                                    isEditing ? 'gap-1 pl-2.5 pr-1.5' : 'gap-1.5 px-3'
                                  }`}
                                >
                                  <span>{tag}</span>
                                  {isEditing && (
                                    <button
                                      type="button"
                                      aria-label={`删除关键词 ${tag}`}
                                      title={`删除关键词「${tag}」`}
                                      onClick={() => {
                                        updateCategoryEntry(activeCategory, {
                                          ...item,
                                          tags: (item.tags || []).filter((_, i) => i !== idx),
                                        });
                                        setSaveNotice(`已删除关键词「${tag}」`);
                                        setTimeout(() => setSaveNotice(null), 1800);
                                      }}
                                      className="w-3.5 h-3.5 rounded-full bg-white/20 hover:bg-light-error text-white transition-colors cursor-pointer flex items-center justify-center shrink-0"
                                    >
                                      <span
                                        className="material-symbols-outlined text-[10px]! w-[10px]! h-[10px]! leading-none! flex items-center justify-center"
                                        aria-hidden="true"
                                      >
                                        close
                                      </span>
                                    </button>
                                  )}
                                </span>
                              ))}
                              {inlineTagTargetId === item.id && (
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={inlineTagValue}
                                    onChange={(e) => setInlineTagValue(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        const incoming = inlineTagValue
                                          .split(/[,，、/]+/)
                                          .map((t) => t.trim())
                                          .filter(Boolean);
                                        if (!incoming.length) return;
                                        updateCategoryEntry(activeCategory, {
                                          ...item,
                                          tags: Array.from(
                                            new Set([...(item.tags || []), ...incoming])
                                          ),
                                        });
                                        setInlineTagTargetId(null);
                                        setInlineTagValue('');
                                      }
                                    }}
                                    placeholder="新标签名称..."
                                    className="px-2.5 py-0.5 rounded border border-cerulean bg-light-surface dark:bg-dark-surface text-label-sm focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const incoming = inlineTagValue
                                        .split(/[,，、/]+/)
                                        .map((t) => t.trim())
                                        .filter(Boolean);
                                      if (!incoming.length) return;
                                      updateCategoryEntry(activeCategory, {
                                        ...item,
                                        tags: Array.from(
                                          new Set([...(item.tags || []), ...incoming])
                                        ),
                                      });
                                      setInlineTagTargetId(null);
                                      setInlineTagValue('');
                                    }}
                                    className="px-2.5 py-0.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-sm cursor-pointer"
                                  >
                                    添加
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setInlineTagTargetId(null)}
                                    className="px-2 py-0.5 rounded-full border border-light-outline-variant text-label-sm cursor-pointer"
                                  >
                                    取消
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {item.fields && item.fields.length > 0 && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-3 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                            {item.fields.map((f) => (
                              <div
                                key={f.id}
                                className="flex items-center justify-between gap-2 px-4 py-3 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface"
                              >
                                <div className="min-w-0 flex flex-col gap-2">
                                  <span className="block font-label text-label-sm font-bold text-light-on-surface dark:text-dark-on-surface leading-snug">
                                    {f.label}
                                  </span>
                                  <span className="block text-body-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed whitespace-normal break-words">
                                    {f.value}
                                  </span>
                                </div>
                                {isEditing && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCategoryEntry(activeCategory, {
                                        ...item,
                                        fields: (item.fields || []).filter((x) => x.id !== f.id),
                                      })
                                    }
                                    aria-label={`移除${f.label}`}
                                    className="text-light-on-surface-variant hover:text-light-error cursor-pointer shrink-0"
                                  >
                                    <span className="material-symbols-outlined text-body-md">
                                      do_not_disturb_on
                                    </span>
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {isAddingToThisCard && (
                          <form
                            onSubmit={handleConfirmAddCardItem}
                            className="p-3 rounded border border-cerulean bg-light-surface dark:bg-dark-surface flex flex-wrap items-center gap-2"
                          >
                            <input
                              type="text"
                              required
                              value={cardItemLabel}
                              onChange={(e) => setCardItemLabel(e.target.value)}
                              placeholder="条目名称（如：核心指标 / 技术栈）"
                              className="flex-1 min-w-[150px] px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-sm focus:outline-none focus:border-cerulean"
                            />
                            <input
                              type="text"
                              required
                              value={cardItemValue}
                              onChange={(e) => setCardItemValue(e.target.value)}
                              placeholder="条目内容..."
                              className="flex-1 min-w-[190px] px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-sm focus:outline-none focus:border-cerulean"
                            />
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setAddingCardItemTarget(null)}
                                className="px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-label-sm cursor-pointer"
                              >
                                取消
                              </button>
                              <button
                                type="submit"
                                className="px-3.5 py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm cursor-pointer"
                              >
                                确认添加
                              </button>
                            </div>
                          </form>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="p-8 rounded-md border border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-center text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  暂无「{currentConfig.zhName}」记录，点击右上角「+ 添加卡片」开始填写。
                </div>
              )}
            </section>
          )}

          {/* View 3: Attachments Manager (3 Dedicated Zones + Custom Attachment Cards) */}
          {activeCategory === 'attachments' && (
            <div className="flex flex-col gap-gutter-md">
              {showAddAttachmentCard && (
                <form
                  onSubmit={handleConfirmAddAttachmentCard}
                  className="p-4 rounded-md border border-cerulean bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      新增附件管理卡片
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowAddAttachmentCard(false)}
                      className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface cursor-pointer"
                    >
                      取消
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      required
                      value={newAttachmentCardTitle}
                      onChange={(e) => setNewAttachmentCardTitle(e.target.value)}
                      placeholder="卡片标题（如：作品集密码与说明）"
                      className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                    <input
                      type="text"
                      value={newAttachmentCardFieldLabel}
                      onChange={(e) => setNewAttachmentCardFieldLabel(e.target.value)}
                      placeholder="首个条目名称（可选）"
                      className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                    <input
                      type="text"
                      value={newAttachmentCardFieldValue}
                      onChange={(e) => setNewAttachmentCardFieldValue(e.target.value)}
                      placeholder="条目内容（可选）"
                      className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddAttachmentCard(false)}
                      className="px-4 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-label-md cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 cursor-pointer"
                    >
                      创建卡片
                    </button>
                  </div>
                </form>
              )}

              {(activeProfile.attachmentCards || []).map((card) => {
                const isAddingToThisCard =
                  addingCardItemTarget?.scope === 'attachmentCard' &&
                  addingCardItemTarget.id === card.id;
                return (
                  <article
                    key={card.id}
                    className="p-4 sm:p-5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                      <div className="flex items-center gap-2">
                        <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                          {card.title}
                        </h3>
                        <span className="px-2 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm">
                          {card.fields.length} 项
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openCardItemAdder('attachmentCard', card.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-badge-teal font-label text-label-sm hover:bg-light-surface-container cursor-pointer whitespace-nowrap"
                        >
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                            add
                          </span>
                          <span>添加条目</span>
                        </button>
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() =>
                              updateAttachmentCards(
                                (activeProfile.attachmentCards || []).filter((c) => c.id !== card.id)
                              )
                            }
                            title="删除卡片"
                            className="text-light-on-surface-variant hover:text-light-error cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-body-md">delete_outline</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {card.fields.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {card.fields.map((f) => (
                          <div
                            key={f.id}
                            className="flex items-center justify-between gap-2 px-4 py-3 rounded border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface"
                          >
                            <div className="min-w-0 flex flex-col gap-2">
                              <span className="block font-label text-label-sm font-bold text-light-on-surface dark:text-dark-on-surface leading-snug">
                                {f.label}
                              </span>
                              <span className="block text-body-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed break-all">
                                {f.value}
                              </span>
                            </div>
                            {isEditing && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateAttachmentCards(
                                    (activeProfile.attachmentCards || []).map((c) =>
                                      c.id === card.id
                                        ? { ...c, fields: c.fields.filter((x) => x.id !== f.id) }
                                        : c
                                    )
                                  )
                                }
                                className="text-light-on-surface-variant hover:text-light-error cursor-pointer shrink-0"
                              >
                                <span className="material-symbols-outlined text-body-md">
                                  do_not_disturb_on
                                </span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 rounded border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-center font-mono text-label-sm text-light-on-surface-variant">
                        暂无条目，点击右上角「+ 添加条目」添加字段信息
                      </div>
                    )}

                    {isAddingToThisCard && (
                      <form
                        onSubmit={handleConfirmAddCardItem}
                        className="p-3 rounded border border-cerulean bg-light-surface dark:bg-dark-surface flex flex-wrap items-center gap-2"
                      >
                        <input
                          type="text"
                          required
                          value={cardItemLabel}
                          onChange={(e) => setCardItemLabel(e.target.value)}
                          placeholder="条目名称..."
                          className="flex-1 min-w-[150px] px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-sm focus:outline-none focus:border-cerulean"
                        />
                        <input
                          type="text"
                          required
                          value={cardItemValue}
                          onChange={(e) => setCardItemValue(e.target.value)}
                          placeholder="条目内容..."
                          className="flex-1 min-w-[190px] px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-sm focus:outline-none focus:border-cerulean"
                        />
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAddingCardItemTarget(null)}
                            className="px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-label-sm cursor-pointer"
                          >
                            取消
                          </button>
                          <button
                            type="submit"
                            className="px-3.5 py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm cursor-pointer"
                          >
                            确认添加
                          </button>
                        </div>
                      </form>
                    )}
                  </article>
                );
              })}
              {/* Zone 1: 卡片链接 */}
              <section aria-labelledby="links-heading" className="flex flex-col gap-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h2 id="links-heading" className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      卡片链接
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-label-sm">
                      {activeProfile.linkCards.length} 个外链
                    </span>
                  </div>
                  <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hidden sm:inline">
                    支持 GitHub、技术博客与在线作品集
                  </span>
                </div>

                {showAddLinkBar && (
                  <form
                    onSubmit={handleAddLink}
                    className="p-3 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-wrap items-center gap-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={newLinkTitle}
                      onChange={(e) => setNewLinkTitle(e.target.value)}
                      placeholder="链接标题（如：个人开源作品集）"
                      className="flex-1 min-w-[160px] px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                    <input
                      type="text"
                      required
                      value={newLinkUrl}
                      onChange={(e) => setNewLinkUrl(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-mono text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                    <input
                      type="text"
                      value={newLinkDesc}
                      onChange={(e) => setNewLinkDesc(e.target.value)}
                      placeholder="一句话简介（可选）"
                      className="flex-1 min-w-[160px] px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 cursor-pointer whitespace-nowrap"
                    >
                      确认添加
                    </button>
                  </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 items-stretch">
                  {activeProfile.linkCards.map((card) => {
                    const isAddingToThisCard =
                      addingCardItemTarget?.scope === 'linkCard' &&
                      addingCardItemTarget.id === card.id;
                    return (
                      <article
                        key={card.id}
                        className="h-full p-4 sm:p-5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col justify-between gap-3.5"
                      >
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-8 h-8 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0 text-light-primary dark:text-dark-primary">
                                <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                                  {card.icon}
                                </span>
                              </span>
                              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                                {card.title}
                              </h3>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm text-badge-teal shrink-0">
                              {card.badge}
                            </span>
                          </div>
                          <p className="font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface truncate">{card.url}</p>
                          <p className="text-body-sm text-light-on-surface dark:text-dark-on-surface">
                            {card.desc}
                          </p>
                          {card.fields && card.fields.length > 0 && (
                            <div className="flex flex-col gap-1.5 pt-2 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                              {card.fields.map((f) => (
                                <div
                                  key={f.id}
                                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-label-sm text-light-on-surface dark:text-dark-on-surface"
                                >
                                  <span className="truncate">
                                    <strong className="font-label text-light-on-surface dark:text-dark-on-surface">
                                      {f.label}：
                                    </strong>
                                    {f.value}
                                  </span>
                                  {isEditing && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateLinkCard({
                                          ...card,
                                          fields: (card.fields || []).filter((x) => x.id !== f.id),
                                        })
                                      }
                                      className="text-light-on-surface-variant hover:text-light-error cursor-pointer shrink-0"
                                    >
                                      <span className="material-symbols-outlined text-[15px]">
                                        do_not_disturb_on
                                      </span>
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                          {isAddingToThisCard && (
                            <form
                              onSubmit={handleConfirmAddCardItem}
                              className="p-2.5 rounded border border-cerulean bg-light-surface dark:bg-dark-surface flex flex-col gap-2"
                            >
                              <input
                                type="text"
                                required
                                value={cardItemLabel}
                                onChange={(e) => setCardItemLabel(e.target.value)}
                                placeholder="条目名称..."
                                className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-sm focus:outline-none focus:border-cerulean"
                              />
                              <input
                                type="text"
                                required
                                value={cardItemValue}
                                onChange={(e) => setCardItemValue(e.target.value)}
                                placeholder="条目内容..."
                                className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-sm focus:outline-none focus:border-cerulean"
                              />
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setAddingCardItemTarget(null)}
                                  className="px-2.5 py-0.5 rounded-full border border-light-outline-variant text-label-sm cursor-pointer"
                                >
                                  取消
                                </button>
                                <button
                                  type="submit"
                                  className="px-3 py-0.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-sm cursor-pointer"
                                >
                                  确认
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                        <div className="pt-2.5 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2 text-label-sm">
                          <button
                            type="button"
                            onClick={() => handleCopyUrl(card.id, card.url)}
                            className="inline-flex items-center gap-1 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                              {copiedId === card.id ? 'check' : 'content_copy'}
                            </span>
                            <span>{copiedId === card.id ? '已复制' : '复制链接'}</span>
                          </button>
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => openCardItemAdder('linkCard', card.id)}
                              className="inline-flex items-center gap-0.5 text-badge-teal hover:underline cursor-pointer whitespace-nowrap"
                            >
                              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                add
                              </span>
                              <span>添加条目</span>
                            </button>
                            <a
                              href={card.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 text-badge-teal hover:underline"
                            >
                              <span>访问</span>
                              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                open_in_new
                              </span>
                            </a>
                            {isEditing && (
                              <button
                                type="button"
                                onClick={() => deleteLinkCard(card.id)}
                                aria-label="移除链接"
                                className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                                  delete_outline
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>

              {/* Zone 2: 文件上传 Dropzone */}
              <section aria-labelledby="upload-heading" className="flex flex-col gap-3.5">
                <div className="flex items-center justify-between">
                  <h2 id="upload-heading" className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    文件上传
                  </h2>
                  <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    支持 PDF / DOCX / PPTX / PNG / JPG · 单文件 ≤ 20 MB
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFilesSelected(e.target.files)}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFilesSelected(e.dataTransfer.files);
                  }}
                  className="w-full py-6 px-4 rounded-md border-2 border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low hover:border-light-primary dark:hover:border-dark-primary hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
                >
                  <span className="w-10 h-10 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-primary dark:text-dark-primary">
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      cloud_upload
                    </span>
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                      拖拽成绩单、证书或项目附件到此处，或点击选择文件
                    </span>
                    <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      上传后将自动加密归档，并可关联至教育、实习或项目经历
                    </span>
                  </div>
                </button>
              </section>

              {/* Zone 3: 文件展示 */}
              <section aria-labelledby="files-heading" className="flex flex-col gap-3.5">
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-2">
                    <h2 id="files-heading" className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      文件展示
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-label-sm">
                      {filteredAttachments.length} 份文件
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="文件分类筛选">
                    {FILE_TYPE_FILTER_OPTIONS.map((opt) => {
                      const active = opt.key === fileFilter;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setFileFilter(opt.key)}
                          className={`px-3 py-1 rounded-full font-label text-label-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                              : 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredAttachments.map((file) => {
                    const isAddingToThisCard =
                      addingCardItemTarget?.scope === 'attachmentFile' &&
                      addingCardItemTarget.id === file.id;
                    return (
                      <article
                        key={file.id}
                        className="p-4 sm:p-5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3.5 hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-10 h-10 rounded font-mono text-label-sm font-semibold flex items-center justify-center shrink-0 ${badgeToneForType(
                                file.fileType
                              )}`}
                            >
                              {file.fileType}
                            </span>
                            <div className="min-w-0">
                              <h3 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                                {file.title}
                              </h3>
                              <p className="font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface truncate">
                                {file.right} · {file.date || '2026-03'} · 关联「{file.category}」
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openCardItemAdder('attachmentFile', file.id)}
                              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-badge-teal font-label text-[11px] hover:bg-light-surface-container cursor-pointer whitespace-nowrap"
                            >
                              <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                                add
                              </span>
                              <span>添加条目</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleAttachmentLink(file.id)}
                              title={file.linked ? '已关联向量库（点击取消）' : '点击关联向量库'}
                              className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold cursor-pointer whitespace-nowrap ${
                                file.linked
                                  ? 'bg-badge-teal text-white'
                                  : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                              }`}
                            >
                              {file.linked ? '已关联' : '未关联'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewFile(file)}
                              aria-label="预览文件"
                              title="预览"
                              className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                                visibility
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadAttachmentSummary(file)}
                              aria-label="下载文件摘要"
                              title="下载"
                              className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                                download
                              </span>
                            </button>
                            {isEditing && (
                              <button
                                type="button"
                                onClick={() => deleteAttachment(file.id)}
                                aria-label="删除文件"
                                title="删除"
                                className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-error cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                                  delete_outline
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        {file.fields && file.fields.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                            {file.fields.map((f) => (
                              <div
                                key={f.id}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container text-label-sm text-light-on-surface dark:text-dark-on-surface"
                              >
                                <span className="truncate">
                                  <strong className="font-label text-light-on-surface dark:text-dark-on-surface">
                                    {f.label}：
                                  </strong>
                                  {f.value}
                                </span>
                                {isEditing && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateAttachmentItem({
                                        ...file,
                                        fields: (file.fields || []).filter((x) => x.id !== f.id),
                                      })
                                    }
                                    className="text-light-on-surface-variant hover:text-light-error cursor-pointer shrink-0"
                                  >
                                    <span className="material-symbols-outlined text-[15px]">
                                      do_not_disturb_on
                                    </span>
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {isAddingToThisCard && (
                          <form
                            onSubmit={handleConfirmAddCardItem}
                            className="p-2.5 rounded border border-cerulean bg-light-surface-container-low dark:bg-dark-surface flex flex-wrap items-center gap-2"
                          >
                            <input
                              type="text"
                              required
                              value={cardItemLabel}
                              onChange={(e) => setCardItemLabel(e.target.value)}
                              placeholder="条目名称..."
                              className="flex-1 min-w-[130px] px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low text-body-sm focus:outline-none focus:border-cerulean"
                            />
                            <input
                              type="text"
                              required
                              value={cardItemValue}
                              onChange={(e) => setCardItemValue(e.target.value)}
                              placeholder="条目内容..."
                              className="flex-1 min-w-[160px] px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low text-body-sm focus:outline-none focus:border-cerulean"
                            />
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setAddingCardItemTarget(null)}
                                className="px-2.5 py-1 rounded-full border border-light-outline-variant text-label-sm cursor-pointer"
                              >
                                取消
                              </button>
                              <button
                                type="submit"
                                className="px-3 py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-sm cursor-pointer"
                              >
                                确认
                              </button>
                            </div>
                          </form>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Sticky Bottom Action Bar */}
        <footer className="border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface py-gutter-md">
          <div className="w-full max-w-5xl mx-auto px-6 sm:px-gutter-xl flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-2 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="material-symbols-outlined text-body-md text-badge-teal" aria-hidden="true">
                {activeCategory === 'attachments' ? 'verified_user' : 'check_circle'}
              </span>
              <span>
                {saveNotice ||
                  (activeCategory === 'attachments'
                    ? `共 ${activeProfile.attachments.length} 份附件 · 所有附件仅保存在本地加密空间`
                    : `上次同步：${activeProfile.lastSyncedAt} · 本地加密存储`)}
              </span>
            </div>
            {activeCategory === 'basic' ? (
              isEditing ? (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleResetBasic}
                    className="px-5 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer whitespace-nowrap"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveBasic}
                    className="px-6 py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                  >
                    保存
                  </button>
                </div>
              ) : null
            ) : (
              <button
                type="button"
                onClick={() => setActiveCategory('basic')}
                className="px-5 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer whitespace-nowrap"
              >
                返回基本信息
              </button>
            )}
          </div>
        </footer>
      </main>

      {/* Attachment Preview Modal */}
      {previewFile && (
        <div
          className="fixed inset-0 z-40 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setPreviewFile(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-6 shadow-xl flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                {previewFile.title}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-md">close</span>
              </button>
            </div>
            <div className="p-4 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2 font-mono text-body-sm">
              <div>格式：{previewFile.fileType}</div>
              <div>大小 / 条目：{previewFile.right}</div>
              <div>归属类目：{previewFile.category}</div>
              <div>向量库状态：{previewFile.linked ? '已关联至 AI 检索' : '仅本地存档'}</div>
              {previewFile.files && previewFile.files.length > 0 && (
                <div>包含文件：{previewFile.files.join(' · ')}</div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownloadAttachmentSummary(previewFile)}
                className="px-4 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
              >
                导出索引摘要
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Column 4: Far-Right Spaced Utility Strip */}
      <RightUtilityStrip
        onYellow={() =>
          activeCategory === 'basic'
            ? setShowAddBasicCard(true)
            : activeCategory === 'attachments'
            ? setShowAddAttachmentCard(true)
            : openNewEntryForm(activeCategory)
        }
        yellowTitle="添加卡片"
        onGreen={handleUndoStep}
        greenIcon="undo"
        greenTitle="回退上一步操作"
        onRed={() => navigate('folder-stack')}
        redTitle="返回文件夹堆叠"
        onBlue={() => navigate('settings-ai')}
      />
    </div>
  );
};
