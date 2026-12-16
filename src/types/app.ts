export type AppView =
  | 'home'
  | 'user-select'
  | 'folder-stack'
  | 'folder-detail'
  | 'profile-library'
  | 'chat'
  | 'resume-library'
  | 'settings-ai'
  | 'settings-export'
  | 'settings-templates';

export type CategoryKey =
  | 'basic'
  | 'education'
  | 'internships'
  | 'campus'
  | 'projects'
  | 'honors'
  | 'publications'
  | 'patents'
  | 'skills'
  | 'other'
  | 'attachments';

export interface BasicField {
  id: string;
  label: string;
  value: string;
  type?: 'text' | 'tel' | 'email';
  mono?: boolean;
}

export interface BasicCard {
  id: string;
  title: string;
  fields: BasicField[];
}

export interface CategoryEntry {
  id: string;
  meta: string;
  title?: string;
  right: string;
  role?: string;
  status?: string;
  text: string;
  desc?: string;
  bullets?: string[];
  tags?: string[];
  fields?: BasicField[];
}

export interface AttachmentLinkCard {
  id: string;
  title: string;
  badge: string;
  url: string;
  desc: string;
  icon: string;
  fields?: BasicField[];
}

export interface AttachmentItem {
  id: string;
  meta: string;
  title: string;
  isFolder?: boolean;
  fileType: 'FOLDER' | 'PDF' | 'PPT' | 'IMG' | 'DOC' | 'ZIP';
  icon: string;
  category: string;
  files?: string[];
  right: string;
  date?: string;
  linked: boolean;
  imgSrc?: string;
  desc?: string;
  bullets?: string[];
  ftypeKey: string;
  fields?: BasicField[];
}

export interface CategoryConfig {
  key: CategoryKey;
  zhName: string;
  enName: string;
  code: string;
  icon: string;
  folderColorClass: string;
  boardClass: string;
  tabSide: 'left' | 'center';
  textLight: boolean;
  cardType?: 'standard' | 'experience' | 'attachment';
  subtitle: string;
  stackSummary: string;
  stackMeta: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  checklist?: string[];
  followUps?: string[];
  error?: boolean;
}

export interface ResumeEducation {
  sourceId?: string;
  school: string;
  degree: string;
  period: string;
  detail?: string;
}

export interface ResumeExperience {
  id?: string;
  sourceId?: string;
  title: string;
  period: string;
  desc: string;
  bullets?: string[];
  tags?: string[];
}

export interface ResumeContact {
  id: string;
  label: string;
  value: string;
}

export interface ResumeAward {
  sourceId?: string;
  title: string;
  year: string;
}

export interface LiveResumeDraft {
  name: string;
  avatarUrl?: string;
  contactFields?: ResumeContact[];
  awards?: ResumeAward[];
  hiddenProfileContentIds?: string[];
  targetRole: string;
  headerMeta: string;
  education: ResumeEducation[];
  experiences: ResumeExperience[];
  projects: ResumeExperience[];
  campus?: ResumeExperience[];
  skills: string;
  awardsPeriod?: string;
  summary?: string;
  sectionTitles?: Record<string, string>;
}

export interface ChatFolder {
  id: string;
  name: string;
}

export interface ChatSession {
  id: string;
  title: string;
  previewTitle?: string;
  group: 'saved' | 'today' | 'yesterday';
  folderId?: string;
  archived?: boolean;
  unread?: boolean;
  badgeChar?: string;
  badgeIcon?: string;
  badgeBgClass?: string;
  jdMatchScore: number;
  templateStyle: string;
  messages: ChatMessage[];
  liveResume: LiveResumeDraft;
  previousResume?: LiveResumeDraft | null;
  resumeUndoStack?: LiveResumeDraft[];
}

export interface GeneratedResume {
  id: string;
  category: 'campus' | 'experienced' | 'draft';
  categoryLabel: string;
  templateStyle?: string;
  archived?: boolean;
  badgeChar?: string;
  badgeIcon?: string;
  badgeBgClass: string;
  statusTag: string;
  title: string;
  summary: string;
  updatedAt: string;
  pagesLabel: string;
  meta: string;
  name: string;
  avatarUrl?: string;
  role: string;
  contactLine: string;
  education: ResumeEducation[];
  projects: {
    title: string;
    period: string;
    desc: string;
    tags: string[];
  }[];
  skills: string;
  awards: { title: string; year: string }[];
  selfEval: string;
}

export interface UserProfile {
  id: string;
  name: string;
  initials: string;
  avatarUrl?: string;
  basicFields: BasicField[];
  basicCards?: BasicCard[];
  attachmentCards?: BasicCard[];
  entriesByCategory: Record<Exclude<CategoryKey, 'basic' | 'attachments'>, CategoryEntry[]>;
  linkCards: AttachmentLinkCard[];
  attachments: AttachmentItem[];
  lastSyncedAt: string;
}

export interface AppSettings {
  aiEnabled: boolean;
  aiProvider: 'gemini' | 'deepseek' | 'openai' | 'zhipu';
  aiMode: string;
  aiProtocol: string;
  aiBaseUrl: string;
  aiModelId: string;
  aiRememberApiConsent: boolean;
  aiAvatarId?: string;
  aiAvatarCustomUrl?: string;
  exportSavePath?: string;
  lastBackupDate: string;
}
