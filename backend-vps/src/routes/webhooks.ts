import { Router } from "express";
import { env } from "../config";
import { upsertUser } from "../db";

const router = Router();

const pickFirstString = (...values: unknown[]) => {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
  }
  return undefined;
};

const toObject = (value: unknown) =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const toArray = (value: unknown) => (Array.isArray(value) ? value : []);

const getOfferIds = (items: unknown[]) =>
  Array.from(
    new Set(
      items
        .map((item) => toObject(item))
        .map((item) =>
          pickFirstString(
            item.offer_id,
            item.offerId,
            item.offer_code,
            item.offerCode,
            item.code,
            item.product_id,
            item.productId,
            item.id,
            item.sku
          )
        )
        .filter((value): value is string => Boolean(value))
    )
  );

const getPhoneNumber = (...values: unknown[]) => {
  for (const value of values) {
    const direct = pickFirstString(value);
    if (direct) return direct;

    const phone = toObject(value);
    const number = pickFirstString(phone.number);
    if (!number) continue;

    const ddi = pickFirstString(phone.ddi)?.replace(/\D/g, "") ?? "";
    const ddd = pickFirstString(phone.ddd)?.replace(/\D/g, "") ?? "";
    const cleanNumber = number.replace(/\D/g, "");
    return `${ddi}${ddd}${cleanNumber}`.replace(/^55(?=55)/, "55");
  }

  return undefined;
};

const normalizeStatus = (status?: string | null) => (status ? status.trim().toLowerCase() : "");

const shouldGrantAccess = (status?: string | null) =>
  ["authorized", "approved", "paid", "completed", "active"].includes(normalizeStatus(status));

const toMysqlDatetime = (value?: string) => {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) return value;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const pad = (input: number) => String(input).padStart(2, "0");

  return [
    date.getUTCFullYear(),
    pad(date.getUTCMonth() + 1),
    pad(date.getUTCDate())
  ].join("-")
    + " "
    + [
      pad(date.getUTCHours()),
      pad(date.getUTCMinutes()),
      pad(date.getUTCSeconds())
    ].join(":");
};

// Webhook receiver: log and persist key user fields
router.post("/ingest", async (req, res) => {
  try {
    const configuredSecret = env.webhookSecret.trim();
    if (configuredSecret) {
      const headerSecret = pickFirstString(
        req.headers["x-webhook-secret"],
        req.headers["x-api-key"],
        typeof req.headers.authorization === "string"
          ? req.headers.authorization.replace(/^Bearer\s+/i, "")
          : undefined
      );

      if (headerSecret !== configuredSecret) {
        return res.status(401).json({ message: "Webhook não autorizado" });
      }
    }

    const payload = {
      receivedAt: new Date().toISOString(),
      headers: req.headers,
      query: req.query,
      body: req.body
    };

    // Log for server-side visibility during testing
    console.log("[webhook] recebido:", JSON.stringify(payload, null, 2));

    const body = toObject(req.body);
    const customer = toObject(body.customer);
    const lead = toObject(body.lead);
    const buyer = toObject(body.buyer);
    const contact = toObject(body.contact);
    const offer = toObject(body.offer);
    const item = toObject(body.item);
    const queryParams = toObject(body.query_params);
    const urlParams = toObject(body.url_params);
    const nestedQueryParams = toObject(urlParams.query_params);
    const utm = toObject(body.utm);
    const tracking = toObject(body.tracking);
    const meta = toObject(body.meta);
    const products = [
      ...toArray(body.products),
      ...toArray(body.items),
      ...toArray(body.order_items),
      ...toArray(body.orderItems),
      item,
      offer,
      ...toArray(body.owner_commissions)
    ];

    const document = pickFirstString(
      customer.document,
      customer.cpf,
      customer.cnpj,
      customer.document_number,
      lead.document,
      lead.cpf,
      buyer.document,
      buyer.cpf,
      contact.document,
      body.document,
      body.cpf
    );
    if (!document) {
      return res.status(400).json({ message: "Documento ausente no payload" });
    }

    const status = pickFirstString(body.status, body.event, body.event_name, body.order_status) ?? null;
    const offerIds = shouldGrantAccess(status)
      ? Array.from(
          new Set([
            ...getOfferIds(products),
            pickFirstString(offer.id),
            pickFirstString(offer.code),
            pickFirstString(item.offer_id),
            pickFirstString(item.offer_code),
            pickFirstString(queryParams.offer_code),
            pickFirstString(queryParams.code),
            pickFirstString(nestedQueryParams.offer_code),
            pickFirstString(nestedQueryParams.code)
          ].filter((value): value is string => Boolean(value)))
        )
      : [];
    const normalizedUser = {
      document,
      name: pickFirstString(customer.name, lead.name, buyer.name, contact.name, body.name) ?? null,
      email: pickFirstString(customer.email, lead.email, buyer.email, contact.email, body.email) ?? null,
      phoneNumber:
        getPhoneNumber(
          customer.phone_number,
          customer.phone,
          body.telefone,
          body.phone_number_customer,
          lead.phone_number,
          lead.phone,
          buyer.phone_number,
          buyer.phone,
          contact.phone_number,
          contact.phone,
          body.phone_number,
          body.phone
        ) ?? null,
      status,
      webhookCreatedAt: toMysqlDatetime(
        pickFirstString(
          body.status_date,
          body.created_at,
          body.createdAt,
          body.approved_at,
          body.updated_at,
          body.date_created,
          toObject(body.order).order_date
        )
      ),
      offerIds,
      utmSrc:
        pickFirstString(
          utm.src,
          utm.source,
          tracking.src,
          tracking.source,
          tracking.utm_source,
          meta.utm_src,
          body.utm_source
        ) ?? null
    };

    await upsertUser({
      ...normalizedUser
    });

    return res.status(200).json({
      ok: true,
      normalized: {
        document: normalizedUser.document,
        offerIds: normalizedUser.offerIds,
        status: normalizedUser.status
      }
    });
  } catch (error) {
    console.error("[webhook] erro ao processar", error);
    return res.status(500).json({ message: "Erro ao processar webhook" });
  }
});

export const webhookRoutes = router;
