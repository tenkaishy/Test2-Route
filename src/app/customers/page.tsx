"use client";

import { useState, useEffect, useCallback } from "react";
import type { Customer } from "@/lib/types";

interface PlacePrediction {
  placeId: string;
  description: string;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    name: "",
    address: "",
    lat: "",
    lng: "",
    recvOpen: "08:00",
    recvClose: "17:00",
  });
  const [addressSearch, setAddressSearch] = useState("");
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);

  const fetchCustomers = useCallback(async () => {
    const res = await fetch("/api/customers");
    setCustomers(await res.json());
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const searchPlaces = async (input: string) => {
    if (input.length < 3) {
      setPredictions([]);
      return;
    }
    try {
      const res = await fetch(`/api/places?input=${encodeURIComponent(input)}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setPredictions(data);
      }
    } catch {
      // ignore
    }
  };

  const handleAddressInput = (value: string) => {
    setAddressSearch(value);
    setForm({ ...form, address: value });
    if (searchTimeout) clearTimeout(searchTimeout);
    setSearchTimeout(setTimeout(() => searchPlaces(value), 300));
  };

  const selectPlace = async (prediction: PlacePrediction) => {
    setPredictions([]);
    setAddressSearch(prediction.description);
    setForm({ ...form, address: prediction.description });

    try {
      const res = await fetch("/api/places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ placeId: prediction.placeId }),
      });
      const data = await res.json();
      if (data.lat && data.lng) {
        setForm((f) => ({
          ...f,
          address: data.address || prediction.description,
          lat: String(data.lat),
          lng: String(data.lng),
        }));
      }
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      address: form.address,
      lat: parseFloat(form.lat),
      lng: parseFloat(form.lng),
      recvOpen: form.recvOpen,
      recvClose: form.recvClose,
    };

    if (editingId) {
      await fetch(`/api/customers/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } else {
      await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    }

    resetForm();
    fetchCustomers();
  };

  const handleEdit = (c: Customer) => {
    setEditingId(c.id);
    setForm({
      name: c.name,
      address: c.address,
      lat: String(c.lat),
      lng: String(c.lng),
      recvOpen: c.recvOpen,
      recvClose: c.recvClose,
    });
    setAddressSearch(c.address);
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this customer?")) return;
    await fetch(`/api/customers/${id}`, { method: "DELETE" });
    fetchCustomers();
  };

  const resetForm = () => {
    setForm({ name: "", address: "", lat: "", lng: "", recvOpen: "08:00", recvClose: "17:00" });
    setAddressSearch("");
    setEditingId(null);
    setShowForm(false);
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
        <button
          onClick={() => { resetForm(); setShowForm(!showForm); }}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 text-sm font-medium"
        >
          {showForm ? "Cancel" : "+ Add Customer"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">
            {editingId ? "Edit Customer" : "Add Customer"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full border rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div className="relative">
              <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
              <input
                type="text"
                required
                value={addressSearch}
                onChange={(e) => handleAddressInput(e.target.value)}
                className="w-full border rounded-md px-3 py-2 text-sm"
                placeholder="Start typing to search..."
              />
              {predictions.length > 0 && (
                <div className="absolute z-10 w-full bg-white border rounded-md shadow-lg mt-1 max-h-48 overflow-y-auto">
                  {predictions.map((p) => (
                    <button
                      key={p.placeId}
                      type="button"
                      onClick={() => selectPlace(p)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 border-b last:border-b-0"
                    >
                      {p.description}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                required
                value={form.lat}
                onChange={(e) => setForm({ ...form, lat: e.target.value })}
                className="w-full border rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                required
                value={form.lng}
                onChange={(e) => setForm({ ...form, lng: e.target.value })}
                className="w-full border rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Receiving Open</label>
              <input
                type="time"
                value={form.recvOpen}
                onChange={(e) => setForm({ ...form, recvOpen: e.target.value })}
                className="w-full border rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Receiving Close</label>
              <input
                type="time"
                value={form.recvClose}
                onChange={(e) => setForm({ ...form, recvClose: e.target.value })}
                className="w-full border rounded-md px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="mt-4 flex space-x-2">
            <button
              type="submit"
              className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 text-sm font-medium"
            >
              {editingId ? "Update" : "Add Customer"}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="bg-gray-200 text-gray-700 px-6 py-2 rounded-md hover:bg-gray-300 text-sm font-medium"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Address</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Receiving Hours</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Lat/Lng</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {customers.map((c) => (
              <tr key={c.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm font-medium text-gray-900">{c.name}</td>
                <td className="px-6 py-4 text-sm text-gray-500">{c.address}</td>
                <td className="px-6 py-4 text-sm text-gray-500">
                  {c.recvOpen} - {c.recvClose}
                </td>
                <td className="px-6 py-4 text-sm text-gray-500">
                  {c.lat.toFixed(4)}, {c.lng.toFixed(4)}
                </td>
                <td className="px-6 py-4 text-right text-sm space-x-2">
                  <button
                    onClick={() => handleEdit(c)}
                    className="text-blue-600 hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(c.id)}
                    className="text-red-600 hover:underline"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {customers.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-gray-400">
                  No customers yet. Click &ldquo;Add Customer&rdquo; to get started.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
