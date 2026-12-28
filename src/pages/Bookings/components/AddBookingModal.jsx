import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  X,
  User,
  Phone,
  MapPin,
  Smartphone,
  CheckCircle2,
  Clock,
  AlertCircle,
  Armchair,
  Loader2,
} from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { useLanguage } from "../../../hooks/useLanguage";
import { useSupabaseQuery } from "../../../hooks/useSupabaseQuery";
import supabase from "../../../lib/supabase";
import SeatMapPicker from "./SeatMapPicker";

const inputClass =
  "w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-50 bg-white transition";
const labelClass =
  "block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5";

function formatTripOption(
  schedule,
  { t, routeArrow, formatDateTime, formatCurrency },
) {
  const from = schedule.routes?.from_city || t("common.unknown");
  const to = schedule.routes?.to_city || t("common.unknown");
  const dt = formatDateTime(schedule.departure_time);
  const bus = schedule.buses?.name || t("schedules.bus");
  const price = formatCurrency(schedule.price);
  return `${from} ${routeArrow} ${to} • ${dt} • ${bus} • ${price}`;
}

export default function AddBookingModal({
  schedules = [],
  initialScheduleId = null,
  initialSeatNumber = null,
  onClose,
  onSuccess,
}) {
  const { tenantId, tenant, user } = useAuth();
  const { t, routeArrow, formatDateTime, formatCurrency } = useLanguage();
  const primaryColor = tenant?.primary_color || "#2563eb";
  const queryClient = useQueryClient();

  // State initialized directly from props (caller passes a key prop to reset)
  const [selectedScheduleId, setSelectedScheduleId] = useState(
    initialScheduleId || "",
  );
  const [selectedSeats, setSelectedSeats] = useState(
    initialSeatNumber ? [Number(initialSeatNumber)] : [],
  );
  const [passengerName, setPassengerName] = useState("");
  const [passengerPhone, setPassengerPhone] = useState("");
  const [pickupPointId, setPickupPointId] = useState("");
  const [status, setStatus] = useState("confirmed");
  const [vfCashPhone, setVfCashPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [now] = useState(() => Date.now());

  // Bookable schedules: exclude cancelled unless pre-selected; sort active/upcoming first
  const selectableSchedules = useMemo(() => {
    return schedules
      .filter((s) => s.status !== "cancelled" || s.id === initialScheduleId)
      .sort((a, b) => {
        const aActive = a.status === "active" || a.status === "scheduled";
        const bActive = b.status === "active" || b.status === "scheduled";
        if (aActive !== bActive) return aActive ? -1 : 1;

        const aTime = a.departure_time
          ? new Date(a.departure_time).getTime()
          : 0;
        const bTime = b.departure_time
          ? new Date(b.departure_time).getTime()
          : 0;
        const aUpcoming = aTime >= now;
        const bUpcoming = bTime >= now;
        if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
        return aUpcoming ? aTime - bTime : bTime - aTime;
      });
  }, [schedules, initialScheduleId, now]);

  const selectedSchedule = useMemo(
    () => schedules.find((s) => s.id === selectedScheduleId) || null,
    [schedules, selectedScheduleId],
  );

  // Fetch non-cancelled bookings for the chosen schedule
  const { data: bookedSeats = [], isLoading: isLoadingSeats } =
    useSupabaseQuery({
      table: "bookings",
      queryKey: ["booked-seats", selectedScheduleId],
      select: "id, seat_number, status, passenger_name, passenger_phone",
      filters: {
        schedule_id: selectedScheduleId,
        "status.neq": "cancelled",
      },
      orderBy: { column: "seat_number", asc: true },
      enabled: !!selectedScheduleId,
    });

  // Fetch pickup points for the selected route
  const { data: pickupPoints = [] } = useSupabaseQuery({
    table: "pickup_points",
    queryKey: ["pickup-points", selectedSchedule?.route_id],
    select: "id, name",
    filters: {
      route_id: selectedSchedule?.route_id,
      tenant_id: tenantId,
    },
    orderBy: { column: "created_at", asc: true },
    enabled: !!selectedSchedule?.route_id && !!tenantId,
  });

  const occupiedSeatNumbers = useMemo(
    () => new Set(bookedSeats.map((b) => Number(b.seat_number))),
    [bookedSeats],
  );

  // Exclude any seat that turns out to be already occupied once bookedSeats loads
  const validSelectedSeats = useMemo(
    () => selectedSeats.filter((seat) => !occupiedSeatNumbers.has(seat)),
    [selectedSeats, occupiedSeatNumbers],
  );

  const totalSeats =
    selectedSchedule?.buses?.total_seats ||
    selectedSchedule?.available_seats ||
    0;

  const totalPrice =
    Number(selectedSchedule?.price || 0) * validSelectedSeats.length;

  const handleScheduleChange = (e) => {
    setSelectedScheduleId(e.target.value);
    setSelectedSeats([]);
    setPickupPointId("");
    setError("");
  };

  const handleToggleSeat = (seatNumber) => {
    if (occupiedSeatNumbers.has(seatNumber)) return;
    setSelectedSeats((prev) =>
      prev.includes(seatNumber)
        ? prev.filter((s) => s !== seatNumber)
        : [...prev, seatNumber].sort((a, b) => a - b),
    );
    setError("");
  };

  const handleRemoveSeat = (seatNumber) => {
    setSelectedSeats((prev) => prev.filter((s) => s !== seatNumber));
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!selectedScheduleId || !selectedSchedule) {
      setError(t("addBooking.errors.selectTrip"));
      return;
    }
    if (validSelectedSeats.length === 0) {
      setError(t("addBooking.errors.selectSeat"));
      return;
    }
    if (!passengerName.trim()) {
      setError(t("addBooking.errors.enterName"));
      return;
    }
    if (!passengerPhone.trim()) {
      setError(t("addBooking.errors.enterPhone"));
      return;
    }

    setIsSubmitting(true);
    try {
      // Fresh concurrency check right before insert
      const { data: latestBooked, error: checkError } = await supabase
        .from("bookings")
        .select("seat_number")
        .eq("schedule_id", selectedScheduleId)
        .neq("status", "cancelled");

      if (checkError) throw checkError;

      const takenSet = new Set(
        (latestBooked || []).map((b) => Number(b.seat_number)),
      );
      const conflicts = validSelectedSeats.filter((seat) => takenSet.has(seat));

      if (conflicts.length > 0) {
        queryClient.invalidateQueries({
          queryKey: ["booked-seats", selectedScheduleId],
        });
        setSelectedSeats((prev) => prev.filter((s) => !takenSet.has(s)));
        setError(
          t(
            conflicts.length > 1
              ? "addBooking.errors.seatsJustBooked"
              : "addBooking.errors.seatJustBooked",
            { seats: conflicts.join(", ") },
          ),
        );
        return;
      }

      const nowIso = new Date().toISOString();
      const payload = validSelectedSeats.map((seat) => ({
        tenant_id: tenantId,
        user_id: user?.id,
        schedule_id: selectedScheduleId,
        seat_number: seat,
        total_price: Number(selectedSchedule.price),
        status,
        ...(status === "confirmed" ? { confirmed_at: nowIso } : {}),
        passenger_name: passengerName.trim(),
        passenger_phone: passengerPhone.trim(),
        vf_cash_phone: vfCashPhone.trim() || null,
        pickup_point_id: pickupPointId || null,
      }));

      const { error: insertError } = await supabase
        .from("bookings")
        .insert(payload)
        .select();

      if (insertError) throw insertError;

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bookings", tenantId] }),
        queryClient.invalidateQueries({
          queryKey: ["bookings-count", tenantId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["booked-seats", selectedScheduleId],
        }),
      ]);

      onSuccess?.();
    } catch (err) {
      console.error("Failed to create booking:", err);
      setError(err?.message || t("addBooking.errors.createFailed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/45 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-gray-900">
              {t("addBooking.title")}
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              {t("addBooking.subtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition"
            aria-label={t("addBooking.closeModalAria")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form
          id="add-booking-form"
          onSubmit={handleSubmit}
          className="overflow-y-auto flex-1 p-6 space-y-5"
        >
          {/* Trip selection */}
          <div>
            <label htmlFor="booking-schedule" className={labelClass}>
              {t("addBooking.tripSchedule")}
            </label>
            <select
              id="booking-schedule"
              value={selectedScheduleId}
              onChange={handleScheduleChange}
              className={inputClass}
              required
            >
              <option value="">{t("addBooking.selectTrip")}</option>
              {selectableSchedules.map((schedule) => (
                <option key={schedule.id} value={schedule.id}>
                  {formatTripOption(schedule, {
                    t,
                    routeArrow,
                    formatDateTime,
                    formatCurrency,
                  })}
                </option>
              ))}
            </select>
          </div>

          {/* Seat map + passenger form */}
          <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-5 items-start">
            {/* Left: Seat Picker */}
            <div className="space-y-3">
              {!selectedSchedule ? (
                <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-8 text-center text-xs text-gray-400">
                  <Armchair className="w-7 h-7 mx-auto mb-2 opacity-50" />
                  {t("addBooking.selectTripForSeats")}
                </div>
              ) : isLoadingSeats ? (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-8 text-center text-xs text-gray-500 flex flex-col items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
                  {t("addBooking.loadingSeatMap")}
                </div>
              ) : (
                <SeatMapPicker
                  totalSeats={totalSeats}
                  busType={selectedSchedule.buses?.bus_type}
                  bookings={bookedSeats}
                  mode="select"
                  selectedSeats={validSelectedSeats}
                  onToggleSeat={handleToggleSeat}
                  primaryColor={primaryColor}
                />
              )}

              {/* Selected seats chips */}
              {validSelectedSeats.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {validSelectedSeats.map((seat) => (
                    <span
                      key={seat}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-white"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {t("dashboard.seatNumber", { number: seat })}
                      <button
                        type="button"
                        onClick={() => handleRemoveSeat(seat)}
                        className="hover:opacity-75 transition"
                        aria-label={t("addBooking.removeSeatAria", { seat })}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {selectedSeats.length > validSelectedSeats.length &&
                !isLoadingSeats && (
                  <p className="text-xs text-amber-600">
                    {t("addBooking.preselectedOccupied")}
                  </p>
                )}
            </div>

            {/* Right: Passenger & Payment Details */}
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="walkin-passenger-name"
                  className={`${labelClass} flex items-center gap-1.5`}
                >
                  <User className="w-3.5 h-3.5" />
                  {t("addBooking.passengerName")}
                </label>
                <input
                  id="walkin-passenger-name"
                  type="text"
                  value={passengerName}
                  onChange={(e) => setPassengerName(e.target.value)}
                  placeholder={t("addBooking.passengerNamePlaceholder")}
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="walkin-passenger-phone"
                  className={`${labelClass} flex items-center gap-1.5`}
                >
                  <Phone className="w-3.5 h-3.5" />
                  {t("addBooking.passengerPhone")}
                </label>
                <input
                  id="walkin-passenger-phone"
                  type="tel"
                  dir="ltr"
                  value={passengerPhone}
                  onChange={(e) => setPassengerPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className={`${inputClass} text-start`}
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="walkin-pickup-point"
                  className={`${labelClass} flex items-center gap-1.5`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  {t("addBooking.pickupPoint")}
                </label>
                <select
                  id="walkin-pickup-point"
                  value={pickupPointId}
                  onChange={(e) => setPickupPointId(e.target.value)}
                  className={inputClass}
                  disabled={!selectedSchedule || pickupPoints.length === 0}
                >
                  <option value="">
                    {pickupPoints.length === 0
                      ? t("addBooking.mainStationNone")
                      : t("addBooking.mainStationOptional")}
                  </option>
                  {pickupPoints.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className={labelClass}>
                  {t("addBooking.bookingStatus")}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStatus("confirmed")}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition ${
                      status === "confirmed"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-300 ring-1 ring-emerald-200"
                        : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    {t("addBooking.confirmedPaidDesk")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus("pending")}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition ${
                      status === "pending"
                        ? "bg-amber-50 text-amber-700 border-amber-300 ring-1 ring-amber-200"
                        : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    {t("addBooking.pendingPayLater")}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="walkin-vf-cash"
                  className={`${labelClass} flex items-center gap-1.5`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  {t("addBooking.vfCashPhone")}
                </label>
                <input
                  id="walkin-vf-cash"
                  type="tel"
                  dir="ltr"
                  value={vfCashPhone}
                  onChange={(e) => setVfCashPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className={`${inputClass} text-start`}
                />
                <p className="text-[11px] text-gray-400 mt-1">
                  {t("addBooking.vfCashHint")}
                </p>
              </div>
            </div>
          </div>

          {/* Inline Error */}
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 bg-gray-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-gray-600">
            {validSelectedSeats.length > 0 ? (
              <span>
                <span className="font-semibold text-gray-900">
                  {t(
                    validSelectedSeats.length > 1
                      ? "addBooking.selectedPlural"
                      : "addBooking.selectedSingle",
                    { count: validSelectedSeats.length },
                  )}
                </span>{" "}
                • {t("addBooking.totalLabel")}{" "}
                <span className="font-bold text-gray-900">
                  {formatCurrency(totalPrice)}
                </span>
              </span>
            ) : (
              <span className="text-gray-400">
                {t("addBooking.noSeatsSelected")}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-600 hover:bg-gray-50 transition"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              form="add-booking-form"
              disabled={isSubmitting || validSelectedSeats.length === 0}
              style={{ backgroundColor: primaryColor }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold hover:opacity-90 transition disabled:opacity-50"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {isSubmitting
                ? t("addBooking.bookingInProgress")
                : validSelectedSeats.length > 1
                  ? t("addBooking.confirmSeatsCount", {
                      count: validSelectedSeats.length,
                    })
                  : t("addBooking.createBooking")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
