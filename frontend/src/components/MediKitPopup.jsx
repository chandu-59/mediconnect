import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Api } from "../api/api";
import { createLogger } from "../utils/logger";
import ModalCard from "./ModalCard";
import "../styles/MediKitPage.css";

const log = createLogger("MediKitPopup");
const formatDate = (value) => new Date(value).toLocaleString();

function statusOf(kit) {
  if (!kit.pending) return { label: "Provided", tone: "provided" };
  return kit.fulfilled_at
    ? { label: "Renewal requested", tone: "pending" }
    : { label: "Kit requested", tone: "pending" };
}

export default function MediKitPopup({ onClose }) {
  const [kits, setKits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Api.getMediKit()
      .then((data) => {
        if (active) setKits(data.kits);
      })
      .catch((err) => {
        log.error("Failed to load Medi-Kit", err);
        if (active) setError(err.message || "Unable to load your Medi-Kit.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <ModalCard title="My Medi-Kit" onClose={onClose}>
      <div className="medi-kit-popup">
        <div className="medi-kit-popup-hero">
          <span className="medi-kit-popup-icon" aria-hidden="true">💊</span>
          <div>
            <h4>Your Medi-Kits</h4>
            <p>Track the kits your doctors have requested or provided for you.</p>
          </div>
        </div>

        {loading && <p className="medi-kit-popup-muted">Loading your Medi-Kit...</p>}
        {error && <p className="medi-kit-error" role="alert">{error}</p>}

        {!loading && !error && kits.length === 0 && (
          <p className="medi-kit-popup-empty">
            No Medi-Kits yet. Request one from your doctor to get started.
          </p>
        )}

        {!loading && !error && kits.map((kit) => {
          const status = statusOf(kit);
          return (
            <article className="medi-kit-tile" key={kit.id}>
              <div className="medi-kit-tile-header">
                <strong>{kit.doctor_name}</strong>
                <span className={`medi-kit-badge medi-kit-badge-${status.tone}`}>{status.label}</span>
              </div>
              {kit.fulfilled_at && <p className="medi-kit-popup-muted">Last provided: {formatDate(kit.fulfilled_at)}</p>}
              {kit.medication_details && <p className="medi-kit-details">{kit.medication_details}</p>}
            </article>
          );
        })}

        <div className="medi-kit-popup-footer">
          <Link className="btn btn-primary" to="/my-medi-kit" onClick={onClose}>
            Open Medi-Kit page
          </Link>
        </div>
      </div>
    </ModalCard>
  );
}
