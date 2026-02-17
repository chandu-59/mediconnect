const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

async function http(url, options = {}) {
  const token = localStorage.getItem("token");
  const isFormData = options.body instanceof FormData;

  const headers = { ...(options.headers || {}) };

  if (!isFormData && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  if (
    token &&
    !url.includes("/patients/login/") &&
    !url.includes("/patients/register/") &&
    !url.includes("/doctors/login/") &&
    !url.includes("/doctors/register/")
  ) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });

  let data = null;

  try {
    data = await res.json();
  } catch {
    // Non-JSON response (rare but possible)
  }

  if (!res.ok) {
    const error = new Error(
      data?.error ||
      data?.detail ||
      res.statusText ||
      "Request failed"
    );

    // Attach structured data for UI access
    error.data = data;
    error.status = res.status;

    throw error;
  }

  return data;
}

export const Api = {
  // --- Patient Auth ---
  login(data) {
    return http(`${API_BASE}/patients/login/`, {
      method: "POST",
      body: JSON.stringify(data),
    }).then((res) => {
      localStorage.setItem("access", res.access);
      localStorage.setItem("refresh", res.refresh);
      localStorage.setItem("user", JSON.stringify(res.user));
      if (res.user.role !== "patient") {
        throw new Error("Not a patient account");
      }
      return res;
    });
  },

  signup(data) {
    return http(`${API_BASE}/patients/register/`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // --- Doctor Auth ---
  loginDoctor(data) {
    return http(`${API_BASE}/patients/login/`, {
      method: "POST",
      body: JSON.stringify(data),
    }).then((res) => {
      localStorage.setItem("access", res.access);
      localStorage.setItem("refresh", res.refresh);
      localStorage.setItem("user", JSON.stringify(res.user));
      if (res.user.role !== "doctor") {
        throw new Error("Not a doctor account");
      }
      return res;
    });
  },

  signupDoctor(data) {
    //add role to data
    data.role = "doctor";
    return http(`${API_BASE}/patients/register/`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // --- Doctors ---

  
  listDoctors() {
    return http(`${API_BASE}/doctors/`);
  },
  listDoctorbyId(id) {
    return http(`${API_BASE}/doctors/${id}/`);
  },
  createDoctor(data) {
    return http(`${API_BASE}/doctors/`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // --- Patients ---
  listPatients() {
    return http(`${API_BASE}/patients/patients/`);
  },
  createPatient(data) {
    return http(`${API_BASE}/patients/`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // --- Appointments ---
  listAppts() {
    return http(`${API_BASE}/appointments/`);
  },
  createAppt(data) {
    return http(`${API_BASE}/appointments/`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  updateAppt(id, data) {
    return http(`${API_BASE}/appointments/${id}/`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  listApptsByDoctor(doctor_id) {
    return http(`${API_BASE}/appointments/${doctor_id}/`);
  },


// --- Case Sheets ---

createCaseSheet(data, patientId) {
  return http(`${API_BASE}/patients/${patientId}/casesheets/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
},

listCaseSheetsByPatient(patientId) {
  return http(`${API_BASE}/patients/${patientId}/casesheets/`);
},

getCaseSheetById(caseSheetId) {
  return http(`${API_BASE}/casesheets/${caseSheetId}/`);
},

addFollowUp(caseSheetId, data) {
  return http(`${API_BASE}/casesheets/${caseSheetId}/followups/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
},

getPatientTimeline(patientId) {
  return http(`${API_BASE}/patients/${patientId}/timeline/`);
},

getPrescriptionHistory(patientId) {
  return http(`${API_BASE}/patients/${patientId}/prescriptions/`);
},

// --- Patient Timeline (ALL patients) ---

getAllPatientsTimeline() {
  return http(`${API_BASE}/patients-timeline/`);
},

getPatientTimeline(patientId) {
  return http(`${API_BASE}/patients/${patientId}/timeline/`);
},

getPrescriptionHistory(patientId) {
  return http(`${API_BASE}/patients/${patientId}/prescriptions/`);
},


// --- Chief Complaints ---
listChiefComplaints(patientId) {
  return http(`${API_BASE}/patients/${patientId}/chiefcomplaints/`);
},
createChiefComplaint(data, patientId) {
  return http(`${API_BASE}/patients/${patientId}/chiefcomplaints/`, {
    method: "POST",
    body: data instanceof FormData ? data : JSON.stringify(data),
  });
},


};


