import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useResumeAgent } from '../store/useResumeAgentStore';
import { ChatMessage, ChatSession, LiveResumeDraft, UserProfile } from '../types/app';
import { deriveChatBadge } from '../utils/chatBadge';
import { getVisibleResumeDraft } from '../utils/resumePrefill';
import { AiAssistantAvatar } from './shared/AiAvatar';
import { IconNavRail, RightUtilityStrip } from './shared/AppChrome';
import { deepSeekChat, DeepSeekChatRequest } from '../lib/deepseek';
import resumeAgentPrompt from '../../01-docs/agent.md?raw';
import { buildProjectOnlyContext, mergeProjectScopedResume, resolveAgentRequestScope } from '../utils/agentRequestScope';
import { ModularA4ResumePreview } from './ModularA4ResumePreview';
import { applyResumeDraftEdit } from '../utils/resumeEditing';

const MIN_SIDEBAR_WIDTH = 240;
const DEFAULT_SIDEBAR_WIDTH = 280;
const MAX_SIDEBAR_WIDTH = 420;
type PendingExternalRequest = {
  chatId: string;
  userText: string;
  payload: DeepSeekChatRequest;
  projectTitles?: string[];
};
const API_CONSENT_STORAGE_KEY = 'resume_agent_deepseek_standing_consent_v1';

function readStandingApiConsent(): boolean {
  try {
    return localStorage.getItem(API_CONSENT_STORAGE_KEY) === 'granted';
  } catch {
    return false;
  }
}
const MIN_CHAT_WIDTH = 560;
const MIN_PREVIEW_WIDTH = 380;
const MAX_PREVIEW_WIDTH = 860;
const PREVIEW_WIDTH_STORAGE_KEY = 'chat_preview_width';

function buildProfileSummary(profile: UserProfile): string {
  const basics = profile.basicFields
    .filter((f) => f.value.trim())
    .map((f) => `${f.label}: ${f.value}`)
    .join(', ');
  const edu = profile.entriesByCategory.education
    .map((e) => `${e.title || e.meta} (${e.right}): ${e.text}`)
    .join('; ');
  const intern = profile.entriesByCategory.internships
    .map((e) => `${e.title || e.meta} (${e.right}): ${e.desc || e.text}`)
    .join('; ');
  const proj = profile.entriesByCategory.projects
    .map((e) => `${e.title || e.meta} (${e.right}): ${e.desc || e.text}`)
    .join('; ');
  const skills = profile.entriesByCategory.skills
    .map((e) => `${e.meta}: ${e.text}`)
    .join('; ');

  return `基本信息: ${basics}\n教育背景: ${edu}\n实习经历: ${intern}\n项目经历: ${proj}\n专业技能: ${skills}`;
}

export const ChatWorkspaceView: React.FC = () => {
  const {
    activeProfile,
    chatFolders,
    createChatFolder,
    renameChatFolder,
    deleteChatFolder,
    assignChatFolder,
    chatSessions,
    activeChat,
    setActiveChatId,
    createNewChat,
    updateChatSession,
    deleteChatSession,
    duplicateChatSession,
    undoLastResumeEdit,
    saveLiveResumeToLibrary,
    settings,
    navigate,
  } = useResumeAgent();

  const [inputText, setInputText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [pendingExternalRequest, setPendingExternalRequest] = useState<PendingExternalRequest | null>(null);
  const [hasStandingApiConsent, setHasStandingApiConsent] = useState(readStandingApiConsent);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [showArchivedSection, setShowArchivedSection] = useState(false);
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');
  const [folderPickerChatId, setFolderPickerChatId] = useState<string | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [showHeaderFolderMenu, setShowHeaderFolderMenu] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    chatId: string;
    x: number;
    y: number;
  } | null>(null);
  const [contextSubmenu, setContextSubmenu] = useState<'folder' | 'copy' | null>(null);
  const [renamingChatId, setRenamingChatId] = useState<string | null>(null);
  const [renamingChatTitle, setRenamingChatTitle] = useState('');
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('chat_sidebar_width'));
      if (Number.isFinite(saved) && saved >= MIN_SIDEBAR_WIDTH && saved <= MAX_SIDEBAR_WIDTH) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_SIDEBAR_WIDTH;
  });
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const workspaceSplitRef = useRef<HTMLDivElement>(null);
  const previewSectionRef = useRef<HTMLElement>(null);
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
  const [zoomScale, setZoomScale] = useState<100 | 85 | 75>(100);
  const [isEditingPreviewTitle, setIsEditingPreviewTitle] = useState(false);
  const [previewTitleDraft, setPreviewTitleDraft] = useState('');
  const [isEditingResume, setIsEditingResume] = useState(false);
  const [resumePageCount, setResumePageCount] = useState(1);
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [isNearBottom, setIsNearBottom] = useState(true);

  const handleMessagesScroll = () => {
    const el = messagesScrollRef.current;
    if (!el) return;
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setIsNearBottom(distanceToBottom <= 36);
  };

  const scrollToLatestMessage = (behavior: ScrollBehavior = 'smooth') => {
    const el = messagesScrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior });
    }
    messagesEndRef.current?.scrollIntoView({ behavior, block: 'end' });
    setIsNearBottom(true);
  };

  useEffect(() => {
    setIsEditingPreviewTitle(false);
    setIsEditingResume(false);
    requestAnimationFrame(() => {
      scrollToLatestMessage('auto');
    });
  }, [activeChat.id]);

  useEffect(() => {
    if (isNearBottom) {
      requestAnimationFrame(() => {
        scrollToLatestMessage('smooth');
      });
    }
  }, [activeChat.messages.length, isSending]);

  const currentPreviewTitle =
    activeChat.previewTitle || `实时简历预览 · ${activeChat.templateStyle}`;

  const handleStartPreviewTitleEdit = () => {
    setPreviewTitleDraft(currentPreviewTitle);
    setIsEditingPreviewTitle(true);
  };

  const handleCommitPreviewTitleEdit = () => {
    const trimmed = previewTitleDraft.trim();
    const defaultTitle = `实时简历预览 · ${activeChat.templateStyle}`;
    updateChatSession(activeChat.id, (prev) => ({
      ...prev,
      previewTitle: !trimmed || trimmed === defaultTitle ? undefined : trimmed,
    }));
    setIsEditingPreviewTitle(false);
    if (trimmed && trimmed !== currentPreviewTitle) {
      showToastFeedback('已修改简历预览命名');
    } else if (!trimmed && activeChat.previewTitle) {
      showToastFeedback('已恢复默认命名');
    }
  };

  const showToastFeedback = (message: string, duration = 2200) => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    setStatusFeedback(message);
    feedbackTimerRef.current = window.setTimeout(() => {
      setStatusFeedback(null);
      feedbackTimerRef.current = null;
    }, duration);
  };

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!contextMenu) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        contextMenuRef.current &&
        !contextMenuRef.current.contains(event.target as Node)
      ) {
        setContextMenu(null);
        setContextSubmenu(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setContextMenu(null);
        setContextSubmenu(null);
      }
    };

    const handleWindowBlur = () => {
      setContextMenu(null);
      setContextSubmenu(null);
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [contextMenu]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return chatSessions;
    return chatSessions.filter((c) => c.title.toLowerCase().includes(q));
  }, [chatSessions, searchQuery]);

  const visibleResume = useMemo(
    () => getVisibleResumeDraft(activeChat.liveResume),
    [activeChat.liveResume]
  );
  const updateLiveResume = (
    updater: (draft: LiveResumeDraft) => LiveResumeDraft,
    feedbackMessage?: string
  ) => {
    updateChatSession(activeChat.id, (session) => {
      const current = session.liveResume;
      const next = updater(current);
      const hidden = new Set(current.hiddenProfileContentIds || []);
      const appendHidden = <T extends { sourceId?: string; id?: string }>(
        original: T[] | undefined,
        changed: T[] | undefined,
        fallbackPrefix: string
      ): T[] | undefined => {
        if (!original || !changed) return changed;
        const hiddenEntries = original.filter((entry, index) =>
          hidden.has(entry.sourceId || entry.id || `${fallbackPrefix}:${index}`)
        );
        return [...changed, ...hiddenEntries.filter((entry) => !changed.includes(entry))];
      };
      const safeNext: LiveResumeDraft = {
        ...next,
        name: hidden.has('profile:name') ? current.name : next.name,
        avatarUrl: hidden.has('profile:avatar') ? current.avatarUrl : next.avatarUrl,
        contactFields: appendHidden(current.contactFields, next.contactFields, 'basic'),
        education: appendHidden(current.education, next.education, 'education') || [],
        awards: appendHidden(current.awards, next.awards, 'honors'),
      };
      return applyResumeDraftEdit(session, safeNext);
    });
    if (feedbackMessage) {
      setStatusFeedback(feedbackMessage);
      setTimeout(() => setStatusFeedback(null), 1800);
    }
  };

  const archivedSessions = useMemo(
    () => filteredSessions.filter((c) => Boolean(c.archived)),
    [filteredSessions]
  );
  const sessionsByFolder = useMemo(() => {
    const map: Record<string, ChatSession[]> = {};
    chatFolders.forEach((f) => {
      map[f.id] = [];
    });
    filteredSessions.forEach((c) => {
      if (!c.archived && c.folderId && map[c.folderId]) {
        map[c.folderId].push(c);
      }
    });
    return map;
  }, [filteredSessions, chatFolders]);

  const validFolderIds = useMemo(() => new Set(chatFolders.map((f) => f.id)), [chatFolders]);

  const todaySessions = useMemo(
    () =>
      filteredSessions.filter(
        (c) =>
          !c.archived &&
          (!c.folderId || !validFolderIds.has(c.folderId)) &&
          (c.group === 'today' || c.group === 'saved')
      ),
    [filteredSessions, validFolderIds]
  );
  const yesterdaySessions = useMemo(
    () =>
      filteredSessions.filter(
        (c) => !c.archived && (!c.folderId || !validFolderIds.has(c.folderId)) && c.group === 'yesterday'
      ),
    [filteredSessions, validFolderIds]
  );

  const activeChatFolder = useMemo(
    () => chatFolders.find((f) => f.id === activeChat.folderId),
    [chatFolders, activeChat.folderId]
  );

  const toggleArchiveSession = (sessionId: string) => {
    const target = chatSessions.find((c) => c.id === sessionId);
    updateChatSession(sessionId, (prev) => ({
      ...prev,
      archived: !prev.archived,
    }));
    if (target) {
      showToastFeedback(target.archived ? '已取消归档' : '已归档对话');
    }
  };

  const toggleUnreadSession = (sessionId: string) => {
    const target = chatSessions.find((c) => c.id === sessionId);
    updateChatSession(sessionId, (prev) => ({
      ...prev,
      unread: !prev.unread,
    }));
    if (target) {
      showToastFeedback(target.unread ? '已标记为已读' : '已标记为未读');
    }
  };

  const copyTextToClipboard = async (text: string, feedbackMessage: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      showToastFeedback(feedbackMessage);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        showToastFeedback(feedbackMessage);
      } catch {
        showToastFeedback('复制失败，请手动复制');
      }
    }
  };

  const handleShareSession = (session: ChatSession) => {
    const summaryLines = [
      `【简历对话分享】${session.title}`,
      `目标岗位：${session.liveResume.targetRole || '待定制'}`,
      `模板风格：${session.templateStyle}（JD 匹配 ${session.jdMatchScore}%）`,
      session.liveResume.skills ? `核心技能：${session.liveResume.skills}` : '',
      `链接：${window.location.href}`,
    ]
      .filter(Boolean)
      .join('\n');
    void copyTextToClipboard(summaryLines, '已复制对话分享内容');
  };

  const handleCopySessionTranscript = (session: ChatSession) => {
    const transcript = session.messages
      .map((m) => `${m.role === 'user' ? '我' : 'AI 助手'}：\n${m.text}`)
      .join('\n\n');
    const content = `${session.title}\n${'='.repeat(16)}\n${transcript}`;
    void copyTextToClipboard(content, '已复制完整对话记录');
  };

  const handleDuplicateSession = (sessionId: string) => {
    const duplicated = duplicateChatSession(sessionId);
    if (duplicated) {
      showToastFeedback('已复制为新对话');
    }
  };

  const handleDeleteSession = (sessionId: string) => {
    deleteChatSession(sessionId);
    showToastFeedback('已删除对话');
  };

  const handleStartChatRename = (session: ChatSession) => {
    if (session.folderId) {
      setExpandedFolders((prev) => ({ ...prev, [session.folderId!]: true }));
    }
    setRenamingChatId(session.id);
    setRenamingChatTitle(session.title);
  };

  const handleCommitChatRename = (chatId: string) => {
    const trimmed = renamingChatTitle.trim();
    if (trimmed) {
      updateChatSession(chatId, (prev) => {
        const refreshedBadge = deriveChatBadge({
          id: prev.id,
          title: trimmed,
          templateStyle: prev.templateStyle,
          targetRole: prev.liveResume?.targetRole,
        });
        return {
          ...prev,
          title: trimmed,
          badgeChar: refreshedBadge.badgeChar,
          badgeIcon: refreshedBadge.badgeIcon,
          badgeBgClass: refreshedBadge.badgeBgClass,
        };
      });
      showToastFeedback('已重命名对话');
    }
    setRenamingChatId(null);
  };

  const openChatContextMenu = (e: React.MouseEvent, chatId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const menuWidth = 212;
    const menuHeight = 310;
    const clampedX = Math.max(8, Math.min(e.clientX, window.innerWidth - menuWidth - 8));
    const clampedY = Math.max(8, Math.min(e.clientY, window.innerHeight - menuHeight - 8));
    setContextSubmenu(null);
    setContextMenu({ chatId, x: clampedX, y: clampedY });
  };

  const toggleFolderExpand = (folderId: string) => {
    setExpandedFolders((prev) => ({
      ...prev,
      [folderId]: !(prev[folderId] ?? true),
    }));
  };

  const handleCreateFolderSubmit = () => {
    const created = createChatFolder(newFolderName);
    setExpandedFolders((prev) => ({ ...prev, [created.id]: true }));
    setNewFolderName('');
    setIsCreatingFolder(false);
  };

  const handleCommitFolderRename = (folderId: string) => {
    if (editingFolderName.trim()) {
      renameChatFolder(folderId, editingFolderName);
    }
    setEditingFolderId(null);
  };

  const handleAssignFolder = (chatId: string, folderId?: string) => {
    assignChatFolder(chatId, folderId);
    if (folderId) {
      setExpandedFolders((prev) => ({ ...prev, [folderId]: true }));
      const folderName = chatFolders.find((f) => f.id === folderId)?.name;
      showToastFeedback(folderName ? `已移入「${folderName}」` : '已移动至文件夹');
    } else {
      showToastFeedback('已从文件夹移出');
    }
    setFolderPickerChatId(null);
    setShowHeaderFolderMenu(false);
  };

  const handleCreateAndMoveChat = (chatId: string) => {
    const created = createChatFolder(`文件夹 ${chatFolders.length + 1}`);
    assignChatFolder(chatId, created.id);
    setExpandedFolders((prev) => ({ ...prev, [created.id]: true }));
    setFolderPickerChatId(null);
    setShowHeaderFolderMenu(false);
    showToastFeedback(`已新建「${created.name}」并移入`);
  };

  const renderInlineFolderPicker = (session: ChatSession) => {
    if (folderPickerChatId !== session.id) return null;
    return (
      <div className="mx-gutter-xs mb-gutter-xs p-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-1">
        <span className="px-1 font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
          放入文件夹
        </span>
        {chatFolders.map((folder) => {
          const isCurrent = session.folderId === folder.id;
          return (
            <button
              key={folder.id}
              type="button"
              onClick={() => handleAssignFolder(session.id, isCurrent ? undefined : folder.id)}
              className={`w-full px-2 py-1 rounded flex items-center justify-between gap-1 text-left font-body text-label-sm transition-colors cursor-pointer ${
                isCurrent
                  ? 'bg-cerulean/10 text-cerulean font-medium'
                  : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
              }`}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="material-symbols-outlined text-[14px] shrink-0" aria-hidden="true">
                  folder
                </span>
                <span className="truncate">{folder.name}</span>
              </span>
              {isCurrent && (
                <span className="material-symbols-outlined text-[14px] shrink-0" aria-hidden="true">
                  check
                </span>
              )}
            </button>
          );
        })}
        <div className="flex items-center gap-1 pt-0.5 border-t border-light-outline-variant dark:border-dark-outline-variant">
          <button
            type="button"
            onClick={() => handleCreateAndMoveChat(session.id)}
            className="flex-1 px-2 py-1 rounded text-left font-label text-[11px] text-badge-teal hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              create_new_folder
            </span>
            <span>新建并移入</span>
          </button>
          {session.folderId && (
            <button
              type="button"
              onClick={() => handleAssignFolder(session.id, undefined)}
              className="px-2 py-1 rounded font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
            >
              移出
            </button>
          )}
        </div>
      </div>
    );
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? inputText).trim();
    if (!text || isSending) return;
    const previousMessages = activeChat.messages;
    const scope = resolveAgentRequestScope(text, activeProfile, visibleResume, previousMessages);
    if (scope.kind === 'local' || scope.kind === 'clarify' || scope.kind === 'no-projects') {
      setInputText('');
      const timestamp = Date.now();
      const userMsg: ChatMessage = { id: `msg-user-${timestamp}`, role: 'user', text };
      const assistantMsg: ChatMessage = { id: `msg-local-${timestamp}`, role: 'assistant', text: scope.reply };
      updateChatSession(activeChat.id, (session) => ({
        ...session,
        messages: [...session.messages, userMsg, assistantMsg],
      }));
      return;
    }
    if (!settings.aiEnabled) {
      showToastFeedback('请先在设置中启用全局 AI');
      return;
    }

    const projectTitles = scope.kind === 'projects' ? scope.projectTitles : undefined;
    const projectTaskNeedsTarget = /岗位|JD|职位|求职|应聘|目标/.test(text);
    const userContent = projectTitles
      ? buildProjectOnlyContext(text, projectTitles, activeProfile, visibleResume, projectTaskNeedsTarget)
      : `用户指令：${text}\n\n当前简历模板：${activeChat.templateStyle}\n\n当前个人资料：\n${buildProfileSummary(activeProfile)}\n\n当前简历草稿 JSON：\n${JSON.stringify(visibleResume)}`;
    const conversationMessages: DeepSeekChatRequest['messages'] = [
      { role: 'system', content: resumeAgentPrompt.trim() },
      ...(!projectTitles
        ? previousMessages
            .filter((message) => message.role === 'user' || message.role === 'assistant')
            .map((message) => ({ role: message.role as 'user' | 'assistant', content: message.text }))
        : []),
      { role: 'user', content: userContent },
    ];
    const request: PendingExternalRequest = {
      chatId: activeChat.id,
      userText: text,
      projectTitles,
      payload: {
        model: settings.aiModelId,
        messages: conversationMessages,
        response_format: { type: 'json_object' },
        max_tokens: 8192,
        stream: false,
      },
    };
    if (settings.aiRememberApiConsent && hasStandingApiConsent) {
      void sendApprovedRequest(request);
    } else {
      setPendingExternalRequest(request);
    }
  };

  const sendApprovedRequest = async (request: PendingExternalRequest) => {
    const { chatId: targetChatId, userText: text, payload, projectTitles } = request;
    setPendingExternalRequest(null);
    setInputText('');
    const userMsg: ChatMessage = {
      id: `msg-user-${Date.now()}`,
      role: 'user',
      text,
    };

    updateChatSession(targetChatId, (prev) => ({
      ...prev,
      messages: [...prev.messages, userMsg],
    }));

    setIsSending(true);
    try {
      const data = await deepSeekChat(payload);

      const assistantMsg: ChatMessage = {
        id: `msg-ai-${Date.now()}`,
        role: 'assistant',
        text: data.reply || '已为你生成简历优化建议与内容更新。',
      };

      updateChatSession(targetChatId, (prev) => {
        const nextResume = data.updatedResume
          ? projectTitles
            ? mergeProjectScopedResume(prev.liveResume, data.updatedResume, projectTitles)
            : {
              ...prev.liveResume,
              ...data.updatedResume,
              education: Array.isArray(data.updatedResume.education)
                ? data.updatedResume.education
                : prev.liveResume.education,
              experiences: Array.isArray(data.updatedResume.experiences)
                ? data.updatedResume.experiences
                : prev.liveResume.experiences,
              projects: Array.isArray(data.updatedResume.projects)
                ? data.updatedResume.projects
                : prev.liveResume.projects,
              campus: Array.isArray(data.updatedResume.campus)
                ? data.updatedResume.campus
                : prev.liveResume.campus,
            }
          : prev.liveResume;
        const edited = applyResumeDraftEdit(prev, nextResume);
        return {
          ...edited,
          jdMatchScore:
            typeof data.jdMatchScore === 'number'
              ? Math.min(100, Math.max(0, Math.round(data.jdMatchScore)))
              : prev.jdMatchScore,
          messages: [...prev.messages, assistantMsg],
        };
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'AI 服务暂时不可用，请检查 DeepSeek 配置';
      setInputText(text);
      const errMsg: ChatMessage = {
        id: `msg-err-${Date.now()}`,
        role: 'assistant',
        text: `对话未能完成：${message}`,
        error: true,
      };
      updateChatSession(targetChatId, (prev) => ({
        ...prev,
        messages: [...prev.messages, errMsg],
      }));
    } finally {
      setIsSending(false);
    }
  };

  const approveAndSend = async () => {
    if (!pendingExternalRequest) return;
    if (settings.aiRememberApiConsent) {
      try {
        localStorage.setItem(API_CONSENT_STORAGE_KEY, 'granted');
        setHasStandingApiConsent(true);
      } catch {
        // If consent cannot be stored, this approval applies to this request only.
      }
    }
    await sendApprovedRequest(pendingExternalRequest);
  };

  const cancelExternalRequest = () => {
    if (pendingExternalRequest) setInputText(pendingExternalRequest.userText);
    setPendingExternalRequest(null);
  };

  const handleSaveToLibrary = () => {
    saveLiveResumeToLibrary(activeChat);
    setStatusFeedback('已保存至「已生成简历库」');
    setTimeout(() => setStatusFeedback(null), 2200);
  };

  const handleUndo = () => {
    if (!activeChat.previousResume && !activeChat.resumeUndoStack?.length) {
      setStatusFeedback('暂无可撤销的修改');
      setTimeout(() => setStatusFeedback(null), 1600);
      return;
    }
    undoLastResumeEdit(activeChat.id);
    setStatusFeedback('已撤销上一次简历内容更新');
    setTimeout(() => setStatusFeedback(null), 1800);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const renderSessionBadge = (session: ChatSession) => {
    const resolved =
      session.badgeIcon || session.badgeChar
        ? {
            badgeIcon: session.badgeIcon,
            badgeChar: session.badgeChar,
            badgeBgClass: session.badgeBgClass,
          }
        : deriveChatBadge({
            id: session.id,
            title: session.title,
            templateStyle: session.templateStyle,
            targetRole: session.liveResume?.targetRole,
          });

    if (resolved.badgeIcon) {
      return (
        <span
          className={`w-6 h-6 rounded-full ${
            resolved.badgeBgClass || 'bg-badge-amber text-light-on-surface'
          } flex items-center justify-center shrink-0`}
        >
          <span
            className="material-symbols-outlined text-[14px]! w-[14px]! h-[14px]! leading-none! flex items-center justify-center"
            aria-hidden="true"
          >
            {resolved.badgeIcon}
          </span>
        </span>
      );
    }
    return (
      <span
        className={`w-6 h-6 rounded-full ${
          resolved.badgeBgClass || 'bg-badge-teal text-white'
        } font-label text-label-sm flex items-center justify-center shrink-0`}
      >
        {resolved.badgeChar || 'P'}
      </span>
    );
  };

  return (
    <div className="h-dvh min-h-0 w-full overflow-y-hidden overflow-x-auto flex bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Column 1: Left Navigation (Icon Rail + Conversation Sidebar) */}
      <div className="shrink-0 h-full overflow-hidden flex border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface">
        <IconNavRail activeSection="chat" />

        {/* Left Conversation Sidebar */}
        <aside
          aria-label="对话栏"
          style={{ width: `${sidebarWidth}px` }}
          className="relative shrink-0 h-full overflow-hidden bg-light-surface dark:bg-dark-surface flex flex-col justify-between gap-gutter-sm p-gutter-md"
        >
          <div className="flex-1 flex flex-col gap-gutter-md min-h-0 overflow-y-auto no-scrollbar overscroll-contain">
            {/* Header: 对话 + Search */}
            <div className="flex items-center justify-between px-gutter-xs">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                对话
              </span>
              <button
                type="button"
                onClick={() => setShowSearchInput((v) => !v)}
                aria-label="搜索对话"
                className="w-8 h-8 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center justify-center transition-colors hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  search
                </span>
              </button>
            </div>

            {showSearchInput && (
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索历史对话..."
                className="w-full px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
              />
            )}

            {/* Steel-Blue Full-Width + New Chat Pill */}
            <button
              type="button"
              onClick={createNewChat}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-full bg-cerulean text-white font-label text-label-md transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                add
              </span>
              <span>新建对话</span>
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                auto_awesome
              </span>
            </button>

            {/* Folders Section (replaces Saved Section) */}
            <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
              <div className="flex items-center justify-between px-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <div className="flex items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    folder
                  </span>
                  <span className="font-label text-label-sm">文件夹</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsCreatingFolder((v) => !v);
                    setNewFolderName('');
                  }}
                  title="新建文件夹"
                  aria-label="新建文件夹"
                  className="w-6 h-6 rounded-full hover:bg-light-surface-container dark:hover:bg-dark-surface-container text-badge-teal flex items-center justify-center cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    create_new_folder
                  </span>
                </button>
              </div>

              {isCreatingFolder && (
                <div className="flex items-center gap-1 px-gutter-xs py-1">
                  <input
                    type="text"
                    autoFocus
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCreateFolderSubmit();
                      }
                      if (e.key === 'Escape') {
                        setIsCreatingFolder(false);
                        setNewFolderName('');
                      }
                    }}
                    placeholder="输入文件夹名称..."
                    className="flex-1 min-w-0 px-2 py-1 rounded border border-cerulean bg-light-surface dark:bg-dark-surface text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCreateFolderSubmit}
                    aria-label="确认创建文件夹"
                    className="w-6 h-6 rounded bg-cerulean text-white flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      check
                    </span>
                  </button>
                </div>
              )}

              {chatFolders.length === 0 ? (
                <p className="px-gutter-sm py-1 font-body text-label-sm text-light-on-surface-variant/70 dark:text-dark-on-surface-variant/70">
                  点击右上角新建文件夹分类管理对话
                </p>
              ) : (
                chatFolders.map((folder) => {
                  const folderChats = sessionsByFolder[folder.id] || [];
                  const isExpanded = expandedFolders[folder.id] ?? true;
                  const isEditing = editingFolderId === folder.id;
                  const isDragOver = dragOverFolderId === folder.id;

                  return (
                    <div key={folder.id} className="flex flex-col gap-0.5">
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverFolderId(folder.id);
                        }}
                        onDragLeave={() => {
                          if (dragOverFolderId === folder.id) setDragOverFolderId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverFolderId(null);
                          const droppedChatId = e.dataTransfer.getData('text/plain');
                          if (droppedChatId) {
                            handleAssignFolder(droppedChatId, folder.id);
                          }
                        }}
                        className={`group w-full px-gutter-xs py-gutter-xs rounded-[10px] flex items-center justify-between gap-gutter-xs transition-colors ${
                          isDragOver
                            ? 'ring-1 ring-cerulean bg-cerulean/10'
                            : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
                        }`}
                      >
                        {isEditing ? (
                          <input
                            type="text"
                            autoFocus
                            value={editingFolderName}
                            onChange={(e) => setEditingFolderName(e.target.value)}
                            onBlur={() => handleCommitFolderRename(folder.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleCommitFolderRename(folder.id);
                              }
                              if (e.key === 'Escape') {
                                setEditingFolderId(null);
                              }
                            }}
                            className="flex-1 min-w-0 px-1.5 py-0.5 rounded border border-cerulean bg-light-surface dark:bg-dark-surface text-label-md text-light-on-surface dark:text-dark-on-surface focus:outline-none"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleFolderExpand(folder.id)}
                            title="点击展开/收起，或将对话拖入此文件夹"
                            className="flex-1 min-w-0 flex items-center gap-gutter-xs text-left cursor-pointer"
                          >
                            <span
                              className="material-symbols-outlined text-[15px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                              aria-hidden="true"
                            >
                              {isExpanded ? 'expand_more' : 'chevron_right'}
                            </span>
                            <span
                              className="material-symbols-outlined text-body-md text-cerulean shrink-0"
                              aria-hidden="true"
                            >
                              {isExpanded ? 'folder_open' : 'folder'}
                            </span>
                            <span
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                if (!isExpanded) return;
                                setEditingFolderId(folder.id);
                                setEditingFolderName(folder.name);
                              }}
                              title="双击重命名"
                              className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate"
                            >
                              {folder.name}
                            </span>
                            <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                              ({folderChats.length})
                            </span>
                          </button>
                        )}

                        {!isEditing && (
                          <div className="flex items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingFolderId(folder.id);
                                setEditingFolderName(folder.name);
                              }}
                              title="重命名文件夹"
                              aria-label={`重命名 ${folder.name}`}
                              className="p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-cerulean cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                edit
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteChatFolder(folder.id)}
                              title="删除文件夹（对话将保留在历史列表）"
                              aria-label={`删除 ${folder.name}`}
                              className="p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                delete_outline
                              </span>
                            </button>
                          </div>
                        )}
                      </div>

                      {isExpanded && (
                        <div className="flex flex-col gap-0.5 pl-gutter-md">
                          {folderChats.length === 0 ? (
                            <p className="px-gutter-xs py-1 font-body text-[11px] text-light-on-surface-variant/65 dark:text-dark-on-surface-variant/65">
                              空文件夹（可拖入或移动对话）
                            </p>
                          ) : (
                            folderChats.map((session) => {
                              const isActive = session.id === activeChat.id;
                              const isContextActive = contextMenu?.chatId === session.id;
                              const isRenaming = renamingChatId === session.id;
                              return (
                                <div key={session.id} className="flex flex-col">
                                  <div
                                    draggable={!isRenaming}
                                    onDragStart={(e) => e.dataTransfer.setData('text/plain', session.id)}
                                    onContextMenu={(e) => openChatContextMenu(e, session.id)}
                                    className={`group w-full px-gutter-xs py-gutter-xs rounded-[10px] flex items-center justify-between gap-gutter-xs transition-colors ${
                                      isContextActive
                                        ? 'bg-light-surface-container dark:bg-dark-surface-container ring-1 ring-cerulean/60'
                                        : isActive
                                          ? 'bg-light-surface-container dark:bg-dark-surface-container'
                                          : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
                                    }`}
                                  >
                                    {isRenaming ? (
                                      <input
                                        type="text"
                                        autoFocus
                                        value={renamingChatTitle}
                                        onChange={(e) => setRenamingChatTitle(e.target.value)}
                                        onBlur={() => handleCommitChatRename(session.id)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleCommitChatRename(session.id);
                                          }
                                          if (e.key === 'Escape') {
                                            setRenamingChatId(null);
                                          }
                                        }}
                                        className="flex-1 min-w-0 px-2 py-0.5 rounded border border-cerulean bg-light-surface dark:bg-dark-surface text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none"
                                      />
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setActiveChatId(session.id)}
                                        aria-current={isActive ? 'true' : undefined}
                                        className="flex-1 min-w-0 flex items-center gap-gutter-sm text-left cursor-pointer"
                                      >
                                        {renderSessionBadge(session)}
                                        <span
                                          className={`font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate ${
                                            session.unread ? 'font-semibold' : ''
                                          }`}
                                        >
                                          {session.title}
                                        </span>
                                        {session.unread && (
                                          <span
                                            title="未读对话"
                                            className="w-2 h-2 rounded-full bg-cerulean shrink-0"
                                          />
                                        )}
                                      </button>
                                    )}
                                    {!isRenaming && (
                                      <div className="flex items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setFolderPickerChatId((curr) => (curr === session.id ? null : session.id))
                                          }
                                          title="移动到其他文件夹或移出"
                                          aria-label={`移动 ${session.title} 到文件夹`}
                                          className="p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-cerulean cursor-pointer"
                                        >
                                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                                            drive_file_move
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => toggleArchiveSession(session.id)}
                                          title="归档对话"
                                          aria-label={`归档 ${session.title}`}
                                          className="p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-cerulean cursor-pointer"
                                        >
                                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                                            archive
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteSession(session.id)}
                                          title="删除对话"
                                          aria-label={`删除 ${session.title}`}
                                          className="p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error cursor-pointer"
                                        >
                                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                                            delete_outline
                                          </span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                  {renderInlineFolderPicker(session)}
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Today Section */}
            <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
              <div className="flex items-center justify-between px-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="font-label text-label-sm">今天</span>
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  expand_more
                </span>
              </div>

              {todaySessions.map((session) => {
                const isActive = session.id === activeChat.id;
                const isContextActive = contextMenu?.chatId === session.id;
                const isRenaming = renamingChatId === session.id;
                return (
                  <div key={session.id} className="flex flex-col">
                    <div
                      draggable={!isRenaming}
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', session.id)}
                      onContextMenu={(e) => openChatContextMenu(e, session.id)}
                      className={`group w-full px-gutter-sm py-gutter-xs rounded-[10px] flex items-center justify-between gap-gutter-xs transition-colors ${
                        isContextActive
                          ? 'bg-light-surface-container dark:bg-dark-surface-container ring-1 ring-cerulean/60 font-label text-light-on-surface dark:text-dark-on-surface'
                          : isActive
                            ? 'bg-light-surface-container dark:bg-dark-surface-container font-label text-light-on-surface dark:text-dark-on-surface'
                            : 'font-body text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      {isRenaming ? (
                        <input
                          type="text"
                          autoFocus
                          value={renamingChatTitle}
                          onChange={(e) => setRenamingChatTitle(e.target.value)}
                          onBlur={() => handleCommitChatRename(session.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleCommitChatRename(session.id);
                            }
                            if (e.key === 'Escape') {
                              setRenamingChatId(null);
                            }
                          }}
                          className="flex-1 min-w-0 px-2 py-0.5 rounded border border-cerulean bg-light-surface dark:bg-dark-surface text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveChatId(session.id)}
                          aria-current={isActive ? 'true' : undefined}
                          className="flex-1 min-w-0 flex items-center gap-gutter-sm text-left text-body-sm cursor-pointer"
                        >
                          {renderSessionBadge(session)}
                          <span
                            className={`truncate ${
                              session.unread
                                ? 'font-semibold text-light-on-surface dark:text-dark-on-surface'
                                : ''
                            }`}
                          >
                            {session.title}
                          </span>
                          {session.unread && (
                            <span
                              title="未读对话"
                              className="w-2 h-2 rounded-full bg-cerulean shrink-0"
                            />
                          )}
                        </button>
                      )}
                      {!isRenaming && (
                        <div className="flex items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setFolderPickerChatId((curr) => (curr === session.id ? null : session.id))
                            }
                            title="放入文件夹"
                            aria-label={`将 ${session.title} 放入文件夹`}
                            className="p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-cerulean cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                              drive_file_move
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleArchiveSession(session.id)}
                            title="归档对话"
                            aria-label={`归档 ${session.title}`}
                            className="p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-cerulean cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                              archive
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSession(session.id)}
                            title="删除对话"
                            aria-label={`删除 ${session.title}`}
                            className="p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                              delete_outline
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                    {renderInlineFolderPicker(session)}
                  </div>
                );
              })}
            </div>

            {/* Yesterday Section */}
            <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
              <div className="flex items-center justify-between px-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="font-label text-label-sm">昨天</span>
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  expand_more
                </span>
              </div>

              {yesterdaySessions.map((session) => {
                const isActive = session.id === activeChat.id;
                const isContextActive = contextMenu?.chatId === session.id;
                const isRenaming = renamingChatId === session.id;
                return (
                  <div key={session.id} className="flex flex-col">
                    <div
                      draggable={!isRenaming}
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', session.id)}
                      onContextMenu={(e) => openChatContextMenu(e, session.id)}
                      className={`group w-full px-gutter-sm py-gutter-xs rounded-[10px] flex items-center justify-between gap-gutter-xs transition-colors ${
                        isContextActive
                          ? 'bg-light-surface-container dark:bg-dark-surface-container ring-1 ring-cerulean/60 font-label text-light-on-surface dark:text-dark-on-surface'
                          : isActive
                            ? 'bg-light-surface-container dark:bg-dark-surface-container font-label text-light-on-surface dark:text-dark-on-surface'
                            : 'font-body text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      {isRenaming ? (
                        <input
                          type="text"
                          autoFocus
                          value={renamingChatTitle}
                          onChange={(e) => setRenamingChatTitle(e.target.value)}
                          onBlur={() => handleCommitChatRename(session.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleCommitChatRename(session.id);
                            }
                            if (e.key === 'Escape') {
                              setRenamingChatId(null);
                            }
                          }}
                          className="flex-1 min-w-0 px-2 py-0.5 rounded border border-cerulean bg-light-surface dark:bg-dark-surface text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveChatId(session.id)}
                          className="flex-1 min-w-0 flex items-center gap-gutter-sm text-left text-body-sm cursor-pointer"
                        >
                          {renderSessionBadge(session)}
                          <span
                            className={`truncate ${
                              session.unread
                                ? 'font-semibold text-light-on-surface dark:text-dark-on-surface'
                                : ''
                            }`}
                          >
                            {session.title}
                          </span>
                          {session.unread && (
                            <span
                              title="未读对话"
                              className="w-2 h-2 rounded-full bg-cerulean shrink-0"
                            />
                          )}
                        </button>
                      )}
                      {!isRenaming && (
                        <div className="flex items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setFolderPickerChatId((curr) => (curr === session.id ? null : session.id))
                            }
                            title="放入文件夹"
                            aria-label={`将 ${session.title} 放入文件夹`}
                            className="p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-cerulean cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                              drive_file_move
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleArchiveSession(session.id)}
                            title="归档对话"
                            aria-label={`归档 ${session.title}`}
                            className="p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-cerulean cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                              archive
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSession(session.id)}
                            title="删除对话"
                            aria-label={`删除 ${session.title}`}
                            className="p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                              delete_outline
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                    {renderInlineFolderPicker(session)}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Archived Section + Manage Resumes Pill */}
          <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 shrink-0">
            <div className="flex flex-col gap-gutter-xs">
              <button
                type="button"
                onClick={() => setShowArchivedSection((v) => !v)}
                className="w-full px-gutter-sm py-gutter-xs rounded-[10px] flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    inventory_2
                  </span>
                  <span className="font-label text-label-sm">已归档</span>
                  {archivedSessions.length > 0 && (
                    <span className="font-mono text-[11px] opacity-75 tabular-nums">
                      ({archivedSessions.length})
                    </span>
                  )}
                </div>
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  {showArchivedSection ? 'expand_more' : 'chevron_right'}
                </span>
              </button>

              {showArchivedSection && (
                <div className="max-h-40 overflow-y-auto no-scrollbar flex flex-col gap-0.5">
                  {archivedSessions.length > 0 ? (
                    archivedSessions.map((session) => {
                      const isActive = session.id === activeChat.id;
                      const isContextActive = contextMenu?.chatId === session.id;
                      const isRenaming = renamingChatId === session.id;
                      return (
                        <div
                          key={session.id}
                          onContextMenu={(e) => openChatContextMenu(e, session.id)}
                          className={`group w-full px-gutter-xs py-gutter-xs rounded-[10px] flex items-center justify-between gap-gutter-xs transition-colors ${
                            isContextActive
                              ? 'bg-light-surface-container dark:bg-dark-surface-container ring-1 ring-cerulean/60'
                              : isActive
                                ? 'bg-light-surface-container dark:bg-dark-surface-container'
                                : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
                          }`}
                        >
                          {isRenaming ? (
                            <input
                              type="text"
                              autoFocus
                              value={renamingChatTitle}
                              onChange={(e) => setRenamingChatTitle(e.target.value)}
                              onBlur={() => handleCommitChatRename(session.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleCommitChatRename(session.id);
                                }
                                if (e.key === 'Escape') {
                                  setRenamingChatId(null);
                                }
                              }}
                              className="flex-1 min-w-0 px-2 py-0.5 rounded border border-cerulean bg-light-surface dark:bg-dark-surface text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => setActiveChatId(session.id)}
                              aria-current={isActive ? 'true' : undefined}
                              className="flex-1 min-w-0 flex items-center gap-gutter-sm text-left cursor-pointer"
                            >
                              {renderSessionBadge(session)}
                              <span
                                className={`font-body text-body-sm text-light-on-surface dark:text-dark-on-surface truncate ${
                                  session.unread ? 'font-semibold' : ''
                                }`}
                              >
                                {session.title}
                              </span>
                              {session.unread && (
                                <span
                                  title="未读对话"
                                  className="w-2 h-2 rounded-full bg-cerulean shrink-0"
                                />
                              )}
                            </button>
                          )}
                          {!isRenaming && (
                            <div className="flex items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleArchiveSession(session.id)}
                                title="取消归档"
                                aria-label={`取消归档 ${session.title}`}
                                className="p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-cerulean cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                                  unarchive
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSession(session.id)}
                                title="删除对话"
                                aria-label={`删除 ${session.title}`}
                                className="p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                                  delete_outline
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <p className="px-gutter-sm py-1 font-body text-label-sm text-light-on-surface-variant/70 dark:text-dark-on-surface-variant/70">
                      暂无归档对话
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Outlined Pill */}
          <button
            type="button"
            onClick={() => navigate('resume-library')}
            className="shrink-0 w-full px-gutter-md py-gutter-sm rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md text-center transition-colors hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cerulean cursor-pointer whitespace-nowrap"
          >
            管理我的简历
          </button>

          {/* Right Edge Horizontal Resize Handle */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="拖拽调整对话栏宽度"
            aria-valuemin={MIN_SIDEBAR_WIDTH}
            aria-valuemax={MAX_SIDEBAR_WIDTH}
            aria-valuenow={sidebarWidth}
            title="向右拖拽展示更长对话名称（双击恢复默认宽度）"
            onDoubleClick={() => {
              setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
              try {
                localStorage.setItem('chat_sidebar_width', String(DEFAULT_SIDEBAR_WIDTH));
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
                  localStorage.setItem('chat_sidebar_width', String(finalWidth));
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
      <div
        ref={workspaceSplitRef}
        className="flex-1 h-full overflow-y-hidden flex bg-light-surface dark:bg-dark-surface"
      >
        {/* Column 2: Middle Conversation Workspace */}
        <main
          aria-label="用户对话工作区"
          className={`flex-1 min-w-[560px] h-full overflow-hidden ${
            showPreview ? 'border-r border-light-outline-variant dark:border-dark-outline-variant' : ''
          } bg-light-surface dark:bg-dark-surface flex flex-col justify-between px-6 sm:px-gutter-xl pt-gutter-lg pb-gutter-md gap-gutter-md`}
        >
          {/* Conversation Thread */}
          <div
            className={`${
              showPreview ? 'w-full' : 'max-w-3xl w-full mx-auto'
            } flex-1 min-h-0 flex flex-col gap-gutter-md`}
          >
            <div className="shrink-0 flex flex-nowrap items-center justify-between gap-3 border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
              <div className="flex items-center gap-gutter-sm min-w-0 flex-1">
                <h1 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                  {activeChat.title}
                </h1>
                <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm whitespace-nowrap shrink-0">
                  JD 匹配 {activeChat.jdMatchScore}%
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowHeaderFolderMenu((v) => !v)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-body-sm text-cerulean" aria-hidden="true">
                      folder
                    </span>
                    <span>{activeChatFolder ? activeChatFolder.name : '放入文件夹'}</span>
                  </button>
                  {showHeaderFolderMenu && (
                    <div className="absolute right-0 top-full mt-1 w-48 z-20 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container shadow-md p-1.5 flex flex-col gap-1">
                      {chatFolders.map((folder) => {
                        const isCurrent = activeChat.folderId === folder.id;
                        return (
                          <button
                            key={folder.id}
                            type="button"
                            onClick={() => handleAssignFolder(activeChat.id, isCurrent ? undefined : folder.id)}
                            className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left font-body text-label-sm cursor-pointer ${
                              isCurrent
                                ? 'bg-cerulean/10 text-cerulean font-medium'
                                : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <span className="material-symbols-outlined text-[15px] shrink-0" aria-hidden="true">
                                folder
                              </span>
                              <span className="truncate">{folder.name}</span>
                            </span>
                            {isCurrent && (
                              <span className="material-symbols-outlined text-[15px] shrink-0" aria-hidden="true">
                                check
                              </span>
                            )}
                          </button>
                        );
                      })}
                      <div className="pt-1 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1">
                        <button
                          type="button"
                          onClick={() => handleCreateAndMoveChat(activeChat.id)}
                          className="w-full px-2.5 py-1.5 rounded-lg text-left font-label text-label-sm text-badge-teal hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high cursor-pointer flex items-center gap-1.5"
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            create_new_folder
                          </span>
                          <span>新建文件夹并放入</span>
                        </button>
                        {activeChat.folderId && (
                          <button
                            type="button"
                            onClick={() => handleAssignFolder(activeChat.id, undefined)}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high cursor-pointer"
                          >
                            从当前文件夹移出
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => toggleArchiveSession(activeChat.id)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                    {activeChat.archived ? 'unarchive' : 'archive'}
                  </span>
                  <span>{activeChat.archived ? '取消归档' : '归档'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreview((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-body-sm">
                    {showPreview ? 'visibility_off' : 'splitscreen'}
                  </span>
                  <span>{showPreview ? '隐藏预览' : '显示实时简历'}</span>
                </button>
              </div>
            </div>

            <div
              ref={messagesScrollRef}
              onScroll={handleMessagesScroll}
              className="flex-1 min-h-0 overflow-y-auto no-scrollbar overscroll-contain flex flex-col gap-7 pb-10"
            >
              {activeChat.messages.map((msg) =>
                msg.role === 'user' ? (
                  <div
                    key={msg.id}
                    className="shrink-0 self-end max-w-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container px-4 py-2.5 text-light-on-surface dark:text-dark-on-surface"
                  >
                    <p className="font-body text-[13.5px] leading-[1.75] tracking-[0.02em] text-pretty whitespace-pre-wrap">
                      {msg.text}
                    </p>
                  </div>
                ) : (
                  <div key={msg.id} className="shrink-0 flex items-start gap-gutter-sm">
                    <AiAssistantAvatar
                      aiAvatarId={settings.aiAvatarId}
                      aiAvatarCustomUrl={settings.aiAvatarCustomUrl}
                      isError={Boolean(msg.error)}
                      className="mt-1"
                    />
                    <div className="flex flex-col gap-gutter-md min-w-0 flex-1">
                      <p
                        className={`font-body text-[13.5px] leading-[1.75] tracking-[0.02em] text-pretty whitespace-pre-wrap ${
                          msg.error
                            ? 'text-light-error dark:text-dark-error'
                            : 'text-light-on-surface dark:text-dark-on-surface'
                        }`}
                      >
                        {msg.text}
                      </p>
                    </div>
                  </div>
                )
              )}

              {isSending && (
                <div className="flex items-start gap-gutter-sm">
                  <AiAssistantAvatar
                    aiAvatarId={settings.aiAvatarId}
                    aiAvatarCustomUrl={settings.aiAvatarCustomUrl}
                    isPulsing
                  />
                  <div className="px-3.5 py-2 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    正在结合你的个人档案库与目标要求精炼简历内容…
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} className="h-px shrink-0" aria-hidden="true" />
            </div>
          </div>

          {/* Bottom User Input Bar */}
          <div
            className={`${
              showPreview ? 'w-full' : 'max-w-3xl w-full mx-auto'
            } relative shrink-0 flex flex-col items-center gap-gutter-xs pt-gutter-sm`}
          >
            <button
              type="button"
              onClick={() => scrollToLatestMessage('smooth')}
              aria-label="快速到达最新对话"
              title="回到最新一条对话"
              className={`absolute -top-11 left-1/2 -translate-x-1/2 z-10 w-9 h-9 rounded-full border shadow-md flex items-center justify-center transition-all duration-150 cursor-pointer ${
                isNearBottom
                  ? 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-cerulean hover:border-cerulean hover:bg-light-surface dark:hover:bg-dark-surface-container-high'
                  : 'border-cerulean/60 bg-light-surface-container-lowest dark:bg-dark-surface-container text-cerulean hover:bg-cerulean hover:text-white'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                arrow_downward
              </span>
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="w-full rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md shadow-sm flex flex-col gap-gutter-md"
            >
              <div className="flex items-center gap-gutter-sm px-gutter-xs">
                <span
                  className="material-symbols-outlined text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                  aria-hidden="true"
                >
                  auto_fix_high
                </span>
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  disabled={isSending}
                  placeholder="输入你的经历、目标岗位，或粘贴招聘 JD..."
                  className="w-full border-0 bg-transparent p-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-0"
                />
              </div>

              <div className="flex items-center justify-between gap-gutter-sm relative">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => showToastFeedback('当前使用默认模板')}
                    className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md transition-colors hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low cursor-pointer whitespace-nowrap"
                  >
                    <span>默认模板</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {statusFeedback && (
                    <span className="font-mono text-label-sm text-badge-teal hidden sm:inline">
                      {statusFeedback}
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={isSending || !inputText.trim()}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      arrow_upward
                    </span>
                    <span>{isSending ? '生成中' : '发送'}</span>
                  </button>
                </div>
              </div>
            </form>

            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-center">
              AI 生成内容仅供参考，投递前请核对个人真实履历信息。
            </p>
          </div>
        </main>

        {/* Column 3: Right Full-Height Live Resume Showcase (Resume Library Preview Style) */}
        {showPreview && (
          <section
            ref={previewSectionRef}
            aria-label="简历展示栏"
            style={
              previewWidth !== null
                ? {
                    width: `${previewWidth}px`,
                    maxWidth: `calc(100% - ${MIN_CHAT_WIDTH}px - 112px)`,
                  }
                : undefined
            }
            className={`relative flex min-w-[380px] ${
              previewWidth !== null ? 'shrink-0' : 'flex-1'
            } h-full overflow-hidden bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-md flex-col items-center gap-gutter-sm`}
          >
            {/* Bounded Horizontal Resize Handle */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="拖拽调整右侧简历展示栏宽度"
              aria-valuemin={MIN_PREVIEW_WIDTH}
              aria-valuemax={MAX_PREVIEW_WIDTH}
              aria-valuenow={previewWidth ?? MIN_PREVIEW_WIDTH}
              title={`向左拖拽拉宽预览，向右拖拽拉窄（最小 ${MIN_PREVIEW_WIDTH}px，双击自适应）`}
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

                const workspaceWidth = workspaceSplitRef.current
                  ? Math.round(workspaceSplitRef.current.getBoundingClientRect().width)
                  : 0;
                const maxByChatMinWidth =
                  workspaceWidth > 0
                    ? Math.max(MIN_PREVIEW_WIDTH, workspaceWidth - MIN_CHAT_WIDTH - 112)
                    : MAX_PREVIEW_WIDTH;
                const effectiveMaxPreviewWidth = Math.min(MAX_PREVIEW_WIDTH, maxByChatMinWidth);

                const clampWidth = (clientX: number) =>
                  Math.max(
                    MIN_PREVIEW_WIDTH,
                    Math.min(effectiveMaxPreviewWidth, Math.round(startWidth + (startX - clientX)))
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
              className="flex items-center justify-center w-2 -ml-1 absolute top-0 bottom-0 left-0 z-10 cursor-col-resize group select-none touch-none"
            >
              <span
                className={`w-0.5 h-12 rounded-full transition-colors ${
                  isResizingPreview
                    ? 'bg-cerulean'
                    : 'bg-transparent group-hover:bg-cerulean/70'
                }`}
              />
            </div>

            {/* Preview Toolbar (Three action buttons intentionally omitted) */}
            <div className="w-full shrink-0 flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm min-w-0 flex-1">
                {isEditingPreviewTitle ? (
                  <input
                    type="text"
                    autoFocus
                    aria-label="修改简历预览命名"
                    value={previewTitleDraft}
                    onChange={(e) => setPreviewTitleDraft(e.target.value)}
                    onFocus={(e) => e.currentTarget.select()}
                    onBlur={handleCommitPreviewTitleEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCommitPreviewTitleEdit();
                      }
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        setIsEditingPreviewTitle(false);
                      }
                    }}
                    placeholder={`实时简历预览 · ${activeChat.templateStyle}`}
                    className="min-w-[140px] max-w-[320px] flex-1 px-2.5 py-0.5 rounded-md border border-cerulean bg-light-surface dark:bg-dark-surface font-label text-label-md text-light-on-surface dark:text-dark-on-surface focus:outline-none"
                  />
                ) : (
                  <div className="group flex items-center gap-1 min-w-0">
                    <span
                      onDoubleClick={handleStartPreviewTitleEdit}
                      title="双击或点击右侧图标修改命名"
                      className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate cursor-text"
                    >
                      {currentPreviewTitle}
                    </span>
                    <button
                      type="button"
                      onClick={handleStartPreviewTitleEdit}
                      aria-label="修改简历预览命名"
                      title="修改命名"
                      className="w-6 h-6 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-cerulean transition-colors cursor-pointer shrink-0"
                    >
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                        edit
                      </span>
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setZoomScale((z) => (z === 100 ? 85 : z === 85 ? 75 : 100))}
                  className="px-gutter-sm py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer shrink-0"
                  title="切换右侧简历等比缩放比例（100% / 85% / 75%）"
                >
                  {zoomScale}%
                </button>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0 whitespace-nowrap">
                  A4 · {resumePageCount} 页
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsEditingResume((v) => {
                    if (v) showToastFeedback('已保存简历内容修改', 1600);
                    return !v;
                  });
                }}
                className={`inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-full border font-label text-label-sm transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                  isEditingResume
                    ? 'border-cerulean bg-cerulean text-white hover:opacity-90'
                    : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface'
                }`}
                title="切换整页快速编辑模式，也可直接点击简历任意文字修改"
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  {isEditingResume ? 'check' : 'edit_note'}
                </span>
                <span>{isEditingResume ? '完成编辑' : '编辑内容'}</span>
              </button>
            </div>

            <ModularA4ResumePreview
              profile={activeProfile}
              liveResume={visibleResume}
              zoomScale={zoomScale}
              isEditingResume={isEditingResume}
              onUpdateLiveResume={updateLiveResume}
              onPageCountChange={setResumePageCount}
            />
          </section>
        )}

        {/* Far-Right Spaced Utility Strip */}
        <RightUtilityStrip
          onYellow={() => {
            handleSaveToLibrary();
            handlePrintPdf();
          }}
          yellowIcon="ios_share"
          yellowTitle="保存并导出简历"
          onGreen={handleUndo}
          greenIcon="undo"
          greenTitle="撤销上一步简历更新"
          onRed={() => navigate('home')}
          redTitle="返回引导首页"
          onBlue={() => navigate('settings-ai')}
          blueTitle="AI 与工作区设置"
        />
      </div>

      {/* Floating Right-Click Conversation Context Menu */}
      {contextMenu &&
        (() => {
          const targetSession = chatSessions.find((c) => c.id === contextMenu.chatId);
          if (!targetSession) return null;
          const flipSubmenuLeft = contextMenu.x + 212 + 196 > window.innerWidth;
          const submenuPositionClass = flipSubmenuLeft ? 'right-full mr-1.5' : 'left-full ml-1.5';

          return (
            <div
              ref={contextMenuRef}
              role="menu"
              aria-label={`操作对话 ${targetSession.title}`}
              style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
              className="fixed z-50 w-52 rounded-2xl border border-light-outline-variant/80 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-[#222222] shadow-xl py-1.5 px-1.5 flex flex-col gap-0.5 text-light-on-surface dark:text-dark-on-surface select-none"
            >
              {/* Group 1: Rename / Mark as unread / Move to folder */}
              <button
                type="button"
                role="menuitem"
                onMouseEnter={() => setContextSubmenu(null)}
                onClick={() => {
                  setContextMenu(null);
                  setContextSubmenu(null);
                  handleStartChatRename(targetSession);
                }}
                className="w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-left font-body text-[13px] hover:bg-light-surface-container dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px] opacity-80" aria-hidden="true">
                  edit
                </span>
                <span className="flex-1">重命名</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onMouseEnter={() => setContextSubmenu(null)}
                onClick={() => {
                  toggleUnreadSession(targetSession.id);
                  setContextMenu(null);
                  setContextSubmenu(null);
                }}
                className="w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-left font-body text-[13px] hover:bg-light-surface-container dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px] opacity-80" aria-hidden="true">
                  {targetSession.unread ? 'visibility_off' : 'visibility'}
                </span>
                <span className="flex-1">{targetSession.unread ? '标记为已读' : '标记为未读'}</span>
              </button>

              <div
                className="relative"
                onMouseEnter={() => setContextSubmenu('folder')}
              >
                <button
                  type="button"
                  role="menuitem"
                  aria-haspopup="menu"
                  aria-expanded={contextSubmenu === 'folder'}
                  onClick={() =>
                    setContextSubmenu((curr) => (curr === 'folder' ? null : 'folder'))
                  }
                  className={`w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-left font-body text-[13px] transition-colors cursor-pointer ${
                    contextSubmenu === 'folder'
                      ? 'bg-light-surface-container dark:bg-white/10'
                      : 'hover:bg-light-surface-container dark:hover:bg-white/10'
                  }`}
                >
                  <span className="material-symbols-outlined text-[17px] opacity-80" aria-hidden="true">
                    drive_file_move
                  </span>
                  <span className="flex-1">移动至文件夹</span>
                  <span className="material-symbols-outlined text-[16px] opacity-65" aria-hidden="true">
                    chevron_right
                  </span>
                </button>

                {contextSubmenu === 'folder' && (
                  <div
                    role="menu"
                    className={`absolute top-0 ${submenuPositionClass} w-48 rounded-2xl border border-light-outline-variant/80 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-[#222222] shadow-xl py-1.5 px-1.5 flex flex-col gap-0.5 z-50`}
                  >
                    {chatFolders.map((folder) => {
                      const isCurrent = targetSession.folderId === folder.id;
                      return (
                        <button
                          key={folder.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            handleAssignFolder(targetSession.id, isCurrent ? undefined : folder.id);
                            setContextMenu(null);
                            setContextSubmenu(null);
                          }}
                          className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left font-body text-[13px] transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-cerulean/10 text-cerulean font-medium'
                              : 'hover:bg-light-surface-container dark:hover:bg-white/10'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="material-symbols-outlined text-[16px] opacity-80 shrink-0" aria-hidden="true">
                              folder
                            </span>
                            <span className="truncate">{folder.name}</span>
                          </span>
                          {isCurrent && (
                            <span className="material-symbols-outlined text-[15px] shrink-0" aria-hidden="true">
                              check
                            </span>
                          )}
                        </button>
                      );
                    })}

                    <div className="my-1 border-t border-light-outline-variant/60 dark:border-white/10" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        handleCreateAndMoveChat(targetSession.id);
                        setContextMenu(null);
                        setContextSubmenu(null);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-xl flex items-center gap-2 text-left font-body text-[13px] text-badge-teal hover:bg-light-surface-container dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        create_new_folder
                      </span>
                      <span>新建并移入</span>
                    </button>

                    {targetSession.folderId && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          handleAssignFolder(targetSession.id, undefined);
                          setContextMenu(null);
                          setContextSubmenu(null);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-xl flex items-center gap-2 text-left font-body text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          folder_off
                        </span>
                        <span>移出文件夹</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="my-1 border-t border-light-outline-variant/60 dark:border-white/10" />

              {/* Group 2: Share / Copy */}
              <button
                type="button"
                role="menuitem"
                onMouseEnter={() => setContextSubmenu(null)}
                onClick={() => {
                  handleShareSession(targetSession);
                  setContextMenu(null);
                  setContextSubmenu(null);
                }}
                className="w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-left font-body text-[13px] hover:bg-light-surface-container dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px] opacity-80" aria-hidden="true">
                  ios_share
                </span>
                <span className="flex-1">分享</span>
              </button>

              <div
                className="relative"
                onMouseEnter={() => setContextSubmenu('copy')}
              >
                <button
                  type="button"
                  role="menuitem"
                  aria-haspopup="menu"
                  aria-expanded={contextSubmenu === 'copy'}
                  onClick={() =>
                    setContextSubmenu((curr) => (curr === 'copy' ? null : 'copy'))
                  }
                  className={`w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-left font-body text-[13px] transition-colors cursor-pointer ${
                    contextSubmenu === 'copy'
                      ? 'bg-light-surface-container dark:bg-white/10'
                      : 'hover:bg-light-surface-container dark:hover:bg-white/10'
                  }`}
                >
                  <span className="material-symbols-outlined text-[17px] opacity-80" aria-hidden="true">
                    content_copy
                  </span>
                  <span className="flex-1">复制</span>
                  <span className="material-symbols-outlined text-[16px] opacity-65" aria-hidden="true">
                    chevron_right
                  </span>
                </button>

                {contextSubmenu === 'copy' && (
                  <div
                    role="menu"
                    className={`absolute top-0 ${submenuPositionClass} w-44 rounded-2xl border border-light-outline-variant/80 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-[#222222] shadow-xl py-1.5 px-1.5 flex flex-col gap-0.5 z-50`}
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        handleDuplicateSession(targetSession.id);
                        setContextMenu(null);
                        setContextSubmenu(null);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-xl flex items-center gap-2 text-left font-body text-[13px] hover:bg-light-surface-container dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] opacity-80" aria-hidden="true">
                        file_copy
                      </span>
                      <span>复制为新对话</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        handleCopySessionTranscript(targetSession);
                        setContextMenu(null);
                        setContextSubmenu(null);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-xl flex items-center gap-2 text-left font-body text-[13px] hover:bg-light-surface-container dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] opacity-80" aria-hidden="true">
                        notes
                      </span>
                      <span>复制对话记录</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        void copyTextToClipboard(targetSession.title, '已复制对话标题');
                        setContextMenu(null);
                        setContextSubmenu(null);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-xl flex items-center gap-2 text-left font-body text-[13px] hover:bg-light-surface-container dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] opacity-80" aria-hidden="true">
                        title
                      </span>
                      <span>复制标题</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="my-1 border-t border-light-outline-variant/60 dark:border-white/10" />

              {/* Group 3: Archive / Delete */}
              <button
                type="button"
                role="menuitem"
                onMouseEnter={() => setContextSubmenu(null)}
                onClick={() => {
                  toggleArchiveSession(targetSession.id);
                  setContextMenu(null);
                  setContextSubmenu(null);
                }}
                className="w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-left font-body text-[13px] hover:bg-light-surface-container dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px] opacity-80" aria-hidden="true">
                  {targetSession.archived ? 'unarchive' : 'archive'}
                </span>
                <span className="flex-1">{targetSession.archived ? '取消归档' : '归档'}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onMouseEnter={() => setContextSubmenu(null)}
                onClick={() => {
                  handleDeleteSession(targetSession.id);
                  setContextMenu(null);
                  setContextSubmenu(null);
                }}
                className="w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-left font-body text-[13px] text-light-error dark:text-[#F27873] hover:bg-light-error/10 dark:hover:bg-[#F27873]/15 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                  delete_outline
                </span>
                <span className="flex-1">删除</span>
              </button>
            </div>
          );
        })()}

      {pendingExternalRequest && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-5">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="model-consent-title"
            className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-xl bg-light-surface dark:bg-dark-surface shadow-2xl border border-light-outline-variant dark:border-dark-outline-variant"
          >
            <header className="px-6 py-4 border-b border-light-outline-variant dark:border-dark-outline-variant">
              <h2 id="model-consent-title" className="font-title text-title-lg">发送内容至 DeepSeek？</h2>
              <p className="mt-1 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                接收方：DeepSeek API（api.deepseek.com）。只有选择“同意并发送”后才会联网；API Key 通过本机 Rust 后端附加，不会显示在下方内容中。
              </p>
              {settings.aiRememberApiConsent && (
                <p className="mt-2 text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                  当前设置为首次确认后自动发送。同意后，本机将记住此授权，后续简历对话不再逐次询问。可在 AI 设置中关闭并恢复逐次确认。
                </p>
              )}
            </header>
            <div className="px-6 py-4 overflow-y-auto">
              <p className="mb-2 font-label text-label-md">本次请求的完整内容</p>
              <pre className="max-h-[48vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 text-xs leading-relaxed font-mono">{JSON.stringify(pendingExternalRequest.payload, null, 2)}</pre>
            </div>
            <footer className="px-6 py-4 border-t border-light-outline-variant dark:border-dark-outline-variant flex justify-end gap-3">
              <button type="button" onClick={cancelExternalRequest} className="px-5 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant">
                取消
              </button>
              <button type="button" onClick={() => void approveAndSend()} className="px-5 py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary">
                同意并发送
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* Lightweight Toast Notification for Menu & Action Feedback */}
      {statusFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-[#222222] shadow-lg font-label text-label-sm text-light-on-surface dark:text-dark-on-surface flex items-center gap-2 pointer-events-none"
        >
          <span className="w-2 h-2 rounded-full bg-badge-teal shrink-0" />
          <span>{statusFeedback}</span>
        </div>
      )}
    </div>
  );
};

