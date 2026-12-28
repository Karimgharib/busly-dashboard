import { useMemo, useState } from "react";
import {
  Plus,
  ChevronDown,
  MapPin,
  Clock,
  Bus,
  Armchair,
  Phone,
  Smartphone,
  Banknote,
  CheckCircle2,
  X,
  Calendar,
} from "lucide-react";
import { useLanguage } from "../../../hooks/useLanguage";
import SeatMapPicker from "./SeatMapPicker";

const TRIP_STATUS_STYLES = {
  active: "bg-blue-50 text-blue-700 border-blue-200",
  scheduled: "bg-blue-50 text-blue-700 border-blue-200",
  departed: "bg-amber-50 text-amber-700 border-amber-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
};

const BOOKING_STATUS_CLASSES = {
  pending: "bg-amber-100 text-amber-700 border-amber-200",
  confirmed: "bg-emerald-100 text-emerald-700 border-emerald-200",
  cancelled: "bg-red-100 text-red-700 border-red-200",
};

export default function TripBookingsView({
  schedules = [],
  allBookings = [],
  statusFilter = "all",
  search = "",
  primaryColor = "#2563eb",
  isUpdating = false,
  onConfirm,
  onCancel,
  onAddBooking,
}) {
  const {
    t,
    routeArrow,
    formatDate,
    formatTime,
    formatCurrency,
    getScheduleStatusLabel,
    getBookingStatusLabel,
    getBusTypeLabel,
  } = useLanguage();

  const [tripStatusFilter, setTripStatusFilter] = useState("all");
  const [routeFilter, setRouteFilter] = useState("all");
  const [expandedTrips, setExpandedTrips] = useState(() => new Set());
  const [highlightedSeatByTrip, setHighlightedSeatByTrip] = useState({});
  const [now] = useState(() => Date.now());

  const bookingsBySchedule = useMemo(() => {
    const map = new Map();
    allBookings.forEach((b) => {
      if (!b.schedule_id) return;
      if (!map.has(b.schedule_id)) {
        map.set(b.schedule_id, []);
      }
      map.get(b.schedule_id).push(b);
    });
    return map;
  }, [allBookings]);

  const routeOptions = useMemo(() => {
    const seen = new Map();
    schedules.forEach((s) => {
      const from = s.routes?.from_city;
      const to = s.routes?.to_city;
      if (!from || !to) return;
      const key = `${from}→${to}`;
      if (!seen.has(key)) {
        seen.set(key, `${from} ${routeArrow} ${to}`);
      }
    });
    return Array.from(seen.entries());
  }, [schedules, routeArrow]);

  const tripEntries = useMemo(() => {
    const q = search.trim().toLowerCase();

    const mapped = schedules.map((schedule) => {
      const tripBookings = bookingsBySchedule.get(schedule.id) || [];
      const activeBookings = tripBookings.filter(
        (b) => b.status !== "cancelled",
      );
      const confirmedBookings = activeBookings.filter(
        (b) => b.status === "confirmed",
      );
      const pendingBookings = activeBookings.filter(
        (b) => b.status === "pending",
      );

      const totalSeats = Number(
        schedule.buses?.total_seats || schedule.available_seats || 0,
      );
      const occupiedSeats = activeBookings.length;
      const leftSeats = Math.max(0, totalSeats - occupiedSeats);
      const occupancyPct =
        totalSeats > 0
          ? Math.min(100, Math.round((occupiedSeats / totalSeats) * 100))
          : 0;

      const confirmedRevenue = confirmedBookings.reduce(
        (sum, b) => sum + Number(b.total_price || 0),
        0,
      );

      // Filter bookings shown in manifest based on global statusFilter + search
      const routeLabel =
        `${schedule.routes?.from_city || ""} ${schedule.routes?.to_city || ""}`.toLowerCase();
      const busLabel = (schedule.buses?.name || "").toLowerCase();
      const matchesTripMeta =
        !q || routeLabel.includes(q) || busLabel.includes(q);

      const manifestBookings = tripBookings
        .filter((b) => {
          if (statusFilter !== "all" && b.status !== statusFilter) return false;
          if (!q) return true;
          if (matchesTripMeta) return true;
          return (
            b.passenger_name?.toLowerCase().includes(q) ||
            b.passenger_phone?.includes(q) ||
            b.vf_cash_phone?.includes(q) ||
            String(b.seat_number || "").includes(q)
          );
        })
        .sort((a, b) => Number(a.seat_number) - Number(b.seat_number));

      return {
        schedule,
        activeBookings,
        confirmedCount: confirmedBookings.length,
        pendingCount: pendingBookings.length,
        totalSeats,
        occupiedSeats,
        leftSeats,
        occupancyPct,
        confirmedRevenue,
        manifestBookings,
        matchesTripMeta,
      };
    });

    const filtered = mapped.filter((entry) => {
      const st = entry.schedule.status;
      if (tripStatusFilter === "active") {
        if (st !== "active" && st !== "scheduled") return false;
      } else if (tripStatusFilter !== "all" && st !== tripStatusFilter) {
        return false;
      }

      if (routeFilter !== "all") {
        const key = `${entry.schedule.routes?.from_city || ""}→${entry.schedule.routes?.to_city || ""}`;
        if (key !== routeFilter) return false;
      }

      // Hide trips with 0 matching bookings only when filtering by booking status or searching passenger text
      if (statusFilter !== "all" && entry.manifestBookings.length === 0) {
        return false;
      }
      if (q && !entry.matchesTripMeta && entry.manifestBookings.length === 0) {
        return false;
      }

      return true;
    });

    // Sort: active/upcoming trips (nearest first), then past/completed/cancelled
    return filtered.sort((a, b) => {
      const aActive =
        a.schedule.status === "active" || a.schedule.status === "scheduled";
      const bActive =
        b.schedule.status === "active" || b.schedule.status === "scheduled";
      if (aActive !== bActive) return aActive ? -1 : 1;

      const aTime = a.schedule.departure_time
        ? new Date(a.schedule.departure_time).getTime()
        : 0;
      const bTime = b.schedule.departure_time
        ? new Date(b.schedule.departure_time).getTime()
        : 0;
      const aUpcoming = aTime >= now;
      const bUpcoming = bTime >= now;
      if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
      return aUpcoming ? aTime - bTime : bTime - aTime;
    });
  }, [
    schedules,
    bookingsBySchedule,
    statusFilter,
    search,
    tripStatusFilter,
    routeFilter,
    now,
  ]);

  const toggleExpand = (scheduleId) => {
    setExpandedTrips((prev) => {
      const next = new Set(prev);
      if (next.has(scheduleId)) {
        next.delete(scheduleId);
      } else {
        next.add(scheduleId);
      }
      return next;
    });
  };

  const handleSelectOccupiedSeat = (scheduleId, booking) => {
    setHighlightedSeatByTrip((prev) => ({
      ...prev,
      [scheduleId]:
        prev[scheduleId] === Number(booking.seat_number)
          ? null
          : Number(booking.seat_number),
    }));
  };

  return (
    <div className="space-y-4">
      {/* Trip-level filter row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 p-1 bg-gray-100 rounded-xl w-fit">
          {[
            { id: "all", label: t("bookings.tripFilters.all") },
            { id: "active", label: t("bookings.tripFilters.active") },
            { id: "completed", label: t("bookings.tripFilters.completed") },
            { id: "cancelled", label: t("bookings.tripFilters.cancelled") },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTripStatusFilter(opt.id)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                tripStatusFilter === opt.id
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <select
          value={routeFilter}
          onChange={(e) => setRouteFilter(e.target.value)}
          className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white text-gray-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-50 w-full sm:w-auto"
        >
          <option value="all">{t("bookings.allRoutes")}</option>
          {routeOptions.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {/* Trip Cards */}
      {tripEntries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 py-16 text-center text-gray-400">
          <Bus className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p className="font-medium text-gray-600">
            {t("bookings.noTripsMatch")}
          </p>
          <p className="text-xs mt-1">{t("bookings.noTripsMatchHint")}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {tripEntries.map((entry) => {
            const {
              schedule,
              activeBookings,
              confirmedCount,
              pendingCount,
              totalSeats,
              occupiedSeats,
              leftSeats,
              occupancyPct,
              confirmedRevenue,
              manifestBookings,
            } = entry;

            const isExpanded = expandedTrips.has(schedule.id);
            const highlightedSeat = highlightedSeatByTrip[schedule.id] || null;
            const highlightedBooking = highlightedSeat
              ? activeBookings.find(
                  (b) => Number(b.seat_number) === highlightedSeat,
                )
              : null;

            const canBook = schedule.status !== "cancelled" && leftSeats > 0;

            const barColor =
              leftSeats === 0 && totalSeats > 0
                ? "bg-red-500"
                : occupancyPct >= 75
                  ? "bg-amber-500"
                  : "";

            const tripStatusClass =
              TRIP_STATUS_STYLES[schedule.status] ||
              "bg-gray-100 text-gray-600 border-gray-200";

            return (
              <div
                key={schedule.id}
                className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs"
              >
                {/* Card Header */}
                <div className="p-5 flex flex-col gap-4">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Trip Info */}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="flex items-center gap-1.5 text-base font-bold text-gray-900">
                          <MapPin
                            className="w-4 h-4 shrink-0"
                            style={{ color: primaryColor }}
                          />
                          {schedule.routes?.from_city || t("common.unknown")}{" "}
                          {routeArrow}{" "}
                          {schedule.routes?.to_city || t("common.unknown")}
                        </span>
                        <span
                          className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${tripStatusClass}`}
                        >
                          {getScheduleStatusLabel(schedule.status || "active")}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-gray-400" />
                          {formatDate(schedule.departure_time, {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-gray-400" />
                          {formatTime(schedule.departure_time)} {routeArrow}{" "}
                          {formatTime(schedule.arrival_time)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Bus className="w-3.5 h-3.5 text-gray-400" />
                          {schedule.buses?.name || t("common.unknown")}
                          {schedule.buses?.bus_type
                            ? ` (${getBusTypeLabel(schedule.buses.bus_type)})`
                            : ""}
                        </span>
                        <span className="font-semibold text-gray-700">
                          {t("bookings.pricePerSeat", {
                            price: formatCurrency(schedule.price),
                          })}
                        </span>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={!canBook}
                        onClick={() => onAddBooking(schedule.id, null)}
                        style={
                          canBook
                            ? { backgroundColor: primaryColor }
                            : undefined
                        }
                        className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                          canBook
                            ? "text-white hover:opacity-90"
                            : "bg-gray-100 text-gray-400 cursor-not-allowed"
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {leftSeats === 0 && totalSeats > 0
                          ? t("bookings.tripFull")
                          : t("bookings.addBooking")}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleExpand(schedule.id)}
                        className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                          isExpanded
                            ? "bg-gray-900 text-white border-gray-900"
                            : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                        }`}
                      >
                        <Armchair className="w-3.5 h-3.5" />
                        {t("bookings.bookingsCount", {
                          count: manifestBookings.length,
                        })}
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Metrics Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-gray-100">
                    <div className="flex-1 max-w-md space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
                        <span className="font-semibold text-gray-700">
                          {t("bookings.seatsBookedSummary", {
                            occupied: occupiedSeats,
                            total: totalSeats,
                          })}
                        </span>
                        <span className="text-gray-500">
                          <span className="text-emerald-600 font-medium">
                            {t("bookings.confirmedCount", {
                              count: confirmedCount,
                            })}
                          </span>
                          {" · "}
                          <span className="text-amber-600 font-medium">
                            {t("bookings.pendingCount", {
                              count: pendingCount,
                            })}
                          </span>
                          {" · "}
                          <span className="text-gray-600 font-medium">
                            {t("bookings.leftCount", { count: leftSeats })}
                          </span>
                        </span>
                      </div>
                      <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${barColor}`}
                          style={{
                            width: `${occupancyPct}%`,
                            ...(!barColor
                              ? { backgroundColor: primaryColor }
                              : {}),
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-sm sm:text-end">
                      <span className="text-xs text-gray-400">
                        {t("bookings.confirmedRevenueLabel")}
                      </span>
                      <span className="font-bold text-gray-900">
                        {formatCurrency(confirmedRevenue)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Expanded Panel: Seat Map + Manifest */}
                {isExpanded && (
                  <div className="border-t border-gray-200 bg-gray-50/60 p-5">
                    <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-5 items-start">
                      {/* Left: Interactive Seat Map */}
                      <div className="space-y-3">
                        <SeatMapPicker
                          totalSeats={totalSeats}
                          busType={schedule.buses?.bus_type}
                          bookings={activeBookings}
                          mode="overview"
                          highlightedSeat={highlightedSeat}
                          onSelectOccupiedSeat={(booking) =>
                            handleSelectOccupiedSeat(schedule.id, booking)
                          }
                          onBookAvailableSeat={(seatNumber) => {
                            if (schedule.status === "cancelled") return;
                            onAddBooking(schedule.id, seatNumber);
                          }}
                          primaryColor={primaryColor}
                        />

                        {highlightedBooking && (
                          <div className="rounded-xl border border-gray-200 bg-white p-3 text-xs space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-gray-800">
                                {t("dashboard.seatNumber", {
                                  number: highlightedBooking.seat_number,
                                })}
                              </span>
                              <button
                                type="button"
                                aria-label={t("common.close")}
                                onClick={() =>
                                  setHighlightedSeatByTrip((prev) => ({
                                    ...prev,
                                    [schedule.id]: null,
                                  }))
                                }
                                className="text-gray-400 hover:text-gray-600"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="font-medium text-gray-700">
                              {highlightedBooking.passenger_name || "—"}
                            </p>
                            <p className="text-gray-500 flex items-center gap-1">
                              <Phone className="w-3 h-3 shrink-0" />
                              <span dir="ltr">
                                {highlightedBooking.passenger_phone || "—"}
                              </span>
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Right: Passenger Manifest */}
                      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                          <h4 className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                            {t("bookings.manifestTitle", {
                              count: manifestBookings.length,
                            })}
                          </h4>
                          {canBook && (
                            <button
                              type="button"
                              onClick={() => onAddBooking(schedule.id, null)}
                              className="text-xs font-semibold flex items-center gap-1 hover:underline"
                              style={{ color: primaryColor }}
                            >
                              <Plus className="w-3.5 h-3.5" />
                              {t("bookings.addPassenger")}
                            </button>
                          )}
                        </div>

                        {manifestBookings.length === 0 ? (
                          <div className="py-12 text-center text-gray-400">
                            <Armchair className="w-8 h-8 mx-auto mb-2 opacity-40" />
                            <p className="text-sm font-medium text-gray-500">
                              {t("bookings.noTripBookings")}
                            </p>
                            {canBook && (
                              <button
                                type="button"
                                onClick={() => onAddBooking(schedule.id, null)}
                                className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white hover:opacity-90 transition"
                                style={{ backgroundColor: primaryColor }}
                              >
                                <Plus className="w-3.5 h-3.5" />
                                {t("bookings.bookFirstSeat")}
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead className="bg-gray-50 border-b border-gray-100">
                                <tr>
                                  <th className="text-start px-4 py-2.5 text-xs font-medium text-gray-500">
                                    {t("bookings.table.seat")}
                                  </th>
                                  <th className="text-start px-4 py-2.5 text-xs font-medium text-gray-500">
                                    {t("bookings.table.passenger")}
                                  </th>
                                  <th className="text-start px-4 py-2.5 text-xs font-medium text-gray-500">
                                    {t("bookings.table.pickup")}
                                  </th>
                                  <th className="text-start px-4 py-2.5 text-xs font-medium text-gray-500">
                                    {t("bookings.table.payment")}
                                  </th>
                                  <th className="text-start px-4 py-2.5 text-xs font-medium text-gray-500">
                                    {t("bookings.table.amount")}
                                  </th>
                                  <th className="text-start px-4 py-2.5 text-xs font-medium text-gray-500">
                                    {t("bookings.table.status")}
                                  </th>
                                  <th className="text-start px-4 py-2.5 text-xs font-medium text-gray-500">
                                    {t("bookings.table.actions")}
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100">
                                {manifestBookings.map((booking) => {
                                  const bStatusClass =
                                    BOOKING_STATUS_CLASSES[booking.status] ||
                                    BOOKING_STATUS_CLASSES.pending;
                                  const isHighlighted =
                                    highlightedSeat ===
                                      Number(booking.seat_number) &&
                                    booking.status !== "cancelled";

                                  return (
                                    <tr
                                      key={booking.id}
                                      className={`transition-colors ${
                                        isHighlighted
                                          ? "bg-blue-50/70"
                                          : "hover:bg-gray-50"
                                      }`}
                                    >
                                      <td className="px-4 py-3">
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-gray-100 rounded-lg text-gray-800 text-xs font-semibold">
                                          <Armchair className="w-3 h-3" />
                                          {booking.seat_number}
                                        </span>
                                      </td>
                                      <td className="px-4 py-3">
                                        <p className="font-medium text-gray-900">
                                          {booking.passenger_name || "—"}
                                        </p>
                                        <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                                          <Phone className="w-3 h-3 shrink-0" />
                                          <span dir="ltr">
                                            {booking.passenger_phone || "—"}
                                          </span>
                                        </p>
                                      </td>
                                      <td className="px-4 py-3 text-xs text-gray-600">
                                        {booking.pickup_points?.name || "—"}
                                      </td>
                                      <td className="px-4 py-3 whitespace-nowrap">
                                        {booking.vf_cash_phone ? (
                                          <span className="inline-flex items-center gap-1 text-xs text-gray-700">
                                            <Smartphone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                            <span dir="ltr">
                                              {booking.vf_cash_phone}
                                            </span>
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 text-xs font-medium">
                                            <Banknote className="w-3.5 h-3.5" />
                                            {t("bookings.cashDesk")}
                                          </span>
                                        )}
                                      </td>
                                      <td className="px-4 py-3 font-semibold text-gray-900 whitespace-nowrap">
                                        {formatCurrency(booking.total_price)}
                                      </td>
                                      <td className="px-4 py-3">
                                        <span
                                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${bStatusClass}`}
                                        >
                                          {getBookingStatusLabel(
                                            booking.status,
                                          )}
                                        </span>
                                      </td>
                                      <td className="px-4 py-3">
                                        <div className="flex items-center gap-1.5">
                                          {booking.status === "pending" && (
                                            <>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  onConfirm(booking.id)
                                                }
                                                disabled={isUpdating}
                                                className="flex items-center gap-1 px-2.5 py-1 bg-emerald-500 text-white text-xs font-medium rounded-lg hover:bg-emerald-600 transition disabled:opacity-50 whitespace-nowrap"
                                              >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                {t("common.confirm")}
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  onCancel(booking.id, false)
                                                }
                                                disabled={isUpdating}
                                                className="flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-600 text-xs font-medium rounded-lg hover:bg-red-100 transition border border-red-200 disabled:opacity-50 whitespace-nowrap"
                                              >
                                                <X className="w-3.5 h-3.5" />
                                                {t("common.cancel")}
                                              </button>
                                            </>
                                          )}
                                          {booking.status === "confirmed" && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                onCancel(booking.id, true)
                                              }
                                              disabled={isUpdating}
                                              className="flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-600 text-xs font-medium rounded-lg hover:bg-red-100 transition border border-red-200 disabled:opacity-50 whitespace-nowrap"
                                            >
                                              <X className="w-3.5 h-3.5" />
                                              {t("common.cancel")}
                                            </button>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
