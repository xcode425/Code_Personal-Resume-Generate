import { ChatSession, LiveResumeDraft, UserProfile } from '../types/app';

export function createDefaultResumeDraft(profile: UserProfile): LiveResumeDraft {
  const name = profile.basicFields.find((field) => field.label === '姓名')?.value || profile.name;
  const contactFields = profile.basicFields
    .filter((field) => field.label !== '姓名' && field.value.trim())
    .map((field) => ({ id: `basic:${field.id}`, label: field.label, value: field.value.trim() }));
  const education = profile.entriesByCategory.education.map((entry) => ({
    sourceId: `education:${entry.id}`,
    school: entry.title || entry.text,
    degree: entry.meta,
    period: entry.right,
    detail: entry.desc,
  }));
  const awards = profile.entriesByCategory.honors.map((entry) => ({
    sourceId: `honors:${entry.id}`,
    title: entry.title || entry.text,
    year: entry.right,
  }));

  return {
    name,
    avatarUrl: profile.avatarUrl,
    contactFields,
    awards,
    hiddenProfileContentIds: [],
    targetRole: '',
    headerMeta: contactFields.map((field) => field.value).join(' · '),
    education,
    experiences: profile.entriesByCategory.internships.map((entry) => ({
      title: entry.title || entry.text,
      period: entry.right,
      desc: entry.desc || entry.text,
    })),
    projects: profile.entriesByCategory.projects.slice(0, 2).map((entry) => ({
      title: entry.title || entry.text,
      period: entry.right,
      desc: entry.desc || entry.text,
    })),
    skills: profile.entriesByCategory.skills.map((entry) => entry.text).join(' · '),
  };
}

export function isProfileContentVisible(draft: LiveResumeDraft, sourceId: string): boolean {
  return !(draft.hiddenProfileContentIds || []).includes(sourceId);
}

export function getVisibleResumeDraft(draft: LiveResumeDraft): LiveResumeDraft {
  const visible = (sourceId?: string) => !sourceId || isProfileContentVisible(draft, sourceId);
  return {
    ...draft,
    avatarUrl: visible('profile:avatar') ? draft.avatarUrl : undefined,
    name: visible('profile:name') ? draft.name : '',
    contactFields: (draft.contactFields || []).filter((field) => visible(field.id)),
    headerMeta: (draft.contactFields || [])
      .filter((field) => visible(field.id))
      .map((field) => field.value)
      .join(' · '),
    education: draft.education.filter((entry, index) =>
      visible(entry.sourceId || `education:${index}`)
    ),
    awards: (draft.awards || []).filter((entry, index) =>
      visible(entry.sourceId || `honors:${index}`)
    ),
  };
}

export function toggleProfileContent(session: ChatSession, sourceId: string): ChatSession {
  const hidden = new Set(session.liveResume.hiddenProfileContentIds || []);
  if (hidden.has(sourceId)) hidden.delete(sourceId);
  else hidden.add(sourceId);
  return {
    ...session,
    liveResume: { ...session.liveResume, hiddenProfileContentIds: [...hidden] },
  };
}
