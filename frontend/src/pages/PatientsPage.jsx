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

          <div style={{ overflowX: "auto" }}>
            <table>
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
                      <td>
                        <Link to={`/patients/${p.id}/complaint`}>
                          {p.id}
                        </Link>
                      </td>
                      <td>{p.name}</td>
                      <td>{p.date_of_birth || "-"}</td>
                      <td>{p.phone || "-"}</td>
                      <td>{p.email || "-"}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" style={{ textAlign: "center" }}>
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
