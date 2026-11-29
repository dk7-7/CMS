import axios from "axios";
import { supabase } from "./supabase";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";

export const api = axios.create({
  baseURL: API_BASE_URL,
});

// Request Interceptor: attach Supabase JWT
api.interceptors.request.use(async (config) => {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
      config.headers.Authorization = `Bearer ${session.access_token}`;
    }
  } catch {
    // Supabase not configured — request goes unauthenticated
  }
  return config;
});

// Response Interceptor: handle 401s by cleaning local session
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      console.warn("API request unauthorized — clearing expired session");
      try {
        await supabase.auth.signOut({ scope: 'local' });
      } catch {
        // Safe fallback
      }
    }
    return Promise.reject(error);
  }
);
