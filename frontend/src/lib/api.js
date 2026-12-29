import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.PROD ? "" : import.meta.env.VITE_API_URL || "",
  withCredentials: true,
});

export function getApiError(error) {
  return (
    error.response?.data?.error ||
    "Could not reach Planora. Check that the backend is running and try again."
  );
}
