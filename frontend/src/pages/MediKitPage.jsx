import React, { useEffect, useState } from "react";
import { Api } from "../api/api";
import Layout from "../components/Layout";
import { useAuth } from "../contexts/AuthContext";
import { createLogger } from "../utils/logger";
import "../styles/MediKitPage.css";

const log = createLogger("MediKitPage");
const formatDate = (value) => new Date(value).toLocaleString();

export default function MediKitPage() {
  const { user } = useAuth();
  const isDoctor = user?.role === "doctor";
  const [kit, setKit] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [kits, setKits] = useState([]);
  const [doctorId, setDoctorId] = useState("");
  const [medications, setMedications] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = isDoctor ? await Api.listMediKits() : await Api.getMediKit();
        if (!active) return;
        if (isDoctor) setKits(data);
        else {
          setKit(data.kit);
          setDoctors(data.doctors);
        }
      } catch (err) {
        log.error("Failed to load Medi-Kit", err);
        if (active) setError(err.message || "Unable to load Medi-Kit.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [isDoctor]);

  async function requestKit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const updated = await Api.requestMediKit(kit ? {} : { doctor_id: Number(doctorId) });
      setKit(updated);
      setSuccess("Your request has been sent to your doctor.");
    } catch (err) {
      log.error("Failed to request Medi-Kit", err);
      setError(err?.data?.detail || err.message || "Unable to request Medi-Kit.");
    } finally {
      setSaving(false);
    }
  }

  async function fulfillKit(event, id) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const updated = await Api.fulfillMediKit(id, medications[id]);
      setKits((previous) => previous.map((item) => item.id === id ? updated : item));
      setMedications((previous) => ({ ...previous, [id]: "" }));
      setSuccess("Medi-Kit marked as provided.");
    } catch (err) {
      log.error("Failed to fulfill Medi-Kit", err);
      setError(err?.data?.medication_details?.[0] || err?.data?.detail || err.message || "Unable to fulfill request.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Layout>
      <div className="medi-kit-page">
        <h2>{isDoctor ? "Medi-Kit Tracker" : "My Medi-Kit"}</h2>
        {error && <p className="medi-kit-error" role="alert">{error}</p>}
        {success && <p className="medi-kit-success" role="status">{success}</p>}
        {loading ? <p>Loading Medi-Kit...</p> : isDoctor ? (
          kits.length === 0 ? <p>No Medi-Kit requests yet.</p> : kits.map((item) => (
            <section className="medi-kit-card" key={item.id}>
              <h3>{item.patient_name || `Patient #${item.patient}`}</h3>
              <p>Phone: {item.patient_phone}</p>
              <p>Status: <strong>{item.pending ? (item.fulfilled_at ? "Renewal requested" : "Kit requested") : "Provided"}</strong></p>
              <p>Last requested: {formatDate(item.requested_at)}</p>
              {item.fulfilled_at && <p>Last provided: {formatDate(item.fulfilled_at)}</p>}
              {item.medication_details && <p className="medi-kit-details">Medication details: {item.medication_details}</p>}
              {item.pending && (
                <form onSubmit={(event) => fulfillKit(event, item.id)}>
                  <label htmlFor={`medications-${item.id}`}>Medication details for this kit</label>
                  <textarea id={`medications-${item.id}`} required maxLength={10000} value={medications[item.id] || ""} onChange={(event) => setMedications((previous) => ({ ...previous, [item.id]: event.target.value }))} />
                  <button type="submit" disabled={saving}>Mark as provided</button>
                </form>
              )}
            </section>
          ))
        ) : (
          <section className="medi-kit-card">
            {kit ? (
              <>
                <p>Doctor: {kit.doctor_name}</p>
                <p>Status: <strong>{kit.pending ? (kit.fulfilled_at ? "Renewal requested" : "Kit requested") : "Provided"}</strong></p>
                <p>Last requested: {formatDate(kit.requested_at)}</p>
                {kit.fulfilled_at && <p>Last provided: {formatDate(kit.fulfilled_at)}</p>}
                {kit.medication_details && <p className="medi-kit-details">Medication details: {kit.medication_details}</p>}
                {!kit.pending && <form onSubmit={requestKit}><button disabled={saving} type="submit">Request renewal</button></form>}
              </>
            ) : doctors.length ? (
              <form onSubmit={requestKit}>
                <label htmlFor="kit-doctor">Choose a doctor from your appointments</label>
                <select id="kit-doctor" required value={doctorId} onChange={(event) => setDoctorId(event.target.value)}>
                  <option value="">Select doctor</option>
                  {doctors.map((doctor) => <option value={doctor.id} key={doctor.id}>Dr. {doctor.first_name} {doctor.last_name}</option>)}
                </select>
                <button disabled={saving} type="submit">Request Medi-Kit</button>
              </form>
            ) : <p>You need a non-cancelled appointment with a doctor before requesting a Medi-Kit.</p>}
          </section>
        )}
      </div>
    </Layout>
  );
}
