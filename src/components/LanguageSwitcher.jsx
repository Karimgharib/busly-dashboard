import { Globe } from "lucide-react";
import { useLanguage } from "../hooks/useLanguage";

export default function LanguageSwitcher({ variant = "compact" }) {
  const { lang, setLang, toggleLang, t } = useLanguage();

  if (variant === "sidebar") {
    return (
      <div className="mb-3">
        <div
          className="flex items-center gap-1 p-1 bg-gray-100 rounded-lg"
          role="group"
          aria-label={t("common.switchLanguage")}
        >
          <button
            type="button"
            onClick={() => setLang("en")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition ${
              lang === "en"
                ? "bg-white text-gray-900 shadow-xs"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLang("ar")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition ${
              lang === "ar"
                ? "bg-white text-gray-900 shadow-xs"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            العربية
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleLang}
      aria-label={t("common.switchLanguage")}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 hover:border-gray-300 shadow-xs transition"
    >
      <Globe size={14} className="text-gray-500" />
      <span>{lang === "en" ? t("common.arabic") : t("common.english")}</span>
    </button>
  );
}
