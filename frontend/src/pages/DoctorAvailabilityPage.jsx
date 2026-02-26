import React, { useEffect, useMemo, useState } from "react";
import Layout from "../components/Layout";
import { Api } from "../api/api";
import "../styles/DoctorAvailabilityPage.css";

const WEEKDAYS = [
  { value: 0, label: "Monday" },
  { value: 1, label: "Tuesday" },
  { value: 2, label: "Wednesday" },
  { value: 3, label: "Thursday" },
  { value: 4, label: "Friday" },
  { value: 5, label: "Saturday" },
  { value: 6, label: "Sunday" },
];

const INITIAL_FORM = {
  weekday: 0,
  start_time: "",
  end_time: "",
  is_active: true,
};

const normalizeTime = (value) => {
  if (!value) return "";
  if (value.length === 5) return `${value}:00`;
  return value;
};

const toInputTime = (value) => (value ? value.slice(0, 5) : "");

export default function DoctorAvailabilityPage() {
  const [rows, setRows] = useState([]);
  const [overrides, setOverrides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(INITIAL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(INITIAL_FORM);
  const [overrideForm, setOverrideForm] = useState({
    date: "",
    start_time: "",
    end_time: "",
    is_active: true,
  });
  const [editingOverrideId, setEditingOverrideId] = useState(null);
  const [editOverrideForm, setEditOverrideForm] = useState({
    date: "",
    start_time: "",
    end_time: "",
    is_active: true,
  });

  const weekdayLabel = useMemo(
    () =>
      WEEKDAYS.reduce((acc, w) => {
        acc[w.value] = w.label;
        return acc;
      }, {}),
    []
  );

  const loadAvailabilities = async () => {
    try {
      setLoading(true);
      setError("");
      const [availabilityData, overrideData] = await Promise.all([
        Api.listAvailabilities(),
        Api.listAvailabilityOverrides(),
      ]);
      setRows(availabilityData);
      setOverrides(overrideData);
    } catch (err) {
      setError(err?.message || "Failed to load availability.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAvailabilities();
  }, []);

  const onCreate = async (e) => {
    e.preventDefault();
    setError("");
    try {
      setSaving(true);
      await Api.createAvailability({
        weekday: Number(form.weekday),
        start_time: normalizeTime(form.start_time),
        end_time: normalizeTime(form.end_time),
        is_active: form.is_active,
      });
      setForm(INITIAL_FORM);
      await loadAvailabilities();
    } catch (err) {
      setError(err?.data?.end_time?.[0] || err?.message || "Failed to create availability.");
    } finally {
      setSaving(false);
    }
  };

  const beginEdit = (row) => {
    setEditingId(row.id);
    setEditForm({
      weekday: row.weekday,
      start_time: toInputTime(row.start_time),
      end_time: toInputTime(row.end_time),
      is_active: row.is_active,
    });
  };

  const onUpdate = async () => {
    if (!editingId) return;
    setError("");
    try {
      setSaving(true);
      await Api.updateAvailability(editingId, {
        weekday: Number(editForm.weekday),
        start_time: normalizeTime(editForm.start_time),
        end_time: normalizeTime(editForm.end_time),
        is_active: editForm.is_active,
      });
      setEditingId(null);
      await loadAvailabilities();
    } catch (err) {
      setError(err?.data?.end_time?.[0] || err?.message || "Failed to update availability.");
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (id) => {
    if (!window.confirm("Delete this availability slot?")) return;
    setError("");
    try {
      setSaving(true);
      await Api.deleteAvailability(id);
      await loadAvailabilities();
    } catch (err) {
      setError(err?.message || "Failed to delete availability.");
    } finally {
      setSaving(false);
    }
  };

  const onCreateOverride = async (e) => {
    e.preventDefault();
    setError("");
    try {
      setSaving(true);
      await Api.createAvailabilityOverride({
        date: overrideForm.date,
        start_time: normalizeTime(overrideForm.start_time),
        end_time: normalizeTime(overrideForm.end_time),
        is_active: overrideForm.is_active,
      });
      setOverrideForm({
        date: "",
        start_time: "",
        end_time: "",
        is_active: true,
      });
      await loadAvailabilities();
    } catch (err) {
      setError(err?.data?.end_time?.[0] || err?.message || "Failed to create one-day override.");
    } finally {
      setSaving(false);
    }
  };

  const beginOverrideEdit = (row) => {
    setEditingOverrideId(row.id);
    setEditOverrideForm({
      date: row.date,
      start_time: toInputTime(row.start_time),
      end_time: toInputTime(row.end_time),
      is_active: row.is_active,
    });
  };

  const onUpdateOverride = async () => {
    if (!editingOverrideId) return;
    setError("");
    try {
      setSaving(true);
      await Api.updateAvailabilityOverride(editingOverrideId, {
        date: editOverrideForm.date,
        start_time: normalizeTime(editOverrideForm.start_time),
        end_time: normalizeTime(editOverrideForm.end_time),
        is_active: editOverrideForm.is_active,
      });
      setEditingOverrideId(null);
      await loadAvailabilities();
    } catch (err) {
      setError(err?.data?.end_time?.[0] || err?.message || "Failed to update one-day override.");
    } finally {
      setSaving(false);
    }
  };

  const onDeleteOverride = async (id) => {
    if (!window.confirm("Delete this one-day override?")) return;
    setError("");
    try {
      setSaving(true);
      await Api.deleteAvailabilityOverride(id);
      await loadAvailabilities();
    } catch (err) {
      setError(err?.message || "Failed to delete one-day override.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout>
      <div className="availability-page">
        <div className="availability-header">
          <h2>Manage Availability</h2>
          <p>Set weekly availability and optional one-day overrides for specific dates.</p>
        </div>

        {error && <div className="availability-alert">{error}</div>}

        <form className="availability-form card" onSubmit={onCreate}>
          <h3>Add New Slot</h3>
          <div className="availability-grid">
            <label>
              Day
              <select
                value={form.weekday}
                onChange={(e) => setForm((prev) => ({ ...prev, weekday: e.target.value }))}
              >
                {WEEKDAYS.map((day) => (
                  <option key={day.value} value={day.value}>
                    {day.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Start
              <input
                type="time"
                value={form.start_time}
                onChange={(e) => setForm((prev) => ({ ...prev, start_time: e.target.value }))}
                required
              />
            </label>
            <label>
              End
              <input
                type="time"
                value={form.end_time}
                onChange={(e) => setForm((prev) => ({ ...prev, end_time: e.target.value }))}
                required
              />
            </label>
            <label className="availability-toggle">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.checked }))}
              />
              Active
            </label>
          </div>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? "Saving..." : "Add Slot"}
          </button>
        </form>

        <div className="availability-list card">
          <h3>Weekly Default Slots</h3>
          {loading ? (
            <p>Loading availability...</p>
          ) : rows.length === 0 ? (
            <p>No slots yet. Add your first availability slot above.</p>
          ) : (
            <div className="availability-table-wrap">
              <table className="availability-table">
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const isEditing = editingId === row.id;
                    return (
                      <tr key={row.id}>
                        <td>
                          {isEditing ? (
                            <select
                              value={editForm.weekday}
                              onChange={(e) =>
                                setEditForm((prev) => ({ ...prev, weekday: e.target.value }))
                              }
                            >
                              {WEEKDAYS.map((day) => (
                                <option key={day.value} value={day.value}>
                                  {day.label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            weekdayLabel[row.weekday]
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <input
                              type="time"
                              value={editForm.start_time}
                              onChange={(e) =>
                                setEditForm((prev) => ({ ...prev, start_time: e.target.value }))
                              }
                            />
                          ) : (
                            toInputTime(row.start_time)
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <input
                              type="time"
                              value={editForm.end_time}
                              onChange={(e) =>
                                setEditForm((prev) => ({ ...prev, end_time: e.target.value }))
                              }
                            />
                          ) : (
                            toInputTime(row.end_time)
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <label className="availability-toggle">
                              <input
                                type="checkbox"
                                checked={editForm.is_active}
                                onChange={(e) =>
                                  setEditForm((prev) => ({ ...prev, is_active: e.target.checked }))
                                }
                              />
                              Active
                            </label>
                          ) : (
                            <span className={`slot-badge ${row.is_active ? "on" : "off"}`}>
                              {row.is_active ? "Active" : "Inactive"}
                            </span>
                          )}
                        </td>
                        <td className="actions">
                          {isEditing ? (
                            <>
                              <button className="btn btn-primary btn-sm" type="button" onClick={onUpdate} disabled={saving}>
                                Save
                              </button>
                              <button
                                className="btn btn-secondary btn-sm"
                                type="button"
                                onClick={() => setEditingId(null)}
                                disabled={saving}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button className="btn btn-secondary btn-sm" type="button" onClick={() => beginEdit(row)} disabled={saving}>
                                Edit
                              </button>
                              <button className="btn btn-danger btn-sm" type="button" onClick={() => onDelete(row.id)} disabled={saving}>
                                Delete
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <form className="availability-form card" onSubmit={onCreateOverride}>
          <h3>One-Day Override</h3>
          <p className="override-note">
            Use this only for a specific date. It affects bookings on that date only, then weekly defaults apply again.
          </p>
          <div className="availability-grid override-grid">
            <label>
              Date
              <input
                type="date"
                value={overrideForm.date}
                onChange={(e) => setOverrideForm((prev) => ({ ...prev, date: e.target.value }))}
                required
              />
            </label>
            <label>
              Start
              <input
                type="time"
                value={overrideForm.start_time}
                onChange={(e) => setOverrideForm((prev) => ({ ...prev, start_time: e.target.value }))}
                required
              />
            </label>
            <label>
              End
              <input
                type="time"
                value={overrideForm.end_time}
                onChange={(e) => setOverrideForm((prev) => ({ ...prev, end_time: e.target.value }))}
                required
              />
            </label>
            <label className="availability-toggle">
              <input
                type="checkbox"
                checked={overrideForm.is_active}
                onChange={(e) => setOverrideForm((prev) => ({ ...prev, is_active: e.target.checked }))}
              />
              Active
            </label>
          </div>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? "Saving..." : "Add One-Day Override"}
          </button>
        </form>

        <div className="availability-list card">
          <h3>One-Day Override Slots</h3>
          {loading ? (
            <p>Loading overrides...</p>
          ) : overrides.length === 0 ? (
            <p>No one-day overrides yet.</p>
          ) : (
            <div className="availability-table-wrap">
              <table className="availability-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {overrides.map((row) => {
                    const isEditing = editingOverrideId === row.id;
                    return (
                      <tr key={row.id}>
                        <td>
                          {isEditing ? (
                            <input
                              type="date"
                              value={editOverrideForm.date}
                              onChange={(e) =>
                                setEditOverrideForm((prev) => ({ ...prev, date: e.target.value }))
                              }
                            />
                          ) : (
                            row.date
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <input
                              type="time"
                              value={editOverrideForm.start_time}
                              onChange={(e) =>
                                setEditOverrideForm((prev) => ({ ...prev, start_time: e.target.value }))
                              }
                            />
                          ) : (
                            toInputTime(row.start_time)
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <input
                              type="time"
                              value={editOverrideForm.end_time}
                              onChange={(e) =>
                                setEditOverrideForm((prev) => ({ ...prev, end_time: e.target.value }))
                              }
                            />
                          ) : (
                            toInputTime(row.end_time)
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <label className="availability-toggle">
                              <input
                                type="checkbox"
                                checked={editOverrideForm.is_active}
                                onChange={(e) =>
                                  setEditOverrideForm((prev) => ({ ...prev, is_active: e.target.checked }))
                                }
                              />
                              Active
                            </label>
                          ) : (
                            <span className={`slot-badge ${row.is_active ? "on" : "off"}`}>
                              {row.is_active ? "Active" : "Inactive"}
                            </span>
                          )}
                        </td>
                        <td className="actions">
                          {isEditing ? (
                            <>
                              <button className="btn btn-primary btn-sm" type="button" onClick={onUpdateOverride} disabled={saving}>
                                Save
                              </button>
                              <button
                                className="btn btn-secondary btn-sm"
                                type="button"
                                onClick={() => setEditingOverrideId(null)}
                                disabled={saving}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button className="btn btn-secondary btn-sm" type="button" onClick={() => beginOverrideEdit(row)} disabled={saving}>
                                Edit
                              </button>
                              <button className="btn btn-danger btn-sm" type="button" onClick={() => onDeleteOverride(row.id)} disabled={saving}>
                                Delete
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
