import { useState, useEffect } from "react";
import { useLanguage } from "../../../hooks/useLanguage";

const BUS_TYPES = ["standard", "VIP", "luxury"];
const AMENITY_OPTIONS = [
  "WiFi",
  "AC",
  "USB Charging",
  "Reclining Seats",
  "TV",
  "Restroom",
  "Snacks",
];

export default function EditBusModal({
  busData,
  onClose,
  onSubmit,
  isUpdating,
}) {
  const { t, getBusTypeLabel, getAmenityLabel } = useLanguage();
  const [name, setName] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [totalSeats, setTotalSeats] = useState("");
  const [busType, setBusType] = useState("standard");
  const [amenities, setAmenities] = useState([]);

  useEffect(() => {
    if (busData) {
      setName(busData.name || "");
      setPlateNumber(busData.plate_number || "");
      setTotalSeats(busData.total_seats?.toString() || "");
      setBusType(busData.bus_type || "standard");
      setAmenities(busData.amenities || []);
    }
  }, [busData]);

  const toggleAmenity = (amenity) => {
    setAmenities((prev) =>
      prev.includes(amenity)
        ? prev.filter((a) => a !== amenity)
        : [...prev, amenity],
    );
  };

  function handleSubmit(e) {
    e.preventDefault();
    if (!name || !plateNumber || !totalSeats) return;
    onSubmit({
      id: busData.id,
      name,
      plate_number: plateNumber,
      total_seats: parseInt(totalSeats),
      bus_type: busType,
      amenities,
    });
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-bold text-gray-800 mb-4">
          {t("buses.editModalTitle")}
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t("buses.busName")}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t("buses.plateNumber")}
            </label>
            <input
              type="text"
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("buses.totalSeats")}
              </label>
              <input
                type="number"
                value={totalSeats}
                onChange={(e) => setTotalSeats(e.target.value)}
                min="1"
                className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("buses.busType")}
              </label>
              <select
                value={busType}
                onChange={(e) => setBusType(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {BUS_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {getBusTypeLabel(type)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t("buses.amenities")}
            </label>
            <div className="flex flex-wrap gap-2">
              {AMENITY_OPTIONS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAmenity(a)}
                  className={`text-xs px-3 py-1.5 rounded-full border transition ${amenities.includes(a) ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-600 border-gray-300 hover:border-blue-400"}`}
                >
                  {getAmenityLabel(a)}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 border rounded-lg py-2 text-gray-700 hover:bg-gray-50 transition"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={isUpdating}
              className="flex-1 bg-blue-600 text-white rounded-lg py-2 hover:bg-blue-700 transition disabled:opacity-50"
            >
              {isUpdating ? t("common.saving") : t("common.saveChanges")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
