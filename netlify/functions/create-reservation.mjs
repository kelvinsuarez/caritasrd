import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";


import {
  calculateServicePrice,
  calculateTransportPrice,
  calculateAdditionalHoursPrice,
  calculateFiscalAmount,
  FISCAL_RECEIPT_RATE,
} from "../../shared/quotationPricing.js";



import { readFile } from "node:fs/promises";

import { validateCoverage } from "../../shared/coverageValidation.js";


const allowedEventTypes = new Set([
  "Cumpleaños infantil",
  "Actividad escolar",
  "Evento familiar",
  "Evento corporativo",
  "Otro",
]);

const allowedServices = new Set([
  "Pintacaritas",
  "Hair Party",
  "Stand de glitter para adultos",
  "Otros servicios",
]);

function respond(data, status = 200) {
  return Response.json(data, { status });
}

function cleanText(value, maxLength = 500) {
  return typeof value === "string"
    ? value.trim().slice(0, maxLength)
    : "";
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T12:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function validTime(value) {
  return (
    typeof value === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
  );
}

export default async function handler(request) {
  if (request.method !== "POST") {
    return respond({ error: "Método no permitido." }, 405);
  }

  try {
    const raw = await request.text();

    if (raw.length > 20000) {
      return respond({ error: "Solicitud demasiado grande." }, 413);
    }

    let form;

    try {
      form = JSON.parse(raw);
    } catch {
      return respond({ error: "Datos JSON inválidos." }, 400);
    }

    if (!form || typeof form !== "object" || Array.isArray(form)) {
      return respond({ error: "Datos inválidos." }, 400);
    }

    const fullName = cleanText(form.fullName, 150);
    const whatsapp = cleanText(form.whatsapp, 30);
    const email = cleanText(form.email, 254);
    const eventType = cleanText(form.eventType, 80);
    const eventDate = form.eventDate;
    const startTime = form.startTime;
    const duration = Number(form.duration);
    const address = cleanText(form.address, 500);

    const services = Array.isArray(form.services)
        ? form.services
        : [];

        
const validServices =
  services.length > 0 &&
  services.length <= allowedServices.size &&
  new Set(services).size === services.length &&
  services.every(
    (service) =>
      typeof service === "string" &&
      allowedServices.has(service)
  );


    const childrenCount =
      form.childrenCount === "" ||
      form.childrenCount === null ||
      form.childrenCount === undefined
        ? null
        : Number(form.childrenCount);

    const birthdayAge =
      form.birthdayAge === "" ||
      form.birthdayAge === null ||
      form.birthdayAge === undefined
        ? null
        : Number(form.birthdayAge);


const hasQuotation = form.quotationDetails != null;

let quotation = null;

if (hasQuotation) {
  const details = form.quotationDetails;

  if (
    typeof details !== "object" ||
    Array.isArray(details) ||
    details === null
  ) {
    return respond(
      { error: "Los datos de la cotización no son válidos." },
      400
    );
  }


// Validar la solicitud de comprobante de crédito fiscal.
if (
  details.requiresFiscalReceipt !== undefined &&
  typeof details.requiresFiscalReceipt !== "boolean"
) {
  return respond(
    {
      error: "La opción de comprobante fiscal no es válida.",
    },
    400
  );
}

// Validar el indicador de modificación de la cotización.
if (
  details.quotationModified !== undefined &&
  typeof details.quotationModified !== "boolean"
) {
  return respond(
    {
      error: "El estado de la cotización no es válido.",
    },
    400
  );
}

// Normalizar la información fiscal de la reserva.
const requiresFiscalReceipt =
  details.requiresFiscalReceipt === true;

let quotationModified =
  details.quotationModified === true;

const fiscalRate = requiresFiscalReceipt
  ? FISCAL_RECEIPT_RATE
  : 0;


  const hairPartyGirls = Number(details.hairPartyGirls);
  const glitterParticipants = Number(details.glitterParticipants);
  const quotedChildren = Number(details.childrenCount);


// Detectar diferencias entre la cantidad cotizada
// y la cantidad indicada en la reserva.
if (
  services.includes("Pintacaritas") &&
  childrenCount !== quotedChildren
) {
  quotationModified = true;
}


// Obtener los servicios y la duración originales.
const originalServices = details.originalServices;
const originalDuration = details.originalDuration;

// Validar la referencia de los servicios originales.
const validOriginalServices =
  Array.isArray(originalServices) &&
  originalServices.length > 0 &&
  originalServices.every(
    (service) =>
      typeof service === "string" &&
      allowedServices.has(service)
  ) &&
  new Set(originalServices).size === originalServices.length;

// Comparar los servicios sin depender de su orden.
const sameServices =
  validOriginalServices &&
  originalServices.length === services.length &&
  new Set(services).size === services.length &&
  originalServices.every(
    (service) => services.includes(service)
  );

// Validar y comparar la duración original.
const sameDuration =
  Number.isInteger(originalDuration) &&
  originalDuration >= 2 &&
  originalDuration <= 5 &&
  originalDuration === duration;

// Marcar el presupuesto para revisión si existen
// diferencias o faltan los datos originales.

// Marcar el presupuesto para revisión si existen
// diferencias o servicios sin tarifa automática.
if (
  !sameServices ||
  !sameDuration ||
  services.includes("Otros servicios")
) {
  quotationModified = true;
}


  const locationType = details.locationType;


const province =
  typeof details.province === "string"
    ? details.province.trim()
    : "";

const municipality =
  typeof details.municipality === "string"
    ? details.municipality.trim()
    : "";

if (
  locationType === "interior" &&
  (
    province.length < 2 ||
    province.length > 100 ||
    municipality.length < 2 ||
    municipality.length > 100
  )
) {
  return respond(
    {
      error:
        "Indica una provincia y un municipio válidos para el evento.",
    },
    400
  );
}


  const latitude = details.latitude;
  const longitude = details.longitude;

  const validCoordinates =
    latitude !== null &&
    latitude !== undefined &&
    latitude !== "" &&
    longitude !== null &&
    longitude !== undefined &&
    longitude !== "" &&
    Number.isFinite(Number(latitude)) &&
    Number.isFinite(Number(longitude)) &&
    Number(latitude) >= -90 &&
    Number(latitude) <= 90 &&
    Number(longitude) >= -180 &&
    Number(longitude) <= 180;

  if (locationType === "santo_domingo" && !validCoordinates) {
    return respond(
      {
        error:
          "Selecciona una ubicación válida en el mapa para continuar.",
      },
      400
    );
  }

  const validQuantity = (value) =>
    Number.isSafeInteger(value) &&
    value >= 1 &&
    value <= 10000;

  
// Validar las cantidades cuando se conserva
// el presupuesto original.
if (
  !quotationModified &&
  (
    (services.includes("Pintacaritas") &&
      !validQuantity(quotedChildren)) ||
    (services.includes("Hair Party") &&
      !validQuantity(hairPartyGirls)) ||
    (services.includes("Stand de glitter para adultos") &&
      !validQuantity(glitterParticipants))
  )
) {
  return respond(
    { error: "Las cantidades de la cotización no son válidas." },
    400
  );
}


  if (
    !["santo_domingo", "interior"].includes(locationType)
  ) {
    return respond(
      { error: "La ubicación de la cotización no es válida." },
      400
    );
  }

  
  // Verificar la cobertura con el perímetro oficial del proyecto.
  let verifiedCoverageStatus = null;

  if (locationType === "santo_domingo") {
    try {
      const coverageFile = new URL(
        "../../shared/coverage.geojson",
        import.meta.url
      );

      const coverageText = await readFile(coverageFile, "utf8");
      const coverageData = JSON.parse(coverageText);

      verifiedCoverageStatus = validateCoverage(
        coverageData,
        details.latitude,
        details.longitude
      );
    } catch (error) {
      console.error("Error al verificar la cobertura:", error);

      return respond(
        {
          error:
            "No fue posible verificar la ubicación del evento. Inténtalo nuevamente.",
        },
        400
      );
    }

    if (verifiedCoverageStatus === null) {
      return respond(
        {
          error:
            "Selecciona una ubicación válida en el mapa para continuar.",
        },
        400
      );
    }
  }

  const transportCost = calculateTransportPrice(
    locationType,
    verifiedCoverageStatus
  );


  if (transportCost === null) {
    return respond(
      { error: "No se pudo determinar el transporte." },
      400
    );
  }

  
// Calcular los importes únicamente cuando
// la cotización no ha sido modificada.

const servicePrices = quotationModified
  ? null
  : {
      pintacaritas: services.includes("Pintacaritas")
        ? calculateServicePrice("Pintacaritas", quotedChildren)
        : 0,

      hairParty: services.includes("Hair Party")
        ? calculateServicePrice("Hair Party", hairPartyGirls)
        : 0,

      glitter: services.includes("Stand de glitter para adultos")
        ? calculateServicePrice(
            "Stand de glitter para adultos",
            glitterParticipants
          )
        : 0,
    };

const additionalHoursCost = quotationModified
  ? null
  : calculateAdditionalHoursPrice(duration);

// Calcular el subtotal antes del ajuste fiscal.
const baseTotal = quotationModified
  ? null
  : servicePrices.pintacaritas +
    servicePrices.hairParty +
    servicePrices.glitter +
    additionalHoursCost +
    transportCost;

// Calcular el ajuste por comprobante fiscal.
const fiscalAmount = quotationModified
  ? null
  : calculateFiscalAmount(
      baseTotal,
      requiresFiscalReceipt
    );

// Calcular el importe total de la cotización.
const quotedTotal = quotationModified
  ? null
  : Math.round((baseTotal + fiscalAmount) * 100) / 100;


// Validar la integridad de los importes calculados.
if (!quotationModified) {
  const validAmounts = [
    servicePrices.pintacaritas,
    servicePrices.hairParty,
    servicePrices.glitter,
    additionalHoursCost,
    transportCost,
    baseTotal,
    fiscalAmount,
    quotedTotal,
  ].every(
    (amount) =>
      Number.isFinite(amount) &&
      amount >= 0
  );

  if (
    !validAmounts ||
    baseTotal <= 0 ||
    quotedTotal <= 0
  ) {
    return respond(
      {
        error:
          "No fue posible calcular un presupuesto válido para la reserva.",
      },
      400
    );
  }
}

  
quotation = {
  // Información geográfica de la cotización.
  province: locationType === "interior" ? province : null,
  municipality: locationType === "interior" ? municipality : null,

  locationType,
  coverageStatus: verifiedCoverageStatus,

  latitude: locationType === "santo_domingo"
    ? Number(latitude)
    : null,

  longitude: locationType === "santo_domingo"
    ? Number(longitude)
    : null,

  // Cantidades de participantes.
  hairPartyGirls:
    services.includes("Hair Party") &&
    validQuantity(hairPartyGirls)
      ? hairPartyGirls
      : null,

  glitterParticipants:
    services.includes("Stand de glitter para adultos") &&
    validQuantity(glitterParticipants)
      ? glitterParticipants
      : null,

  childrenCount: services.includes("Pintacaritas")
    ? quotationModified
      ? childrenCount
      : quotedChildren
    : null,

  // Estado de la cotización.
  quotationModified,

  // Desglose económico.
  servicePrices,
  additionalHoursCost,
  transportCost: quotationModified
    ? null
    : transportCost,

  // Información fiscal.
  requiresFiscalReceipt,
  baseTotal,
  fiscalRate,
  fiscalAmount,

  // Importe estimado de la reserva.
  quotedTotal,
};

}

    if (
      !fullName ||
      !/^[+()\d\s-]{7,30}$/.test(whatsapp) ||
      (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
      !allowedEventTypes.has(eventType) ||
      !validDate(eventDate) ||
      !validTime(startTime) ||
      !Number.isInteger(duration) ||
      duration < 2 ||
      duration > 5 ||
      !validServices ||
      !address ||
      form.accepted !== true ||
      !["si", "no"].includes(form.photoAuthorization)
    ) {
      return respond(
        { error: "Revisa los campos obligatorios del formulario." },
        400
      );
    }

    if (
      (childrenCount !== null &&
        (!Number.isInteger(childrenCount) ||
          childrenCount < 0 ||
          childrenCount > 10000)) ||
      (birthdayAge !== null &&
        (!Number.isInteger(birthdayAge) ||
          birthdayAge < 0 ||
          birthdayAge > 120))
    ) {
      return respond(
        { error: "La cantidad de niños o la edad no es válida." },
        400
      );
    }

    const url = process.env.SUPABASE_URL;
    const secretKey = process.env.SUPABASE_SECRET_KEY;

    if (!url || !secretKey) {
      console.error("Faltan variables de entorno.");
      return respond(
        { error: "El servicio no está disponible temporalmente." },
        500
      );
    }

    const supabase = createClient(url, secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data, error } = await supabase
      .from("reservations")
      .insert({
        full_name: fullName,
        whatsapp,
        email: email || null,
        event_type: eventType,
        event_date: eventDate,
        start_time: startTime,
        duration,
        services,
        
children_count: childrenCount,
hair_party_girls: quotation?.hairPartyGirls ?? null,
glitter_participants: quotation?.glitterParticipants ?? null,

// Información de la cotización asociada.
quotation_details: quotation ?? null,

// Importes económicos de la reserva.
transport_cost: quotation?.transportCost ?? null,
quoted_total: quotation?.quotedTotal ?? null,

// Importe definitivo pendiente de confirmación.
final_total: null,

        address,
        theme: cleanText(form.theme, 150) || null,
        birthday_age: birthdayAge,
        notes: cleanText(form.notes, 2000) || null,
        accepted: true,
        photo_authorization: form.photoAuthorization,
        status: "pendiente",
      })
      .select("id")
      .single();

    if (error) {
      console.error("Error al guardar reservación:", error.code);
      return respond(
        { error: "No se pudo registrar la solicitud." },
        500
      );
    }

  // Configuración de las notificaciones administrativas.
const reservationEmailEnabled =
  process.env.RESERVATION_EMAIL_ENABLED === "true";

const reservationEmailFrom =
  process.env.RESERVATION_EMAIL_FROM?.trim();

const reservationEmailTo =
  process.env.RESERVATION_EMAIL_TO?.trim();

const resendApiKey = process.env.RESEND_API_KEY;

// Notificación al administrador después de guardar la reservación.
// Un error de correo no debe impedir que la solicitud se registre.
if (
  reservationEmailEnabled &&
  resendApiKey &&
  reservationEmailFrom &&
  reservationEmailTo
) {
  try {
    const resend = new Resend(resendApiKey);

        const escapeHtml = (value) =>
          String(value ?? "").replace(/[&<>"']/g, (character) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[character]);


// Formatear los importes económicos de la reserva.
const formatPrice = (amount) => {
  if (amount == null || !Number.isFinite(amount)) {
    return "Pendiente de revisión";
  }

  return `RD$${amount.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })}`;
};

// Identificar el origen de la reserva.
const reservationOrigin = quotation
  ? "Reserva procedente de una cotización"
  : "Reserva directa sin cotización previa";

// Identificar la solicitud de comprobante fiscal.
const fiscalReceiptLabel = quotation
  ? quotation.requiresFiscalReceipt
    ? "Sí, requerido"
    : "No requerido"
  : "No especificado";

// Identificar el estado económico de la reserva.
const budgetStatus = !quotation
  ? "Pendiente de cotizar"
  : quotation.quotationModified
    ? "Pendiente de revisión"
    : "Presupuesto estimado";

// Identificar la ubicación cotizada.
const quotedLocationLabel = quotation
  ? quotation.locationType === "santo_domingo"
    ? "Santo Domingo"
    : [quotation.municipality, quotation.province]
        .filter(Boolean)
        .join(", ")
  : "No disponible";


        const { error: emailError } = await resend.emails.send({
          from: reservationEmailFrom,
          to: [reservationEmailTo],
          subject: "🎨 Nueva solicitud de reservación - Caritas RD",
          html: `
            <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:28px;background:#fff7fa;border-radius:16px;">
              <h1 style="color:#ec1763;text-align:center;">🎨 Caritas RD</h1>
              <h2 style="color:#0b2a4a;">¡Nueva solicitud de reservación!</h2>
              <p>Se ha registrado una nueva solicitud en nuestra plataforma.</p>

              <p><strong>Cliente:</strong> ${escapeHtml(fullName)}</p>
              <p><strong>WhatsApp:</strong> ${escapeHtml(whatsapp)}</p>
              <p><strong>Correo:</strong> ${escapeHtml(email || "No proporcionado")}</p>
              <p><strong>Tipo de evento:</strong> ${escapeHtml(eventType)}</p>
              <p><strong>Fecha:</strong> ${escapeHtml(eventDate)}</p>
              <p><strong>Hora de inicio:</strong> ${escapeHtml(startTime)}</p>
              <p><strong>Duración:</strong> ${duration} horas</p>
              <p><strong>Servicios:</strong> ${escapeHtml(services.join(", "))}</p>
              <p><strong>Cantidad de niños:</strong> ${escapeHtml(childrenCount ?? "No indicada")}</p>
              <p><strong>Dirección:</strong> ${escapeHtml(address)}</p>
              <p><strong>Temática:</strong> ${escapeHtml(form.theme || "No indicada")}</p>
              <p><strong>Edad del cumpleañero:</strong> ${escapeHtml(birthdayAge ?? "No indicada")}</p>
              <p><strong>Notas:</strong> ${escapeHtml(form.notes || "Sin observaciones")}</p>


<!-- Información económica y fiscal de la reserva -->
<div style="margin-top:24px;padding:20px;background:#ffffff;border:1px solid #f6dce7;border-radius:12px;">

  <h3 style="margin-top:0;color:#ec1763;">
    🧾 Información económica de la reserva
  </h3>

  <p>
    <strong>Origen:</strong>
    ${escapeHtml(reservationOrigin)}
  </p>

  <p>
    <strong>Ubicación cotizada:</strong>
    ${escapeHtml(quotedLocationLabel)}
  </p>

  <p>
    <strong>Comprobante de crédito fiscal:</strong>
    ${escapeHtml(fiscalReceiptLabel)}
  </p>

  <p>
    <strong>Estado del presupuesto:</strong>
    ${escapeHtml(budgetStatus)}
  </p>

  ${
    quotation && !quotation.quotationModified
      ? `
        <hr style="border:0;border-top:1px solid #f6dce7;margin:16px 0;">

        <p>
          <strong>Subtotal antes del ajuste:</strong>
          ${quotation.locationType === "interior" ? "Desde " : ""}
          ${escapeHtml(formatPrice(quotation.baseTotal))}
        </p>

        ${
          quotation.requiresFiscalReceipt
            ? `
              <p>
                <strong>Ajuste por comprobante fiscal
                  (${quotation.fiscalRate * 100}%):
                </strong>
                ${quotation.locationType === "interior" ? "Desde " : ""}
                ${escapeHtml(formatPrice(quotation.fiscalAmount))}
              </p>
            `
            : ""
        }

        <hr style="border:0;border-top:1px solid #f6dce7;margin:16px 0;">

        <p style="font-size:20px;color:#ec1763;">
          <strong>
            Total estimado:
            ${quotation.locationType === "interior" ? "Desde " : ""}
            ${escapeHtml(formatPrice(quotation.quotedTotal))}
          </strong>
        </p>

        <p style="font-size:12px;color:#64748b;">
          Importe estimado sujeto a confirmación.
        </p>
      `
      : `
        <p style="padding:12px;background:#fff7fa;border-radius:8px;color:#0b2a4a;">
          El importe de esta reserva deberá ser revisado
          y confirmado por el administrador.
        </p>
      `
  }

</div>


              <p style="margin-top:24px;">
                <strong>Estado:</strong> Pendiente de revisión
              </p>

              <p style="text-align:center;margin-top:28px;">
                <a href="https://caritasrd.com/admin/dashboard"
                   style="background:#ec1763;color:white;padding:12px 22px;text-decoration:none;border-radius:8px;">
                  Ver reservaciones
                </a>
              </p>

              <p style="font-size:12px;color:#64748b;text-align:center;margin-top:28px;">
                Notificación automática de Caritas RD.
              </p>
            </div>
          `,
        });

        if (emailError) {
          console.error(
            "Resend no pudo enviar la notificación:",
            emailError
          );
        }
      } catch (emailError) {
        console.error(
          "Error al procesar la notificación:",
          emailError
        );
      }
    } else if (!reservationEmailEnabled) {
      console.info(
        "Notificación de reservación omitida: envío desactivado."
      );
    } else {
      console.warn(
        "Notificación de reservación omitida: configuración de correo incompleta."
      );
    }

    return respond(
      {
        ok: true,
        reservationId: data.id,
        message:
          "¡Recibimos tu solicitud! Nos comunicaremos contigo para confirmar la disponibilidad.",
      },
      201
    );
  } catch (error) {
    console.error("Error al procesar reservación:", error);
    return respond(
      { error: "Ocurrió un error al procesar la solicitud." },
      500
    );
  }
}

export const config = {
  path: "/api/create-reservation",
};