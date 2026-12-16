export interface ChatBadgeAppearance {
  badgeChar?: string;
  badgeIcon?: string;
  badgeBgClass: string;
}

const BADGE_BG_PALETTE = [
  'bg-badge-teal text-white',
  'bg-badge-amber text-light-on-surface',
  'bg-badge-crimson text-white',
  'bg-cerulean text-white',
] as const;

const DEFAULT_BADGE_ICONS = ['auto_awesome', 'code', 'description', 'edit_note'] as const;

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function deriveChatBadge(params: {
  id: string;
  title: string;
  templateStyle?: string;
  targetRole?: string;
  indexHint?: number;
}): ChatBadgeAppearance {
  const title = (params.title || '').trim();
  const isGenericNewTitle = /^新对话(\s*[·・\-:].*)?$/u.test(title);
  const explicitTemplateStyle =
    params.templateStyle && params.templateStyle !== '一页极简版' ? params.templateStyle : '';
  const semanticSource = isGenericNewTitle
    ? `${title} ${explicitTemplateStyle} ${params.targetRole || ''}`.trim()
    : `${title} ${params.templateStyle || ''} ${params.targetRole || ''}`.trim();

  // 1. Tech / Coding / Engineering -> amber circle + code icon
  if (/(前端|后端|全栈|研发|开发|工程|技术|算法|代码|react|typescript|code)/i.test(semanticSource)) {
    return {
      badgeIcon: 'code',
      badgeBgClass: 'bg-badge-amber text-light-on-surface',
    };
  }

  // 2. JD Match / Analysis / Targeted optimization -> crimson circle + 'J'
  if (/(jd|匹配|定向|分析|面试|诊断)/i.test(semanticSource)) {
    return {
      badgeChar: 'J',
      badgeBgClass: 'bg-badge-crimson text-white',
    };
  }

  // 3. Product / Campus / Minimalist Template -> teal circle + 'P'
  if (/(产品|校招|模板|运营|star)/i.test(semanticSource)) {
    return {
      badgeChar: 'P',
      badgeBgClass: 'bg-badge-teal text-white',
    };
  }

  // 4. General deterministic rule for newly created or custom chats:
  // rotate across the palette and alternate character / icon badges
  const seed =
    params.indexHint !== undefined ? Math.abs(params.indexHint) : hashString(params.id || title);
  const badgeBgClass = BADGE_BG_PALETTE[seed % BADGE_BG_PALETTE.length];

  const cleanedTitle = title.replace(/^新对话\s*[·・\-:]?\s*/u, '').trim() || title;
  const asciiLetter = cleanedTitle.match(/[A-Za-z]/)?.[0]?.toUpperCase();
  const firstChar = asciiLetter || Array.from(cleanedTitle)[0];

  if (seed % 3 === 1) {
    return {
      badgeIcon: DEFAULT_BADGE_ICONS[seed % DEFAULT_BADGE_ICONS.length],
      badgeBgClass,
    };
  }

  return {
    badgeChar: firstChar || 'N',
    badgeBgClass,
  };
}