import React, { useEffect, useState } from "react";
import { Api } from "../api/api";
import Layout from "../components/Layout";
import { useAuth } from "../contexts/AuthContext";
import { Link } from "react-router-dom";
import { createLogger } from "../utils/logger";

const log = createLogger("PatientsPage");

export default function PatientsPage() {
  const { user } = useAuth();
  const [patients, setPatients] = useState([]);

  const refresh = async () => {
    try {
      const data = await Api.listPatients();
      setPatients(data);
    } catch (err) {
      log.error("Failed to load patients", err);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  return (
    <Layout>
      <div className="grid">
        <div className="card" style={{ gridColumn: "1 / -1" }}>
          <h3>Patients</h3>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>DOB</th>
                  <th>Phone</th>
                  <th>Email</th>
                </tr>
              </thead>

              <tbody>
                {patients.length > 0 ? (
                  patients.map((p) => (
                    <tr key={p.id}>
                      <td data-label="ID">
                        <Link to={`/patients/${p.id}/complaint`}>
                          {p.id}
                        </Link>
                      </td>
                      <td data-label="Name">{p.name}</td>
                      <td data-label="DOB">{p.date_of_birth || "-"}</td>
                      <td data-label="Phone">{p.phone || "-"}</td>
                      <td data-label="Email">{p.email || "-"}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="data-table-empty">
                      No patients found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Layout>
  );
}
