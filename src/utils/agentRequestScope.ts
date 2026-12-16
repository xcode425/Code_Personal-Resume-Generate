import { ChatMessage, LiveResumeDraft, UserProfile } from '../types/app';

export type AgentRequestScope =
  | { kind: 'local'; reply: string }
  | { kind: 'clarify'; reply: string }
  | { kind: 'no-projects'; reply: string }
  | { kind: 'projects'; projectTitles: string[] }
  | { kind: 'general' };

function normalizeText(value: string): string {
  return value.toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
}

function projectTitles(profile: UserProfile, draft: LiveResumeDraft): string[] {
  return Array.from(new Set([
    ...profile.entriesByCategory.projects
      .map((entry) => (entry.title || '').trim())
      .filter(Boolean),
    ...draft.projects.map((project) => project.title.trim()).filter(Boolean),
  ]));
}

function titleMatchesMessage(title: string, normalizedMessage: string): boolean {
  const normalizedTitle = normalizeText(title);
  return normalizedTitle.length >= 2 && normalizedMessage.includes(normalizedTitle);
}

function isGreetingOrIdentity(text: string): boolean {
  return /^(?:(?:你好|您好|嗨|哈喽|hello|hi)[\s，,。.!！?？]*)?(?:(?:请问)?你(?:是谁|是什么|是|能做什么|可以做什么|做什么)[\s，,。.!！?？]*)?$/i.test(text.trim());
}

function asksForProjectCollection(text: string): boolean {
  return /全部|所有|各个|分别|有哪些|列出|列举|盘点/.test(text);
}

function refersToCurrentProject(text: string): boolean {
  return /这个项目|该项目|这段项目|这段经历|上面这个|刚才这个|继续|再改|再简|更简|缩短|精简|润色|改得|调整一下/.test(text);
}

function findRecentProjectTitles(
  messages: ChatMessage[],
  titles: string[],
): string[] {
  for (const message of messages.slice(-6).reverse()) {
    const normalizedMessage = normalizeText(message.text);
    const matches = titles.filter((title) => titleMatchesMessage(title, normalizedMessage));
    if (matches.length > 0) return matches;
  }
  return [];
}

export function resolveAgentRequestScope(
  text: string,
  profile: UserProfile,
  draft: LiveResumeDraft,
  history: ChatMessage[],
): AgentRequestScope {
  if (isGreetingOrIdentity(text)) {
    return {
      kind: 'local',
      reply: '你好，我是简历编辑助手，可以帮你整理经历、分析岗位要求、起草或修改简历。你想先做什么？',
    };
  }

  const titles = projectTitles(profile, draft);
  const normalizedMessage = normalizeText(text);
  const directMatches = titles.filter((title) => titleMatchesMessage(title, normalizedMessage));
  const mentionsProject = /项目|项目经历|项目经验/.test(text);
  const recentMatches = refersToCurrentProject(text) ? findRecentProjectTitles(history, titles) : [];
  const projectFocused = mentionsProject || directMatches.length > 0 || recentMatches.length > 0;

  if (!projectFocused) return { kind: 'general' };

  if (asksForProjectCollection(text) || (/比较|对比/.test(text) && directMatches.length === 0)) {
    return titles.length > 0
      ? { kind: 'projects', projectTitles: titles }
      : { kind: 'no-projects', reply: '当前档案没有项目经历记录。你可以先补充项目资料，或直接在对话中提供本次项目内容。' };
  }

  if (directMatches.length > 0) {
    return { kind: 'projects', projectTitles: directMatches };
  }

  if (refersToCurrentProject(text)) {
    if (recentMatches.length === 1) return { kind: 'projects', projectTitles: recentMatches };
    if (recentMatches.length > 1) {
      return { kind: 'clarify', reply: '你想继续讨论哪一个项目？请告诉我项目名称。' };
    }
  }

  if (titles.length === 1) return { kind: 'projects', projectTitles: titles };
  if (titles.length > 1) {
    return { kind: 'clarify', reply: '你想讨论哪一个项目？请告诉我项目名称；如果想查看或比较全部项目，也可以直接说明。' };
  }
  return {
    kind: 'no-projects',
    reply: '当前档案没有项目经历记录。你可以先补充项目资料，或直接在对话中提供本次项目内容。',
  };
}

export function buildProjectOnlyContext(
  text: string,
  projectTitlesToInclude: string[],
  profile: UserProfile,
  draft: LiveResumeDraft,
  includeTargetRole: boolean,
): string {
  const selected = new Set(projectTitlesToInclude.map(normalizeText));
  const projectEntries = profile.entriesByCategory.projects
    .filter((entry) => selected.has(normalizeText(entry.title || '')))
    .map((entry) => ({
      title: entry.title || '未命名项目',
      period: entry.right,
      role: entry.role,
      status: entry.status,
      description: entry.desc || entry.text,
      bullets: entry.bullets,
      tags: entry.tags,
      fields: entry.fields,
    }));
  const draftProjects = draft.projects
    .filter((project) => selected.has(normalizeText(project.title)))
    .map((project) => ({
      title: project.title,
      period: project.period,
      description: project.desc,
      tags: project.tags,
    }));
  const relatedContext: Record<string, unknown> = { projectEntries, draftProjects };
  if (includeTargetRole && draft.targetRole.trim()) relatedContext.targetRole = draft.targetRole.trim();
  return `用户指令：${text}\n\n本轮项目资料（仅所选项目）：\n${JSON.stringify(relatedContext)}`;
}

export function mergeProjectScopedResume(
  current: LiveResumeDraft,
  update: Record<string, unknown>,
  allowedTitles: string[],
): LiveResumeDraft {
  const allowed = new Set(allowedTitles.map(normalizeText));
  const proposed = Array.isArray(update.projects)
    ? update.projects.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    : [];
  const proposedByTitle = new Map<string, Record<string, unknown>>();
  proposed.forEach((item) => {
    if (typeof item.title === 'string' && allowed.has(normalizeText(item.title))) {
      proposedByTitle.set(normalizeText(item.title), item);
    }
  });

  const existingTitles = new Set(current.projects.map((project) => normalizeText(project.title)));
  const projects = current.projects.map((project) => {
    const key = normalizeText(project.title);
    const replacement = allowed.has(key) ? proposedByTitle.get(key) : undefined;
    return replacement
      ? {
          ...project,
          title: typeof replacement.title === 'string' ? replacement.title : project.title,
          period: typeof replacement.period === 'string' ? replacement.period : project.period,
          desc: typeof replacement.desc === 'string' ? replacement.desc : project.desc,
          tags: Array.isArray(replacement.tags) && replacement.tags.every((tag) => typeof tag === 'string')
            ? replacement.tags as string[]
            : project.tags,
        }
      : project;
  });

  proposedByTitle.forEach((replacement, key) => {
    if (!existingTitles.has(key)) {
      projects.push({
        title: String(replacement.title),
        period: typeof replacement.period === 'string' ? replacement.period : '',
        desc: typeof replacement.desc === 'string' ? replacement.desc : '',
        tags: Array.isArray(replacement.tags) && replacement.tags.every((tag) => typeof tag === 'string')
          ? replacement.tags as string[]
          : [],
      });
    }
  });

  return { ...current, projects };
}
