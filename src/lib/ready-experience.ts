import type {
  ReadyPlanDayContent as Day,
  ReadyPlanTimelineItem as Item,
  ReadyPlanSuggestion as Suggestion,
} from "./ready-plan-content";

export type Choices = { stays: Record<string, string>; swaps: Record<string, string>; booked: string[] };
export const emptyChoices: Choices = { stays: {}, swaps: {}, booked: [] };
const checkout = /\bcheck[ -]?out\b/i;
const checkin = /\bcheck[ -]?in\b/i;

export function hotelArrival(item: Item) {
  if (checkout.test(item.title)) return false;
  if (item.stayNights) return true;
  if (item.type !== "hotel")
    return item.type === "activity" && /^check[ -]?in$/i.test(item.title.trim()) && !!item.showButton;
  return (
    checkin.test(item.title) ||
    !/^(return to|leisure|recovery|hotel recovery|collect luggage|walk to|arrive .* and rest)/i.test(
      item.title.trim(),
    )
  );
}

export function staysFor(days: Day[]) {
  const stops = days.flatMap((day) => day.timelineItems.filter(hotelArrival).map((item) => ({ day, item })));
  return stops.map(({ day, item }) => {
    const next = days.find(
      (d) =>
        d.dayNumber > day.dayNumber &&
        d.timelineItems.some((i) => hotelArrival(i) || (i.type === "hotel" && checkout.test(i.title))),
    );
    const nights = item.stayNights || (next ? next.dayNumber - day.dayNumber : undefined);
    return { day, item, nights };
  });
}

export function eligible(item: Item, s: Suggestion) {
  if (item.type !== "activity" || hotelArrival(item) || checkout.test(item.title)) return false;
  if (s.replaceItemId) return s.replaceItemId === item.id;
  return !/\b(hotel|meal|restaurant|dinner|lunch|transport|transfer|flight|food|airport)\b/i.test(s.category);
}

export function amount(value?: string, currency = "USD") {
  if (!value) return null;
  const text = value.trim().toUpperCase();
  if (text === "FREE") return 0;
  const match = text.match(
    /^(USD|EUR|GBP|[$€£])?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s*(USD|EUR|GBP|[$€£])?$/,
  );
  if (!match || (match[1] && match[4])) return null;
  const unit = match[1] || match[4] || currency;
  if ((({ $: "USD", "£": "GBP", "€": "EUR" } as Record<string, string>)[unit] || unit) !== currency)
    return null;
  return Number(match[2].replaceAll(",", "")) * 100 + Number((match[3] || "").padEnd(2, "0"));
}

export function replacement(day: Day, item: Item, choices: Choices) {
  return day.suggestions.find((s) => s.id === choices.swaps[item.id] && eligible(item, s));
}
export function costChange(days: Day[], choices: Choices, currency: string, total: string) {
  let diff = 0,
    changed = false;
  for (const day of days)
    for (const i of day.timelineItems) {
      const s = replacement(day, i, choices);
      if (!s) continue;
      changed = true;
      const before = amount(i.price, currency),
        after = amount(s.price, currency);
      if (before === null || after === null || i.people?.trim()) return "Updated total unavailable";
      diff += after - before;
    }
  if (!changed) return "";
  const base = amount(total, currency);
  const fmt = (n: number) => currency + " " + (n / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
  return base !== null && base + diff >= 0
    ? "Estimated trip cost · " + fmt(base + diff)
    : "Activity cost change · " + (diff > 0 ? "+" : "") + fmt(diff);
}
