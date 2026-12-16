import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LiveResumeDraft, ResumeExperience, UserProfile } from '../types/app';
import { UserAvatar } from './shared/AppChrome';

export const DEFAULT_SELF_EVAL =
  '具备需求分析与系统性思考能力，能够理解不同角色的诉求，结合使用场景和资源约束判断优先级。\n善于跨团队沟通与协调，在多方意见之间推动共识，并持续跟进问题解决。学习主动，适应新工具与新领域较快；面对并行任务和突发情况，能够保持稳定、灵活调整安排，注重执行与交付。';

const A4_WIDTH = 560;
const A4_HEIGHT = 792;
const A4_PAD_X = 26;
const A4_PAD_Y = 24;
const A4_INNER_WIDTH = A4_WIDTH - A4_PAD_X * 2; // 508px
const PAGE_CONTENT_BUDGET = A4_HEIGHT - A4_PAD_Y * 2; // 744px

type MiddleCategoryKey = 'projects' | 'experiences' | 'campus';

const CATEGORY_META: Array<{ key: MiddleCategoryKey; label: string; emptyTitle: string }> = [
  { key: 'projects', label: '项目经历', emptyTitle: '新项目名称 | 担任角色' },
  { key: 'experiences', label: '实习经历', emptyTitle: '公司名称 | 岗位名称' },
  { key: 'campus', label: '校园经历', emptyTitle: '组织 / 实验室 | 担任职务' },
];

interface PageMiddleGroup {
  category: MiddleCategoryKey;
  continued: boolean;
  indices: number[];
}

interface PagePlan {
  includeTop: boolean;
  middleGroups: PageMiddleGroup[];
  includeBottom: boolean;
}

interface InlineEditableTextProps {
  value: string;
  onCommit: (nextValue: string) => void;
  as?: 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'div';
  className?: string;
  multiline?: boolean;
  placeholder?: string;
  forceEdit?: boolean;
  alignRight?: boolean;
  ariaLabel?: string;
  renderFormatted?: (text: string) => React.ReactNode;
}

const InlineEditableText: React.FC<InlineEditableTextProps> = ({
  value,
  onCommit,
  as = 'span',
  className = '',
  multiline = false,
  placeholder = '点击填写内容...',
  forceEdit = false,
  alignRight = false,
  ariaLabel,
  renderFormatted,
}) => {
  const [isLocalEditing, setIsLocalEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isLocalEditing) {
      setDraft(value);
    }
  }, [value, isLocalEditing]);

  const activeEditing = forceEdit || isLocalEditing;

  useEffect(() => {
    if (activeEditing && multiline && textareaRef.current) {
      const el = textareaRef.current;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [activeEditing, multiline, draft]);

  const commit = () => {
    setIsLocalEditing(false);
    if (draft !== value) {
      onCommit(draft);
    }
  };

  if (activeEditing) {
    const inputClass = `${className} w-full bg-cerulean/5 dark:bg-cerulean/10 rounded-sm px-1 -mx-1 border-b border-dashed border-cerulean/55 focus:border-solid focus:border-cerulean focus:outline-none ${
      alignRight ? 'text-right' : ''
    }`;

    if (multiline) {
      return (
        <textarea
          ref={textareaRef}
          rows={1}
          autoFocus={isLocalEditing && !forceEdit}
          aria-label={ariaLabel || placeholder}
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              setDraft(value);
              setIsLocalEditing(false);
            }
          }}
          className={`${inputClass} resize-none overflow-hidden block`}
        />
      );
    }

    return (
      <input
        type="text"
        autoFocus={isLocalEditing && !forceEdit}
        aria-label={ariaLabel || placeholder}
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            setDraft(value);
            setIsLocalEditing(false);
          }
        }}
        className={inputClass}
      />
    );
  }

  const Tag = as;
  const content = value ? (renderFormatted ? renderFormatted(value) : value) : placeholder;

  return (
    <Tag
      role="button"
      tabIndex={0}
      title="点击直接修改内容"
      aria-label={ariaLabel ? `${ariaLabel}（点击编辑）` : '点击直接修改内容'}
      onClick={() => {
        setDraft(value);
        setIsLocalEditing(true);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setDraft(value);
          setIsLocalEditing(true);
        }
      }}
      className={`${className} ${
        !value ? 'opacity-50 italic' : ''
      } cursor-text rounded-sm px-0.5 -mx-0.5 hover:bg-cerulean/10 transition-colors`}
    >
      {content}
    </Tag>
  );
};

function splitBulletParts(text: string): { lead: string; body: string } {
  const idx = text.search(/[：:]/);
  if (idx > 0 && idx < 22) {
    return {
      lead: text.slice(0, idx).trim(),
      body: text.slice(idx + 1).trimStart(),
    };
  }
  return { lead: '', body: text };
}

function joinBulletParts(lead: string, body: string): string {
  const cleanLead = lead.replace(/[：:]+$/g, '').trim();
  const cleanBody = body.trimStart();
  if (cleanLead && cleanBody) return `${cleanLead}：${cleanBody}`;
  if (cleanLead) return `${cleanLead}：`;
  return cleanBody;
}

function renderBoldColonLead(text: string) {
  const { lead, body } = splitBulletParts(text);
  if (lead) {
    return (
      <>
        <strong className="font-semibold text-light-on-surface dark:text-dark-on-surface">
          {lead}：
        </strong>
        <span>{body}</span>
      </>
    );
  }
  return text;
}

interface SplitLeadBodyRowProps {
  value: string;
  onCommit: (nextValue: string) => void;
  forceEdit?: boolean;
  leadPlaceholder?: string;
  bodyPlaceholder?: string;
  leadWidthClass?: string;
  textClassName?: string;
  ariaLabelPrefix?: string;
}

const SplitLeadBodyRow: React.FC<SplitLeadBodyRowProps> = ({
  value,
  onCommit,
  forceEdit = false,
  leadPlaceholder = '加粗标题',
  bodyPlaceholder = '输入正文内容...',
  leadWidthClass = 'w-[92px]',
  textClassName = '',
  ariaLabelPrefix = '要点',
}) => {
  const parsed = splitBulletParts(value);
  const [localEditTarget, setLocalEditTarget] = useState<'lead' | 'body' | null>(null);
  const [leadDraft, setLeadDraft] = useState(parsed.lead);
  const [bodyDraft, setBodyDraft] = useState(parsed.body);
  const rowRef = useRef<HTMLDivElement>(null);
  const leadInputRef = useRef<HTMLInputElement>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (localEditTarget === null) {
      const next = splitBulletParts(value);
      setLeadDraft(next.lead);
      setBodyDraft(next.body);
    }
  }, [value, localEditTarget]);

  const activeEditing = forceEdit || localEditTarget !== null;

  useEffect(() => {
    if (activeEditing && bodyTextareaRef.current) {
      const el = bodyTextareaRef.current;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [activeEditing, bodyDraft]);

  useEffect(() => {
    if (!forceEdit && localEditTarget === 'lead') {
      leadInputRef.current?.focus();
    } else if (!forceEdit && localEditTarget === 'body') {
      bodyTextareaRef.current?.focus();
    }
  }, [forceEdit, localEditTarget]);

  const commitDraft = (nextLead = leadDraft, nextBody = bodyDraft) => {
    const combined = joinBulletParts(nextLead, nextBody);
    if (combined !== value) {
      onCommit(combined);
    }
  };

  if (activeEditing) {
    return (
      <div
        ref={rowRef}
        onBlur={(e) => {
          if (!rowRef.current?.contains(e.relatedTarget as Node)) {
            if (!forceEdit) {
              setLocalEditTarget(null);
            }
            commitDraft();
          }
        }}
        className="flex items-start gap-1.5 w-full"
      >
        <input
          ref={leadInputRef}
          type="text"
          aria-label={`${ariaLabelPrefix}加粗标题`}
          value={leadDraft}
          placeholder={leadPlaceholder}
          onChange={(e) => setLeadDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              bodyTextareaRef.current?.focus();
            }
            if (e.key === 'Escape') {
              e.preventDefault();
              const orig = splitBulletParts(value);
              setLeadDraft(orig.lead);
              setBodyDraft(orig.body);
              if (!forceEdit) setLocalEditTarget(null);
            }
          }}
          className={`${leadWidthClass} shrink-0 font-semibold text-light-on-surface dark:text-dark-on-surface bg-cerulean/10 dark:bg-cerulean/15 rounded-sm px-1 border-b border-dashed border-cerulean/60 focus:border-solid focus:border-cerulean focus:outline-none`}
        />
        <textarea
          ref={bodyTextareaRef}
          rows={1}
          aria-label={`${ariaLabelPrefix}正文内容`}
          value={bodyDraft}
          placeholder={bodyPlaceholder}
          onChange={(e) => setBodyDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              const orig = splitBulletParts(value);
              setLeadDraft(orig.lead);
              setBodyDraft(orig.body);
              if (!forceEdit) setLocalEditTarget(null);
            }
          }}
          className="flex-1 min-w-0 font-normal text-light-on-surface dark:text-dark-on-surface bg-cerulean/5 dark:bg-cerulean/10 rounded-sm px-1 border-b border-dashed border-cerulean/55 focus:border-solid focus:border-cerulean focus:outline-none resize-none overflow-hidden block"
        />
      </div>
    );
  }

  return (
    <div className={`${textClassName} text-pretty`}>
      {parsed.lead ? (
        <>
          <strong
            role="button"
            tabIndex={0}
            title="点击修改加粗标题"
            onClick={() => {
              setLeadDraft(parsed.lead);
              setBodyDraft(parsed.body);
              setLocalEditTarget('lead');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setLeadDraft(parsed.lead);
                setBodyDraft(parsed.body);
                setLocalEditTarget('lead');
              }
            }}
            className="font-semibold text-light-on-surface dark:text-dark-on-surface cursor-text rounded-sm hover:bg-cerulean/10 transition-colors"
          >
            {parsed.lead}：
          </strong>
          <span
            role="button"
            tabIndex={0}
            title="点击修改正文内容"
            onClick={() => {
              setLeadDraft(parsed.lead);
              setBodyDraft(parsed.body);
              setLocalEditTarget('body');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setLeadDraft(parsed.lead);
                setBodyDraft(parsed.body);
                setLocalEditTarget('body');
              }
            }}
            className="cursor-text rounded-sm hover:bg-cerulean/10 transition-colors"
          >
            {parsed.body || bodyPlaceholder}
          </span>
        </>
      ) : (
        <span
          role="button"
          tabIndex={0}
          title="点击编辑内容（可补充加粗标题）"
          onClick={() => {
            setLeadDraft('');
            setBodyDraft(parsed.body);
            setLocalEditTarget('body');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setLeadDraft('');
              setBodyDraft(parsed.body);
              setLocalEditTarget('body');
            }
          }}
          className={`cursor-text rounded-sm hover:bg-cerulean/10 transition-colors ${
            !parsed.body ? 'opacity-50 italic' : ''
          }`}
        >
          {parsed.body || bodyPlaceholder}
        </span>
      )}
    </div>
  );
};

function renderSchoolName(text: string) {
  const idx = text.search(/[（(]/);
  if (idx > 0) {
    return (
      <>
        <strong className="font-semibold text-light-on-surface dark:text-dark-on-surface">
          {text.slice(0, idx)}
        </strong>
        <span className="font-normal text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {text.slice(idx)}
        </span>
      </>
    );
  }
  return <strong className="font-semibold">{text}</strong>;
}

function renderContactMeta(meta: string) {
  const parts = meta
    .split(/[·•]/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) return meta;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-0.5">
      {parts.map((part, idx) => (
        <span key={idx} className="inline-flex items-center gap-1">
          <span className="text-cerulean font-bold select-none">•</span>
          <span>{part}</span>
        </span>
      ))}
    </span>
  );
}

function parseSkillLines(rawSkills: string): string[] {
  if (!rawSkills.trim()) return [];
  const byLine = rawSkills
    .split('\n')
    .map((line) => line.replace(/^\s*[•·-]\s*/, '').trim())
    .filter(Boolean);
  if (byLine.length > 1) return byLine;
  return rawSkills
    .split(/[•]/)
    .map((seg) => seg.trim())
    .filter(Boolean);
}

interface ModularA4ResumePreviewProps {
  profile: UserProfile;
  liveResume: LiveResumeDraft;
  zoomScale: 100 | 85 | 75;
  isEditingResume: boolean;
  onUpdateLiveResume: (
    updater: (draft: LiveResumeDraft) => LiveResumeDraft,
    feedback?: string
  ) => void;
  onPageCountChange?: (count: number) => void;
}

export const ModularA4ResumePreview: React.FC<ModularA4ResumePreviewProps> = ({
  profile,
  liveResume,
  zoomScale,
  isEditingResume,
  onUpdateLiveResume,
  onPageCountChange,
}) => {
  const measureRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const suppressClickRef = useRef(false);
  const [isPanning, setIsPanning] = useState(false);

  const handlePanMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = scrollContainerRef.current;
    if (!el) return;

    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, button, a')) return;

    // Do not intercept native dragging on the horizontal/vertical scrollbar tracks
    const rect = el.getBoundingClientRect();
    if (e.clientX > rect.left + el.clientWidth || e.clientY > rect.top + el.clientHeight) {
      return;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const startScrollLeft = el.scrollLeft;
    const startScrollTop = el.scrollTop;
    let moved = false;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 4) {
        moved = true;
        setIsPanning(true);
      }
      if (moved) {
        el.scrollLeft = startScrollLeft - dx;
        el.scrollTop = startScrollTop - dy;
      }
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('blur', handleMouseUp);
      setIsPanning(false);
      if (moved) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('blur', handleMouseUp);
  };

  const handleWheelScroll = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const hasHorizontalOverflow = el.scrollWidth > el.clientWidth + 2;
    const hasVerticalOverflow = el.scrollHeight > el.clientHeight + 2;

    if (hasHorizontalOverflow && (e.shiftKey || (!hasVerticalOverflow && Math.abs(e.deltaY) > 0))) {
      el.scrollLeft += e.deltaY;
    }
  };

  const effectiveAwards = useMemo(
    () =>
      liveResume.awards ??
      profile.entriesByCategory.honors.slice(0, 4).map((h) => ({
        title: h.title || h.meta,
        year: h.right,
      })),
    [liveResume.awards, profile.entriesByCategory.honors]
  );

  const effectiveAwardsPeriod = liveResume.awardsPeriod ?? '近三年（2024—2026）';
  const effectiveSummary = liveResume.summary ?? DEFAULT_SELF_EVAL;
  const skillLines = useMemo(() => parseSkillLines(liveResume.skills), [liveResume.skills]);

  const itemsByCategory: Record<MiddleCategoryKey, ResumeExperience[]> = useMemo(
    () => ({
      projects: liveResume.projects || [],
      experiences: liveResume.experiences || [],
      campus: liveResume.campus || [],
    }),
    [liveResume.projects, liveResume.experiences, liveResume.campus]
  );

  const [pagePlans, setPagePlans] = useState<PagePlan[]>([
    {
      includeTop: true,
      middleGroups: CATEGORY_META.filter((c) => itemsByCategory[c.key].length > 0).map((c) => ({
        category: c.key,
        continued: false,
        indices: itemsByCategory[c.key].map((_, idx) => idx),
      })),
      includeBottom: true,
    },
  ]);

  // Measure actual rendered block heights in offscreen A4 inner width and split cleanly across A4 pages
  useLayoutEffect(() => {
    const container = measureRef.current;
    if (!container) return;

    const topEl = container.querySelector<HTMLElement>('[data-measure="top"]');
    const bottomEl = container.querySelector<HTMLElement>('[data-measure="bottom"]');
    const topHeight = topEl ? topEl.offsetHeight : 0;
    const bottomHeight = bottomEl ? bottomEl.offsetHeight : 0;

    const headerHeights: Record<MiddleCategoryKey, number> = {
      projects:
        container.querySelector<HTMLElement>('[data-measure="header-projects"]')?.offsetHeight || 24,
      experiences:
        container.querySelector<HTMLElement>('[data-measure="header-experiences"]')?.offsetHeight ||
        24,
      campus:
        container.querySelector<HTMLElement>('[data-measure="header-campus"]')?.offsetHeight || 24,
    };

    const pages: PagePlan[] = [{ includeTop: true, middleGroups: [], includeBottom: false }];
    let usedHeight = topHeight + 8;

    const addItemToPage = (
      page: PagePlan,
      cat: MiddleCategoryKey,
      idx: number,
      continued: boolean
    ) => {
      const existing = page.middleGroups.find((g) => g.category === cat);
      if (existing) {
        existing.indices.push(idx);
      } else {
        page.middleGroups.push({ category: cat, continued, indices: [idx] });
      }
    };

    CATEGORY_META.forEach(({ key }) => {
      const list = itemsByCategory[key];
      if (list.length === 0 && !isEditingResume) return;

      if (list.length === 0 && isEditingResume) {
        const hdrH = headerHeights[key];
        if (usedHeight + hdrH + 8 > PAGE_CONTENT_BUDGET && pages[pages.length - 1].middleGroups.length > 0) {
          pages.push({ includeTop: false, middleGroups: [], includeBottom: false });
          usedHeight = 0;
        }
        pages[pages.length - 1].middleGroups.push({ category: key, continued: false, indices: [] });
        usedHeight += hdrH + 10;
        return;
      }

      list.forEach((_, idx) => {
        const itemEl = container.querySelector<HTMLElement>(
          `[data-measure="item-${key}-${idx}"]`
        );
        const itemH = itemEl ? itemEl.offsetHeight : 120;
        const currentPage = pages[pages.length - 1];
        const hasCategoryOnCurrentPage = currentPage.middleGroups.some((g) => g.category === key);
        const headerNeed = hasCategoryOnCurrentPage ? 0 : headerHeights[key] + 6;
        const gapNeed = usedHeight > 0 ? 8 : 0;

        if (usedHeight + gapNeed + headerNeed + itemH <= PAGE_CONTENT_BUDGET) {
          addItemToPage(currentPage, key, idx, false);
          usedHeight += gapNeed + headerNeed + itemH;
        } else {
          const isContinued = idx > 0;
          const nextPage: PagePlan = { includeTop: false, middleGroups: [], includeBottom: false };
          addItemToPage(nextPage, key, idx, isContinued);
          pages.push(nextPage);
          usedHeight = headerHeights[key] + 6 + itemH;
        }
      });
    });

    const lastPage = pages[pages.length - 1];
    if (usedHeight + 12 + bottomHeight <= PAGE_CONTENT_BUDGET) {
      lastPage.includeBottom = true;
    } else {
      pages.push({
        includeTop: false,
        middleGroups: [],
        includeBottom: true,
      });
    }

    const nextKey = JSON.stringify(pages);
    setPagePlans((prev) => (JSON.stringify(prev) === nextKey ? prev : pages));
  }, [liveResume, effectiveAwards, effectiveAwardsPeriod, effectiveSummary, itemsByCategory, isEditingResume]);

  useEffect(() => {
    onPageCountChange?.(pagePlans.length);
  }, [pagePlans.length, onPageCountChange]);

  const updateExperienceField = (
    cat: MiddleCategoryKey,
    idx: number,
    updater: (item: ResumeExperience) => ResumeExperience,
    msg?: string
  ) => {
    onUpdateLiveResume((draft) => {
      const currentList = draft[cat] || [];
      return {
        ...draft,
        [cat]: currentList.map((item, i) => (i === idx ? updater(item) : item)),
      };
    }, msg);
  };

  const addExperienceItem = (cat: MiddleCategoryKey) => {
    const meta = CATEGORY_META.find((c) => c.key === cat)!;
    onUpdateLiveResume(
      (draft) => ({
        ...draft,
        [cat]: [
          ...(draft[cat] || []),
          {
            title: meta.emptyTitle,
            period: '2025.06—2025.09',
            desc: '简述项目/经历背景、目标规模与你的核心角色。',
            bullets: ['核心职责：简述关键动作、协作方法与实际交付成果。'],
            tags: ['关键词 1', '关键词 2', '关键词 3'],
          },
        ],
      }),
      `已添加${meta.label}`
    );
  };

  const removeExperienceItem = (cat: MiddleCategoryKey, idx: number) => {
    onUpdateLiveResume(
      (draft) => ({
        ...draft,
        [cat]: (draft[cat] || []).filter((_, i) => i !== idx),
      }),
      '已删除该条经历'
    );
  };

  const getSectionTitle = (key: string, fallback: string) =>
    liveResume.sectionTitles?.[key]?.trim() || fallback;

  const updateSectionTitle = (key: string, nextTitle: string, fallback: string) => {
    const trimmed = nextTitle.trim();
    onUpdateLiveResume((draft) => {
      const nextTitles = { ...(draft.sectionTitles || {}) };
      if (!trimmed || trimmed === fallback) {
        delete nextTitles[key];
      } else {
        nextTitles[key] = trimmed;
      }
      return {
        ...draft,
        sectionTitles: Object.keys(nextTitles).length > 0 ? nextTitles : undefined,
      };
    }, '已更新表头标题');
  };

  // Render Top Section (基础信息 + 教育背景)
  const renderTopSection = (interactive: boolean) => (
    <div data-measure={interactive ? undefined : 'top'} className="flex flex-col gap-2">
      {/* Basic Info Header */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col min-w-0 flex-1">
          {interactive ? (
            <InlineEditableText
              as="h2"
              ariaLabel="姓名"
              value={liveResume.name}
              forceEdit={isEditingResume}
              placeholder="填写姓名"
              onCommit={(val) =>
                onUpdateLiveResume(
                  (draft) => ({ ...draft, name: val.trim() || draft.name }),
                  '已更新姓名'
                )
              }
              className="font-headline text-[24px] leading-[1.15] font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface"
            />
          ) : (
            <h2 className="font-headline text-[24px] leading-[1.15] font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface">
              {liveResume.name}
            </h2>
          )}

          {interactive ? (
            <InlineEditableText
              as="p"
              ariaLabel="求职方向"
              value={liveResume.targetRole}
              forceEdit={isEditingResume}
              placeholder="求职方向：[目标岗位] / [专业方向]"
              onCommit={(val) =>
                onUpdateLiveResume(
                  (draft) => ({ ...draft, targetRole: val.trim() || draft.targetRole }),
                  '已更新求职方向'
                )
              }
              className="mt-1 font-label text-[11.5px] leading-[1.35] font-medium text-cerulean"
            />
          ) : (
            <p className="mt-1 font-label text-[11.5px] leading-[1.35] font-medium text-cerulean">
              {liveResume.targetRole}
            </p>
          )}

          {interactive ? (
            <InlineEditableText
              as="div"
              ariaLabel="基础信息"
              value={liveResume.headerMeta}
              forceEdit={isEditingResume}
              placeholder="25岁 男 · 电话：... · 邮箱：... · 个人网站：..."
              onCommit={(val) =>
                onUpdateLiveResume(
                  (draft) => ({ ...draft, headerMeta: val.trim() }),
                  '已更新基础信息'
                )
              }
              renderFormatted={renderContactMeta}
              className="mt-1.5 font-body text-[10.5px] leading-[1.45] text-light-on-surface dark:text-dark-on-surface"
            />
          ) : (
            <div className="mt-1.5 font-body text-[10.5px] leading-[1.45] text-light-on-surface dark:text-dark-on-surface">
              {renderContactMeta(liveResume.headerMeta)}
            </div>
          )}
        </div>

        <div className="w-[62px] h-[78px] border border-light-outline-variant dark:border-dark-outline-variant shrink-0 overflow-hidden bg-light-surface-container-low">
          <UserAvatar
            profile={profile}
            className="w-full h-full rounded-none"
            textSizeClass="text-title-md"
          />
        </div>
      </header>

      {/* Education Block */}
      {(liveResume.education.length > 0 || isEditingResume) && (
        <section className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2 border-b border-cerulean/55 pb-0.5">
            <div className="flex-1 min-w-0">
              {interactive ? (
                <InlineEditableText
                  as="h3"
                  ariaLabel="教育背景表头"
                  value={getSectionTitle('education', '教育背景')}
                  forceEdit={isEditingResume}
                  placeholder="教育背景"
                  onCommit={(val) => updateSectionTitle('education', val, '教育背景')}
                  className="font-title text-[13px] leading-[1.35] font-medium text-cerulean"
                />
              ) : (
                <h3 className="font-title text-[13px] leading-[1.35] font-medium text-cerulean">
                  {getSectionTitle('education', '教育背景')}
                </h3>
              )}
            </div>
            {interactive && isEditingResume && (
              <button
                type="button"
                onClick={() =>
                  onUpdateLiveResume((draft) => ({
                    ...draft,
                    education: [
                      ...draft.education,
                      { school: '院校名称（简介）', degree: '专业名称 | 学位', period: '2024.9—2027.6' },
                    ],
                  }))
                }
                className="print:hidden inline-flex items-center gap-0.5 font-label text-[10.5px] text-cerulean hover:underline cursor-pointer"
              >
                <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                  add
                </span>
                <span>添加教育</span>
              </button>
            )}
          </div>

          <div className="flex flex-col gap-0.5">
            {liveResume.education.map((edu, i) => (
              <div
                key={i}
                className="grid grid-cols-12 items-baseline gap-2 font-body text-[10.8px] leading-[1.48]"
              >
                <div className="col-span-5 min-w-0">
                  {interactive ? (
                    <InlineEditableText
                      as="span"
                      ariaLabel={`院校 ${i + 1}`}
                      value={edu.school}
                      forceEdit={isEditingResume}
                      placeholder="院校名称"
                      renderFormatted={renderSchoolName}
                      onCommit={(val) =>
                        onUpdateLiveResume(
                          (draft) => ({
                            ...draft,
                            education: draft.education.map((item, idx) =>
                              idx === i ? { ...item, school: val } : item
                            ),
                          }),
                          '已更新教育背景'
                        )
                      }
                      className="block text-light-on-surface dark:text-dark-on-surface"
                    />
                  ) : (
                    <span className="block text-light-on-surface dark:text-dark-on-surface">
                      {renderSchoolName(edu.school)}
                    </span>
                  )}
                </div>

                <div className="col-span-5 min-w-0">
                  {interactive ? (
                    <InlineEditableText
                      as="span"
                      ariaLabel={`专业与学位 ${i + 1}`}
                      value={edu.degree}
                      forceEdit={isEditingResume}
                      placeholder="专业名称 | 学位"
                      onCommit={(val) =>
                        onUpdateLiveResume(
                          (draft) => ({
                            ...draft,
                            education: draft.education.map((item, idx) =>
                              idx === i ? { ...item, degree: val } : item
                            ),
                          }),
                          '已更新教育背景'
                        )
                      }
                      className="block text-light-on-surface dark:text-dark-on-surface"
                    />
                  ) : (
                    <span className="block text-light-on-surface dark:text-dark-on-surface">
                      {edu.degree}
                    </span>
                  )}
                </div>

                <div className="col-span-2 flex items-center justify-end gap-1 min-w-0">
                  {interactive ? (
                    <InlineEditableText
                      as="span"
                      ariaLabel={`时间 ${i + 1}`}
                      value={edu.period}
                      forceEdit={isEditingResume}
                      alignRight
                      placeholder="起止时间"
                      onCommit={(val) =>
                        onUpdateLiveResume(
                          (draft) => ({
                            ...draft,
                            education: draft.education.map((item, idx) =>
                              idx === i ? { ...item, period: val } : item
                            ),
                          }),
                          '已更新教育背景'
                        )
                      }
                      className="block text-right font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap"
                    />
                  ) : (
                    <span className="block text-right font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap">
                      {edu.period}
                    </span>
                  )}
                  {interactive && isEditingResume && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLiveResume(
                          (draft) => ({
                            ...draft,
                            education: draft.education.filter((_, idx) => idx !== i),
                          }),
                          '已删除该条教育背景'
                        )
                      }
                      title="删除该条教育背景"
                      className="print:hidden text-light-on-surface-variant hover:text-light-error cursor-pointer shrink-0"
                    >
                      <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                        close
                      </span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );

  // Render Category Section Header
  const renderCategoryHeader = (
    cat: MiddleCategoryKey,
    continued: boolean,
    interactive: boolean
  ) => {
    const meta = CATEGORY_META.find((c) => c.key === cat)!;
    const baseTitle = getSectionTitle(cat, meta.label);
    const titleKey = continued ? `${cat}_continued` : cat;
    const defaultTitle = continued ? `${baseTitle}（续）` : meta.label;
    const displayTitle = continued ? getSectionTitle(titleKey, defaultTitle) : baseTitle;

    return (
      <div
        data-measure={interactive ? undefined : `header-${cat}`}
        className="flex items-center justify-between gap-2 border-b border-cerulean/55 pb-0.5 mb-1"
      >
        <div className="flex-1 min-w-0">
          {interactive ? (
            <InlineEditableText
              as="h3"
              ariaLabel={`${meta.label}表头`}
              value={displayTitle}
              forceEdit={isEditingResume}
              placeholder={defaultTitle}
              onCommit={(val) => updateSectionTitle(titleKey, val, defaultTitle)}
              className="font-title text-[13px] leading-[1.35] font-medium text-cerulean"
            />
          ) : (
            <h3 className="font-title text-[13px] leading-[1.35] font-medium text-cerulean">
              {displayTitle}
            </h3>
          )}
        </div>
        {interactive && isEditingResume && !continued && (
          <button
            type="button"
            onClick={() => addExperienceItem(cat)}
            className="print:hidden inline-flex items-center gap-0.5 font-label text-[10.5px] text-cerulean hover:underline cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
              add
            </span>
            <span>添加{baseTitle}</span>
          </button>
        )}
      </div>
    );
  };

  // Render Single Experience Item (项目 / 实习 / 校园)
  const renderExperienceItem = (
    cat: MiddleCategoryKey,
    item: ResumeExperience,
    idx: number,
    showDashedDivider: boolean,
    interactive: boolean
  ) => {
    const bullets = item.bullets || [];
    const tags = item.tags || [];

    return (
      <div
        key={`${cat}-${idx}`}
        data-measure={interactive ? undefined : `item-${cat}-${idx}`}
        className={`flex flex-col gap-0.5 ${
          showDashedDivider ? 'border-b border-dashed border-cerulean/40 pb-2' : 'pb-0.5'
        }`}
      >
        {/* Title + Period */}
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex-1 min-w-0">
            {interactive ? (
              <InlineEditableText
                as="h4"
                ariaLabel={`经历标题 ${idx + 1}`}
                value={item.title}
                forceEdit={isEditingResume}
                placeholder="名称 | 担任角色"
                onCommit={(val) =>
                  updateExperienceField(cat, idx, (prev) => ({ ...prev, title: val }), '已更新标题')
                }
                className="font-title text-[11.8px] leading-[1.38] font-bold text-light-on-surface dark:text-dark-on-surface"
              />
            ) : (
              <h4 className="font-title text-[11.8px] leading-[1.38] font-bold text-light-on-surface dark:text-dark-on-surface">
                {item.title}
              </h4>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {interactive ? (
              <InlineEditableText
                as="span"
                ariaLabel={`起止时间 ${idx + 1}`}
                value={item.period}
                forceEdit={isEditingResume}
                alignRight
                placeholder="起止时间"
                onCommit={(val) =>
                  updateExperienceField(
                    cat,
                    idx,
                    (prev) => ({ ...prev, period: val }),
                    '已更新时间'
                  )
                }
                className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums"
              />
            ) : (
              <span className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {item.period}
              </span>
            )}
            {interactive && isEditingResume && (
              <button
                type="button"
                onClick={() => removeExperienceItem(cat, idx)}
                title="删除该条经历"
                className="print:hidden text-light-on-surface-variant hover:text-light-error cursor-pointer"
              >
                <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                  close
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Summary Line */}
        {(item.desc || (interactive && isEditingResume)) &&
          (interactive ? (
            <InlineEditableText
              as="p"
              ariaLabel={`背景概述 ${idx + 1}`}
              value={item.desc}
              forceEdit={isEditingResume}
              multiline
              placeholder="简述背景、规模或核心职责..."
              onCommit={(val) =>
                updateExperienceField(cat, idx, (prev) => ({ ...prev, desc: val }), '已更新概述')
              }
              className="font-body text-[10.2px] leading-[1.45] text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty"
            />
          ) : (
            <p className="font-body text-[10.2px] leading-[1.45] text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
              {item.desc}
            </p>
          ))}

        {/* Structured Bullets */}
        {(bullets.length > 0 || (interactive && isEditingResume)) && (
          <div className="mt-0.5 flex flex-col gap-0.5">
            {bullets.map((bullet, bi) => (
              <div
                key={bi}
                className="flex items-start gap-1 font-body text-[10.2px] leading-[1.46] text-light-on-surface dark:text-dark-on-surface"
              >
                <span className="text-cerulean shrink-0 select-none">•</span>
                <div className="flex-1 min-w-0">
                  {interactive ? (
                    <SplitLeadBodyRow
                      value={bullet}
                      forceEdit={isEditingResume}
                      leadPlaceholder="加粗标题"
                      bodyPlaceholder="描述工作内容与成果..."
                      leadWidthClass="w-[94px]"
                      ariaLabelPrefix={`要点 ${bi + 1} `}
                      onCommit={(val) =>
                        updateExperienceField(
                          cat,
                          idx,
                          (prev) => ({
                            ...prev,
                            bullets: (prev.bullets || []).map((b, bIdx) =>
                              bIdx === bi ? val : b
                            ),
                          }),
                          '已更新经历要点'
                        )
                      }
                    />
                  ) : (
                    <span className="block text-pretty">{renderBoldColonLead(bullet)}</span>
                  )}
                </div>
                {interactive && isEditingResume && (
                  <button
                    type="button"
                    onClick={() =>
                      updateExperienceField(cat, idx, (prev) => ({
                        ...prev,
                        bullets: (prev.bullets || []).filter((_, bIdx) => bIdx !== bi),
                      }))
                    }
                    title="删除要点"
                    className="print:hidden text-light-on-surface-variant hover:text-light-error cursor-pointer shrink-0 mt-0.5"
                  >
                    <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                      close
                    </span>
                  </button>
                )}
              </div>
            ))}

            {interactive && isEditingResume && (
              <button
                type="button"
                onClick={() =>
                  updateExperienceField(cat, idx, (prev) => ({
                    ...prev,
                    bullets: [...(prev.bullets || []), '职责名称：补充具体行动与量化成果。'],
                  }))
                }
                className="print:hidden self-start inline-flex items-center gap-0.5 text-[10px] text-cerulean hover:underline cursor-pointer pl-3"
              >
                <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                  add
                </span>
                <span>添加要点</span>
              </button>
            )}
          </div>
        )}

        {/* Centered Keyword Tags Row */}
        {(tags.length > 0 || (interactive && isEditingResume)) && (
          <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
            {interactive && isEditingResume ? (
              <InlineEditableText
                as="span"
                ariaLabel="关键词标签（用逗号分隔）"
                value={tags.join('，')}
                forceEdit
                placeholder="关键词1，关键词2，关键词3"
                onCommit={(val) =>
                  updateExperienceField(
                    cat,
                    idx,
                    (prev) => ({
                      ...prev,
                      tags: val
                        .split(/[，,、]/)
                        .map((t) => t.trim())
                        .filter(Boolean),
                    }),
                    '已更新关键词'
                  )
                }
                className="text-center font-label text-[9.5px] text-cerulean"
              />
            ) : (
              tags.map((tag, ti) => (
                <span
                  key={ti}
                  className="px-2 py-0.5 rounded-[4px] bg-[#EAF2F8] dark:bg-cerulean/20 text-[#2B6E99] dark:text-[#93C5FD] font-label text-[9.5px] leading-tight font-medium"
                >
                  {tag}
                </span>
              ))
            )}
          </div>
        )}
      </div>
    );
  };

  // Render Bottom Footer Section (专业技能 + 荣誉奖项 + 自我评价)
  const renderBottomSection = (interactive: boolean) => (
    <div
      data-measure={interactive ? undefined : 'bottom'}
      className="grid grid-cols-12 gap-4 pt-2 border-t border-dashed border-cerulean/40"
    >
      {/* Left 5 cols: 专业技能（语言、证书、技能） */}
      <section className="col-span-5 flex flex-col gap-1">
        <div className="border-b border-cerulean/55 pb-0.5">
          {interactive ? (
            <InlineEditableText
              as="h3"
              ariaLabel="专业技能表头"
              value={getSectionTitle('skills', '专业技能')}
              forceEdit={isEditingResume}
              placeholder="专业技能"
              onCommit={(val) => updateSectionTitle('skills', val, '专业技能')}
              className="font-title text-[13px] leading-[1.35] font-medium text-cerulean"
            />
          ) : (
            <h3 className="font-title text-[13px] leading-[1.35] font-medium text-cerulean">
              {getSectionTitle('skills', '专业技能')}
            </h3>
          )}
        </div>
        {interactive ? (
          <div className="flex flex-col gap-0.5">
            {skillLines.map((line, idx) => (
              <div
                key={idx}
                className="flex items-start gap-1 font-body text-[10px] leading-[1.46] text-light-on-surface dark:text-dark-on-surface"
              >
                <span className="text-cerulean shrink-0 select-none">•</span>
                <div className="flex-1 min-w-0">
                  <SplitLeadBodyRow
                    value={line}
                    forceEdit={isEditingResume}
                    leadPlaceholder="技能类目"
                    bodyPlaceholder="填写掌握工具、语言或证书..."
                    leadWidthClass="w-[62px]"
                    ariaLabelPrefix={`技能 ${idx + 1} `}
                    onCommit={(val) => {
                      const nextSkills = skillLines
                        .map((item, sIdx) => (sIdx === idx ? val : item))
                        .filter((item) => item.trim())
                        .join('\n');
                      onUpdateLiveResume((draft) => ({ ...draft, skills: nextSkills }), '已更新专业技能');
                    }}
                  />
                </div>
                {isEditingResume && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextSkills = skillLines.filter((_, sIdx) => sIdx !== idx).join('\n');
                      onUpdateLiveResume((draft) => ({ ...draft, skills: nextSkills }), '已删除该项技能');
                    }}
                    title="删除技能项"
                    className="print:hidden text-light-on-surface-variant hover:text-light-error cursor-pointer shrink-0 mt-0.5"
                  >
                    <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                      close
                    </span>
                  </button>
                )}
              </div>
            ))}
            {isEditingResume && (
              <button
                type="button"
                onClick={() => {
                  const nextSkills = [...skillLines, '技能类目：填写工具与实践经验。'].join('\n');
                  onUpdateLiveResume((draft) => ({ ...draft, skills: nextSkills }), '已添加技能项');
                }}
                className="print:hidden self-start inline-flex items-center gap-0.5 text-[10px] text-cerulean hover:underline cursor-pointer pl-3 mt-0.5"
              >
                <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                  add
                </span>
                <span>添加技能</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-0.5">
            {skillLines.map((line, idx) => (
              <div
                key={idx}
                className="flex items-start gap-1 font-body text-[10px] leading-[1.46] text-light-on-surface dark:text-dark-on-surface"
              >
                <span className="text-cerulean shrink-0 select-none">•</span>
                <span className="flex-1 min-w-0 text-pretty">{renderBoldColonLead(line)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Right 7 cols: 荣誉奖项 + 自我评价 */}
      <section className="col-span-7 flex flex-col gap-2">
        {(effectiveAwards.length > 0 || (interactive && isEditingResume)) && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 border-b border-cerulean/55 pb-0.5">
              <div className="flex items-baseline gap-1 flex-1 min-w-0">
                <div className={isEditingResume ? 'w-20 shrink-0' : 'shrink-0'}>
                  {interactive ? (
                    <InlineEditableText
                      as="h3"
                      ariaLabel="荣誉奖项表头"
                      value={getSectionTitle('awards', '荣誉奖项')}
                      forceEdit={isEditingResume}
                      placeholder="荣誉奖项"
                      onCommit={(val) => updateSectionTitle('awards', val, '荣誉奖项')}
                      className="font-title text-[13px] leading-[1.35] font-medium text-cerulean"
                    />
                  ) : (
                    <h3 className="font-title text-[13px] leading-[1.35] font-medium text-cerulean">
                      {getSectionTitle('awards', '荣誉奖项')}
                    </h3>
                  )}
                </div>
                {effectiveAwardsPeriod &&
                  (interactive ? (
                    <InlineEditableText
                      as="span"
                      ariaLabel="获奖时间范围"
                      value={`| ${effectiveAwardsPeriod}`}
                      forceEdit={isEditingResume}
                      onCommit={(val) =>
                        onUpdateLiveResume(
                          (draft) => ({
                            ...draft,
                            awardsPeriod: val.replace(/^\|\s*/, '').trim() || undefined,
                          }),
                          '已更新奖项周期'
                        )
                      }
                      className="font-title text-[12px] font-medium text-cerulean"
                    />
                  ) : (
                    <span className="font-title text-[12px] font-medium text-cerulean">
                      | {effectiveAwardsPeriod}
                    </span>
                  ))}
              </div>
              {interactive && isEditingResume && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLiveResume((draft) => ({
                      ...draft,
                      awards: [...effectiveAwards, { title: '荣誉奖项名称', year: '2025' }],
                    }))
                  }
                  className="print:hidden inline-flex items-center gap-0.5 font-label text-[10.5px] text-cerulean hover:underline cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                    add
                  </span>
                  <span>添加奖项</span>
                </button>
              )}
            </div>

            <div className="flex flex-col gap-0.5">
              {effectiveAwards.map((award, i) => (
                <div
                  key={i}
                  className="flex items-baseline justify-between gap-2 font-body text-[10px] leading-[1.46] text-light-on-surface dark:text-dark-on-surface"
                >
                  <div className="flex items-start gap-1 flex-1 min-w-0">
                    <span className="text-cerulean shrink-0 select-none">•</span>
                    {interactive ? (
                      <InlineEditableText
                        as="span"
                        ariaLabel={`奖项名称 ${i + 1}`}
                        value={award.title.replace(/^\s*•\s*/, '')}
                        forceEdit={isEditingResume}
                        placeholder="奖项名称"
                        onCommit={(val) =>
                          onUpdateLiveResume(
                            (draft) => ({
                              ...draft,
                              awards: effectiveAwards.map((item, idx) =>
                                idx === i ? { ...item, title: val } : item
                              ),
                            }),
                            '已更新荣誉奖项'
                          )
                        }
                        className="flex-1 min-w-0 truncate"
                      />
                    ) : (
                      <span className="flex-1 min-w-0 truncate">
                        {award.title.replace(/^\s*•\s*/, '')}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {interactive ? (
                      <InlineEditableText
                        as="span"
                        ariaLabel={`获奖年份 ${i + 1}`}
                        value={award.year}
                        forceEdit={isEditingResume}
                        alignRight
                        placeholder="年份"
                        onCommit={(val) =>
                          onUpdateLiveResume(
                            (draft) => ({
                              ...draft,
                              awards: effectiveAwards.map((item, idx) =>
                                idx === i ? { ...item, year: val } : item
                              ),
                            }),
                            '已更新荣誉奖项'
                          )
                        }
                        className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums"
                      />
                    ) : (
                      <span className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {award.year}
                      </span>
                    )}
                    {interactive && isEditingResume && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLiveResume(
                            (draft) => ({
                              ...draft,
                              awards: effectiveAwards.filter((_, idx) => idx !== i),
                            }),
                            '已删除该条奖项'
                          )
                        }
                        title="删除奖项"
                        className="print:hidden text-light-on-surface-variant hover:text-light-error cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                          close
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 自我评价 */}
        <div className="flex flex-col gap-1">
          <div className="border-b border-cerulean/55 pb-0.5">
            {interactive ? (
              <InlineEditableText
                as="h3"
                ariaLabel="自我评价表头"
                value={getSectionTitle('summary', '自我评价')}
                forceEdit={isEditingResume}
                placeholder="自我评价"
                onCommit={(val) => updateSectionTitle('summary', val, '自我评价')}
                className="font-title text-[13px] leading-[1.35] font-medium text-cerulean"
              />
            ) : (
              <h3 className="font-title text-[13px] leading-[1.35] font-medium text-cerulean">
                {getSectionTitle('summary', '自我评价')}
              </h3>
            )}
          </div>
          {interactive ? (
            <InlineEditableText
              as="p"
              ariaLabel="自我评价"
              value={effectiveSummary}
              forceEdit={isEditingResume}
              multiline
              placeholder="简述个人核心优势与工作风格..."
              onCommit={(val) =>
                onUpdateLiveResume(
                  (draft) => ({ ...draft, summary: val.trim() || undefined }),
                  '已更新自我评价'
                )
              }
              className="font-body text-[10px] leading-[1.52] text-light-on-surface dark:text-dark-on-surface whitespace-pre-line text-pretty"
            />
          ) : (
            <p className="font-body text-[10px] leading-[1.52] text-light-on-surface dark:text-dark-on-surface whitespace-pre-line text-pretty">
              {effectiveSummary}
            </p>
          )}
        </div>
      </section>
    </div>
  );

  return (
    <>
      {/* Hidden offscreen A4 height measurer (exact 508px A4 content width, non-interactive) */}
      <div
        ref={measureRef}
        aria-hidden="true"
        style={{ width: `${A4_INNER_WIDTH}px` }}
        className="fixed -left-[9999px] top-0 pointer-events-none invisible flex flex-col gap-2"
      >
        {renderTopSection(false)}
        {CATEGORY_META.map(({ key }) => (
          <React.Fragment key={key}>
            {renderCategoryHeader(key, false, false)}
            {itemsByCategory[key].map((item, idx) =>
              renderExperienceItem(key, item, idx, true, false)
            )}
          </React.Fragment>
        ))}
        {renderBottomSection(false)}
      </div>

      {/* Visible A4 Pages Container (Side-by-side when 2+ pages, visible horizontal scrollbar + drag-to-pan) */}
      <div
        ref={scrollContainerRef}
        onMouseDown={handlePanMouseDown}
        onWheel={handleWheelScroll}
        onClickCapture={(e) => {
          if (suppressClickRef.current) {
            e.stopPropagation();
            e.preventDefault();
            suppressClickRef.current = false;
          }
        }}
        title="支持横向滚动翻页，长按鼠标左键可拖拽画布移动"
        className={`flex-1 w-full min-h-0 overflow-x-scroll overflow-y-auto resume-preview-scroll overscroll-contain py-1 px-1 pb-2 ${
          isPanning ? 'cursor-grabbing select-none [&_*]:cursor-grabbing!' : 'cursor-grab'
        }`}
      >
        <div
          id="printable-resume-sheet"
          style={{ zoom: zoomScale / 100 }}
          className={`flex flex-row items-start gap-5 w-max min-w-full ${
            pagePlans.length === 1 ? 'justify-center' : 'justify-start px-2'
          }`}
        >
          {pagePlans.map((plan, pageIdx) => (
            <article
              key={`a4-page-${pageIdx}`}
              aria-label={`简历第 ${pageIdx + 1} 页（A4）`}
              style={{
                width: `${A4_WIDTH}px`,
                height: `${A4_HEIGHT}px`,
                padding: `${A4_PAD_Y}px ${A4_PAD_X}px`,
              }}
              className="resume-a4-page relative shrink-0 bg-light-surface-container-lowest dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col overflow-hidden transition-all"
            >
              {/* Subtle Page Corner Number for Multi-page View */}
              {pagePlans.length > 1 && (
                <span className="print:hidden absolute top-2 right-3 font-mono text-[9.5px] text-light-on-surface-variant/60 dark:text-dark-on-surface-variant/60 tabular-nums select-none">
                  {pageIdx + 1} / {pagePlans.length}
                </span>
              )}

              <div className="flex-1 min-h-0 flex flex-col gap-2">
                {plan.includeTop && renderTopSection(true)}

                {plan.middleGroups.map((group, gIdx) => {
                  const list = itemsByCategory[group.category];
                  return (
                    <section key={`${group.category}-${gIdx}`} className="flex flex-col">
                      {renderCategoryHeader(group.category, group.continued, true)}
                      <div className="flex flex-col gap-2">
                        {group.indices.map((itemIdx, pos) => {
                          const item = list[itemIdx];
                          if (!item) return null;
                          const isLastInGroup = pos === group.indices.length - 1;
                          const isLastGroupOnPage = gIdx === plan.middleGroups.length - 1;
                          const showDashed = !(isLastInGroup && isLastGroupOnPage && plan.includeBottom);
                          return renderExperienceItem(
                            group.category,
                            item,
                            itemIdx,
                            showDashed,
                            true
                          );
                        })}
                      </div>
                    </section>
                  );
                })}

                {plan.includeBottom && <div className="mt-auto">{renderBottomSection(true)}</div>}
              </div>
            </article>
          ))}
        </div>
      </div>
    </>
  );
};
