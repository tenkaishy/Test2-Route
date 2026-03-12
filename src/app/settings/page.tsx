"use client";

import { useState, useEffect } from "react";

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    averageSpeedKmh: "30",
    stopTimeMinutes: "15",
    oelPickupTimeMinutes: "30",
    reloadTimeMinutes: "20",
    palletCapacity: "10",
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      const res = await fetch("/api/settings");
      const data = await res.json();
      setSettings((s) => ({ ...s, ...data }));
    };
    fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const fields = [
    { key: "averageSpeedKmh", label: "Average Speed (km/h)", desc: "Fallback speed when Google API is unavailable" },
    { key: "stopTimeMinutes", label: "Stop Time per Delivery (min)", desc: "Time spent at each customer stop" },
    { key: "oelPickupTimeMinutes", label: "OEL Pickup Time (min)", desc: "Time to load pallets at OEL warehouse" },
    { key: "reloadTimeMinutes", label: "Reload Time at Dura-Pak (min)", desc: "Time to reload the truck between trips" },
    { key: "palletCapacity", label: "Pallet Capacity per Trip", desc: "Maximum pallets per truck per trip" },
  ];

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Settings</h1>

      <form onSubmit={handleSave} className="bg-white rounded-lg shadow p-6">
        <div className="space-y-4">
          {fields.map((f) => (
            <div key={f.key}>
              <label className="block text-sm font-medium text-gray-700 mb-1">{f.label}</label>
              <input
                type="number"
                value={settings[f.key as keyof typeof settings]}
                onChange={(e) => setSettings({ ...settings, [f.key]: e.target.value })}
                className="w-full border rounded-md px-3 py-2 text-sm"
                min="1"
              />
              <p className="text-xs text-gray-500 mt-1">{f.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex items-center space-x-3">
          <button
            type="submit"
            disabled={saving}
            className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 disabled:bg-gray-300 text-sm font-medium"
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
          {saved && <span className="text-green-600 text-sm">Settings saved!</span>}
        </div>
      </form>

      <div className="mt-6 bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-2">Google Maps API Key</h2>
        <p className="text-sm text-gray-600 mb-2">
          The Google Maps API key is configured in the <code className="bg-gray-100 px-1 rounded">.env.local</code> file
          for security. Set the <code className="bg-gray-100 px-1 rounded">GOOGLE_MAPS_API_KEY</code> variable there.
        </p>
        <p className="text-sm text-gray-500">
          Required APIs: Distance Matrix API, Places API
        </p>
      </div>

      <div className="mt-6 bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-2">Fixed Locations</h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="font-medium">Dura-Pak (Main Depot)</span>
            <span className="text-gray-500">45.5477, -73.6567 — Montreal, QC</span>
          </div>
          <div className="flex justify-between">
            <span className="font-medium">OEL (Secondary Warehouse)</span>
            <span className="text-gray-500">45.4661, -73.7832 — 151 Av. Reverchon, Pointe-Claire</span>
          </div>
        </div>
      </div>
    </div>
  );
}
