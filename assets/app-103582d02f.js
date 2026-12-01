// Ragab website: open-now label, carton counters, the order sheet and its WhatsApp message.
(() => {
  "use strict";
  const R = window.RAGAB || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const KEY = "ragab-order";
  const fmt = (n) => n.toLocaleString("en-US");

  // ---------- open now, on Cairo's clock ----------
  const openEl = $("[data-open]");
  if (openEl) {
    const days = openEl.dataset.days.split(",");
    const [fh, fm] = openEl.dataset.from.split(":").map(Number);
    const [th, tm] = openEl.dataset.to.split(":").map(Number);
    const names = { Sa: "السبت", Su: "الأحد", Mo: "الاتنين", Tu: "التلات", We: "الأربع", Th: "الخميس", Fr: "الجمعة" };
    const order = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
    const hour12 = (h) => `${h % 12 || 12} ${h < 12 ? "ص" : "م"}`;
    const update = () => {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Africa/Cairo", weekday: "short", hour: "numeric", minute: "numeric", hour12: false,
      }).formatToParts(new Date());
      const get = (t) => parts.find((p) => p.type === t).value;
      const day = get("weekday").slice(0, 2);
      const mins = (Number(get("hour")) % 24) * 60 + Number(get("minute"));
      const from = fh * 60 + fm, to = th * 60 + tm;
      const isDay = days.includes(day);
      if (isDay && mins >= from && mins < to) {
        openEl.dataset.state = "open";
        openEl.textContent = `مفتوح دلوقتي، لحد ${hour12(th)}`;
        return;
      }
      openEl.dataset.state = "closed";
      if (isDay && mins < from) { openEl.textContent = `مقفول، بنفتح النهارده ${hour12(fh)}`; return; }
      let i = order.indexOf(day);
      for (let k = 1; k <= 7; k++) {
        const d = order[(i + k) % 7];
        if (days.includes(d)) {
          openEl.textContent = k === 1 ? `مقفول، بنفتح بكرة ${hour12(fh)}` : `مقفول، بنفتح ${names[d]} ${hour12(fh)}`;
          return;
        }
      }
    };
    update();
    setInterval(update, 60000);
  }

  // ---------- the order ----------
  const steps = $$("[data-line]");
  if (!steps.length || !R.wa) return;
  const lines = new Map(steps.map((s) => [s.dataset.line, s]));
  let order = {};
  try { order = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { order = {}; }
  for (const k of Object.keys(order)) if (!lines.has(k) || !(order[k] > 0)) delete order[k];

  // a carton is 5 reams of 500 sheets; A4 is 0.06237 m², A3 twice that
  const cartonKg = (s) => (0.06237 * (s.dataset.size === "A3" ? 2 : 1) * Number(s.dataset.gsm) * 2500) / 1000;
  const cartons = (n) => (n === 1 ? "كرتونة" : n === 2 ? "كرتونتين" : n <= 10 ? `${n} كراتين` : `${fmt(n)} كرتونة`);
  const cartonsN = (n) => (n === 1 ? "1 كرتونة" : n === 2 ? "2 كرتونة" : n <= 10 ? `${n} كراتين` : `${fmt(n)} كرتونة`);

  // a carton price, in piastres, only when the website shows prices (data-price)
  const priceOf = (s) => (s.dataset.price ? Number(s.dataset.price) : null);
  const money = (p) => {
    const pounds = Math.floor(p / 100), rest = p % 100;
    return `${fmt(pounds)}${rest ? "." + String(rest).padStart(2, "0") : ""} ج.م`;
  };

  const totals = () => {
    let n = 0, kg = 0, cost = 0, priced = true;
    for (const [k, q] of Object.entries(order)) {
      const s = lines.get(k);
      n += q; kg += q * cartonKg(s);
      const p = priceOf(s);
      if (p === null) priced = false; else cost += q * p;
    }
    return { n, reams: n * 5, sheets: n * 2500, kg: Math.round(kg), cost: priced && n ? cost : null };
  };
  const summary = (t) => `${cartons(t.n)}، يعني ${fmt(t.reams)} باكو و${fmt(t.sheets)} ورقة، وزنها حوالي ${fmt(t.kg)} كيلو`;

  const tray = $("[data-tray]"), sum = $("[data-sum]"), sheet = $("[data-sheet]");
  const list = $("[data-lines]"), sum2 = $("[data-sum2]"), note = $("[data-note]"), send = $("[data-send]");

  const message = () => {
    const rows = Object.entries(order).map(([k, q], i) => {
      const s = lines.get(k), p = priceOf(s);
      return `${i + 1}. ${s.dataset.name}: ${cartonsN(q)}${p === null ? "" : ` × ${money(p)} = ${money(q * p)}`}`;
    });
    const t = totals();
    const total = t.cost === null ? "" : ` = ${money(t.cost)}`;
    const ask = t.cost === null ? "ياريت تقولي سعر النهارده ومعاد التوصيل." : "ياريت تأكدلي الطلب ومعاد التوصيل.";
    let text = `السلام عليكم، عايز أطلب من الموقع:\n${rows.join("\n")}\nالإجمالي: ${cartonsN(t.n)} (${fmt(t.reams)} باكو)${total}\n${ask}`;
    const n = note && note.value.trim();
    if (n) text += `\nملاحظة: ${n}`;
    return text;
  };

  const render = () => {
    for (const [k, s] of lines) {
      const q = order[k] || 0;
      $(".step__n", s).textContent = fmt(q);
      if (q) s.dataset.on = ""; else delete s.dataset.on;
    }
    const t = totals();
    tray.hidden = t.n === 0;
    if (t.n) {
      const head = document.createElement("b");
      head.textContent = `طلبك: ${cartons(t.n)}`;
      sum.replaceChildren(head, document.createElement("br"),
        t.cost === null ? `${fmt(t.sheets)} ورقة، حوالي ${fmt(t.kg)} كيلو` : `الإجمالي ${money(t.cost)}`);
    }
    list.replaceChildren(...Object.entries(order).map(([k, q]) => {
      const li = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = lines.get(k).dataset.name;
      const b = document.createElement("b");
      const p = priceOf(lines.get(k));
      b.textContent = p === null ? cartonsN(q) : `${cartonsN(q)} = ${money(q * p)}`;
      li.append(name, b);
      return li;
    }));
    sum2.textContent = t.n ? summary(t) + (t.cost === null ? "" : `. الإجمالي ${money(t.cost)}`) : "";
    send.href = `https://wa.me/${R.wa}?text=${encodeURIComponent(message())}`;
    try { localStorage.setItem(KEY, JSON.stringify(order)); } catch {}
  };

  for (const s of steps) {
    s.addEventListener("click", (e) => {
      const b = e.target.closest("[data-d]");
      if (!b) return;
      const k = s.dataset.line;
      const q = Math.max(0, Math.min(9999, (order[k] || 0) + Number(b.dataset.d)));
      if (q) order[k] = q; else delete order[k];
      render();
    });
  }
  $("[data-review]").addEventListener("click", () => { render(); sheet.showModal(); });
  note && note.addEventListener("input", () => { send.href = `https://wa.me/${R.wa}?text=${encodeURIComponent(message())}`; });
  const clear = $("[data-clear]");
  clear.addEventListener("click", () => {
    if (!clear.hasAttribute("data-armed")) {
      clear.setAttribute("data-armed", "");
      clear.textContent = "متأكد؟ دوس تاني للمسح";
      setTimeout(() => { clear.removeAttribute("data-armed"); clear.textContent = "امسح الطلب"; }, 4000);
      return;
    }
    order = {};
    clear.removeAttribute("data-armed");
    clear.textContent = "امسح الطلب";
    render();
    sheet.close();
  });
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    try { order = JSON.parse(e.newValue || "{}") || {}; } catch { order = {}; }
    render();
  });
  render();
})();

// ---------- share ----------
(() => {
  const b = document.querySelector("[data-share]");
  const R = window.RAGAB || {};
  if (!b) return;
  b.addEventListener("click", async () => {
    const data = { title: R.name, text: `${R.name}: ورق تصوير بالجملة`, url: R.url };
    if (navigator.share) { try { await navigator.share(data); } catch {} return; }
    try { await navigator.clipboard.writeText(R.url); b.lastChild.textContent = "اتنسخ الرابط"; } catch {}
  });
})();
