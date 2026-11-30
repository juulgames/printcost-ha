import voluptuous as vol
from homeassistant import config_entries
from homeassistant.core import callback
from .const import DOMAIN, DEFAULT_SETTINGS

PRINTERS = ["Bambu Lab P1S", "Bambu Lab P1P", "Bambu Lab X1 Carbon", "Bambu Lab A1", "Bambu Lab A1 mini", "Other / custom"]

class PrintCostConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        errors = {}
        if user_input is not None:
            if user_input["target_margin_percent"] >= 100:
                errors["target_margin_percent"] = "margin_must_be_below_100"
            else:
                return self.async_create_entry(title="PrintCost", data={}, options=user_input)

        schema = vol.Schema({
            vol.Required("printer_model", default=DEFAULT_SETTINGS["printer_model"]): vol.In(PRINTERS),
            vol.Required("electricity_price_per_kwh", default=DEFAULT_SETTINGS["electricity_price_per_kwh"]): vol.All(vol.Coerce(float), vol.Range(min=0)),
            vol.Required("printer_power_w", default=DEFAULT_SETTINGS["printer_power_w"]): vol.All(vol.Coerce(float), vol.Range(min=0)),
            vol.Required("filament_price_per_kg", default=DEFAULT_SETTINGS["filament_price_per_kg"]): vol.All(vol.Coerce(float), vol.Range(min=0)),
            vol.Required("depreciation_per_hour", default=DEFAULT_SETTINGS["depreciation_per_hour"]): vol.All(vol.Coerce(float), vol.Range(min=0)),
            vol.Required("labour_per_hour", default=DEFAULT_SETTINGS["labour_per_hour"]): vol.All(vol.Coerce(float), vol.Range(min=0)),
            vol.Required("failure_rate_percent", default=DEFAULT_SETTINGS["failure_rate_percent"]): vol.All(vol.Coerce(float), vol.Range(min=0, max=100)),
            vol.Required("target_margin_percent", default=DEFAULT_SETTINGS["target_margin_percent"]): vol.All(vol.Coerce(float), vol.Range(min=0, max=99.9)),
        })
        return self.async_show_form(step_id="user", data_schema=schema, errors=errors)

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return PrintCostOptionsFlow(config_entry)

class PrintCostOptionsFlow(config_entries.OptionsFlow):
    def __init__(self, config_entry):
        self.config_entry = config_entry

    async def async_step_init(self, user_input=None):
        if user_input is not None:
            return self.async_create_entry(title="", data=user_input)
        current = {**DEFAULT_SETTINGS, **self.config_entry.options}
        schema = vol.Schema({
            vol.Required("printer_model", default=current["printer_model"]): vol.In(PRINTERS),
            **{
                vol.Required(k, default=v): vol.All(vol.Coerce(float), vol.Range(min=0, max=99.9 if k in ("failure_rate_percent","target_margin_percent") else 1000000))
                for k, v in current.items() if k != "printer_model"
            }
        })
        return self.async_show_form(step_id="init", data_schema=schema)
