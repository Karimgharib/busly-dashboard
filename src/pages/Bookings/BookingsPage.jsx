// bus-dashboard/src/pages/Bookings/BookingsPage.jsx
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  MapPin,
  Armchair,
  X,
  Search,
  Phone,
  Smartphone,
  Banknote,
  Plus,
  Bus,
  List,
  Ticket,
  DollarSign,
  Calendar,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../hooks/useLanguage";
import { useSupabaseQuery } from "../../hooks/useSupabaseQuery";
import { useSupabaseMutate } from "../../hooks/useSupabaseMutate";
import TripBookingsView from "./components/TripBookingsView";
import AddBookingModal from "./components/AddBookingModal";

const STATUS_CLASSES = {
  pending: "bg-amber-100 text-amber-700 border-amber-200",
  confirmed: "bg-emerald-100 text-emerald-700 border-emerald-200",
  cancelled: "bg-red-100 text-red-700 border-red-200",
};

function toLocalDateKey(value) {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function BookingsPage() {
  const { tenantId, tenant } = useAuth();
  const {
    t,
    routeArrow,
    formatDate,
    formatTime,
    formatCurrency,
    formatNumber,
    getBookingStatusLabel,
  } = useLanguage();
  const primaryColor = tenant?.primary_color || "#2563eb";

  const [dateKeys] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const d = now.getDate();
    return {
      today: toLocalDateKey(new Date(y, m, d)),
      tomorrow: toLocalDateKey(new Date(y, m, d + 1)),
      weekEnd: toLocalDateKey(new Date(y, m, d + 6)),
    };
  });

  const [viewMode, setViewMode] = useState("trips"); // 'trips' | 'all'
  const [dateFilter, setDateFilter] = useState("all"); // 'all' | 'today' | 'tomorrow' | 'week' | 'custom'
  const [customDate, setCustomDate] = useState("");
  const [filter, setFilter] = useState("all"); // 'all' | 'pending' | 'confirmed' | 'cancelled'
  const [search, setSearch] = useState("");
  const [selectedTripId, setSelectedTripId] = useState("all");
  const [modalState, setModalState] = useState({
    open: false,
    scheduleId: null,
    seatNumber: null,
  });

  // Fetch all tenant bookings in one query (tenant-isolated)
  const { data: allBookings = [], isLoading: isLoadingBookings } =
    useSupabaseQuery({
      table: "bookings",
      queryKey: ["bookings", tenantId],
      select: "*, schedules(*, routes(*), buses(*)), pickup_points(name)",
      filters: { tenant_id: tenantId },
      orderBy: { column: "created_at", asc: false },
      enabled: !!tenantId,
    });

  // Fetch all tenant schedules for per-trip grouping & Add Booking modal
  const { data: schedules = [], isLoading: isLoadingSchedules } =
    useSupabaseQuery({
      table: "schedules",
      queryKey: ["schedules-for-bookings", tenantId],
      select: "*, routes(*), buses(*)",
      filters: { tenant_id: tenantId },
      orderBy: { column: "departure_time", asc: false },
      enabled: !!tenantId,
    });

  const { mutate: updateBooking, isPending: isUpdating } = useSupabaseMutate({
    table: "bookings",
    method: "update",
    queryKeysToInvalidate: [
      ["bookings", tenantId],
      ["bookings-count", tenantId],
      ["booked-seats"],
    ],
  });

  const openAddModal = (scheduleId = null, seatNumber = null) => {
    setModalState({
      open: true,
      scheduleId,
      seatNumber,
    });
  };

  const closeAddModal = () => {
    setModalState({ open: false, scheduleId: null, seatNumber: null });
  };

  const handleConfirm = (id) => {
    updateBooking({
      id,
      status: "confirmed",
      confirmed_at: new Date().toISOString(),
    });
  };

  const handleCancel = (id, isConfirmed = false) => {
    if (
      isConfirmed &&
      !window.confirm(t("bookings.confirmCancelConfirmed"))
    ) {
      return;
    }
    updateBooking({ id, status: "cancelled" });
  };

  const handleDatePreset = (preset) => {
    setDateFilter(preset);
    setCustomDate("");
    setSelectedTripId("all");
  };

  const handleCustomDateChange = (val) => {
    if (val) {
      setCustomDate(val);
      setDateFilter("custom");
    } else {
      setCustomDate("");
      setDateFilter("all");
    }
    setSelectedTripId("all");
  };

  // Date-filtered schedules and bookings (local departure date, fallback to created_at)
  const { dateFilteredSchedules, dateFilteredBookings } = useMemo(() => {
    const matchesDate = (dateValue) => {
      if (dateFilter === "all") return true;
      const key = toLocalDateKey(dateValue);
      if (!key) return false;
      if (dateFilter === "today") return key === dateKeys.today;
      if (dateFilter === "tomorrow") return key === dateKeys.tomorrow;
      if (dateFilter === "week") {
        return key >= dateKeys.today && key <= dateKeys.weekEnd;
      }
      if (dateFilter === "custom") {
        return !customDate || key === customDate;
      }
      return true;
    };

    return {
      dateFilteredSchedules: schedules.filter((s) =>
        matchesDate(s.departure_time),
      ),
      dateFilteredBookings: allBookings.filter((b) =>
        matchesDate(b.schedules?.departure_time || b.created_at),
      ),
    };
  }, [schedules, allBookings, dateFilter, customDate, dateKeys]);

  // KPI & filter badge counts
  const counts = useMemo(() => {
    let pending = 0;
    let confirmed = 0;
    let cancelled = 0;
    let confirmedRevenue = 0;

    dateFilteredBookings.forEach((b) => {
      if (b.status === "pending") {
        pending += 1;
      } else if (b.status === "confirmed") {
        confirmed += 1;
        confirmedRevenue += Number(b.total_price || 0);
      } else if (b.status === "cancelled") {
        cancelled += 1;
      }
    });

    return {
      all: dateFilteredBookings.length,
      active: pending + confirmed,
      pending,
      confirmed,
      cancelled,
      confirmedRevenue,
    };
  }, [dateFilteredBookings]);

  // Flat view filtered bookings
  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dateFilteredBookings.filter((b) => {
      if (filter !== "all" && b.status !== filter) return false;
      if (selectedTripId !== "all" && b.schedule_id !== selectedTripId) {
        return false;
      }
      if (!q) return true;
      return (
        b.passenger_name?.toLowerCase().includes(q) ||
        b.passenger_phone?.includes(q) ||
        b.vf_cash_phone?.includes(q) ||
        String(b.seat_number || "").includes(q) ||
        b.schedules?.routes?.from_city?.toLowerCase().includes(q) ||
        b.schedules?.routes?.to_city?.toLowerCase().includes(q) ||
        b.schedules?.buses?.name?.toLowerCase().includes(q)
      );
    });
  }, [dateFilteredBookings, filter, selectedTripId, search]);

  const isLoading = isLoadingBookings || isLoadingSchedules;

  const stats = [
    {
      label: t("bookings.stats.activeBookings"),
      value: formatNumber(counts.active),
      icon: Ticket,
      iconClass: "bg-blue-50 text-blue-600",
    },
    {
      label: t("bookings.stats.pendingReview"),
      value: formatNumber(counts.pending),
      icon: Clock,
      iconClass: "bg-amber-50 text-amber-600",
    },
    {
      label: t("bookings.stats.confirmed"),
      value: formatNumber(counts.confirmed),
      icon: CheckCircle2,
      iconClass: "bg-emerald-50 text-emerald-600",
    },
    {
      label: t("bookings.stats.confirmedRevenue"),
      value: formatCurrency(counts.confirmedRevenue),
      icon: DollarSign,
      iconClass: "bg-purple-50 text-purple-600",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {t("bookings.title")}
          </h1>
          <p className="text-sm text-gray-500 mt-1">{t("bookings.subtitle")}</p>
        </div>

        <button
          type="button"
          onClick={() => openAddModal(null, null)}
          style={{ backgroundColor: primaryColor }}
          className="inline-flex items-center justify-center gap-2 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:opacity-90 transition shadow-sm w-fit"
        >
          <Plus className="w-4 h-4" />
          {t("bookings.addBooking")}
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="bg-white rounded-2xl border border-gray-200 p-4 flex items-center gap-3.5"
          >
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${stat.iconClass}`}
            >
              <stat.icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-gray-500 truncate">{stat.label}</p>
              <p className="text-xl font-bold text-gray-900 truncate">
                {stat.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Day Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex flex-wrap gap-1 p-1 bg-gray-100 rounded-xl w-fit">
          {[
            { id: "all", label: t("bookings.datePresets.all") },
            { id: "today", label: t("bookings.datePresets.today") },
            { id: "tomorrow", label: t("bookings.datePresets.tomorrow") },
            { id: "week", label: t("bookings.datePresets.week") },
          ].map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleDatePreset(preset.id)}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
                dateFilter === preset.id
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Calendar className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="date"
              value={customDate}
              onChange={(e) => handleCustomDateChange(e.target.value)}
              aria-label={t("bookings.filterByDateAria")}
              className={`ps-9 pe-3 py-2 text-sm border rounded-xl bg-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-50 transition ${
                dateFilter === "custom"
                  ? "border-blue-400 text-gray-900 font-medium"
                  : "border-gray-200 text-gray-600"
              }`}
            />
          </div>

          {(dateFilter !== "all" || customDate) && (
            <button
              type="button"
              onClick={() => handleDatePreset("all")}
              className="w-9 h-9 rounded-xl border border-gray-200 bg-white text-gray-400 hover:text-gray-700 hover:bg-gray-50 flex items-center justify-center transition"
              title={t("bookings.clearDateFilter")}
              aria-label={t("bookings.clearDateFilter")}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* View mode toggle */}
          <div className="flex gap-1 p-1 bg-gray-100 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setViewMode("trips")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
                viewMode === "trips"
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <Bus className="w-4 h-4" />
              {t("bookings.viewByTrip")}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("all")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
                viewMode === "all"
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <List className="w-4 h-4" />
              {t("bookings.viewAll")}
            </button>
          </div>

          {/* Status filter pills with counts */}
          <div className="flex flex-wrap gap-1 p-1 bg-gray-100 rounded-xl w-fit">
            {[
              { id: "all", label: t("bookings.statusAll"), count: counts.all },
              {
                id: "pending",
                label: getBookingStatusLabel("pending"),
                count: counts.pending,
              },
              {
                id: "confirmed",
                label: getBookingStatusLabel("confirmed"),
                count: counts.confirmed,
              },
              {
                id: "cancelled",
                label: getBookingStatusLabel("cancelled"),
                count: counts.cancelled,
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  filter === item.id
                    ? "bg-white text-gray-900 shadow-sm"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-full font-semibold ${
                    filter === item.id
                      ? "bg-gray-100 text-gray-700"
                      : "bg-gray-200/70 text-gray-500"
                  }`}
                >
                  {item.count}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Search + Trip Filter (in 'all' view) */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          {viewMode === "all" && (
            <select
              value={selectedTripId}
              onChange={(e) => setSelectedTripId(e.target.value)}
              className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white text-gray-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-50"
            >
              <option value="all">{t("bookings.allTrips")}</option>
              {dateFilteredSchedules.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.routes?.from_city} {routeArrow} {s.routes?.to_city} (
                  {formatDate(s.departure_time)} {formatTime(s.departure_time)})
                </option>
              ))}
            </select>
          )}

          <div className="relative flex-1 sm:w-72">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder={t("bookings.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full ps-9 pe-4 py-2 text-sm border border-gray-200 rounded-xl bg-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-50"
            />
          </div>
        </div>
      </div>

      {/* Main Content */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 bg-gray-200/70 rounded-2xl animate-pulse"
            />
          ))}
        </div>
      ) : viewMode === "trips" ? (
        <TripBookingsView
          schedules={dateFilteredSchedules}
          allBookings={dateFilteredBookings}
          statusFilter={filter}
          search={search}
          primaryColor={primaryColor}
          isUpdating={isUpdating}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
          onAddBooking={openAddModal}
        />
      ) : filteredBookings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 text-center py-20 text-gray-400">
          <Armchair className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p className="font-medium text-gray-600">
            {t("bookings.noBookingsFound")}
          </p>
          <p className="text-xs mt-1 mb-4">{t("bookings.noBookingsHint")}</p>
          <button
            type="button"
            onClick={() => openAddModal(null, null)}
            style={{ backgroundColor: primaryColor }}
            className="inline-flex items-center gap-1.5 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:opacity-90 transition"
          >
            <Plus className="w-4 h-4" />
            {t("bookings.addBooking")}
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-start px-5 py-3 font-medium text-gray-500">
                    {t("bookings.table.passenger")}
                  </th>
                  <th className="text-start px-5 py-3 font-medium text-gray-500">
                    {t("bookings.table.route")}
                  </th>
                  <th className="text-start px-5 py-3 font-medium text-gray-500">
                    {t("bookings.table.pickupPoint")}
                  </th>
                  <th className="text-start px-5 py-3 font-medium text-gray-500">
                    {t("bookings.table.seat")}
                  </th>
                  <th className="text-start px-5 py-3 font-medium text-gray-500">
                    {t("bookings.table.amount")}
                  </th>
                  <th className="text-start px-5 py-3 font-medium text-gray-500">
                    {t("bookings.table.payment")}
                  </th>
                  <th className="text-start px-5 py-3 font-medium text-gray-500">
                    {t("bookings.table.date")}
                  </th>
                  <th className="text-start px-5 py-3 font-medium text-gray-500">
                    {t("bookings.table.status")}
                  </th>
                  <th className="text-start px-5 py-3 font-medium text-gray-500">
                    {t("bookings.table.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredBookings.map((booking) => {
                  const s = booking.schedules;
                  const statusClass =
                    STATUS_CLASSES[booking.status] || STATUS_CLASSES.pending;
                  return (
                    <tr
                      key={booking.id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-900">
                          {booking.passenger_name || "—"}
                        </p>
                        <p className="text-gray-400 text-xs flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 shrink-0" />
                          <span dir="ltr">
                            {booking.passenger_phone || "—"}
                          </span>
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <span className="flex items-center gap-1.5 text-gray-700 whitespace-nowrap">
                          <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                          {s?.routes?.from_city} {routeArrow}{" "}
                          {s?.routes?.to_city}
                        </span>
                        <span className="text-xs text-gray-400 flex items-center gap-1 mt-0.5 whitespace-nowrap">
                          <Clock className="w-3 h-3 shrink-0" />
                          {s?.departure_time
                            ? `${formatDate(s.departure_time)} • ${formatTime(s.departure_time)}`
                            : "—"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-gray-700">
                        {booking.pickup_points?.name || "—"}
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-gray-100 rounded-lg text-gray-700 font-medium">
                          <Armchair className="w-3.5 h-3.5" />
                          {booking.seat_number}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-semibold text-gray-900 whitespace-nowrap">
                        {formatCurrency(booking.total_price)}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        {booking.vf_cash_phone ? (
                          <span className="inline-flex items-center gap-1.5 text-gray-700">
                            <Smartphone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                            <span dir="ltr">{booking.vf_cash_phone}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-gray-100 text-gray-600 text-xs font-medium">
                            <Banknote className="w-3.5 h-3.5" />
                            {t("bookings.cashDesk")}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-gray-500 whitespace-nowrap">
                        {booking.payment_submitted_at
                          ? formatDate(booking.payment_submitted_at)
                          : formatDate(booking.created_at)}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${statusClass}`}
                        >
                          {getBookingStatusLabel(booking.status)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          {booking.status === "pending" && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleConfirm(booking.id)}
                                disabled={isUpdating}
                                className="flex items-center gap-1 px-3 py-1.5 bg-emerald-500 text-white text-xs font-medium rounded-lg hover:bg-emerald-600 transition-colors disabled:opacity-50 whitespace-nowrap"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {t("common.confirm")}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCancel(booking.id, false)}
                                disabled={isUpdating}
                                className="flex items-center gap-1 px-3 py-1.5 bg-red-50 text-red-600 text-xs font-medium rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50 border border-red-200 whitespace-nowrap"
                              >
                                <X className="w-3.5 h-3.5" />
                                {t("common.cancel")}
                              </button>
                            </>
                          )}
                          {booking.status === "confirmed" && (
                            <button
                              type="button"
                              onClick={() => handleCancel(booking.id, true)}
                              disabled={isUpdating}
                              className="flex items-center gap-1 px-3 py-1.5 bg-red-50 text-red-600 text-xs font-medium rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50 border border-red-200 whitespace-nowrap"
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
        </div>
      )}

      {/* Add Walk-in Booking Modal */}
      {modalState.open && (
        <AddBookingModal
          key={`${modalState.scheduleId || "any"}-${modalState.seatNumber || "none"}`}
          schedules={schedules}
          initialScheduleId={modalState.scheduleId}
          initialSeatNumber={modalState.seatNumber}
          onClose={closeAddModal}
          onSuccess={closeAddModal}
        />
      )}
    </div>
  );
}
