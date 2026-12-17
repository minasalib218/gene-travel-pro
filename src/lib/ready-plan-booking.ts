import type { ReadyPlanContent, ReadyPlanSuggestion } from "./ready-plan-content";

type RecordItem = { id: string; title: string; type: string; affiliateUrl?: string | null };
type StoredDay = { dayNumber: number; itemRecords?: RecordItem[] };

export function bookingUrl(value?: string | null) {
  if (!value || !/^https:\/\/[^\s|]+$/i.test(value.trim())) return undefined;
  try {
    const url = new URL(value);
    if (
      url.username ||
      url.password ||
      url.hostname === "localhost" ||
      url.hostname.endsWith(".localhost") ||
      /^(127\.|0\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[)/.test(url.hostname)
    )
      return undefined;
    return value.trim();
  } catch {
    return undefined;
  }
}

// Older Studio versions saved the Affiliate Link input in duration.
export function suggestionLink(item: ReadyPlanSuggestion) {
  return bookingUrl(item.affiliateUrl ?? item.duration);
}

export function getReadyPlanBookableItems(content: ReadyPlanContent, records?: StoredDay[] | null) {
  const ids: string[] = [];
  const recordIdsByContentId: Record<string, string> = Object.create(null);
  for (const day of content.days) {
    const rows = records?.find((d) => d.dayNumber === day.dayNumber)?.itemRecords ?? [];
    function add(key: string, type: string, title: string, url?: string) {
      // Never use array position to associate a link after an editor reorders a day.
      const matches = rows.filter(
        (row) => row.type === type && row.title.trim() === title.trim() && bookingUrl(row.affiliateUrl),
      );
      const match = matches.length === 1 ? matches[0] : undefined;
      if (!url && !match) return;
      if (match && (!url || url === match.affiliateUrl)) recordIdsByContentId[key] = match.id;
      ids.push(key);
    }
    for (const item of day.timelineItems) {
      if (item.showButton !== false) add(item.id, item.type, item.title, bookingUrl(item.deeplink));
    }
    for (const s of day.suggestions) {
      if (s.affiliateUrl !== undefined && !suggestionLink(s)) continue;
      add("suggestion/" + s.id, "suggestion", s.title, suggestionLink(s));
    }
  }
  return { ids, recordIdsByContentId: { ...recordIdsByContentId } };
}
