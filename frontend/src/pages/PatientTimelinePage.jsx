import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Layout from "../components/Layout";
import Timeline from "../components/Timeline";
import { Api } from "../api/api";

export default function PatientTimelinePage() {
  const { patientId } = useParams();
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Api.getPatientTimeline(patientId)
      .then(setTimeline)
      .finally(() => setLoading(false));
  }, [patientId]);

  return (
    <Layout>
      <div className="card">
        <h3>Patient Timeline</h3>

        {loading ? (
          <p>Loading timeline...</p>
        ) : timeline.length === 0 ? (
          <p>No case history available.</p>
        ) : (
          <Timeline items={timeline} />
        )}
      </div>
    </Layout>
  );
}
