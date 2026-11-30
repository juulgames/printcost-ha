from __future__ import annotations
import uuid
import voluptuous as vol
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.helpers.storage import Store
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.config_entries import ConfigEntry
from homeassistant.helpers import config_validation as cv
from .const import DOMAIN, PLATFORMS, DEFAULT_SETTINGS

SIGNAL_UPDATE = f"{DOMAIN}_update"

def _number(value, default=0.0):
    try:
        return max(0.0, float(value if value is not None else default))
    except (TypeError, ValueError):
        return float(default)

def calculate_job(job, settings):
    s = {**DEFAULT_SETTINGS, **settings}
    grams = _number(job.get("filament_grams"))
    hours = _number(job.get("print_hours"))
    filament_price = _number(job.get("filament_price_per_kg"), s["filament_price_per_kg"])
    electricity_price = _number(job.get("electricity_price_per_kwh"), s["electricity_price_per_kwh"])
    power = _number(job.get("printer_power_w"), s["printer_power_w"])
    depreciation = _number(job.get("depreciation_per_hour"), s["depreciation_per_hour"])
    labour = _number(job.get("labour_per_hour"), s["labour_per_hour"])
    material = grams / 1000 * filament_price
    energy = hours * power / 1000 * electricity_price
    machine = hours * depreciation
    labour_cost = hours * labour
    subtotal = material + energy + machine + labour_cost
    failure = subtotal * _number(s["failure_rate_percent"]) / 100
    total = subtotal + failure
    margin = min(99.9, _number(s["target_margin_percent"]))
    selling = total / (1 - margin / 100)
    return {
        "material_cost": round(material, 2), "electricity_cost": round(energy, 2),
        "depreciation_cost": round(machine, 2), "labour_cost": round(labour_cost, 2),
        "failure_allowance": round(failure, 2), "production_cost": round(total, 2),
        "suggested_price": round(selling, 2), "estimated_profit": round(selling-total, 2)
    }

async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    store = Store(hass, 1, f"{DOMAIN}_{entry.entry_id}")
    saved = await store.async_load() or {}
    data = {"store": store, "jobs": saved.get("jobs", []),
            "settings": {**DEFAULT_SETTINGS, **entry.options, **saved.get("settings", {})}}
    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = data

    async def persist():
        await store.async_save({"jobs": data["jobs"], "settings": data["settings"]})
        async_dispatcher_send(hass, f"{SIGNAL_UPDATE}_{entry.entry_id}")

    async def add_job(call: ServiceCall):
        job = dict(call.data)
        job["id"] = str(uuid.uuid4())
        job["name"] = str(job["name"]).strip()[:100] or "Untitled print"
        job["filament_grams"] = _number(job.get("filament_grams"))
        job["print_hours"] = _number(job.get("print_hours"))
        job["costs"] = calculate_job(job, data["settings"])
        data["jobs"].insert(0, job)
        data["jobs"] = data["jobs"][:500]
        await persist()

    async def delete_job(call: ServiceCall):
        data["jobs"] = [j for j in data["jobs"] if j.get("id") != call.data["job_id"]]
        await persist()

    async def update_settings(call: ServiceCall):
        updated = dict(call.data)
        if "target_margin_percent" in updated and float(updated["target_margin_percent"]) >= 100:
            return
        if "printer_model" in updated:
            data["settings"]["printer_model"] = str(updated.pop("printer_model"))[:80]
        if "filament_type" in updated:
            data["settings"]["filament_type"] = str(updated.pop("filament_type"))[:80]
        data["settings"].update({k: _number(v) for k, v in updated.items()})
        data["settings"]["failure_rate_percent"] = min(100, data["settings"]["failure_rate_percent"])
        data["settings"]["target_margin_percent"] = min(99.9, data["settings"]["target_margin_percent"])
        for job in data["jobs"]:
            job["costs"] = calculate_job(job, data["settings"])
        await persist()

    hass.services.async_register(DOMAIN, "add_job", add_job, schema=vol.Schema({
        vol.Required("name"): cv.string,
        vol.Required("filament_grams"): vol.Coerce(float),
        vol.Required("print_hours"): vol.Coerce(float),
        vol.Optional("filament_type"): cv.string,
        vol.Optional("filament_price_per_kg"): vol.Coerce(float),
        vol.Optional("printer_model"): cv.string,
        vol.Optional("printer_power_w"): vol.Coerce(float),
        vol.Optional("electricity_price_per_kwh"): vol.Coerce(float),
        vol.Optional("depreciation_per_hour"): vol.Coerce(float),
        vol.Optional("labour_per_hour"): vol.Coerce(float),
    }))
    hass.services.async_register(DOMAIN, "delete_job", delete_job, schema=vol.Schema({vol.Required("job_id"): cv.string}))
    hass.services.async_register(DOMAIN, "update_settings", update_settings, schema=vol.Schema({
        vol.Optional("printer_model"): cv.string,
        vol.Optional("filament_type"): cv.string,
        **{vol.Optional(k): vol.Coerce(float) for k in DEFAULT_SETTINGS if k not in ("printer_model","filament_type")}
    }))
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    await persist()
    return True

async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    unload_ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unload_ok:
        hass.data[DOMAIN].pop(entry.entry_id, None)
        if not hass.data[DOMAIN]:
            for service in ("add_job", "delete_job", "update_settings"):
                hass.services.async_remove(DOMAIN, service)
    return unload_ok
