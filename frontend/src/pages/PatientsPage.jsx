import React, { useEffect, useState } from "react";
import { Api } from "../api/api";
import Layout from "../components/layout";

export default function PatientsPage() {
  const [patients, setPatients] = useState([]);

  const refresh = () => Api.listPatients().then(setPatients);
  useEffect(() => {
    refresh();
  }, []);

  return (
    <Layout>
      <div className="grid">
        <div className="card" style={{ gridColumn: "1/-1" }}>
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
                {patients.map((p) => (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>
                      {p.name}
                    </td>
                    <td>{p.date_of_birth || ""}</td>
                    <td>{p.phone}</td>
                    <td>{p.email}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Layout>
  );
}
