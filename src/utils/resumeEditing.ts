import { ChatSession, LiveResumeDraft } from '../types/app';

export const RESUME_UNDO_LIMIT = 20;

export function applyResumeDraftEdit(chat: ChatSession, nextResume: LiveResumeDraft): ChatSession {
  if (JSON.stringify(chat.liveResume) === JSON.stringify(nextResume)) return chat;
  const history = chat.resumeUndoStack || (chat.previousResume ? [chat.previousResume] : []);
  const resumeUndoStack = [...history, chat.liveResume].slice(-RESUME_UNDO_LIMIT);
  return {
    ...chat,
    liveResume: nextResume,
    resumeUndoStack,
    previousResume: chat.liveResume,
  };
}

export function undoResumeDraftEdit(chat: ChatSession): ChatSession {
  const history = chat.resumeUndoStack || (chat.previousResume ? [chat.previousResume] : []);
  const restoredResume = history[history.length - 1];
  if (!restoredResume) return chat;
  const nextHistory = history.slice(0, -1);
  return {
    ...chat,
    liveResume: restoredResume,
    resumeUndoStack: nextHistory,
    previousResume: nextHistory[nextHistory.length - 1] || null,
  };
}

export function updateResumeDraftField(
  resume: LiveResumeDraft,
  path: string,
  value: string
): LiveResumeDraft {
  const [section, key, field, subIndex] = path.split('.');
  if (!section) return resume;

  if (section === 'name' || section === 'targetRole' || section === 'headerMeta' || section === 'skills' || section === 'summary') {
    if (field === undefined) return { ...resume, [section]: value };
    if (section === 'skills' && field === 'skill') {
      const skills = resume.skills.split(/[·•\n；;、]+/).map((skill) => skill.trim()).filter(Boolean);
      const skillIndex = Number(key);
      if (!Number.isInteger(skillIndex) || skillIndex < 0 || skillIndex >= skills.length) return resume;
      skills[skillIndex] = value;
      return { ...resume, skills: skills.join(' · ') };
    }
    return { ...resume, [section]: value };
  }

  if (!key || !field) return resume;
  const list = resume[section as keyof LiveResumeDraft];
  if (!Array.isArray(list)) return resume;
  const updated = list.map((entry, index) => {
    const record = entry as unknown as Record<string, unknown>;
    const identity = String(record.id ?? record.sourceId ?? index);
    if (identity !== key) return entry;
    if (field === 'tags' && Array.isArray(record.tags) && subIndex !== undefined) {
      const tags = [...record.tags] as string[];
      const tagIndex = Number(subIndex);
      if (!Number.isInteger(tagIndex) || tagIndex < 0 || tagIndex >= tags.length) return entry;
      tags[tagIndex] = value;
      return { ...record, tags };
    }
    return { ...record, [field]: value };
  });
  return { ...resume, [section]: updated } as LiveResumeDraft;
}
