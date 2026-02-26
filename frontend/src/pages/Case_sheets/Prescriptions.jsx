import React, { useEffect, useMemo, useRef, useState } from "react";
import Layout from "../../components/Layout";
import { Api } from "../../api/api";
import "../../styles/PrescriptionsPage.css";

export default function Prescriptions() {
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedPatientName, setSelectedPatientName] = useState("");
  const [prescriptions, setPrescriptions] = useState([]);

  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingPrescriptions, setLoadingPrescriptions] = useState(false);
  const [error, setError] = useState(null);

  const [openDropdown, setOpenDropdown] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);

  useEffect(() => {
    async function loadPatients() {
      try {
        const data = await Api.listPatients();
        setPatients(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Failed to load patients", err);
        setError("Unable to load patients. Please refresh the page.");
      } finally {
        setLoadingPatients(false);
      }
    }

    loadPatients();
  }, []);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpenDropdown(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setOpenDropdown(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  async function handlePatientSelect(patient) {
    const patientId = String(patient.id);
    setSelectedPatientId(patientId);
    setSelectedPatientName(patient.name || `Patient #${patient.id}`);
    setOpenDropdown(false);
    setError(null);
    setLoadingPrescriptions(true);

    try {
      const data = await Api.getPrescriptionHistory(patientId);
      setPrescriptions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load prescriptions", err);
      setPrescriptions([]);
      setError(
        err?.data?.error ||
          err?.data?.detail ||
          err?.message ||
          "Unable to load prescription history for this patient."
      );
    } finally {
      setLoadingPrescriptions(false);
    }
  }

  const filteredPrescriptions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    if (!q) return prescriptions;

    return prescriptions.filter((item) => {
      const haystack = [
        item.remedy,
        item.potency,
        item.dosage,
        item.frequency,
        item.duration,
        item.instructions,
        item.notes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [prescriptions, searchTerm]);

  const totalCount = prescriptions.length;
  const uniqueRemedies = new Set(
    prescriptions.map((p) => (p.remedy || "").trim().toLowerCase()).filter(Boolean)
  ).size;

  return (
    <Layout>
      <div className="prescription-page-container">
        <div className="prescription-page-header">
          <h2>Prescription History</h2>
          <p className="prescription-subtitle">
            Select a patient to view previous remedies, dosage, and instructions.
          </p>
        </div>

        <div className="prescription-card">
          {error && (
            <div className="alert alert-error">
              <svg className="alert-icon" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293z"
                  clipRule="evenodd"
                />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <div className="prescription-controls">
            <div className="form-group">
              <label className="form-label">
                Patient
                <span className="required">*</span>
              </label>

              {loadingPatients ? (
                <div className="loading-state">
                  <div className="spinner"></div>
                  <span>Loading patients...</span>
                </div>
              ) : patients.length === 0 ? (
                <div className="empty-state compact">
                  <p>No patients available.</p>
                </div>
              ) : (
                <div className="dropdown" ref={dropdownRef}>
                  <button
                    type="button"
                    className={`dropdown-trigger ${selectedPatientId ? "has-value" : ""}`}
                    onClick={() => setOpenDropdown((v) => !v)}
                  >
                    <span className="dropdown-trigger-text">
                      {selectedPatientName || "Select a patient"}
                    </span>
                    <svg className={`dropdown-arrow ${openDropdown ? "open" : ""}`} viewBox="0 0 20 20" fill="currentColor">
                      <path
                        fillRule="evenodd"
                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>

                  {openDropdown && (
                    <div className="prescription-dropdown-menu">
                      {patients.map((patient) => (
                        <div
                          key={patient.id}
                          className={`dropdown-item ${selectedPatientId === String(patient.id) ? "selected" : ""}`}
                          onClick={() => handlePatientSelect(patient)}
                        >
                          <div className="dropdown-item-primary">{patient.name || "Unnamed patient"}</div>
                          <div className="dropdown-item-secondary">ID: {patient.id}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Search</label>
              <input
                type="text"
                className="form-input"
                placeholder="Search remedy, dosage, frequency, notes..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                disabled={!selectedPatientId || loadingPrescriptions}
              />
            </div>
          </div>

          {selectedPatientId && (
            <div className="stats-row">
              <div className="stat-card">
                <span className="stat-value">{totalCount}</span>
                <span className="stat-label">Total Prescriptions</span>
              </div>
              <div className="stat-card">
                <span className="stat-value">{uniqueRemedies}</span>
                <span className="stat-label">Unique Remedies</span>
              </div>
              <div className="stat-card">
                <span className="stat-value">{filteredPrescriptions.length}</span>
                <span className="stat-label">Matching Results</span>
              </div>
            </div>
          )}

          {!selectedPatientId ? (
            <div className="empty-state">
              <p>Select a patient to view prescription history.</p>
            </div>
          ) : loadingPrescriptions ? (
            <div className="loading-state history-loading">
              <div className="spinner"></div>
              <span>Loading prescription history...</span>
            </div>
          ) : filteredPrescriptions.length === 0 ? (
            <div className="empty-state">
              <p>
                {searchTerm.trim()
                  ? "No prescriptions match your search."
                  : "No prescription records available for this patient."}
              </p>
            </div>
          ) : (
            <div className="prescription-list">
              {filteredPrescriptions.map((item) => (
                <article key={item.id} className="prescription-item">
                  <div className="prescription-item-header">
                    <h3>{item.remedy || "Unnamed Remedy"}</h3>
                    <span className="prescription-id">Rx #{item.id}</span>
                  </div>

                  <div className="meta-grid">
                    <MetaChip label="Potency" value={item.potency} />
                    <MetaChip label="Dosage" value={item.dosage} />
                    <MetaChip label="Frequency" value={item.frequency} />
                    <MetaChip label="Duration" value={item.duration} />
                  </div>

                  {item.instructions && (
                    <div className="detail-block">
                      <h4>Instructions</h4>
                      <p>{item.instructions}</p>
                    </div>
                  )}

                  {item.notes && (
                    <div className="detail-block">
                      <h4>Clinical Notes</h4>
                      <p>{item.notes}</p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

function MetaChip({ label, value }) {
  return (
    <div className="meta-chip">
      <span className="meta-chip-label">{label}</span>
      <span className="meta-chip-value">{value || "-"}</span>
    </div>
  );
}
