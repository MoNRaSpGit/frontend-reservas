import { useEffect, useMemo, useState } from "react";
import { BookingModal } from "./components/BookingModal";
import { PeluqueroPicker } from "./components/PeluqueroPicker";
import { createReservation, fetchBusySlots, PeluqueriaSlotTakenError, recordCalendarView, recordPricesView, recordVisit } from "./peluqueria.client";
import { CalendarPicker } from "./components/CalendarPicker";
import { addMyTurn, MyTurns } from "./components/MyTurns";
import { GalleryView } from "./components/GalleryTab";
import { ClientTabs, hasPrices, PricesList, type ClientTab } from "./components/PricesTab";
import { saveRememberedClient } from "./peluqueria.session";
import { addDaysKey, buildSlotsForWeekday, buildUpcomingSalonDays, formatDateKey, isSlotInThePast, salonDayFromKey, STRIP_DAYS, workerWord } from "./peluqueria.shared";
import type { PeluqueriaBarber, PeluqueriaSalon } from "./peluqueria.types";

export function PeluqueriaHomePage({ salon }: { salon: PeluqueriaSalon }) {
  // Paso 1: elegir peluquero (null = todavia no eligio, se muestra el
  // picker). Paso 2: calendario de ESE peluquero. Paso 3 (BookingModal):
  // confirmar nombre y celular (si el celular ya la conoce, solo pregunta
  // "¿sos vos?").
  const [pickedBarber, setSelectedBarber] = useState<PeluqueriaBarber | null>(null);
  // Con un solo trabajador no se pregunta "¿con quién?".
  const selectedBarber = pickedBarber ?? (salon.barbers.length === 1 ? salon.barbers[0] : null);
  // Locales con servicios (ej. manicura): se elige, opcional, en la ventana de reserva.
  const services = salon.services ?? [];
  // PRUEBA (03/12/2026): Versión 1 (completa) / Versión 2 (simple) para que
  // la clienta elija. Cuando elija, se saca el selector y queda una sola.
  // 03/12/2026: botones OCULTOS y Versión 2 por defecto. Para volver a mostrarlos: SHOW_VERSION_SWITCH = true.
  const SHOW_VERSION_SWITCH = false;
  const [serviceVersion, setServiceVersion] = useState<1 | 2>(() => (SHOW_VERSION_SWITCH && localStorage.getItem("frontend-reservas.serviceVersion") === "1" ? 1 : 2));
  function changeServiceVersion(version: 1 | 2) {
    setServiceVersion(version);
    localStorage.setItem("frontend-reservas.serviceVersion", String(version));
  }

  const salonDays = useMemo(() => buildUpcomingSalonDays(salon.schedule), [salon.schedule]);
  const [selectedDateKey, setSelectedDateKey] = useState(salonDays[0]?.dateKey ?? "");
  const [busySlots, setBusySlots] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [bookingSlot, setBookingSlot] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedMessage, setConfirmedMessage] = useState<string | null>(null);

  // "Ver más fechas" (04/12/2026): solo si el local deja reservar mas alla de la tira.
  const todayKey = formatDateKey(new Date());
  const lastBookableKey = salon.schedule.maxDays && salon.schedule.maxDays > STRIP_DAYS ? addDaysKey(todayKey, salon.schedule.maxDays - 1) : null;
  const [showCalendar, setShowCalendar] = useState(false);
  const isFarDay = !salonDays.some((day) => day.dateKey === selectedDateKey);

  const firstDateKey = salonDays[0]?.dateKey;
  const lastDateKey = salonDays[salonDays.length - 1]?.dateKey;
  // Dia elegido en el calendario (fuera de la tira): se piden SOLO sus ocupados.
  const [farBusy, setFarBusy] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!selectedBarber || !isFarDay || !selectedDateKey) return;
    let cancelled = false;
    fetchBusySlots(salon.slug, selectedBarber.id, selectedDateKey, selectedDateKey)
      .then((slots) => {
        if (!cancelled) setFarBusy(new Set(slots.map((slot) => `${slot.date} ${slot.time}`)));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [salon.slug, selectedBarber, isFarDay, selectedDateKey, confirmedMessage]);

  // Cuenta la visita en Movimientos (una vez por local abierto).
  useEffect(() => {
    recordVisit(salon.slug);
  }, [salon.slug]);

  useEffect(() => {
    if (!selectedBarber || !firstDateKey || !lastDateKey) return;
    let cancelled = false;

    setIsLoading(true);
    setLoadError(null);

    fetchBusySlots(salon.slug, selectedBarber.id, firstDateKey, lastDateKey)
      .then((slots) => {
        if (cancelled) return;
        setBusySlots(new Set(slots.map((slot) => `${slot.date} ${slot.time}`)));
      })
      .catch(() => {
        if (!cancelled) setLoadError("No se pudieron cargar los horarios. Recargá la página.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // Se vuelve a cargar al elegir peluquero y cada vez que se confirma
    // una reserva (ver handleConfirmBooking), via confirmedMessage.
  }, [salon.slug, selectedBarber, firstDateKey, lastDateKey, confirmedMessage]);

  const selectedDay = salonDays.find((day) => day.dateKey === selectedDateKey) ?? (selectedDateKey ? salonDayFromKey(selectedDateKey) : undefined);
  const daySlots = useMemo(() => (selectedDay ? buildSlotsForWeekday(salon.schedule, selectedDay.weekday) : []), [salon.schedule, selectedDay]);

  function handleOpenBooking(time: string) {
    setBookingError(null);
    setConfirmedMessage(null);
    setBookingSlot(time);
  }

  async function handleConfirmBooking(clientName: string, clientPhone: string, serviceIds: string[] = [], serviceGroups: string[] = []) {
    if (!selectedBarber || !selectedDay || !bookingSlot) return;
    setIsSubmitting(true);
    setBookingError(null);

    try {
      const created = await createReservation(salon.slug, {
        barberId: selectedBarber.id,
        date: selectedDay.dateKey,
        time: bookingSlot,
        clientName,
        clientPhone,
        serviceIds: serviceIds.length ? serviceIds : undefined,
        serviceGroups: serviceGroups.length ? serviceGroups : undefined
      });
      // El celular se acuerda de ella/el para la proxima vez.
      saveRememberedClient({ name: clientName, phone: clientPhone });
      const serviceText = services
        .filter((item) => serviceIds.includes(item.id))
        .map((item) => `${item.name} (${item.group.toLowerCase()})`)
        .join(" y ") || serviceGroups.map((group) => group.toLowerCase()).join(" y ");
      // "Mis turnos": con la llave puede cancelarlo desde este celular.
      if (created.cancelToken) {
        addMyTurn(salon.slug, { id: created.id, token: created.cancelToken, date: selectedDay.dateKey, time: bookingSlot, worker: selectedBarber.name, service: serviceText || undefined });
      }
      setConfirmedMessage(
        `🎉 ¡Listo, ${clientName}! Tu turno${serviceText ? ` de ${serviceText}` : ""} con ${selectedBarber.name} quedó para el ${selectedDay.dayNumber} de ${selectedDay.monthLabel} a las ${bookingSlot}. ¡Te esperamos!`
      );
      setBookingSlot(null);
    } catch (error) {
      setBookingError(error instanceof PeluqueriaSlotTakenError || error instanceof Error ? error.message : "No se pudo guardar la reserva. Probá de nuevo.");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Pestañas Reservar / Precios (04/12/2026): solo si el local tiene precios.
  const [tab, setTab] = useState<ClientTab>("reservar");
  const gallery = salon.gallery ?? [];
  const showPrices = hasPrices(services);
  const showWork = gallery.length > 0;
  const showTabs = showPrices || showWork;
  function changeTab(next: ClientTab) {
    if (next === tab) return;
    setTab(next);
    if (next === "precios") recordPricesView(salon.slug);
    window.scrollTo({ top: 0 });
  }

  if (showPrices && tab === "precios") {
    return (
      <div className="peluqueria-page">
        <ClientTabs tab={tab} onChange={changeTab} showPrices={showPrices} showWork={showWork} />
        <PricesList services={services} onBook={() => changeTab("reservar")} />
      </div>
    );
  }

  if (showWork && tab === "trabajos") {
    return (
      <div className="peluqueria-page">
        <ClientTabs tab={tab} onChange={changeTab} showPrices={showPrices} showWork={showWork} />
        <GalleryView photos={gallery} onBook={() => changeTab("reservar")} />
      </div>
    );
  }

  // Al cancelar: mensaje + se refrescan los ocupados (dependen de confirmedMessage).
  const myTurns = <MyTurns slug={salon.slug} version={confirmedMessage ? confirmedMessage.length : 0} onCancelled={(message) => setConfirmedMessage(`✔ ${message}`)} />;

  if (!selectedBarber) {
    return <PeluqueroPicker barbers={salon.barbers} onSelect={setSelectedBarber} top={<>{confirmedMessage ? <p className="confirmed-banner">{confirmedMessage}</p> : null}{myTurns}</>} />;
  }

  return (
    <div className="peluqueria-page">
      {salon.barbers.length > 1 ? (
        <button type="button" className="back-link" onClick={() => setSelectedBarber(null)}>
          ← Cambiar {workerWord(salon.name)}
        </button>
      ) : null}

      {SHOW_VERSION_SWITCH && services.length > 0 ? (
        <div className="version-switch" role="group" aria-label="Versión">
          {([1, 2] as const).map((version) => (
            <button
              key={version}
              type="button"
              className={serviceVersion === version ? "version-switch-active" : ""}
              aria-pressed={serviceVersion === version}
              onClick={() => changeServiceVersion(version)}
            >
              Versión {version}
            </button>
          ))}
        </div>
      ) : null}

      {showTabs ? <ClientTabs tab={tab} onChange={changeTab} showPrices={showPrices} showWork={showWork} /> : null}

      <header className="peluqueria-header">
        <h1>
          Turno con <span className="grad">{selectedBarber.name}</span>
        </h1>
        <p>Elegí el día y tocá un horario libre.</p>
      </header>

      {confirmedMessage ? <p className="confirmed-banner">{confirmedMessage}</p> : null}

      {myTurns}

      {salonDays.length === 0 ? <p className="status-text">Este local todavía no cargó sus horarios.</p> : null}

      <div className="day-picker">
        {salonDays.map((day) => (
          <button
            key={day.dateKey}
            type="button"
            className={day.dateKey === selectedDateKey ? "day-chip day-chip-active" : "day-chip"}
            onClick={() => setSelectedDateKey(day.dateKey)}
          >
            <span className="day-chip-weekday">{day.weekdayLabel.slice(0, 3)}</span>
            <span className="day-chip-number">{day.dayNumber}</span>
            <span className="day-chip-month">{day.monthLabel.slice(0, 3)}</span>
          </button>
        ))}
      </div>

      {lastBookableKey && selectedBarber ? (
        <button
          type="button"
          className={isFarDay ? "more-dates-button more-dates-button-active" : "more-dates-button"}
          onClick={() => {
            setShowCalendar(true);
            recordCalendarView(salon.slug);
          }}
        >
          📅 {isFarDay && selectedDay ? `${selectedDay.weekdayLabel} ${selectedDay.dayNumber} de ${selectedDay.monthLabel} · Cambiar fecha` : "Ver más fechas"}
        </button>
      ) : null}

      {showCalendar && lastBookableKey && selectedBarber ? (
        <CalendarPicker
          slug={salon.slug}
          barberId={selectedBarber.id}
          schedule={salon.schedule}
          firstKey={todayKey}
          lastKey={lastBookableKey}
          selectedKey={selectedDateKey}
          // Elegir el dia solo marca el calendario: la pagina cambia recien al tocar un horario.
          onPick={() => undefined}
          onPickSlot={(key, time) => {
            setSelectedDateKey(key);
            setShowCalendar(false);
            handleOpenBooking(time);
          }}
          // Cerrar sin elegir horario (04/12/2026): vuelve la tira y "Ver más fechas".
          onClose={() => {
            setShowCalendar(false);
            if (isFarDay) setSelectedDateKey(salonDays[0]?.dateKey ?? "");
          }}
        />
      ) : null}

      {isLoading ? (
        <p className="status-text">Cargando horarios…</p>
      ) : loadError ? (
        <p className="status-text status-error">{loadError}</p>
      ) : (
        <>
          <p className="slots-title">
            Horarios del {selectedDay?.weekdayLabel.toLowerCase()} {selectedDay?.dayNumber}
          </p>
          <div className="slots-grid">
            {daySlots.map((time) => {
              const isPast = selectedDay ? isSlotInThePast(selectedDay.dateKey, time) : false;
              const isBusy = selectedDay ? busySlots.has(`${selectedDay.dateKey} ${time}`) || farBusy.has(`${selectedDay.dateKey} ${time}`) : false;
              const isDisabled = isPast || isBusy;

              return (
                <button
                  key={time}
                  type="button"
                  className={isDisabled ? "slot-button slot-button-disabled" : "slot-button"}
                  disabled={isDisabled}
                  onClick={() => handleOpenBooking(time)}
                >
                  {time}
                  {isBusy && !isPast ? <span className="slot-busy-label">Ocupado</span> : null}
                </button>
              );
            })}
          </div>
        </>
      )}

      {bookingSlot && selectedDay ? (
        <BookingModal
          dateLabel={`${selectedDay.weekdayLabel} ${selectedDay.dayNumber} de ${selectedDay.monthLabel}`}
          time={bookingSlot}
          barberName={selectedBarber.name}
          services={services}
          serviceVersion={serviceVersion}
          policy={salon.policy ?? null}
          isSubmitting={isSubmitting}
          errorMessage={bookingError}
          onCancel={() => setBookingSlot(null)}
          onConfirm={handleConfirmBooking}
        />
      ) : null}
    </div>
  );
}
