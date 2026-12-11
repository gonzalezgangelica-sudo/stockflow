import { config } from "./config.js";

/** Almacenes de planta. En la API el almacén es Location_Code. */
const LOCATIONS = ["E", "G", "V3", "J", "W", "Z"];

const SELECT = [
  "Location_Code",
  "Item_No",
  "Description",
  "Lot_No",
  "PWETRAGranja",
  "PWETRAPiezas",
  "PWETRAFecha_despesque",
  "PWETRAFecha_empaque",
  "Expiration_Date",
  "Remaining_Quantity",
  "PWETRAKilos",
  "Open",
].join(",");

let tokenCache = { value: "", expiresAt: 0 };

function requireApi() {
  const api = config.bcApi;
  if (!api.tenantId || !api.clientId || !api.clientSecret || !api.companyName) {
    throw new Error("Faltan TENANT_ID, CLIENT_ID, CLIENT_SECRET o COMPANY_NAME para la API de Business Central");
  }
  return api;
}

function cleanDate(v) {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime()) || d.getUTCFullYear() < 1900) return null;
  return d.toISOString().slice(0, 10);
}

async function accessToken(api) {
  const now = Date.now();
  if (tokenCache.value && now < tokenCache.expiresAt) return tokenCache.value;
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: api.clientId,
    client_secret: api.clientSecret,
    scope: "https://api.businesscentral.dynamics.com/.default",
  });
  const res = await fetch(`https://login.microsoftonline.com/${api.tenantId}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`OAuth Business Central ${res.status}`);
  const payload = await res.json();
  if (!payload.access_token) throw new Error("OAuth Business Central sin token");
  tokenCache = {
    value: payload.access_token,
    expiresAt: now + Math.max(60, Number(payload.expires_in || 3600) - 120) * 1000,
  };
  return tokenCache.value;
}

function firstUrl(api) {
  const company = encodeURIComponent(String(api.companyName).replaceAll("'", "''"));
  const locations = LOCATIONS.map((code) => `Location_Code eq '${code}'`).join(" or ");
  const filter = `Open eq true and Remaining_Quantity ne 0 and (${locations})`;
  const root = `https://api.businesscentral.dynamics.com/v2.0/${api.tenantId}/${api.environment}/ODataV4`;
  return `${root}/Company('${company}')/Movs_productos_Excel?$filter=${encodeURIComponent(filter)}&$select=${encodeURIComponent(SELECT)}`;
}

async function odataGet(url, token) {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      Prefer: "odata.maxpagesize=5000",
    },
    signal: AbortSignal.timeout(180000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`BC API ${res.status}: ${text.slice(0, 280)}`);
  return JSON.parse(text);
}

function mapRow(row) {
  const remaining = Number(row.Remaining_Quantity || 0);
  return {
    warehouse: String(row.Location_Code || "").trim(),
    product_no: String(row.Item_No || "").trim(),
    product_description: String(row.Description || "").trim(),
    lot_no: String(row.Lot_No || "").trim(),
    farm: String(row.PWETRAGranja || "").trim(),
    pieces: Number(row.PWETRAPiezas || 0),
    harvest_date: cleanDate(row.PWETRAFecha_despesque),
    packing_date: cleanDate(row.PWETRAFecha_empaque),
    expiry_date: cleanDate(row.Expiration_Date),
    remaining_quantity: remaining,
    boxes: remaining,
    kg: Number(row.PWETRAKilos || 0),
    quantity: remaining,
  };
}

export async function fetchLiveStock() {
  const api = requireApi();
  const token = await accessToken(api);
  const allowed = new Set(LOCATIONS);
  const rows = [];
  let url = firstUrl(api);
  let pages = 0;
  while (url) {
    pages += 1;
    if (pages > 200) throw new Error("La API de Business Central superó 200 páginas");
    const payload = await odataGet(url, token);
    for (const raw of payload.value || []) {
      const row = mapRow(raw);
      if (!allowed.has(row.warehouse) || !row.remaining_quantity) continue;
      rows.push(row);
    }
    url = payload["@odata.nextLink"] || payload["@odata.nextlink"] || "";
  }
  return rows;
}
