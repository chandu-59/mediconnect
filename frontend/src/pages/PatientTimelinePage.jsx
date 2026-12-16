import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Layout from "../components/Layout";
import Timeline from "../components/Timeline";
import { Api } from "../api/api";
import { createLogger } from "../utils/logger";

const log = createLogger("PatientTimelinePage");

export default function PatientTimelinePage() {
  const { patientId } = useParams();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
     Api.getAllPatientsTimeline()
    .then(setPatients)
        .catch((err) => {
          log.error("Failed to load timeline", err);
        })
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout>
      <div className="card">
        <h3>Patient Timeline</h3>

        {loading ? (
          <p>Loading timeline...</p>
        ) : patients.length === 0 ? (
          <p>No case history available.</p>
        ) : (
          <Timeline patients={patients} />
        )}
      </div>
    </Layout>
  );
}
