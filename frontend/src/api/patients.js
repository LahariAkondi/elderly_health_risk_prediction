/**
 * Patients API. Every page imports from here, never from the mock directly.
 * Function names map 1:1 to the planned FastAPI routes.
 */
import { USE_MOCK_API } from "./config.js";
import { request } from "./http.js";
import { mockServer } from "../mocks/mockServer.js";

const http = {
  list: () => request("/patients"), //                       GET    /patients
  get: (id) => request(`/patients/${id}`), //                 GET    /patients/{id}
  create: (payload) => request("/patients", { method: "POST", body: payload }), // POST /patients
  update: (id, payload) => request(`/patients/${id}`, { method: "PUT", body: payload }), // PUT /patients/{id}
  remove: (id) => request(`/patients/${id}`, { method: "DELETE" }), // DELETE /patients/{id}
  nextCode: () => request("/patients/next-code"), //          GET    /patients/next-code
};

const mock = {
  list: mockServer.listPatients,
  get: mockServer.getPatient,
  create: mockServer.createPatient,
  update: mockServer.updatePatient,
  remove: mockServer.deletePatient,
  nextCode: mockServer.nextPatientCode,
};

export const patientsApi = USE_MOCK_API ? mock : http;
