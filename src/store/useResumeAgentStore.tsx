import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AppSettings,
  AppView,
  AttachmentItem,
  AttachmentLinkCard,
  BasicCard,
  BasicField,
  CategoryEntry,
  CategoryKey,
  ChatFolder,
  ChatSession,
  GeneratedResume,
  UserProfile,
} from '../types/app';
import { deriveChatBadge } from '../utils/chatBadge';
import { undoResumeDraftEdit } from '../utils/resumeEditing';
import { createDefaultResumeDraft, getVisibleResumeDraft } from '../utils/resumePrefill';
import {
  AVATAR_URL,
  LEGACY_AVATAR_URL,
  CATEGORY_CONFIGS,
  INITIAL_CHAT_FOLDERS,
  INITIAL_CHAT_SESSIONS,
  INITIAL_PROFILES,
  INITIAL_RESUMES,
  INITIAL_SETTINGS,
} from '../data/seedData';

const STORAGE_KEY = 'resume_agent_workspace_v24';

function sanitizeSettings(settings: Partial<AppSettings> | undefined): AppSettings {
  const source = settings || {};
  return {
    aiEnabled: typeof source.aiEnabled === 'boolean' ? source.aiEnabled : INITIAL_SETTINGS.aiEnabled,
    aiProvider: source.aiProvider === 'deepseek' ? 'deepseek' : INITIAL_SETTINGS.aiProvider,
    aiMode: typeof source.aiMode === 'string' ? source.aiMode : INITIAL_SETTINGS.aiMode,
    aiProtocol: typeof source.aiProtocol === 'string' ? source.aiProtocol : INITIAL_SETTINGS.aiProtocol,
    aiBaseUrl: 'https://api.deepseek.com',
    aiModelId: typeof source.aiModelId === 'string' ? source.aiModelId : INITIAL_SETTINGS.aiModelId,
    aiRememberApiConsent: typeof source.aiRememberApiConsent === 'boolean' ? source.aiRememberApiConsent : INITIAL_SETTINGS.aiRememberApiConsent,
    aiAvatarId: typeof source.aiAvatarId === 'string' ? source.aiAvatarId : INITIAL_SETTINGS.aiAvatarId,
    aiAvatarCustomUrl: typeof source.aiAvatarCustomUrl === 'string' ? source.aiAvatarCustomUrl : undefined,
    lastBackupDate: typeof source.lastBackupDate === 'string' ? source.lastBackupDate : INITIAL_SETTINGS.lastBackupDate,
  };
}

interface PersistedState {
  theme: 'light' | 'dark';
  activeView: AppView;
  activeProfileId: string;
  activeCategory: CategoryKey;
  profiles: UserProfile[];
  chatFolders: ChatFolder[];
  chatSessions: ChatSession[];
  activeChatId: string;
  resumes: GeneratedResume[];
  activeResumeId: string;
  settings: AppSettings;
}

function hydrateProfilesWithSeedDefaults(profiles: UserProfile[]): UserProfile[] {
  const seedById = new Map(INITIAL_PROFILES.map((p) => [p.id, p]));
  return profiles.map((profile) => {
    const seedProfile = seedById.get(profile.id);
    if (!seedProfile) return profile;

    const nextEntriesByCategory = { ...profile.entriesByCategory };
    (['internships', 'campus', 'projects'] as const).forEach((cat) => {
      const seedEntries = seedProfile.entriesByCategory[cat];
      const seedEntryMap = new Map(seedEntries.map((e) => [e.id, e]));
      nextEntriesByCategory[cat] = (profile.entriesByCategory[cat] || []).map((entry) => {
        const seedEntry = seedEntryMap.get(entry.id);
        if (!seedEntry) return entry;
        return {
          ...entry,
          tags: entry.tags && entry.tags.length > 0 ? entry.tags : seedEntry.tags,
          bullets: entry.bullets && entry.bullets.length > 0 ? entry.bullets : seedEntry.bullets,
        };
      });
    });

    return {
      ...profile,
      avatarUrl: profile.avatarUrl === LEGACY_AVATAR_URL ? AVATAR_URL : profile.avatarUrl,
      attachments: profile.attachments.map((item) => item.imgSrc === LEGACY_AVATAR_URL ? { ...item, imgSrc: AVATAR_URL } : item),
      entriesByCategory: nextEntriesByCategory,
    };
  });
}

function loadInitialState(): PersistedState {
  const fallback: PersistedState = {
    theme: 'light',
    activeView: 'home',
    activeProfileId: INITIAL_PROFILES[0].id,
    activeCategory: 'basic',
    profiles: INITIAL_PROFILES,
    chatFolders: INITIAL_CHAT_FOLDERS,
    chatSessions: INITIAL_CHAT_SESSIONS,
    activeChatId: INITIAL_CHAT_SESSIONS[0].id,
    resumes: INITIAL_RESUMES,
    activeResumeId: INITIAL_RESUMES[0].id,
    settings: INITIAL_SETTINGS,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const hydratedProfiles = parsed.profiles?.length
      ? hydrateProfilesWithSeedDefaults(parsed.profiles)
      : fallback.profiles;
    const hasFoldersField = Array.isArray(parsed.chatFolders);
    const hydratedFolders = hasFoldersField ? parsed.chatFolders! : fallback.chatFolders;
    const rawChats = parsed.chatSessions?.length ? parsed.chatSessions : fallback.chatSessions;
    const hydratedChats = hasFoldersField
      ? rawChats
      : rawChats.map((c) =>
          c.group === 'saved' && !c.folderId ? { ...c, folderId: 'folder-default' } : c
        );
    const persistedResumes = parsed.resumes?.length ? parsed.resumes : fallback.resumes;
    const existingResumeIds = new Set(persistedResumes.map((r) => r.id));
    const missingSeedResumes = fallback.resumes.filter((r) => !existingResumeIds.has(r.id));
    const hydratedResumes = [...persistedResumes, ...missingSeedResumes];

    return {
      ...fallback,
      ...parsed,
      profiles: hydratedProfiles,
      chatFolders: hydratedFolders,
      chatSessions: hydratedChats,
      resumes: hydratedResumes,
        settings: sanitizeSettings(parsed.settings),
    };
  } catch {
    return fallback;
  }
}

interface StoreContextValue {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  activeView: AppView;
  navigate: (view: AppView, opts?: { category?: CategoryKey; chatId?: string; resumeId?: string }) => void;
  goBack: () => void;
  profiles: UserProfile[];
  activeProfile: UserProfile;
  selectProfile: (profileId: string, nextView?: AppView) => void;
  createProfile: (name?: string, avatarUrl?: string) => UserProfile;
  deleteProfile: (profileId: string) => boolean;
  activeCategory: CategoryKey;
  setActiveCategory: (cat: CategoryKey) => void;
  updateProfileAvatar: (avatarUrl?: string) => void;
  updateBasicFields: (fields: BasicField[]) => void;
  updateBasicCards: (cards: BasicCard[]) => void;
  updateAttachmentCards: (cards: BasicCard[]) => void;
  canUndoProfileAction: boolean;
  undoLastProfileAction: () => boolean;
  addCategoryEntry: (cat: Exclude<CategoryKey, 'basic' | 'attachments'>, entry: Omit<CategoryEntry, 'id'>) => void;
  updateCategoryEntry: (cat: Exclude<CategoryKey, 'basic' | 'attachments'>, entry: CategoryEntry) => void;
  deleteCategoryEntry: (cat: Exclude<CategoryKey, 'basic' | 'attachments'>, entryId: string) => void;
  addLinkCard: (card: Omit<AttachmentLinkCard, 'id'>) => void;
  updateLinkCard: (card: AttachmentLinkCard) => void;
  deleteLinkCard: (id: string) => void;
  addAttachment: (item: Omit<AttachmentItem, 'id'>) => void;
  updateAttachmentItem: (item: AttachmentItem) => void;
  toggleAttachmentLink: (id: string) => void;
  deleteAttachment: (id: string) => void;
  chatFolders: ChatFolder[];
  createChatFolder: (name: string) => ChatFolder;
  renameChatFolder: (folderId: string, name: string) => void;
  deleteChatFolder: (folderId: string) => void;
  assignChatFolder: (chatId: string, folderId?: string) => void;
  chatSessions: ChatSession[];
  activeChat: ChatSession;
  setActiveChatId: (id: string) => void;
  createNewChat: () => ChatSession;
  updateChatSession: (id: string, updater: (prev: ChatSession) => ChatSession) => void;
  deleteChatSession: (id: string) => void;
  duplicateChatSession: (id: string) => ChatSession | null;
  undoLastResumeEdit: (chatId: string) => void;
  resumes: GeneratedResume[];
  activeResume: GeneratedResume;
  setActiveResumeId: (id: string) => void;
  toggleArchiveResume: (id: string) => void;
  saveLiveResumeToLibrary: (chat: ChatSession) => GeneratedResume;
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => void;
  completenessPercent: number;
  categoryCounts: Record<CategoryKey, number>;
  exportMarkdown: () => void;
  exportFullBackup: () => void;
  importFullBackup: (jsonText: string) => boolean;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [historyStack, setHistoryStack] = useState<AppView[]>(['home']);
  const [profileUndoStack, setProfileUndoStack] = useState<UserProfile[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
  }, [state.theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, settings: sanitizeSettings(state.settings) }));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const activeProfile = useMemo(
    () => state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0],
    [state.profiles, state.activeProfileId]
  );

  const activeChat = useMemo(
    () => state.chatSessions.find((c) => c.id === state.activeChatId) || state.chatSessions[0],
    [state.chatSessions, state.activeChatId]
  );

  const activeResume = useMemo(
    () => state.resumes.find((r) => r.id === state.activeResumeId) || state.resumes[0],
    [state.resumes, state.activeResumeId]
  );

  const categoryCounts = useMemo<Record<CategoryKey, number>>(() => {
    const e = activeProfile.entriesByCategory;
    return {
      basic:
        activeProfile.basicFields.length +
        (activeProfile.basicCards || []).reduce((sum, card) => sum + card.fields.length, 0),
      education: e.education.length,
      internships: e.internships.length,
      campus: e.campus.length,
      projects: e.projects.length,
      honors: e.honors.length,
      publications: e.publications.length,
      patents: e.patents.length,
      skills: e.skills.length,
      other: e.other.length,
      attachments:
        activeProfile.attachments.length +
        activeProfile.linkCards.length +
        (activeProfile.attachmentCards || []).length,
    };
  }, [activeProfile]);

  const completenessPercent = useMemo(() => {
    const populatedCats = CATEGORY_CONFIGS.filter((c) => categoryCounts[c.key] > 0).length;
    const filledBasic = activeProfile.basicFields.filter((f) => f.value.trim().length > 0).length;
    const basicRatio = activeProfile.basicFields.length
      ? filledBasic / activeProfile.basicFields.length
      : 0;
    const raw = Math.round(((populatedCats / CATEGORY_CONFIGS.length) * 0.65 + basicRatio * 0.35) * 100);
    return Math.min(100, Math.max(12, raw));
  }, [activeProfile.basicFields, categoryCounts]);

  const toggleTheme = () => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' }));
  };

  const navigate = (
    view: AppView,
    opts?: { category?: CategoryKey; chatId?: string; resumeId?: string }
  ) => {
    setHistoryStack((prev) => (prev[prev.length - 1] === view ? prev : [...prev.slice(-12), view]));
    setState((prev) => ({
      ...prev,
      activeView: view,
      activeCategory: opts?.category ?? prev.activeCategory,
      activeChatId: opts?.chatId ?? prev.activeChatId,
      activeResumeId: opts?.resumeId ?? prev.activeResumeId,
    }));
  };

  const goBack = () => {
    if (historyStack.length > 1) {
      const nextStack = historyStack.slice(0, -1);
      const target = nextStack[nextStack.length - 1];
      setHistoryStack(nextStack);
      setState((prev) => ({ ...prev, activeView: target }));
    } else {
      setState((prev) => ({ ...prev, activeView: 'home' }));
    }
  };

  const updateActiveProfile = (updater: (p: UserProfile) => UserProfile) => {
    setState((prev) => {
      const current = prev.profiles.find((p) => p.id === prev.activeProfileId);
      if (current) {
        const snapshot = JSON.parse(JSON.stringify(current)) as UserProfile;
        setProfileUndoStack((stack) => [...stack.slice(-19), snapshot]);
      }
      return {
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === prev.activeProfileId ? { ...updater(p), lastSyncedAt: '刚刚' } : p
        ),
      };
    });
  };

  const undoLastProfileAction = (): boolean => {
    if (!profileUndoStack.length) return false;
    const previous = profileUndoStack[profileUndoStack.length - 1];
    setProfileUndoStack((stack) => stack.slice(0, -1));
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === previous.id ? previous : p)),
    }));
    return true;
  };

  const selectProfile = (profileId: string, nextView: AppView = 'folder-stack') => {
    setProfileUndoStack([]);
    setState((prev) => ({
      ...prev,
      activeProfileId: profileId,
      activeView: nextView,
    }));
  };

  const createProfile = (customName?: string, avatarUrl?: string): UserProfile => {
    const idx = state.profiles.length + 1;
    const label = customName?.trim() || `Personal ${idx}`;
    const firstChar = Array.from(label)[0]?.toUpperCase() || 'U';
    const newProfile: UserProfile = {
      id: `user-${Date.now()}`,
      name: label,
      initials: firstChar,
      ...(avatarUrl ? { avatarUrl } : {}),
      lastSyncedAt: '刚刚创建',
      basicFields: [
        { id: `f-name-${idx}`, label: '姓名', value: label },
        { id: `f-phone-${idx}`, label: '手机号码', value: '', type: 'tel', mono: true },
        { id: `f-email-${idx}`, label: '电子邮箱', value: '', type: 'email', mono: true },
        { id: `f-city-${idx}`, label: '所在城市', value: '上海' },
      ],
      entriesByCategory: {
        education: [],
        internships: [],
        campus: [],
        projects: [],
        honors: [],
        publications: [],
        patents: [],
        skills: [],
        other: [],
      },
      linkCards: [],
      attachments: [],
    };
    setState((prev) => ({
      ...prev,
      profiles: [...prev.profiles, newProfile],
    }));
    return newProfile;
  };

  const deleteProfile = (profileId: string): boolean => {
    if (state.profiles.length <= 1) return false;
    const exists = state.profiles.some((p) => p.id === profileId);
    if (!exists) return false;
    setProfileUndoStack([]);
    setState((prev) => {
      const nextProfiles = prev.profiles.filter((p) => p.id !== profileId);
      if (!nextProfiles.length) return prev;
      const nextActiveId =
        prev.activeProfileId === profileId ? nextProfiles[0].id : prev.activeProfileId;
      return {
        ...prev,
        profiles: nextProfiles,
        activeProfileId: nextActiveId,
      };
    });
    return true;
  };

  const setActiveCategory = (cat: CategoryKey) => {
    setState((prev) => ({ ...prev, activeCategory: cat }));
  };

  const updateProfileAvatar = (avatarUrl?: string) => {
    updateActiveProfile((p) => {
      const next = { ...p };
      if (avatarUrl) {
        next.avatarUrl = avatarUrl;
      } else {
        delete next.avatarUrl;
      }
      return next;
    });
  };

  const updateBasicFields = (fields: BasicField[]) => {
    updateActiveProfile((p) => ({ ...p, basicFields: fields }));
  };

  const updateBasicCards = (cards: BasicCard[]) => {
    updateActiveProfile((p) => ({ ...p, basicCards: cards }));
  };

  const addCategoryEntry = (
    cat: Exclude<CategoryKey, 'basic' | 'attachments'>,
    entry: Omit<CategoryEntry, 'id'>
  ) => {
    updateActiveProfile((p) => ({
      ...p,
      entriesByCategory: {
        ...p.entriesByCategory,
        [cat]: [{ ...entry, id: `entry-${Date.now()}` }, ...p.entriesByCategory[cat]],
      },
    }));
  };

  const updateCategoryEntry = (
    cat: Exclude<CategoryKey, 'basic' | 'attachments'>,
    entry: CategoryEntry
  ) => {
    updateActiveProfile((p) => ({
      ...p,
      entriesByCategory: {
        ...p.entriesByCategory,
        [cat]: p.entriesByCategory[cat].map((item) => (item.id === entry.id ? entry : item)),
      },
    }));
  };

  const deleteCategoryEntry = (
    cat: Exclude<CategoryKey, 'basic' | 'attachments'>,
    entryId: string
  ) => {
    updateActiveProfile((p) => ({
      ...p,
      entriesByCategory: {
        ...p.entriesByCategory,
        [cat]: p.entriesByCategory[cat].filter((item) => item.id !== entryId),
      },
    }));
  };

  const updateAttachmentCards = (cards: BasicCard[]) => {
    updateActiveProfile((p) => ({ ...p, attachmentCards: cards }));
  };

  const addLinkCard = (card: Omit<AttachmentLinkCard, 'id'>) => {
    updateActiveProfile((p) => ({
      ...p,
      linkCards: [{ ...card, id: `link-${Date.now()}` }, ...p.linkCards],
    }));
  };

  const updateLinkCard = (card: AttachmentLinkCard) => {
    updateActiveProfile((p) => ({
      ...p,
      linkCards: p.linkCards.map((c) => (c.id === card.id ? card : c)),
    }));
  };

  const deleteLinkCard = (id: string) => {
    updateActiveProfile((p) => ({
      ...p,
      linkCards: p.linkCards.filter((c) => c.id !== id),
    }));
  };

  const addAttachment = (item: Omit<AttachmentItem, 'id'>) => {
    updateActiveProfile((p) => ({
      ...p,
      attachments: [{ ...item, id: `att-${Date.now()}` }, ...p.attachments],
    }));
  };

  const updateAttachmentItem = (item: AttachmentItem) => {
    updateActiveProfile((p) => ({
      ...p,
      attachments: p.attachments.map((a) => (a.id === item.id ? item : a)),
    }));
  };

  const toggleAttachmentLink = (id: string) => {
    updateActiveProfile((p) => ({
      ...p,
      attachments: p.attachments.map((a) => (a.id === id ? { ...a, linked: !a.linked } : a)),
    }));
  };

  const deleteAttachment = (id: string) => {
    updateActiveProfile((p) => ({
      ...p,
      attachments: p.attachments.filter((a) => a.id !== id),
    }));
  };

  const setActiveChatId = (id: string) => {
    setState((prev) => ({
      ...prev,
      activeChatId: id,
      chatSessions: prev.chatSessions.map((c) => (c.id === id && c.unread ? { ...c, unread: false } : c)),
    }));
  };

  const createNewChat = (): ChatSession => {
    const nameField = activeProfile.basicFields.find((f) => f.label === '姓名')?.value || activeProfile.name;

    const chatId = `chat-${Date.now()}`;
    const title = `新对话 · ${nameField}`;
    const badge = deriveChatBadge({
      id: chatId,
      title,
      indexHint: state.chatSessions.length,
    });

    const newSession: ChatSession = {
      id: chatId,
      title,
      group: 'today',
      ...badge,
      jdMatchScore: 85,
      templateStyle: '默认模板',
      messages: [
        {
          id: `msg-welcome-${Date.now()}`,
          role: 'assistant',
          text: `已连接「${nameField}」的个人资料库（包含 ${CATEGORY_CONFIGS.length} 类档案）。请告诉我你的目标岗位、期望风格或直接粘贴招聘 JD，我将为你生成与润色定制简历。`,
        },
      ],
      liveResume: createDefaultResumeDraft(activeProfile),
    };
    setState((prev) => ({
      ...prev,
      chatSessions: [newSession, ...prev.chatSessions],
      activeChatId: newSession.id,
      activeView: 'chat',
    }));
    return newSession;
  };

  const updateChatSession = (id: string, updater: (prev: ChatSession) => ChatSession) => {
    setState((prev) => ({
      ...prev,
      chatSessions: prev.chatSessions.map((c) => (c.id === id ? updater(c) : c)),
    }));
  };

  const deleteChatSession = (id: string) => {
    setState((prev) => {
      const remaining = prev.chatSessions.filter((c) => c.id !== id);
      if (remaining.length === 0) {
        const nameField = activeProfile.basicFields.find((f) => f.label === '姓名')?.value || activeProfile.name;
        const fallbackId = `chat-${Date.now()}`;
        const fallbackTitle = `新对话 · ${nameField}`;
        const fallbackBadge = deriveChatBadge({
          id: fallbackId,
          title: fallbackTitle,
          indexHint: 0,
        });
        const fallbackChat: ChatSession = {
          id: fallbackId,
          title: fallbackTitle,
          group: 'today',
          ...fallbackBadge,
          jdMatchScore: 85,
          templateStyle: '默认模板',
          messages: [
            {
              id: `msg-welcome-${Date.now()}`,
              role: 'assistant',
              text: `已连接「${nameField}」的个人资料库。请告诉我你的目标岗位或粘贴招聘 JD，我将为你生成与润色定制简历。`,
            },
          ],
          liveResume: createDefaultResumeDraft(activeProfile),
        };
        return {
          ...prev,
          chatSessions: [fallbackChat],
          activeChatId: fallbackChat.id,
        };
      }
      const nextActiveId = prev.activeChatId === id ? remaining[0].id : prev.activeChatId;
      return {
        ...prev,
        chatSessions: remaining,
        activeChatId: nextActiveId,
      };
    });
  };

  const duplicateChatSession = (id: string): ChatSession | null => {
    const source = state.chatSessions.find((c) => c.id === id);
    if (!source) return null;
    const copy: ChatSession = {
      ...(JSON.parse(JSON.stringify(source)) as ChatSession),
      id: `chat-${Date.now()}`,
      title: `${source.title} (副本)`,
      group: source.group === 'saved' ? 'saved' : 'today',
      archived: false,
      unread: false,
    };
    setState((prev) => ({
      ...prev,
      chatSessions: [copy, ...prev.chatSessions],
      activeChatId: copy.id,
    }));
    return copy;
  };

  const createChatFolder = (name: string): ChatFolder => {
    const trimmed = name.trim() || `文件夹 ${state.chatFolders.length + 1}`;
    const newFolder: ChatFolder = {
      id: `folder-${Date.now()}`,
      name: trimmed,
    };
    setState((prev) => ({
      ...prev,
      chatFolders: [...prev.chatFolders, newFolder],
    }));
    return newFolder;
  };

  const renameChatFolder = (folderId: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      chatFolders: prev.chatFolders.map((f) => (f.id === folderId ? { ...f, name: trimmed } : f)),
    }));
  };

  const deleteChatFolder = (folderId: string) => {
    setState((prev) => ({
      ...prev,
      chatFolders: prev.chatFolders.filter((f) => f.id !== folderId),
      chatSessions: prev.chatSessions.map((c) =>
        c.folderId === folderId ? { ...c, folderId: undefined } : c
      ),
    }));
  };

  const assignChatFolder = (chatId: string, folderId?: string) => {
    setState((prev) => ({
      ...prev,
      chatSessions: prev.chatSessions.map((c) =>
        c.id === chatId ? { ...c, folderId: folderId || undefined } : c
      ),
    }));
  };

  const undoLastResumeEdit = (chatId: string) => {
    setState((prev) => ({
      ...prev,
      chatSessions: prev.chatSessions.map((c) => c.id === chatId ? undoResumeDraftEdit(c) : c),
    }));
  };

  const setActiveResumeId = (id: string) => {
    setState((prev) => ({ ...prev, activeResumeId: id }));
  };

  const toggleArchiveResume = (id: string) => {
    setState((prev) => ({
      ...prev,
      resumes: prev.resumes.map((r) => (r.id === id ? { ...r, archived: !r.archived } : r)),
    }));
  };

  const saveLiveResumeToLibrary = (chat: ChatSession): GeneratedResume => {
    const newId = `resume-${Date.now()}`;
    const visibleDraft = getVisibleResumeDraft(chat.liveResume);
    const saved: GeneratedResume = {
      id: newId,
      category: 'campus',
      categoryLabel: `AI 定制 · ${chat.templateStyle}`,
      templateStyle: chat.templateStyle,
      badgeChar: 'R',
      badgeBgClass: 'bg-cerulean text-light-on-primary',
      statusTag: `JD ${chat.jdMatchScore}%`,
      title: chat.title,
      summary: chat.liveResume.summary || `${chat.liveResume.targetRole} · 由 Resume Agent 实时对话生成。`,
      updatedAt: '刚刚',
      pagesLabel: 'PDF · 1页',
      meta: `成品简历预览 · ${chat.templateStyle}`,
      name: visibleDraft.name,
      avatarUrl: visibleDraft.avatarUrl,
      role: visibleDraft.targetRole,
      contactLine: visibleDraft.headerMeta,
      education: visibleDraft.education,
      projects: [...visibleDraft.experiences, ...visibleDraft.projects].map((p) => ({
        title: p.title,
        period: p.period,
        desc: p.desc,
        tags: p.tags || ['STAR 量化', '核心成果'],
      })),
      skills: visibleDraft.skills,
      awards: (visibleDraft.awards || []).map((award) => ({
        title: `• ${award.title}`,
        year: award.year,
      })),
      selfEval:
        activeProfile.entriesByCategory.other.find((o) => o.meta.includes('自我评价'))?.text ||
        '具备需求分析与系统性思考能力，善于跨团队沟通与多方共识推进。',
    };
    setState((prev) => ({
      ...prev,
      resumes: [saved, ...prev.resumes],
      activeResumeId: saved.id,
    }));
    return saved;
  };

  const updateSettings = (partial: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const exportMarkdown = () => {
    const lines: string[] = [];
    lines.push(`# ${activeProfile.name} — Resume Agent 个人资料库`);
    lines.push('');
    lines.push('## 基本信息');
    activeProfile.basicFields.forEach((f) => {
      lines.push(`- **${f.label}**: ${f.value || '未填写'}`);
    });
    lines.push('');
    CATEGORY_CONFIGS.forEach((cfg) => {
      if (cfg.key === 'basic' || cfg.key === 'attachments') return;
      const list = activeProfile.entriesByCategory[cfg.key];
      lines.push(`## ${cfg.zhName} (${cfg.enName})`);
      if (!list.length) {
        lines.push('- 暂无记录');
      } else {
        list.forEach((item) => {
          lines.push(`### ${item.title || item.meta} (${item.right})`);
          if (item.role) lines.push(`- 角色：${item.role}`);
          lines.push(`- 内容：${item.desc || item.text}`);
          if (item.bullets?.length) {
            item.bullets.forEach((b) => lines.push(`  - ${b}`));
          }
        });
      }
      lines.push('');
    });
    lines.push('## 附件与链接');
    activeProfile.linkCards.forEach((l) => lines.push(`- [${l.title}](${l.url}) — ${l.desc}`));
    activeProfile.attachments.forEach((a) =>
      lines.push(`- ${a.title} (${a.fileType} · ${a.right}) [${a.linked ? '已关联向量库' : '仅本地存档'}]`)
    );

    downloadFile(`ResumeAgent_${activeProfile.name}_Profile.md`, lines.join('\n'), 'text/markdown;charset=utf-8');
    updateSettings({ lastBackupDate: new Date().toISOString().slice(0, 10) });
  };

  const exportFullBackup = () => {
    const payload = JSON.stringify(
      {
        version: '2.4',
        exportedAt: new Date().toISOString(),
        profiles: state.profiles,
        resumes: state.resumes,
        chatFolders: state.chatFolders,
        chatSessions: state.chatSessions,
        settings: state.settings,
      },
      null,
      2
    );
    downloadFile(`ResumeAgent_Backup_${new Date().toISOString().slice(0, 10)}.json`, payload, 'application/json');
    updateSettings({ lastBackupDate: new Date().toISOString().slice(0, 10) });
  };

  const importFullBackup = (jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText);
      if (!Array.isArray(parsed.profiles) || !parsed.profiles.length) return false;
      setState((prev) => ({
        ...prev,
        profiles: parsed.profiles,
        activeProfileId: parsed.profiles[0].id,
        resumes: Array.isArray(parsed.resumes) && parsed.resumes.length ? parsed.resumes : prev.resumes,
        chatFolders: Array.isArray(parsed.chatFolders) ? parsed.chatFolders : prev.chatFolders,
        chatSessions:
          Array.isArray(parsed.chatSessions) && parsed.chatSessions.length ? parsed.chatSessions : prev.chatSessions,
        settings: { ...prev.settings, ...(parsed.settings || {}) },
      }));
      return true;
    } catch {
      return false;
    }
  };

  return (
    <StoreContext.Provider
      value={{
        theme: state.theme,
        toggleTheme,
        activeView: state.activeView,
        navigate,
        goBack,
        profiles: state.profiles,
        activeProfile,
        selectProfile,
        createProfile,
        deleteProfile,
        activeCategory: state.activeCategory,
        setActiveCategory,
        updateProfileAvatar,
        updateBasicFields,
        updateBasicCards,
        updateAttachmentCards,
        canUndoProfileAction: profileUndoStack.length > 0,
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
        chatFolders: state.chatFolders,
        createChatFolder,
        renameChatFolder,
        deleteChatFolder,
        assignChatFolder,
        chatSessions: state.chatSessions,
        activeChat,
        setActiveChatId,
        createNewChat,
        updateChatSession,
        deleteChatSession,
        duplicateChatSession,
        undoLastResumeEdit,
        resumes: state.resumes,
        activeResume,
        setActiveResumeId,
        toggleArchiveResume,
        saveLiveResumeToLibrary,
        settings: state.settings,
        updateSettings,
        completenessPercent,
        categoryCounts,
        exportMarkdown,
        exportFullBackup,
        importFullBackup,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useResumeAgent() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useResumeAgent must be used inside StoreProvider');
  return ctx;
}
