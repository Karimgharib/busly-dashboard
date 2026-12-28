import { useCallback, useEffect, useMemo, useState } from "react";
import { LanguageContext } from "./languageContextValue";
import {
  STORAGE_KEY,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatDuration,
  formatHHMM,
  formatNumber,
  formatTime,
  getAmenityLabel,
  getBookingStatusLabel,
  getBusTypeLabel,
  getInitialLanguage,
  getLocale,
  getRoleLabel,
  getScheduleStatusLabel,
  translate,
} from "../i18n";

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(getInitialLanguage);

  const isRTL = lang === "ar";
  const dir = isRTL ? "rtl" : "ltr";
  const locale = getLocale(lang);
  const routeArrow = isRTL ? "←" : "→";

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    document.title = lang === "ar" ? "Busly — لوحة التحكم" : "Busly Dashboard";
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors
    }
  }, [lang, dir]);

  const setLang = useCallback((nextLang) => {
    setLangState(nextLang === "ar" ? "ar" : "en");
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === "ar" ? "en" : "ar"));
  }, []);

  const value = useMemo(
    () => ({
      lang,
      dir,
      isRTL,
      locale,
      routeArrow,
      setLang,
      toggleLang,
      t: (key, params) => translate(lang, key, params),
      formatNumber: (val) => formatNumber(val, lang),
      formatCurrency: (amount) => formatCurrency(amount, lang),
      formatDate: (val, options) => formatDate(val, lang, options),
      formatTime: (val, options) => formatTime(val, lang, options),
      formatDateTime: (val, options) => formatDateTime(val, lang, options),
      formatHHMM: (hhmm) => formatHHMM(hhmm, lang),
      formatDuration: (minutes) => formatDuration(minutes, lang),
      getBusTypeLabel: (type) => getBusTypeLabel(lang, type),
      getAmenityLabel: (amenity) => getAmenityLabel(lang, amenity),
      getScheduleStatusLabel: (status) => getScheduleStatusLabel(lang, status),
      getBookingStatusLabel: (status) => getBookingStatusLabel(lang, status),
      getRoleLabel: (role) => getRoleLabel(lang, role),
    }),
    [lang, dir, isRTL, locale, routeArrow, setLang, toggleLang],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}
