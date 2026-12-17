// These labels are presentation only. Favorites, analytics and detail routes keep the source title.
export function headline(title: string, limit = 38) {
  const text = title.split(/\s*:\s*/)[0].trim() || title;
  const label = text === text.toUpperCase()
    ? text.toLowerCase().replace(/(^|\s)\p{L}/gu, c => c.toUpperCase()).replace(/ Del /g, " del ")
    : text;
  if (label.length <= limit) return label;
  return label.slice(0, limit).replace(/\s+\S*$/, "").replace(/[ ,&-]+$/, "") + "…";
}

export function tripMeta(days?: number | null, style?: string | null) {
  return [days && days > 0 ? days + (days === 1 ? " day" : " days") : "", style?.split(",")[0].trim()]
    .filter(Boolean).join(" · ");
}

export function displayPrice(raw: string, currency = "") {
  const match = raw.trim().match(/^([$€£]|[A-Z]{3})?\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*([$€£]|[A-Z]{3})?$/);
  if (!match || (match[1] && match[3])) return raw;
  const unit = match[1] || match[3] || currency;
  const prefix = ({USD:"$", EUR:"€", GBP:"£"} as Record<string,string>)[unit] || unit;
  return prefix + (prefix.length === 3 ? " " : "") +
    Number(match[2].replaceAll(",", "")).toLocaleString("en-US", { maximumFractionDigits: 2 });
}
