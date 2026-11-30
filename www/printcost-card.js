class PrintCostCard extends HTMLElement {
  setConfig(config) {
    this.config = { title: "PrintCost", entity: "sensor.printcost_jobs", currency: "€", ...config };
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.render();
  }

  set hass(hass) {
    this._hass = hass;
    this.render();
  }

  money(value) {
    return `${this.config.currency}${Number(value || 0).toFixed(2)}`;
  }

  esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  }

  async call(service, data) {
    await this._hass.callService("printcost", service, data);
  }

  render() {
    if (!this.shadowRoot || !this._hass || !this.config) return;
    const entity = this._hass.states[this.config.entity];
    const attrs = entity?.attributes || {};
    const jobs = attrs.jobs || [];
    const settings = attrs.settings || {};
    const totalCost = Number(this._hass.states["sensor.printcost_total_cost"]?.state || 0);
    const totalProfit = Number(this._hass.states["sensor.printcost_total_profit"]?.state || 0);

    this.shadowRoot.innerHTML = `
      <style>
        :host{display:block;color:var(--primary-text-color)}
        ha-card{padding:16px}
        h2{font-size:20px;margin:0 0 12px}
        .stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:16px}
        .stat{background:var(--secondary-background-color);border-radius:10px;padding:10px}
        .stat small{display:block;color:var(--secondary-text-color);font-size:12px}
        .stat strong{font-size:18px}
        form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0}
        input{box-sizing:border-box;width:100%;padding:10px;border:1px solid var(--divider-color);border-radius:8px;background:var(--card-background-color);color:var(--primary-text-color)}
        button{border:0;border-radius:8px;padding:10px 12px;background:var(--primary-color);color:var(--text-primary-color);font-weight:600;cursor:pointer}
        .wide{grid-column:1/-1}
        .job{border-top:1px solid var(--divider-color);padding:10px 0;display:flex;justify-content:space-between;gap:12px}
        .muted{color:var(--secondary-text-color);font-size:12px}
        .delete{background:transparent;color:var(--error-color);padding:4px 8px}
        details{margin-top:12px} summary{cursor:pointer;color:var(--primary-text-color)}
        .settings{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}
        @media(max-width:420px){.stats{grid-template-columns:1fr 1fr}.stats .stat:last-child{grid-column:1/-1}}
      </style>
      <ha-card>
        <h2>${this.esc(this.config.title)}</h2>
        <div class="stats">
          <div class="stat"><small>Print jobs</small><strong>${jobs.length}</strong></div>
          <div class="stat"><small>Total production cost</small><strong>${this.money(totalCost)}</strong></div>
          <div class="stat"><small>Estimated profit</small><strong>${this.money(totalProfit)}</strong></div>
        </div>
        <strong>Add a print</strong>
        <form id="add">
          <input name="name" placeholder="Print name" required maxlength="100">
          <input name="filament_grams" type="number" min="0" step="0.1" placeholder="Filament (g)" required>
          <input name="print_hours" type="number" min="0" step="0.1" placeholder="Print time (hours)" required>
          <button type="submit">Calculate & save</button>
        </form>
        <strong>Print library</strong>
        <div id="jobs">${jobs.length ? jobs.map(j => `
          <div class="job">
            <div><strong>${this.esc(j.name)}</strong><div class="muted">${Number(j.filament_grams||0)} g · ${Number(j.print_hours||0)} h</div>
            <div class="muted">Cost ${this.money(j.costs?.production_cost)} · Suggested ${this.money(j.costs?.suggested_price)} · Profit ${this.money(j.costs?.estimated_profit)}</div></div>
            <button class="delete" data-delete="${this.esc(j.id)}" title="Delete">✕</button>
          </div>`).join("") : '<p class="muted">No print jobs yet. Add your first print above.</p>'}</div>
        <details>
          <summary>Cost settings</summary>
          <div class="settings">
            <label class="muted">Filament €/kg<input name="filament_price_per_kg" type="number" step="0.01" value="${settings.filament_price_per_kg ?? 20}"></label>
            <label class="muted">Electricity €/kWh<input name="electricity_price_per_kwh" type="number" step="0.01" value="${settings.electricity_price_per_kwh ?? 0.30}"></label>
            <label class="muted">Printer power (W)<input name="printer_power_w" type="number" step="1" value="${settings.printer_power_w ?? 120}"></label>
            <label class="muted">Depreciation €/hour<input name="depreciation_per_hour" type="number" step="0.01" value="${settings.depreciation_per_hour ?? 0.20}"></label>
            <label class="muted">Labour €/hour<input name="labour_per_hour" type="number" step="0.01" value="${settings.labour_per_hour ?? 0}"></label>
            <label class="muted">Failed-print allowance %<input name="failure_rate_percent" type="number" step="0.1" value="${settings.failure_rate_percent ?? 5}"></label>
            <label class="muted">Target margin %<input name="target_margin_percent" type="number" min="0" max="99.9" step="0.1" value="${settings.target_margin_percent ?? 30}"></label>
            <button id="save-settings" class="wide" type="button">Save cost settings</button>
          </div>
        </details>
      </ha-card>`;

    this.shadowRoot.querySelector("#add")?.addEventListener("submit", async e => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      await this.call("add_job", { name: f.get("name"), filament_grams: Number(f.get("filament_grams")), print_hours: Number(f.get("print_hours")) });
    });
    this.shadowRoot.querySelectorAll("[data-delete]").forEach(btn => btn.addEventListener("click", async () => {
      await this.call("delete_job", { job_id: btn.dataset.delete });
    }));
    this.shadowRoot.querySelector("#save-settings")?.addEventListener("click", async () => {
      const keys = ["filament_price_per_kg","electricity_price_per_kwh","printer_power_w","depreciation_per_hour","labour_per_hour","failure_rate_percent","target_margin_percent"];
      const values = {};
      for (const key of keys) values[key] = Number(this.shadowRoot.querySelector(`[name="${key}"]`).value);
      if (values.target_margin_percent >= 100 || Object.values(values).some(v => !Number.isFinite(v) || v < 0)) {
        alert("Enter valid non-negative values. Target margin must be below 100%.");
        return;
      }
      await this.call("update_settings", values);
    });
  }

  getCardSize() { return 6; }
  static getConfigElement() { return document.createElement("printcost-card-editor"); }
  static getStubConfig() { return { title: "PrintCost" }; }
}
customElements.define("printcost-card", PrintCostCard);

class PrintCostCardEditor extends HTMLElement {
  setConfig(config) { this._config = config; }
  set hass(hass) { this._hass = hass; }
  connectedCallback() {
    this.innerHTML = `<label>Title <input id="title" value="${this._config?.title || "PrintCost"}"></label>`;
    this.querySelector("#title").addEventListener("change", e => {
      this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: { ...this._config, title: e.target.value } }, bubbles: true, composed: true }));
    });
  }
}
customElements.define("printcost-card-editor", PrintCostCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({ type: "printcost-card", name: "PrintCost", description: "3D printing cost calculator and job library" });
