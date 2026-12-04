/**
 * Delhivery B2C (Express) API client.
 * Docs: https://one.delhivery.com/developer-portal
 */
import { getSecrets } from './secrets';

async function base() {
  const s = await getSecrets();
  return s.delhiveryMode === 'staging' ? 'https://staging-express.delhivery.com' : 'https://track.delhivery.com';
}

async function headers(json = true) {
  const token = (await getSecrets()).delhiveryToken;
  if (!token) throw new Error('Delhivery token is not set — add it in Admin → Settings → Integrations');
  return { Authorization: `Token ${token}`, Accept: 'application/json', ...(json ? { 'Content-Type': 'application/json' } : {}) };
}

export async function delhiveryConfigured() {
  return !!(await getSecrets()).delhiveryToken;
}

/** Returns { serviceable, cod, prepaid, city, state } */
export async function checkPincode(pin) {
  const res = await fetch(`${await base()}/c/api/pin-codes/json/?filter_codes=${encodeURIComponent(pin)}`, { headers: await headers(false), cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  const pc = data?.delivery_codes?.[0]?.postal_code;
  if (!pc) return { serviceable: false };
  return {
    serviceable: pc.pre_paid === 'Y' || pc.cod === 'Y',
    cod: pc.cod === 'Y',
    prepaid: pc.pre_paid === 'Y',
    city: pc.city || pc.district || '',
    state: pc.state_code || '',
    remark: pc.remarks || '',
  };
}

/** Expected delivery cost (optional, used in admin). */
export async function shippingCharges({ originPin, destPin, weightGrams, cod }) {
  const q = new URLSearchParams({ md: 'S', ss: 'Delivered', d_pin: destPin, o_pin: originPin, cgm: String(weightGrams || 500), pt: cod ? 'COD' : 'Pre-paid' });
  const res = await fetch(`${await base()}/api/kinko/v1/invoice/charges/.json?${q}`, { headers: await headers(false) });
  return res.json();
}

/** Create a forward shipment. Returns { waybill, raw } */
export async function createShipment(order, settings) {
  const a = order.address;
  const qty = order.items.reduce((s, l) => s + l.qty, 0);
  const weight = order.items.reduce((s, l) => s + (l.weightGrams || settings.defaultWeightGrams || 500) * l.qty, 0);
  const isCod = order.paymentMethod === 'cod';
  const shipment = {
    name: order.customer.name,
    add: [a.line1, a.line2, a.landmark].filter(Boolean).join(', '),
    pin: a.pincode,
    city: a.city,
    state: a.state,
    country: 'India',
    phone: order.customer.phone,
    order: order.orderNo,
    payment_mode: isCod ? 'COD' : 'Prepaid',
    products_desc: order.items.map((l) => `${l.name}${l.size ? ' (' + l.size + ')' : ''} x${l.qty}`).join(', ').slice(0, 250),
    hsn_code: '',
    cod_amount: isCod ? String(order.total) : '0',
    order_date: new Date(order.createdAt).toISOString(),
    total_amount: String(order.total),
    seller_add: settings.address,
    seller_name: settings.storeName,
    seller_inv: order.orderNo,
    quantity: String(qty),
    waybill: '',
    shipment_width: String(settings.packageB || 25),
    shipment_height: String(settings.packageH || 4),
    shipment_length: String(settings.packageL || 30),
    weight: String(weight),
    seller_gst_tin: settings.gstin || '',
    shipping_mode: 'Surface',
    address_type: 'home',
  };
  const pickupName = settings.delhiveryPickupName || process.env.DELHIVERY_PICKUP_NAME;
  if (!pickupName) throw new Error('Set the Delhivery pickup location name in Admin → Settings → Integrations');
  const payload = { shipments: [shipment], pickup_location: { name: pickupName } };
  const body = `format=json&data=${encodeURIComponent(JSON.stringify(payload))}`;
  const res = await fetch(`${await base()}/api/cmu/create.json`, {
    method: 'POST',
    headers: { ...(await headers(false)), 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const data = await res.json().catch(async () => ({ error: await res.text() }));
  const pkg = data?.packages?.[0];
  if (!res.ok || !data.success || !pkg?.waybill) {
    const msg = pkg?.remarks?.join?.(' ') || data?.rmk || data?.error || 'Delhivery shipment creation failed';
    throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  return { waybill: pkg.waybill, raw: data };
}

export async function trackShipment(waybill) {
  const res = await fetch(`${await base()}/api/v1/packages/json/?waybill=${encodeURIComponent(waybill)}`, { headers: await headers(false), cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  const s = data?.ShipmentData?.[0]?.Shipment;
  if (!s) return null;
  return {
    status: s.Status?.Status || '',
    statusType: s.Status?.StatusType || '',
    location: s.Status?.StatusLocation || '',
    at: s.Status?.StatusDateTime || '',
    expected: s.ExpectedDeliveryDate || s.PromisedDeliveryDate || '',
    scans: (s.Scans || []).map((x) => ({ at: x.ScanDetail?.ScanDateTime, status: x.ScanDetail?.Scan, detail: x.ScanDetail?.Instructions, location: x.ScanDetail?.ScannedLocation })).reverse(),
  };
}

/** Returns the packing-slip (label) data; pdf=true gives a link to a PDF. */
export async function getLabel(waybill) {
  const res = await fetch(`${await base()}/api/p/packing_slip?wbns=${encodeURIComponent(waybill)}&pdf=true`, { headers: await headers(false) });
  return res.json();
}

export async function cancelShipment(waybill) {
  const res = await fetch(`${await base()}/api/p/edit`, { method: 'POST', headers: await headers(), body: JSON.stringify({ waybill, cancellation: 'true' }) });
  return res.json();
}

export async function requestPickup({ date, time, count, pickupName }) {
  const res = await fetch(`${await base()}/fm/request/new/`, {
    method: 'POST',
    headers: await headers(),
    body: JSON.stringify({ pickup_time: time, pickup_date: date, pickup_location: pickupName, expected_package_count: count }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || data?.prepaid || JSON.stringify(data));
  return data;
}

/** Map Delhivery status text to our order status. */
export function mapStatus(t) {
  const s = String(t || '').toLowerCase();
  if (s.includes('delivered') && !s.includes('undelivered')) return 'delivered';
  if (s.includes('out for delivery') || s === 'dispatched') return 'out_for_delivery';
  if (s.includes('rto') || s.includes('returned')) return 'returned';
  if (s.includes('transit') || s.includes('pending') || s.includes('picked')) return 'shipped';
  return null;
}
