import { createLogger } from "../utils/logger";

const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";
const log = createLogger("api");

async function http(url, options = {}) {
  const token = localStorage.getItem("token") || localStorage.getItem("access");
  const isFormData = options.body instanceof FormData;
  const method = options.method || "GET";
  const path = url.replace(API_BASE, "");
  const startedAt = performance.now();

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

  let res;
  try {
    res = await fetch(url, { ...options, headers });
  } catch (networkError) {
    log.error(`${method} ${path} network failure`, networkError);
    throw networkError;
  }

  log.debug(`${method} ${path} -> ${res.status} (${Math.round(performance.now() - startedAt)}ms)`);

  let data = null;

  try {
    data = await res.json();
  } catch {
    // Non-JSON response (rare but possible)
  }

  if (!res.ok) {
    if (res.status === 401 && !url.includes("/patients/login/") && !url.includes("/patients/register/")) {
      const refresh = localStorage.getItem("refresh");
      if (refresh) {
        try {
          const refreshResponse = await fetch(`${API_BASE}/api/token/refresh/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh }),
          });
          if (refreshResponse.ok) {
            const refreshData = await refreshResponse.json();
            localStorage.setItem("token", refreshData.access);
            localStorage.setItem("access", refreshData.access);
            if (refreshData.refresh) localStorage.setItem("refresh", refreshData.refresh);
            headers["Authorization"] = `Bearer ${refreshData.access}`;
            log.info(`Access token refreshed, retrying ${method} ${path}`);
            const retry = await fetch(url, { ...options, headers });
            let retryData = null;
            try {
              retryData = await retry.json();
            } catch {
              retryData = null;
            }
            if (retry.ok) return retryData;
          } else {
            log.warn(`Token refresh rejected status=${refreshResponse.status}`);
          }
        } catch (refreshError) {
          log.warn("Token refresh failed", refreshError);
        }
      }
    }

    log.warn(`${method} ${path} failed status=${res.status}`);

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
      localStorage.setItem("token", res.access);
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
      localStorage.setItem("token", res.access);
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
    return http(`${API_BASE}/patients/patients/`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  getMediKit() {
    return http(`${API_BASE}/medi-kit/`);
  },
  requestMediKit(data) {
    return http(`${API_BASE}/medi-kit/`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  listMediKits() {
    return http(`${API_BASE}/medi-kits/`);
  },
  provideMediKit(data) {
    return http(`${API_BASE}/medi-kits/`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  fulfillMediKit(id, medicationDetails) {
    return http(`${API_BASE}/medi-kits/${id}/fulfill/`, {
      method: "POST",
      body: JSON.stringify({ medication_details: medicationDetails }),
    });
  },

  // --- Notifications ---
  listNotifications() {
    return http(`${API_BASE}/notifications/`);
  },
  markNotificationRead(id) {
    return http(`${API_BASE}/notifications/${id}/read/`, { method: "POST" });
  },
  markAllNotificationsRead() {
    return http(`${API_BASE}/notifications/read-all/`, { method: "POST" });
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
    return http(`${API_BASE}/appointments/?doctor_id=${encodeURIComponent(doctor_id)}`);
  },

  // --- Availabilities ---
  listAvailabilities() {
    return http(`${API_BASE}/availabilities/`);
  },
  createAvailability(data) {
    return http(`${API_BASE}/availabilities/`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  updateAvailability(id, data) {
    return http(`${API_BASE}/availabilities/${id}/`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },
  deleteAvailability(id) {
    return http(`${API_BASE}/availabilities/${id}/`, {
      method: "DELETE",
    });
  },
  listAvailabilityOverrides() {
    return http(`${API_BASE}/availability-overrides/`);
  },
  createAvailabilityOverride(data) {
    return http(`${API_BASE}/availability-overrides/`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  updateAvailabilityOverride(id, data) {
    return http(`${API_BASE}/availability-overrides/${id}/`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },
  deleteAvailabilityOverride(id) {
    return http(`${API_BASE}/availability-overrides/${id}/`, {
      method: "DELETE",
    });
  },


// --- Case Sheets ---

createCaseSheet(data, patientId) {
  return http(`${API_BASE}/patients/${patientId}/casesheets/`, {
    method: "POST",
    body: data instanceof FormData ? data : JSON.stringify(data),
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
listFollowUps(caseSheetId) {
  return http(`${API_BASE}/casesheets/${caseSheetId}/followups/`);
},

getPatientTimeline(patientId) {
  return http(`${API_BASE}/patients/${patientId}/timeline/`);
},

getPrescriptionHistory(patientId) {
  return http(`${API_BASE}/patients/${patientId}/prescriptions/`);
},
listPrescriptionsByComplaint(complaintId) {
  return http(`${API_BASE}/complaints/${complaintId}/prescriptions/`);
},
createPrescription(complaintId, data) {
  return http(`${API_BASE}/complaints/${complaintId}/prescriptions/`, {
    method: "POST",
    body: JSON.stringify(data),
  });
},

// --- Patient Timeline (ALL patients) ---
getAllPatientsTimeline() {
  return http(`${API_BASE}/patients-timeline/`);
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


