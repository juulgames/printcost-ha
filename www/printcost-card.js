const PRINTER_PRESETS = {
  "Bambu Lab P1S": { watts: 105, max: "1000 W @ 220 V", note: "Estimated average PLA printing draw; maximum rating is not the normal running draw." },
  "Bambu Lab P1P": { watts: 110, max: "1000 W @ 220 V", note: "Estimated average PLA printing draw." },
  "Bambu Lab X1 Carbon": { watts: 105, max: "1000 W @ 220 V", note: "Estimated average PLA printing draw." },
  "Bambu Lab A1": { watts: 95, max: "Check model specification", note: "Approximate preset; verify against your own meter." },
  "Bambu Lab A1 mini": { watts: 80, max: "150 W", note: "Approximate preset; verify against your own meter." },
  "Other / custom": { watts: 120, max: "Set manually", note: "Enter the average power for your printer." }
};
const FILAMENT_PRESETS = {
  "Bambu PLA Basic": { type: "PLA", price: 20 },
  "PLA": { type: "PLA", price: 20 },
  "PLA Matte": { type: "PLA", price: 22 },
  "PLA Silk": { type: "PLA", price: 24 },
  "PETG HF": { type: "PETG", price: 23 },
  "PETG": { type: "PETG", price: 22 },
  "ABS": { type: "ABS", price: 20 },
  "ASA": { type: "ASA", price: 25 },
  "TPU": { type: "TPU", price: 30 },
  "PA / Nylon": { type: "PA", price: 40 },
  "PC": { type: "PC", price: 35 },
  "Custom filament": { type: "Custom", price: 20 }
};
class PrintCostCard extends HTMLElement {
  setConfig(config) {
    this.config = { title: "PrintCost", entity: "sensor.printcost_jobs", currency: "€", ...config };
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.render();
  }
  set hass(hass) { this._hass = hass; this.render(); }
  money(v) { return `${this.config.currency}${Number(v || 0).toFixed(2)}`; }
  esc(v) { return String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c])); }
  async call(service, data) { await this._hass.callService("printcost", service, data); }
  render() {
    if (!this.shadowRoot || !this._hass || !this.config) return;
    const state = this._hass.states[this.config.entity];
    const attrs = state?.attributes || {};
    const jobs = attrs.jobs || [];
    const s = attrs.settings || {};
    const printer = s.printer_model || "Bambu Lab P1S";
    const filament = s.filament_type || "Bambu PLA Basic";
    const p = PRINTER_PRESETS[printer] || PRINTER_PRESETS["Other / custom"];
    const power = Number(s.printer_power_w ?? p.watts);
    const totalCost = Number(this._hass.states["sensor.printcost_total_production_cost"]?.state || this._hass.states["sensor.printcost_total_cost"]?.state || 0);
    const totalProfit = Number(this._hass.states["sensor.printcost_estimated_profit"]?.state || this._hass.states["sensor.printcost_total_profit"]?.state || 0);
    const printerOptions = Object.keys(PRINTER_PRESETS).map(x => `<option ${x===printer?"selected":""}>${this.esc(x)}</option>`).join("");
    const filamentOptions = Object.keys(FILAMENT_PRESETS).map(x => `<option ${x===filament?"selected":""}>${this.esc(x)}</option>`).join("");
    this.shadowRoot.innerHTML = `
      <style>
        :host{display:block;color:var(--primary-text-color)}
        ha-card{padding:18px}
        h2{font-size:21px;margin:0 0 5px} h3{font-size:15px;margin:18px 0 9px}
        .sub{color:var(--secondary-text-color);font-size:12px;margin-bottom:15px}
        .stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:14px 0}
        .stat{background:var(--secondary-background-color);border-radius:12px;padding:12px}
        .stat small{display:block;color:var(--secondary-text-color);font-size:12px;margin-bottom:5px}
        .stat strong{font-size:18px}
        .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
        label{display:block;font-size:12px;color:var(--secondary-text-color)}
        input,select{box-sizing:border-box;width:100%;margin-top:5px;padding:11px;border:1px solid var(--divider-color);border-radius:9px;background:var(--card-background-color);color:var(--primary-text-color);font:inherit}
        button{border:0;border-radius:9px;padding:11px 14px;background:var(--primary-color);color:var(--text-primary-color);font-weight:600;cursor:pointer}
        .wide{grid-column:1/-1;width:100%}
        .hint{font-size:11px;color:var(--secondary-text-color);line-height:1.45;margin-top:7px}
        .power{padding:10px 12px;border-radius:10px;background:var(--secondary-background-color);font-size:12px;margin-top:10px}
        .job{border-top:1px solid var(--divider-color);padding:12px 0;display:flex;justify-content:space-between;gap:12px}
        .job strong{font-size:14px}.muted{color:var(--secondary-text-color);font-size:12px;margin-top:3px}
        .delete{background:transparent;color:var(--error-color);padding:5px}
        details{margin-top:16px;border-top:1px solid var(--divider-color);padding-top:12px}
        summary{cursor:pointer;font-weight:600}
        @media(max-width:440px){.stats{grid-template-columns:1fr 1fr}.stats .stat:last-child{grid-column:1/-1}.grid{grid-template-columns:1fr}}
      </style>
      <ha-card>
        <h2>${this.esc(this.config.title)}</h2>
        <div class="sub">Your 3D-print cost calculator</div>
        <div class="stats">
          <div class="stat"><small>Saved prints</small><strong>${jobs.length}</strong></div>
          <div class="stat"><small>Total cost</small><strong>${this.money(totalCost)}</strong></div>
          <div class="stat"><small>Estimated profit</small><strong>${this.money(totalProfit)}</strong></div>
        </div>
        <h3>1. Your printer</h3>
        <div class="grid">
          <label class="wide">Printer model<select id="printer">${printerOptions}</select></label>
          <label>Average power (watts)<input id="watts" type="number" min="0" step="1" value="${power}"></label>
          <label>Electricity price (€/kWh)<input id="electricity" type="number" min="0" step="0.01" value="${s.electricity_price_per_kwh ?? 0.30}"></label>
        </div>
        <div class="power" id="power-note"><strong>${this.esc(printer)}</strong> · ${this.esc(p.max)}<div class="hint">${this.esc(p.note)} Estimated cost calculations use the average watts above, not the maximum rating.</div></div>
        <h3>2. Filament</h3>
        <div class="grid">
          <label class="wide">Filament type<select id="filament">${filamentOptions}</select></label>
          <label>Price per kg (€)<input id="filament-price" type="number" min="0" step="0.5" value="${s.filament_price_per_kg ?? FILAMENT_PRESETS[filament].price}"></label>
          <label>Filament used (grams)<input id="grams" type="number" min="0" step="0.1" placeholder="e.g. 85"></label>
        </div>
        <h3>3. Print details</h3>
        <form id="add" class="grid">
          <label class="wide">Print / product name<input name="name" placeholder="e.g. Phone stand" required maxlength="100"></label>
          <label class="wide">Print duration (hours)<input name="print_hours" type="number" min="0" step="0.1" placeholder="e.g. 3.5" required></label>
          <button class="wide" type="submit">Calculate and save print</button>
        </form>
        <div class="hint">You can get filament weight and print duration from the Bambu Studio slice estimate.</div>
        <details>
          <summary>Advanced costs and selling price</summary>
          <div class="grid" style="margin-top:12px">
            <label>Printer depreciation (€/h)<input id="depreciation" type="number" min="0" step="0.01" value="${s.depreciation_per_hour ?? 0.20}"></label>
            <label>Labour (€/h)<input id="labour" type="number" min="0" step="0.5" value="${s.labour_per_hour ?? 0}"></label>
            <label>Failed print allowance (%)<input id="failure" type="number" min="0" max="100" step="0.5" value="${s.failure_rate_percent ?? 5}"></label>
            <label>Target profit margin (%)<input id="margin" type="number" min="0" max="99.9" step="0.5" value="${s.target_margin_percent ?? 30}"></label>
            <button id="save-settings" class="wide" type="button">Save printer and cost settings</button>
          </div>
        </details>
        <h3>Your print library</h3>
        <div id="jobs">${jobs.length ? jobs.map(j => `<div class="job"><div><strong>${this.esc(j.name)}</strong><div class="muted">${this.esc(j.filament_type || "Filament")} · ${Number(j.filament_grams||0)} g · ${Number(j.print_hours||0)} h · ${this.esc(j.printer_model || "")}</div><div class="muted">Cost ${this.money(j.costs?.production_cost)} · Suggested price ${this.money(j.costs?.suggested_price)} · Profit ${this.money(j.costs?.estimated_profit)}</div></div><button class="delete" data-delete="${this.esc(j.id)}">Delete</button></div>`).join("") : '<p class="muted">No prints saved yet. Add your first print above.</p>'}</div>
      </ha-card>`;
    this.shadowRoot.querySelector("#printer").addEventListener("change", e => {
      const preset = PRINTER_PRESETS[e.target.value];
      this.shadowRoot.querySelector("#watts").value = preset.watts;
      this.shadowRoot.querySelector("#power-note").innerHTML = `<strong>${this.esc(e.target.value)}</strong> · ${this.esc(preset.max)}<div class="hint">${this.esc(preset.note)} Estimated cost calculations use the average watts above, not the maximum rating.</div>`;
    });
    this.shadowRoot.querySelector("#filament").addEventListener("change", e => {
      this.shadowRoot.querySelector("#filament-price").value = FILAMENT_PRESETS[e.target.value].price;
    });
    this.shadowRoot.querySelector("#add").addEventListener("submit", async e => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const grams = Number(this.shadowRoot.querySelector("#grams").value);
      const duration = Number(f.get("print_hours"));
      if (!Number.isFinite(grams) || grams <= 0 || !Number.isFinite(duration) || duration <= 0) {
        alert("Enter a filament weight and print duration greater than zero.");
        return;
      }
      const selectedPrinter = this.shadowRoot.querySelector("#printer").value;
      const selectedFilament = this.shadowRoot.querySelector("#filament").value;
      await this.call("add_job", {
        name: f.get("name"), filament_grams: grams, print_hours: duration,
        printer_model: selectedPrinter, printer_power_w: Number(this.shadowRoot.querySelector("#watts").value),
        filament_type: selectedFilament, filament_price_per_kg: Number(this.shadowRoot.querySelector("#filament-price").value),
        electricity_price_per_kwh: Number(this.shadowRoot.querySelector("#electricity").value)
      });
      e.currentTarget.reset();
      this.shadowRoot.querySelector("#grams").value = "";
    });
    this.shadowRoot.querySelectorAll("[data-delete]").forEach(b => b.addEventListener("click", () => this.call("delete_job", {job_id:b.dataset.delete})));
    this.shadowRoot.querySelector("#save-settings").addEventListener("click", async () => {
      const val = id => Number(this.shadowRoot.querySelector("#"+id).value);
      const values = {
        printer_model: this.shadowRoot.querySelector("#printer").value,
        printer_power_w: val("watts"), electricity_price_per_kwh: val("electricity"),
        filament_type: this.shadowRoot.querySelector("#filament").value,
        filament_price_per_kg: val("filament-price"), depreciation_per_hour: val("depreciation"),
        labour_per_hour: val("labour"), failure_rate_percent: val("failure"), target_margin_percent: val("margin")
      };
      if (Object.entries(values).some(([k,v]) => typeof v === "number" && (!Number.isFinite(v) || v < 0)) || values.target_margin_percent >= 100) {
        alert("Check the values. They must be non-negative and the target margin must be below 100%.");
        return;
      }
      await this.call("update_settings", values);
    });
  }
  getCardSize() { return 9; }
}
customElements.define("printcost-card", PrintCostCard);
window.customCards = window.customCards || [];
window.customCards.push({type:"printcost-card",name:"PrintCost",description:"Friendly 3D-print cost calculator"});
