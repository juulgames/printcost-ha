# PrintCost for Home Assistant — v0.2

A local-first Home Assistant custom integration and Lovelace card for estimating 3D-print costs.

## What's new in v0.2

- Friendlier dashboard UI with printer and filament dropdowns.
- Bambu printer presets, including the Bambu Lab P1S.
- Printer power preset is editable; the P1S starts at **105 W estimated average PLA printing power**.
- P1S maximum rated power is shown separately as **1000 W at 220 V**. Do not use maximum rated power as the normal per-hour estimate.
- Filament material presets with editable example prices.
- Jobs retain the selected printer and filament details.

## Important power note

Bambu's P1S specification lists a maximum power rating of 1000 W at 220 V. That is a maximum/rating figure, not typical continuous printing draw. The dashboard uses an estimated 105 W average for PLA cost estimation, based on published third-party power data. Actual use changes during warm-up and printing and depends on material, temperatures, room conditions and print profile. A plug-in energy meter is the best way to calibrate your own average.

Other printer averages in the dropdown are estimates, not guaranteed manufacturer figures. The UI labels them as estimates and lets you edit the power value.

## Install

1. Copy `custom_components/printcost` to `/config/custom_components/printcost`.
2. Restart Home Assistant.
3. Go to **Settings → Devices & services → Add integration → PrintCost**.
4. Copy `www/printcost-card.js` to `/config/www/printcost-card.js`.
5. Add dashboard resource `/local/printcost-card.js` as **JavaScript Module**.
6. Add a Manual card:

```yaml
type: custom:printcost-card
title: PrintCost
```

## HACS

Once this folder is uploaded to a GitHub repository, add that repository in HACS → Integrations → Custom repositories, category **Integration**. Then download PrintCost and restart Home Assistant.

## Features in this beta

- Add/delete print jobs
- Printer dropdown and editable estimated power
- Filament dropdown with editable €/kg
- Electricity, depreciation, labour and failed-print allowance
- Suggested selling price from target margin
- Local job storage in Home Assistant

Automatic Bambu Cloud history import, automatic 3MF parsing and automatic P1S telemetry integration are not implemented in this beta.
