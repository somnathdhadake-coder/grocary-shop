import { api } from "./client";

/**
 * Three document types, matching the backend's Acknowledgement.TYPES exactly
 * (capitalized, singular — 'Payment' | 'Sale' | 'Purchase'):
 *   Payment  — money received from the buyer, issued the moment it's captured
 *   Purchase — groceries bought, issued to the buyer on delivery
 *   Sale     — groceries sold, issued to each seller on delivery
 *
 * There is no server-side PDF/print endpoint — acknowledgements are plain
 * JSON. buildReceiptHtml() below turns one into a printable page client-side.
 */

// GET /api/acknowledgements/my?type=Payment|Sale|Purchase
export const getMyAcknowledgements = (type) =>
  api.get(`/acknowledgements/my${type ? `?type=${encodeURIComponent(type)}` : ""}`);

// GET /api/acknowledgements/summary
export const getAcknowledgementSummary = () => api.get("/acknowledgements/summary");

// GET /api/acknowledgements/:id
export const getAcknowledgementById = (id) => api.get(`/acknowledgements/${id}`);

// GET /api/acknowledgements?type= (admin)
export const getAllAcknowledgements = (type) =>
  api.get(`/acknowledgements${type ? `?type=${encodeURIComponent(type)}` : ""}`);

// POST /api/acknowledgements/order/:orderId/issue — re-issue sale/purchase
// documents for a delivered order if something didn't fire automatically.
export const issueForOrder = (orderId) => api.post(`/acknowledgements/order/${orderId}/issue`, {});

export const ACK_META = {
  Payment: { label: "Payment", icon: "fa-receipt", blurb: "Money received" },
  Purchase: { label: "Purchase", icon: "fa-basket-shopping", blurb: "Groceries you bought" },
  Sale: { label: "Sale", icon: "fa-hand-holding-dollar", blurb: "Groceries you sold" },
};

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fdate = (d) =>
  d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

// Renders one acknowledgement as a self-contained printable HTML document and
// opens it in a new tab via a blob URL, so "Print / Save as PDF" works without
// any server-side rendering.
export function openPrintableAcknowledgement(ack) {
  const rows = (ack.items || [])
    .map(
      (l, i) => `<tr>
        <td class="num">${i + 1}</td>
        <td><strong>${esc(l.title)}</strong>${l.brand ? ` <span class="muted">· ${esc(l.brand)}</span>` : ""}</td>
        <td>${esc(l.packLabel || "—")}</td>
        <td class="num">${esc(l.quantity)}</td>
        <td class="num">${money(l.price)}</td>
        <td class="num">${money(l.lineTotal)}</td>
      </tr>`
    )
    .join("");

  const html = `<!doctype html><html><head><meta charset="utf-8" />
<title>${esc(ack.title || ack.type)} · ${esc(ack.ackNumber)}</title>
<style>
  :root{--ink:#14281d;--muted:#6b7f72;--line:#d9e5dd;--accent:#2f855a;}
  *{box-sizing:border-box;} body{margin:0;padding:32px 16px;background:#f1f6f2;color:var(--ink);
  font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;}
  .sheet{max-width:820px;margin:0 auto;background:#fff;padding:40px;border:1px solid var(--line);border-radius:10px;}
  header{display:flex;justify-content:space-between;border-bottom:2px solid var(--accent);padding-bottom:20px;}
  .brand{font-size:1.4rem;font-weight:700;color:var(--accent);}
  .brand span{display:block;font-size:.72rem;font-weight:400;color:var(--muted);text-transform:uppercase;letter-spacing:.08em;}
  .doc-type h1{margin:0 0 6px;font-size:1rem;text-transform:uppercase;letter-spacing:.04em;text-align:right;}
  .ack-no{font-family:ui-monospace,Menlo,monospace;font-size:.85rem;color:var(--accent);text-align:right;}
  .meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:16px;margin:22px 0;}
  .meta dt{color:var(--muted);font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;margin-bottom:3px;}
  .meta dd{margin:0;font-weight:600;}
  table{width:100%;border-collapse:collapse;margin-top:10px;font-size:.88rem;}
  th{text-align:left;background:#eef5f0;color:var(--muted);font-size:.7rem;text-transform:uppercase;padding:9px;}
  td{padding:10px 9px;border-bottom:1px solid var(--line);}
  .num{text-align:right;white-space:nowrap;} th.num{text-align:right;}
  .muted{color:var(--muted);font-weight:400;}
  .totals{margin-left:auto;margin-top:16px;width:min(300px,100%);}
  .totals td{border:none;padding:6px 9px;}
  .totals .grand td{border-top:2px solid var(--accent);font-weight:700;font-size:1.02rem;padding-top:10px;}
  .note{margin-top:22px;padding:12px 14px;border:1px dashed var(--accent);border-radius:8px;background:#f4faf6;font-size:.85rem;}
  footer{margin-top:24px;padding-top:14px;border-top:1px solid var(--line);color:var(--muted);font-size:.76rem;text-align:center;}
  .actions{max-width:820px;margin:0 auto 14px;text-align:right;}
  button{background:var(--accent);color:#fff;border:none;padding:9px 16px;border-radius:6px;cursor:pointer;}
  @media print{body{background:#fff;padding:0;}.sheet{border:none;border-radius:0;max-width:none;}.actions{display:none;}}
</style></head><body>
<div class="actions"><button onclick="window.print()">Print / Save as PDF</button></div>
<div class="sheet">
  <header>
    <div class="brand">FreshCart<span>Grocery Marketplace</span></div>
    <div class="doc-type"><h1>${esc(ack.title || ack.type)}</h1><div class="ack-no">${esc(ack.ackNumber)}</div></div>
  </header>
  <dl class="meta">
    <div><dt>Issued to</dt><dd>${esc(ack.issuedToName)}</dd></div>
    ${ack.counterpartyName ? `<div><dt>${ack.type === "Sale" ? "Buyer" : "Sold by"}</dt><dd>${esc(ack.counterpartyName)}</dd></div>` : ""}
    <div><dt>Order</dt><dd>${esc(typeof ack.order === "string" ? ack.order : ack.order?._id || ack.order)}</dd></div>
    <div><dt>Issued on</dt><dd>${esc(fdate(ack.issuedAt))}</dd></div>
    <div><dt>Payment method</dt><dd>${esc(ack.paymentMethod || "—")}</dd></div>
    ${ack.receiptNumber ? `<div><dt>Receipt no.</dt><dd>${esc(ack.receiptNumber)}</dd></div>` : ""}
    ${ack.deliveryAddress ? `<div><dt>Delivery address</dt><dd>${esc(ack.deliveryAddress)}</dd></div>` : ""}
  </dl>
  ${rows ? `<table><thead><tr><th class="num">#</th><th>Item</th><th>Pack</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Amount</th></tr></thead><tbody>${rows}</tbody></table>` : ""}
  <table class="totals"><tbody>
    <tr><td>Items total</td><td class="num">${money(ack.amounts?.itemsTotal)}</td></tr>
    ${ack.amounts?.shippingFee ? `<tr><td>Shipping</td><td class="num">${money(ack.amounts.shippingFee)}</td></tr>` : ""}
    <tr class="grand"><td>${ack.type === "Sale" ? "Total earned" : "Total"}</td><td class="num">${money(ack.amounts?.totalAmount)}</td></tr>
  </tbody></table>
  ${ack.note ? `<div class="note">${esc(ack.note)}</div>` : ""}
  <footer>Computer-generated acknowledgement — no signature required.<br />FreshCart Grocery Marketplace</footer>
</div>
</body></html>`;

  const blobUrl = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  const win = window.open(blobUrl, "_blank", "noopener");
  if (!win) {
    URL.revokeObjectURL(blobUrl);
    throw new Error("Your browser blocked the pop-up. Allow pop-ups to view the receipt.");
  }
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}
