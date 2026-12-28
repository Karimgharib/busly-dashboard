import { useMemo } from "react";
import { Bus } from "lucide-react";
import { useLanguage } from "../../../hooks/useLanguage";

export default function SeatMapPicker({
  totalSeats = 0,
  busType,
  bookings = [],
  mode = "select",
  selectedSeats = [],
  onToggleSeat,
  onBookAvailableSeat,
  highlightedSeat = null,
  onSelectOccupiedSeat,
  primaryColor = "#2563eb",
}) {
  const { t, getBusTypeLabel, getBookingStatusLabel } = useLanguage();

  const seatMap = useMemo(() => {
    const count = Math.max(0, Number(totalSeats) || 0);
    return Array.from({ length: count }, (_, idx) => idx + 1);
  }, [totalSeats]);

  const bookingsBySeat = useMemo(() => {
    const map = new Map();
    bookings.forEach((b) => {
      if (b.status !== "cancelled" && b.seat_number != null) {
        map.set(Number(b.seat_number), b);
      }
    });
    return map;
  }, [bookings]);

  const rows = useMemo(() => {
    const grouped = [];
    for (let i = 0; i < seatMap.length; i += 4) {
      grouped.push(seatMap.slice(i, i + 4));
    }
    return grouped;
  }, [seatMap]);

  if (seatMap.length === 0) {
    return (
      <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-center text-xs text-gray-500">
        {t("seatMap.noLayout")}
      </div>
    );
  }

  const renderSeatButton = (seatNumber) => {
    const booking = bookingsBySeat.get(seatNumber);
    const isSelected = mode === "select" && selectedSeats.includes(seatNumber);
    const isHighlighted = mode === "overview" && highlightedSeat === seatNumber;
    const isConfirmed = booking?.status === "confirmed";
    const isPending = booking?.status === "pending";

    const title = booking
      ? t("seatMap.occupiedTooltip", {
          seat: seatNumber,
          name: booking.passenger_name || t("seatMap.defaultPassenger"),
          status: getBookingStatusLabel(isConfirmed ? "confirmed" : "pending"),
        })
      : mode === "overview"
        ? t("seatMap.availableOverviewTooltip", { seat: seatNumber })
        : t("seatMap.seatTooltip", { seat: seatNumber });

    const handleClick = () => {
      if (mode === "select") {
        if (booking) return;
        onToggleSeat?.(seatNumber);
      } else if (booking) {
        onSelectOccupiedSeat?.(booking);
      } else {
        onBookAvailableSeat?.(seatNumber);
      }
    };

    let classes =
      "w-9 h-9 rounded-lg text-xs font-bold border transition-all flex items-center justify-center";

    if (isSelected) {
      classes +=
        " text-white border-transparent shadow-sm scale-105 cursor-pointer";
    } else if (isConfirmed) {
      classes +=
        mode === "select"
          ? " bg-emerald-100 text-emerald-700 border-emerald-200 cursor-not-allowed opacity-85"
          : " bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-200/80 cursor-pointer";
    } else if (isPending) {
      classes +=
        mode === "select"
          ? " bg-amber-100 text-amber-700 border-amber-200 cursor-not-allowed opacity-85"
          : " bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-200/80 cursor-pointer";
    } else {
      classes +=
        " bg-white text-gray-700 border-gray-200 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 cursor-pointer";
    }

    if (isHighlighted) {
      classes += " ring-2 ring-offset-1 ring-gray-800 scale-105";
    }

    return (
      <button
        key={seatNumber}
        type="button"
        disabled={mode === "select" && !!booking}
        onClick={handleClick}
        title={title}
        aria-label={title}
        style={isSelected ? { backgroundColor: primaryColor } : undefined}
        className={classes}
      >
        {seatNumber}
      </button>
    );
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
          {t("seatMap.title")}
        </span>
        <span className="text-[11px] font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
          {busType ? `${getBusTypeLabel(busType)} • ` : ""}
          {t("seatMap.seatsCount", { count: seatMap.length })}
        </span>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mb-3 text-[11px] text-gray-600">
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded border border-gray-300 bg-gray-100 inline-block" />
          {t("seatMap.available")}
        </span>
        {mode === "select" && (
          <span className="flex items-center gap-1.5">
            <span
              className="w-3.5 h-3.5 rounded inline-block"
              style={{ backgroundColor: primaryColor }}
            />
            {t("seatMap.selectedCount", { count: selectedSeats.length })}
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded border border-emerald-300 bg-emerald-100 inline-block" />
          {t("seatMap.confirmed")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded border border-amber-300 bg-amber-100 inline-block" />
          {t("seatMap.pending")}
        </span>
      </div>

      {/* Front of bus indicator */}
      <div className="flex justify-center mb-2">
        <div className="w-24 h-6 rounded-t-xl bg-gray-100 border border-gray-200 border-b-0 flex items-center justify-center gap-1 text-[10px] font-medium text-gray-500">
          <Bus className="w-3 h-3" />
          {t("seatMap.front")}
        </div>
      </div>

      {/* Seat grid (2 + aisle + 2) */}
      <div className="bg-gray-50 rounded-xl p-3 border border-gray-200/80" dir="ltr">
        <div className="flex flex-col items-center gap-1.5">
          {rows.map((rowSeats, rowIdx) => (
            <div
              key={rowIdx}
              className="flex items-center justify-center gap-1.5 w-full"
            >
              {rowSeats.slice(0, 2).map(renderSeatButton)}

              {/* Aisle */}
              <div className="w-6 shrink-0" />

              {rowSeats.slice(2, 4).map(renderSeatButton)}
            </div>
          ))}
        </div>
      </div>

      {mode === "overview" && (
        <p className="text-[11px] text-gray-400 text-center mt-2.5">
          {t("seatMap.overviewHint")}
        </p>
      )}
    </div>
  );
}
