import { useState } from "react";
import { useLanguage } from "../../../hooks/useLanguage";

const initialForm = {
  from_city: "",
  to_city: "",
  distance_km: "",
  duration_minutes: "",
};

export default function AddRouteModal({ onClose, onSubmit, isAdding }) {
  const { t } = useLanguage();
  const [form, setForm] = useState(initialForm);

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.from_city || !form.to_city) return;

    onSubmit({
      ...form,
      distance_km: parseInt(form.distance_km) || 0,
      duration_minutes: parseInt(form.duration_minutes) || 0,
    });
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
        <h3 className="text-lg font-bold text-gray-800 mb-4">
          {t("routes.addModalTitle")}
        </h3>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            placeholder={t("routes.fromCity")}
            value={form.from_city}
            onChange={(e) => setForm({ ...form, from_city: e.target.value })}
            className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm outline-none focus:border-blue-400"
            required
          />
          <input
            type="text"
            placeholder={t("routes.toCity")}
            value={form.to_city}
            onChange={(e) => setForm({ ...form, to_city: e.target.value })}
            className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm outline-none focus:border-blue-400"
            required
          />
          <input
            type="number"
            placeholder={t("routes.distancePlaceholder")}
            value={form.distance_km}
            onChange={(e) => setForm({ ...form, distance_km: e.target.value })}
            className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm outline-none focus:border-blue-400"
            required
          />
          <input
            type="number"
            placeholder={t("routes.durationPlaceholder")}
            value={form.duration_minutes}
            onChange={(e) =>
              setForm({ ...form, duration_minutes: e.target.value })
            }
            className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm outline-none focus:border-blue-400"
            required
          />

          <div className="flex gap-3 mt-5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 border border-gray-200 text-gray-600 px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 transition"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={isAdding}
              className="flex-1 bg-blue-600 text-white px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 transition disabled:opacity-50"
            >
              {isAdding ? t("common.adding") : t("routes.addRoute")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
