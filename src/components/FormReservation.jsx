import { useEffect, useState } from "react";

const initialForm = {
  fullName: "",
  whatsapp: "",
  email: "",
  eventType: "",
  eventDate: "",
  startTime: "",
  duration: "2",
  services: [],
  childrenCount: "",
  quotationDetails: null,
  address: "",
  theme: "",
  birthdayAge: "",
  notes: "",
  accepted: false,
  photoAuthorization: "",
};

const serviceOptions = [
  "Pintacaritas",
  "Hair Party",
  "Stand de glitter para adultos",
  "Otros servicios",
];

const eventTypes = [
  "Cumpleaños infantil",
  "Actividad escolar",
  "Evento familiar",
  "Evento corporativo",
  "Otro",
];

function getToday() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getEndTime(startTime, duration) {
  if (!startTime) return "";

  const [hours, minutes] = startTime.split(":").map(Number);
  const totalMinutes = hours * 60 + minutes + Number(duration) * 60;

  const endHours = Math.floor(totalMinutes / 60) % 24;
  const endMinutes = totalMinutes % 60;

  return `${String(endHours).padStart(2, "0")}:${String(
    endMinutes
  ).padStart(2, "0")}`;
}



export default function FormReservation({ initialData = null }) {

  const [step, setStep] = useState(1);

  const [form, setForm] = useState(() => ({
    ...initialForm,
    ...(initialData || {}),
    accepted: false,
    photoAuthorization: "",
  }));

  // Información del presupuesto y comprobante fiscal.
  const quotationDetails = form.quotationDetails;


// Identificar si la reserva procede de una cotización.
const hasQuotation = Boolean(quotationDetails);

// Obtener la ubicación geográfica de la cotización.
const quotedLocation = hasQuotation
  ? quotationDetails.locationType === "santo_domingo"
    ? "Santo Domingo"
    : [
        quotationDetails.municipality,
        quotationDetails.province,
      ]
        .filter(Boolean)
        .join(", ")
  : "";


  const estimatedTotal = Number(
    quotationDetails?.estimatedTotal
  );

  const hasEstimatedTotal =
    quotationDetails?.estimatedTotal != null &&
    Number.isFinite(estimatedTotal) &&
    estimatedTotal > 0;

  const requiresFiscalReceipt =
    quotationDetails?.requiresFiscalReceipt === true;

  const baseTotal = quotationDetails?.baseTotal ?? null;

  const fiscalRate = quotationDetails?.fiscalRate ?? 0;

  const fiscalAmount = quotationDetails?.fiscalAmount ?? 0;


  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [quotationModified, setQuotationModified] = useState(false);
  const [availability, setAvailability] = useState(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);

  useEffect(() => {
  const eventDate = form.eventDate;
  const startTime = form.startTime;
  const duration = form.duration;

  if (
    !eventDate ||
    !startTime ||
    !duration ||
    eventDate < getToday()
  ) {
    return;
  }

  const controller = new AbortController();

  const timer = setTimeout(async () => {
    setCheckingAvailability(true);
    setAvailability(null);

    try {
      const params = new URLSearchParams({
        date: eventDate,
        time: startTime,
        duration: duration,
      });

      const response = await fetch(
        `/api/check-availability?${params.toString()}`,
        { signal: controller.signal }
      );

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(
          "No pudimos consultar la disponibilidad."
        );
      }

      if (!controller.signal.aborted) {
        setAvailability(result);
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error(
          "Error consultando disponibilidad:",
          error
        );

        if (!controller.signal.aborted) {
          setAvailability({
            ok: false,
            message:
              "No pudimos verificar la disponibilidad. " +
              "Puedes continuar con tu solicitud.",
          });
        }
      }
    } finally {
      if (!controller.signal.aborted) {
        setCheckingAvailability(false);
      }
    }
  }, 400);

  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}, [form.eventDate, form.startTime, form.duration]);

  
const updateField = (field, value) => {

  // Detectar cambios que afectan el presupuesto original.
  const pricingFields = [
    "duration",
    "childrenCount",
  ];

  if (
    quotationDetails &&
    pricingFields.includes(field) &&
    form[field] !== value
  ) {
    setQuotationModified(true);
  }

  // Reiniciar la consulta de disponibilidad.
  if (
    ["eventDate", "startTime", "duration"].includes(field)
  ) {
    setAvailability(null);
    setCheckingAvailability(false);
  }

  setForm((previous) => ({
    ...previous,
    [field]: value,
  }));

  setErrors((previous) => ({
    ...previous,
    [field]: "",
  }));
};


  
const toggleService = (service) => {

  // Detectar modificaciones en los servicios cotizados.
  if (quotationDetails) {
    setQuotationModified(true);
  }

  setForm((previous) => ({
    ...previous,
    services: previous.services.includes(service)
      ? previous.services.filter((item) => item !== service)
      : [...previous.services, service],
  }));

  setErrors((previous) => ({
    ...previous,
    services: "",
  }));
};


  const validateStep = () => {
    const nextErrors = {};

    if (step === 1) {
      if (!form.fullName.trim()) {
        nextErrors.fullName = "Escribe tu nombre completo.";
      }

      if (!/^[0-9+()\s-]{10,20}$/.test(form.whatsapp.trim())) {
        nextErrors.whatsapp = "Introduce un teléfono válido.";
      }

      if (
        form.email.trim() &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
      ) {
        nextErrors.email = "Introduce un correo válido.";
      }

      if (!form.eventType) {
        nextErrors.eventType = "Selecciona el tipo de celebración.";
      }
    }

    if (step === 2) {
      if (!form.eventDate || form.eventDate < getToday()) {
        nextErrors.eventDate = "Selecciona una fecha válida.";
      }

      if (!form.startTime) {
        nextErrors.startTime = "Selecciona la hora de inicio.";
      }

      if (form.services.length === 0) {
        nextErrors.services = "Selecciona al menos un servicio.";
      }

      if (!form.address.trim()) {
        nextErrors.address = "Indica dónde se realizará el evento.";
      }

      if (
        form.childrenCount &&
        (!Number.isInteger(Number(form.childrenCount)) ||
          Number(form.childrenCount) < 1)
      ) {
        nextErrors.childrenCount = "Introduce una cantidad válida.";
      }
    }

    if (step === 3) {
      if (!form.accepted) {
        nextErrors.accepted =
          "Debes autorizar el uso de tus datos.";
      }

      if (!["si", "no"].includes(form.photoAuthorization)) {
        nextErrors.photoAuthorization =
          "Debes seleccionar Sí o No para continuar.";
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const nextStep = () => {
    if (validateStep()) {
      setStep((previous) => Math.min(previous + 1, 3));
    }
  };

  const previousStep = () => {
    setErrors({});
    setStep((previous) => Math.max(previous - 1, 1));
  };

  const handleSubmit = async (event) => {
    
event.preventDefault();

if (!validateStep()) return;

// Preparar la información económica de la reserva.
const reservationData = {
  ...form,

  quotationDetails: quotationDetails
    ? {
        ...quotationDetails,

        quotationModified,

        baseTotal: quotationModified
          ? null
          : baseTotal,

        fiscalAmount: quotationModified
          ? null
          : fiscalAmount,

        estimatedTotal: quotationModified
          ? null
          : estimatedTotal,
      }
    : null,
};

try {

      const response = await fetch("/api/create-reservation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(reservationData),
      });

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(
        result.error || "No pudimos enviar tu solicitud."
      );
    }

    console.log("Reservación registrada:", result.reservationId);

    setSubmitted(true);
  } catch (error) {
    console.error("Error al enviar reservación:", error);

    alert(
      "No pudimos enviar tu solicitud en este momento. " +
      "Por favor, inténtalo nuevamente."
    );

    setSubmitted(false);
  }
  
};

  if (submitted) {
    return (
      <div className="reservation-form__success">
        <h3>¡Solicitud recibida! 🎉</h3>
        <p>
          Pronto nos comunicaremos contigo para confirmar
          los detalles de tu celebración.
        </p>
      </div>
    );
  }

  return (
    <form
      className="reservation-form"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="reservation-form__progress">
        <div className="reservation-form__progress-labels">
          <span>Datos personales</span>
          <span>Tu evento</span>
          <span>Confirmación</span>
        </div>

        <div className="reservation-form__progress-track">
          <div
            className="reservation-form__progress-fill"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>

        <p>Paso {step} de 3</p>
      </div>

      {step === 1 && (
        <div className="reservation-form__step">
          <h3>¡Queremos conocerte! 💕</h3>
          <p>Cuéntanos cómo podemos comunicarnos contigo.</p>
{hasQuotation && quotedLocation && (
  <div className="reservation-form__field">
    <label htmlFor="reservation-quoted-location">
      📍 Ubicación cotizada
    </label>

    <input
      id="reservation-quoted-location"
      type="text"
      value={quotedLocation}
      readOnly
      className="reservation-form__locked-location"
    />

    <small className="reservation-form__location-note">
      Si deseas cambiar la ubicación del evento,
      deberás realizar una nueva cotización.
    </small>
  </div>
)}

          <div className="reservation-form__field">
            <label htmlFor="reservation-name">
              Nombre completo *
            </label>
            <input
              id="reservation-name"
              type="text"
              autoComplete="name"
              value={form.fullName}
              onChange={(e) =>
                updateField("fullName", e.target.value)
              }
              placeholder="Tu nombre y apellido"
            />
            {errors.fullName && (
              <small className="reservation-form__error">
                {errors.fullName}
              </small>
            )}
          </div>

          <div className="reservation-form__field">
            <label htmlFor="reservation-whatsapp">
              Número de WhatsApp *
            </label>
            <input
              id="reservation-whatsapp"
              type="tel"
              autoComplete="tel"
              value={form.whatsapp}
              onChange={(e) =>
                updateField("whatsapp", e.target.value)
              }
              placeholder="809-000-0000"
            />
            {errors.whatsapp && (
              <small className="reservation-form__error">
                {errors.whatsapp}
              </small>
            )}
          </div>

          <div className="reservation-form__field">
            <label htmlFor="reservation-email">
              Correo electrónico (opcional)
            </label>
            <input
              id="reservation-email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) =>
                updateField("email", e.target.value)
              }
              placeholder="correo@ejemplo.com"
            />
            {errors.email && (
              <small className="reservation-form__error">
                {errors.email}
              </small>
            )}
          </div>

          <div className="reservation-form__field">
            <label htmlFor="reservation-event-type">
              Tipo de celebración *
            </label>
            <select
              id="reservation-event-type"
              value={form.eventType}
              onChange={(e) =>
                updateField("eventType", e.target.value)
              }
            >
              <option value="">Selecciona una opción</option>
              {eventTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            {errors.eventType && (
              <small className="reservation-form__error">
                {errors.eventType}
              </small>
            )}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="reservation-form__step">
          <h3>¡Cuéntanos sobre tu fiesta! 🎈</h3>
          <p>Organicemos los detalles de tu celebración.</p>

          <div className="reservation-form__row">
            <div className="reservation-form__field">
              <label htmlFor="reservation-date">
                Fecha del evento *
              </label>
              <input
                id="reservation-date"
                type="date"
                min={getToday()}
                value={form.eventDate}
                onChange={(e) =>
                  updateField("eventDate", e.target.value)
                }
              />
              {errors.eventDate && (
                <small className="reservation-form__error">
                  {errors.eventDate}
                </small>
              )}
            </div>

            <div className="reservation-form__field">
              <label htmlFor="reservation-time">
                Hora de inicio *
              </label>
              <input
                id="reservation-time"
                type="time"
                value={form.startTime}
                onChange={(e) =>
                  updateField("startTime", e.target.value)
                }
              />
              {errors.startTime && (
                <small className="reservation-form__error">
                  {errors.startTime}
                </small>
              )}
            </div>
          </div>

          <div className="reservation-form__field">
            <label htmlFor="reservation-duration">
              Duración del servicio *
            </label>
            <select
              id="reservation-duration"
              value={form.duration}
              onChange={(e) =>
                updateField("duration", e.target.value)
              }
            >
              <option value="2">2 horas</option>
              <option value="3">3 horas</option>
              <option value="4">4 horas</option>
              <option value="5">5 horas</option>
            </select>
          </div>

          {form.startTime && (
            <p className="reservation-form__schedule">
              Horario solicitado: {form.startTime} a{" "}
              {getEndTime(form.startTime, form.duration)}
            </p>
          )}

          {form.eventDate && form.startTime && (
  <div
    className="reservation-form__notice"
    role="status"
    aria-live="polite"
  >
    {checkingAvailability ? (
      <span>⏳ Consultando disponibilidad...</span>
    ) : availability?.ok && availability.available ? (
      <span>
        ✅ ¡Tenemos disponibilidad preliminar para
        tu celebración!
      </span>
    ) : availability?.ok && !availability.available ? (
      <span>
        📅 No tenemos equipos disponibles para ese
        horario. Puedes elegir otra hora o fecha.
      </span>
    ) : availability?.ok === false ? (
      <span>{availability.message}</span>
    ) : null}
  </div>
)}

          <fieldset className="reservation-form__services">
            <legend>Servicios que deseas contratar *</legend>

            {serviceOptions.map((service) => (
              <label key={service}>
                <input
                  type="checkbox"
                  checked={form.services.includes(service)}
                  onChange={() => toggleService(service)}
                />
                <span>{service}</span>
              </label>
            ))}

            {errors.services && (
              <small className="reservation-form__error">
                {errors.services}
              </small>
            )}
          </fieldset>

          <div className="reservation-form__field">
            <label htmlFor="reservation-children">
              Cantidad aproximada de niños
            </label>
            <input
              id="reservation-children"
              type="number"
              min="1"
              step="1"
              value={form.childrenCount}
              onChange={(e) =>
                updateField("childrenCount", e.target.value)
              }
              placeholder="Ej. 15"
            />
            {errors.childrenCount && (
              <small className="reservation-form__error">
                {errors.childrenCount}
              </small>
            )}
          </div>

          <div className="reservation-form__field">
            <label htmlFor="reservation-address">
              Dirección o sector del evento *
            </label>
            <textarea
              id="reservation-address"
              rows="3"
              value={form.address}
              onChange={(e) =>
                updateField("address", e.target.value)
              }
              placeholder="Sector, dirección y referencias"
            />
            {errors.address && (
              <small className="reservation-form__error">
                {errors.address}
              </small>
            )}
          </div>

          <div className="reservation-form__notice">
            📅 La disponibilidad será verificada antes de
            confirmar tu reserva.
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="reservation-form__step">
          <h3>¡Ya casi terminamos! ✨</h3>
          <p>Revisa los detalles de tu solicitud.</p>

          <div className="reservation-form__summary">
            <p><strong>Nombre:</strong> {form.fullName}</p>
            <p><strong>WhatsApp:</strong> {form.whatsapp}</p>
            <p><strong>Celebración:</strong> {form.eventType}</p>
            <p><strong>Fecha:</strong> {form.eventDate}</p>
            <p>
              <strong>Horario:</strong> {form.startTime} -{" "}
              {getEndTime(form.startTime, form.duration)}
            </p>
            <p>
              <strong>Servicios:</strong>{" "}
              {form.services.join(", ")}
            </p>
            
{hasQuotation && quotedLocation && (
  <p>
    <strong>Ubicación cotizada:</strong>{" "}
    {quotedLocation}
  </p>
)}

<p>
  <strong>
    {hasQuotation ? "Dirección:" : "Lugar:"}
  </strong>{" "}
  {form.address}
</p>

          </div>


          
{hasEstimatedTotal && !quotationModified && (
  <div className="reservation-form__summary">
    <h3>💖 Presupuesto estimado</h3>

    {typeof quotationDetails?.requiresFiscalReceipt === "boolean" && (
      <p>
        <strong>Comprobante de crédito fiscal:</strong>{" "}
        {requiresFiscalReceipt ? "Sí, requerido" : "No requerido"}
      </p>
    )}

    {requiresFiscalReceipt && baseTotal !== null && (
      <>
        <hr />

        <p>
          <strong>Subtotal antes del ajuste:</strong>{" "}
          {quotationDetails?.locationType === "interior"
            ? "Desde "
            : ""}
          {Number(baseTotal).toLocaleString("es-DO", {
            style: "currency",
            currency: "DOP",
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
          })}
        </p>

        <p>
          <strong>
            Ajuste por comprobante fiscal ({fiscalRate * 100}%):
          </strong>{" "}
          {quotationDetails?.locationType === "interior"
            ? "Desde "
            : ""}
          {Number(fiscalAmount).toLocaleString("es-DO", {
            style: "currency",
            currency: "DOP",
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
          })}
        </p>
      </>
    )}

    <hr />

    <p>
      <strong>Total estimado:</strong>{" "}
      {quotationDetails?.locationType === "interior"
        ? "Desde "
        : ""}
      {estimatedTotal.toLocaleString("es-DO", {
        style: "currency",
        currency: "DOP",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      })}
    </p>

    <p>
      Este importe es estimado y está sujeto a
      confirmación por parte de Caritas RD.
    </p>
  </div>
)}


{quotationDetails && quotationModified && (
  <div className="reservation-form__summary">
    <h3>💖 Presupuesto pendiente de revisión</h3>

    {typeof quotationDetails.requiresFiscalReceipt === "boolean" && (
      <p>
        <strong>Comprobante de crédito fiscal:</strong>{" "}
        {requiresFiscalReceipt ? "Sí, requerido" : "No requerido"}
      </p>
    )}

    <p>
      Has realizado cambios en los detalles de tu cotización
      original. Nuestro equipo se comunicará contigo para
      informarte el importe actualizado y validar tu reserva.
    </p>
  </div>
)}


{!quotationDetails && (
  <div className="reservation-form__notice">
    💕 No hay una cotización previa para esta reserva.
    Nuestro equipo se comunicará contigo para informarte
    el monto a pagar y validar tu reserva.
  </div>
)}



          <div className="reservation-form__row">
            <div className="reservation-form__field">
              <label htmlFor="reservation-theme">
                Temática de la fiesta
              </label>
              <input
                id="reservation-theme"
                value={form.theme}
                onChange={(e) =>
                  updateField("theme", e.target.value)
                }
                placeholder="Ej. Princesas"
              />
            </div>

            <div className="reservation-form__field">
              <label htmlFor="reservation-age">
                Edad del festejado
              </label>
              <input
                id="reservation-age"
                type="number"
                min="0"
                max="120"
                value={form.birthdayAge}
                onChange={(e) =>
                  updateField("birthdayAge", e.target.value)
                }
                placeholder="Ej. 5"
              />
            </div>
          </div>

          <div className="reservation-form__field">
            <label htmlFor="reservation-notes">
              Comentarios adicionales
            </label>
            <textarea
              id="reservation-notes"
              rows="3"
              value={form.notes}
              onChange={(e) =>
                updateField("notes", e.target.value)
              }
              placeholder="Cuéntanos cualquier detalle especial..."
            />
          </div>

          <label className="reservation-form__consent">
            <input
              type="checkbox"
              checked={form.accepted}
              onChange={(e) =>
                updateField("accepted", e.target.checked)
              }
            />
            <span>
              Autorizo a Caritas RD a utilizar mis datos
              para gestionar esta solicitud y contactarme.
            </span>
          </label>

          <div className="reservation-form__field">
          <label>
            ¿Estaría de acuerdo con el uso de fotografías y videos de los
            participantes de la actividad para su publicación
            en las páginas oficiales de Caritas_RD? *
          </label>

          <div className="reservation-form__photo-options">
          <label>
          <input
            type="radio"
            name="photoAuthorization"
            value="si"
            checked={form.photoAuthorization === "si"}
            onChange={(e) =>
              updateField("photoAuthorization", e.target.value)
            }
          />
            Sí
          </label>

          <label>
             <input
                type="radio"
                name="photoAuthorization"
                value="no"
                checked={form.photoAuthorization === "no"}
                onChange={(e) =>
                    updateField("photoAuthorization", e.target.value)
                }
             />
               No
             </label>
          </div>

  {errors.photoAuthorization && (
    <small className="reservation-form__error">
      {errors.photoAuthorization}
    </small>
  )}
</div>

          {errors.accepted && (
            <small className="reservation-form__error">
              {errors.accepted}
            </small>
          )}

          <div className="reservation-form__notice">
             Esta solicitud no confirma automáticamente
            tu reserva. Nuestro equipo se comunicará
            contigo para validar disponibilidad.
          </div>
        </div>
      )}

      <div className="reservation-form__actions">
        {step > 1 ? (
          <button
            type="button"
            className="reservation-form__back"
            onClick={previousStep}
          >
            ← Anterior
          </button>
        ) : (
          <span />
        )}

        {step < 3 ? (
          <button
            type="button"
            className="reservation-form__next"
            onClick={nextStep}
          >
            Siguiente →
          </button>
        ) : (
          <button
            type="submit"
            className="reservation-form__submit"
            disabled={
                !form.accepted ||
                !["si", "no"].includes(form.photoAuthorization)
                }
        >
            Revisar solicitud
          </button>
        )}
      </div>
    </form>
  );
}