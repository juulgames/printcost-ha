from homeassistant.components.sensor import SensorEntity
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity import DeviceInfo
from .const import DOMAIN
from . import SIGNAL_UPDATE

async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities([
        PrintCostSensor(hass, entry, "jobs", "PrintCost jobs", "jobs"),
        PrintCostSensor(hass, entry, "total_cost", "PrintCost total cost", "total_cost"),
        PrintCostSensor(hass, entry, "total_profit", "PrintCost estimated profit", "total_profit"),
    ])

class PrintCostSensor(SensorEntity):
    _attr_has_entity_name = True
    _attr_should_poll = False
    _attr_icon = "mdi:printer-3d"

    def __init__(self, hass, entry, key, name, kind):
        self.hass = hass
        self.entry = entry
        self.key = key
        self.kind = kind
        self._attr_name = name
        self._attr_unique_id = f"{entry.entry_id}_{key}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)},
            name="PrintCost",
            manufacturer="PrintCost",
            model="3D print cost tracker",
        )

    @property
    def _data(self):
        return self.hass.data[DOMAIN][self.entry.entry_id]

    @property
    def native_value(self):
        jobs = self._data["jobs"]
        if self.kind == "jobs":
            return len(jobs)
        if self.kind == "total_cost":
            return round(sum(j.get("costs", {}).get("production_cost", 0) for j in jobs), 2)
        return round(sum(j.get("costs", {}).get("estimated_profit", 0) for j in jobs), 2)

    @property
    def native_unit_of_measurement(self):
        return None if self.kind == "jobs" else "EUR"

    @property
    def extra_state_attributes(self):
        if self.kind == "jobs":
            return {"jobs": self._data["jobs"], "settings": self._data["settings"]}
        return {"job_count": len(self._data["jobs"])}

    async def async_added_to_hass(self):
        self.async_on_remove(
            async_dispatcher_connect(
                self.hass, f"{SIGNAL_UPDATE}_{self.entry.entry_id}", self.async_write_ha_state
            )
        )
