import en from "./en";
import ar from "./ar";

export const STORAGE_KEY = "busly_dashboard_lang";

export const translations = { en, ar };

export function getInitialLanguage() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "ar" || stored === "en") return stored;
  } catch {
    // Ignore storage access errors
  }
  return "en";
}

export function getLocale(lang) {
  return lang === "ar" ? "ar-EG-u-nu-latn" : "en-US";
}

function getNestedValue(obj, path) {
  return path.split(".").reduce((acc, part) => {
    if (acc && Object.prototype.hasOwnProperty.call(acc, part)) {
      return acc[part];
    }
    return undefined;
  }, obj);
}

export function translate(lang, key, params = {}) {
  const dict = translations[lang] || translations.en;
  let value = getNestedValue(dict, key);
  if (value === undefined) {
    value = getNestedValue(translations.en, key);
  }
  if (typeof value !== "string") {
    return key;
  }
  return value.replace(/\{\{(\w+)\}\}/g, (_match, paramKey) =>
    params[paramKey] !== undefined && params[paramKey] !== null
      ? String(params[paramKey])
      : "",
  );
}

export function formatNumber(value, lang) {
  const num = Number(value || 0);
  return num.toLocaleString(getLocale(lang));
}

export function formatCurrency(amount, lang) {
  const formatted = formatNumber(amount, lang);
  return lang === "ar" ? `${formatted} ج.م` : `${formatted} EGP`;
}

export function formatDate(value, lang, options) {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(
    getLocale(lang),
    options || {
      month: "short",
      day: "numeric",
      year: "numeric",
    },
  );
}

export function formatTime(value, lang, options) {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString(
    getLocale(lang),
    options || {
      hour: "2-digit",
      minute: "2-digit",
    },
  );
}

export function formatDateTime(value, lang, options) {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(
    getLocale(lang),
    options || {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    },
  );
}

export function formatHHMM(hhmm, lang) {
  if (!hhmm || typeof hhmm !== "string") return "—";
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const d = new Date(2026, 0, 1, h, m);
  return d.toLocaleTimeString(getLocale(lang), {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDuration(minutes, lang) {
  const total = Number(minutes) || 0;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return lang === "ar" ? `${h} س ${m} د` : `${h}h ${m}m`;
}

function getEnumLabel(lang, group, rawValue) {
  if (!rawValue) return "";
  const key = `enums.${group}.${rawValue}`;
  const dict = translations[lang] || translations.en;
  const localized = getNestedValue(dict, key);
  if (typeof localized === "string") return localized;
  const fallback = getNestedValue(translations.en, key);
  return typeof fallback === "string" ? fallback : String(rawValue);
}

export function getBusTypeLabel(lang, type) {
  return getEnumLabel(lang, "busTypes", type);
}

export function getAmenityLabel(lang, amenity) {
  return getEnumLabel(lang, "amenities", amenity);
}

export function getScheduleStatusLabel(lang, status) {
  return getEnumLabel(lang, "scheduleStatus", status);
}

export function getBookingStatusLabel(lang, status) {
  return getEnumLabel(lang, "bookingStatus", status);
}

export function getRoleLabel(lang, role) {
  return getEnumLabel(lang, "roles", role);
}
