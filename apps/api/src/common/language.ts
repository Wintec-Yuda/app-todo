export type Lang = 'id' | 'en';

export const DEFAULT_LANG: Lang = 'id';

/**
 * Bahasa email dari header Accept-Language (docs/auth.md).
 * Mengambil bahasa pertama yang didukung, menurut urutan dan nilai q; selain itu bahasa Indonesia.
 */
export function langFromHeader(header: string | undefined): Lang {
  if (!header) return DEFAULT_LANG;
  const candidates = header
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().toLowerCase().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      const weight = q ? Number(q.slice(2)) : 1;
      return { lang: tag.split('-')[0], weight: Number.isFinite(weight) ? weight : 0, index };
    })
    .filter((c) => c.weight > 0 && (c.lang === 'id' || c.lang === 'en'))
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  return (candidates[0]?.lang as Lang | undefined) ?? DEFAULT_LANG;
}
