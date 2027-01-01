// src/api.js
// Single simple Axios setup to connect React frontend to Express backend.

import axios from "axios";

const API_URL = "http://localhost:4444";

const api = axios.create({
  baseURL: API_URL,
});

// Automatically attach the JWT token to every request if the user is logged in
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = "Bearer " + token;
  }
  return config;
});

export default api;
