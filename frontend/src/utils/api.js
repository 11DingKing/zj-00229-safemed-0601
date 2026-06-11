import axios from "axios";

const request = axios.create({
  baseURL: "/api",
  timeout: 10000,
});

request.interceptors.response.use(
  (response) => response.data,
  (error) => {
    console.error("API Error:", error);
    return Promise.reject(error);
  },
);

export default {
  getIncidents(params) {
    return request.get("/incidents", { params });
  },
  getIncident(id) {
    return request.get(`/incidents/${id}`);
  },
  createIncident(data) {
    return request.post("/incidents", data);
  },
  addDisposition(id, data) {
    return request.post(`/incidents/${id}/disposition`, data);
  },
  addOpinion(id, data) {
    return request.post(`/incidents/${id}/opinions`, data);
  },
  getHospitals() {
    return request.get("/hospitals");
  },
  getDepartments() {
    return request.get("/departments");
  },
  getStatsByType() {
    return request.get("/stats/by-type");
  },
  getStatsByHospital() {
    return request.get("/stats/by-hospital");
  },
  getStatsOverview() {
    return request.get("/stats/overview");
  },
  getDict() {
    return request.get("/dict");
  },
};
