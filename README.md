# PrintCost for Home Assistant (early beta)

A local-first Home Assistant custom integration and Lovelace card for tracking 3D-print costs.

## Included in this first beta

- HACS-compatible Home Assistant integration (`custom_components/printcost`)
- Lovelace dashboard card (`www/printcost-card.js`)
- Local job storage using Home Assistant's storage system
- Cost calculation for filament, electricity, printer depreciation, labour and failed-print allowance
- Suggested selling price and estimated profit
- Services to add/delete jobs and update default cost settings

**Not included yet:** automatic Bambu Cloud print-history import, automatic P1S job selection, and automatic 3MF parsing. This beta lets you enter a print job manually. Those integrations need separate testing and should not be assumed to work yet.

## Install the integration

1. Copy `custom_components/printcost` into your Home Assistant `config/custom_components/` folder.
2. Restart Home Assistant.
3. Go to **Settings → Devices & services → Add integration**.
4. Search for **PrintCost** and add it.

### Install with HACS

This repository is structured as a HACS custom integration. Once it is published to a GitHub repository:

1. In HACS, open **Integrations**.
2. Open the three-dot menu → **Custom repositories**.
3. Add the GitHub repository URL and choose **Integration**.
4. Download PrintCost and restart Home Assistant.
5. Add the integration from **Settings → Devices & services**.

## Add the dashboard card

The card file is `www/printcost-card.js`.

1. Copy `www/printcost-card.js` to `config/www/printcost-card.js`.
2. In **Settings → Dashboards → Resources**, add:
   - URL: `/local/printcost-card.js`
   - Resource type: **JavaScript Module**
3. Edit a dashboard, add a **Manual** card, and paste:

```yaml
type: custom:printcost-card
title: PrintCost
```

If the Resources menu is not visible, enable advanced mode on your Home Assistant profile.

## Default settings

The integration setup form asks for:

- Electricity price (per kWh)
- Average printer power (watts)
- Filament price (per kg)
- Printer depreciation (per print hour)
- Labour cost (per hour)
- Failed-print allowance (%)
- Target profit margin (%)

You can change these later using the `printcost.update_settings` service.

## Add a job

Use the PrintCost card to enter a job name, filament grams and estimated print duration. The integration calculates the estimated production cost, suggested selling price and profit.

You can also call `printcost.add_job` from **Developer Tools → Actions**.

## Services

### `printcost.add_job`

Fields:
- `name` (required)
- `filament_grams` (required)
- `print_hours` (required)
- `filament_price_per_kg` (optional; uses configured default if omitted)
- `electricity_price_per_kwh` (optional; uses configured default if omitted)
- `printer_power_w` (optional; uses configured default if omitted)
- `depreciation_per_hour` (optional; uses configured default if omitted)
- `labour_per_hour` (optional; uses configured default if omitted)

### `printcost.delete_job`

- `job_id` (required)

### `printcost.update_settings`

Any subset of:
- `electricity_price_per_kwh`
- `printer_power_w`
- `filament_price_per_kg`
- `depreciation_per_hour`
- `labour_per_hour`
- `failure_rate_percent`
- `target_margin_percent`

## Entities

- `sensor.printcost_jobs` — job count; attributes include `jobs` and `settings`
- `sensor.printcost_total_cost` — sum of estimated production costs
- `sensor.printcost_total_profit` — sum of estimated profit at the target margin

## Notes

- This is an early beta. Back up your Home Assistant configuration before installing custom code.
- All job data is stored locally by Home Assistant.
- Values are estimates; actual electricity use, material waste and print time can differ.
- The P1S is not contacted directly in this version. Automatic printer data and Bambu history are planned follow-up work.
