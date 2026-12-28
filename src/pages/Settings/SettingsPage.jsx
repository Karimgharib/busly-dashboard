import { useState, useEffect } from "react";
import { Settings, Save, Globe } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../hooks/useLanguage";
import { useSupabaseMutate } from "../../hooks/useSupabaseMutate";

export default function SettingsPage() {
  const { tenant, tenantId, updateTenant } = useAuth();
  const { lang, setLang, t } = useLanguage();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [primaryColor, setPrimaryColor] = useState("");
  const [secondaryColor, setSecondaryColor] = useState("");

  // Populate form when tenant data loads
  useEffect(() => {
    if (tenant) {
      setName(tenant.name || "");
      setSlug(tenant.slug || "");
      setPrimaryColor(tenant.primary_color || "#2563eb");
      setSecondaryColor(tenant.secondary_color || "#1e40af");
    }
  }, [tenant]);

  // Update tenant mutation
  const { mutate: updateTenantDB, isPending: isSaving } = useSupabaseMutate({
    table: "tenants",
    method: "update",
    queryKeysToInvalidate: [["tenants"]],
    onSuccess: (data) => {
      // Update the AuthContext instantly so sidebar color changes immediately
      if (data && data[0]) {
        updateTenant(data[0]);
      }
    },
  });

  function handleSave(e) {
    e.preventDefault();
    updateTenantDB({
      id: tenantId,
      name,
      slug,
      primary_color: primaryColor,
      secondary_color: secondaryColor,
    });
  }

  if (!tenant)
    return <div className="p-6 text-gray-400">{t("settings.loading")}</div>;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <Settings size={24} />
          {t("settings.title")}
        </h2>
        <p className="text-gray-500 text-sm mt-1">{t("settings.subtitle")}</p>
      </div>

      {/* Language Preference */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
        <div>
          <h3 className="text-md font-semibold text-gray-800 flex items-center gap-2">
            <Globe size={18} className="text-gray-500" />
            {t("settings.languageSection")}
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            {t("settings.languageDescription")}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            {
              code: "en",
              title: t("settings.englishOption"),
              sub: t("settings.englishSub"),
            },
            {
              code: "ar",
              title: t("settings.arabicOption"),
              sub: t("settings.arabicSub"),
            },
          ].map((option) => {
            const active = lang === option.code;
            return (
              <button
                key={option.code}
                type="button"
                onClick={() => setLang(option.code)}
                className={`text-start p-4 rounded-xl border transition ${
                  active
                    ? "bg-blue-50/60 border-blue-500 ring-1 ring-blue-500"
                    : "bg-white border-gray-200 hover:bg-gray-50"
                }`}
                style={
                  active
                    ? {
                        borderColor: primaryColor,
                        backgroundColor: `${primaryColor}10`,
                        boxShadow: `0 0 0 1px ${primaryColor}`,
                      }
                    : undefined
                }
              >
                <p className="font-semibold text-sm text-gray-900">
                  {option.title}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">{option.sub}</p>
              </button>
            );
          })}
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white rounded-xl border border-gray-200 p-6 space-y-5"
      >
        {/* Company Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t("settings.companyName")}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm outline-none focus:border-blue-400"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t("settings.urlSlug")}
            </label>
            <input
              type="text"
              dir="ltr"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-start outline-none focus:border-blue-400 bg-gray-50"
              required
            />
            <p className="text-xs text-gray-400 mt-1 text-start" dir="ltr">
              passenger-web.com/{slug}
            </p>
          </div>
        </div>

        {/* Branding Colors */}
        <div>
          <h3 className="text-md font-semibold text-gray-800 mb-3">
            {t("settings.branding")}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("settings.primaryColor")}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-10 w-10 rounded cursor-pointer border-0 p-0"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="flex-1 border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-start outline-none focus:border-blue-400"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("settings.secondaryColor")}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  className="h-10 w-10 rounded cursor-pointer border-0 p-0"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  className="flex-1 border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-start outline-none focus:border-blue-400"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Preview */}
        <div>
          <p className="text-sm font-medium text-gray-700 mb-2">
            {t("settings.preview")}
          </p>
          <div className="flex items-center gap-3">
            <div
              className="h-12 w-12 rounded-lg flex items-center justify-center text-white font-bold text-lg"
              style={{ backgroundColor: primaryColor }}
            >
              {name.charAt(0)}
            </div>
            <div>
              <p className="font-semibold text-gray-800">{name}</p>
              <p className="text-xs text-gray-400">
                {t("settings.yourBookingSite")}
              </p>
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="pt-4 border-t border-gray-100">
          <button
            type="submit"
            disabled={isSaving}
            className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 transition disabled:opacity-50"
            style={{ backgroundColor: primaryColor }}
          >
            <Save size={16} />
            {isSaving ? t("common.saving") : t("common.saveChanges")}
          </button>
        </div>
      </form>
    </div>
  );
}
