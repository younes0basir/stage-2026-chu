import { useState, useEffect, useCallback, useRef } from "react";
import { io } from "socket.io-client";
import getNormalizedRole from "../utils/getNormalizedRole";
import { dashboardApi, queueApi, resourcesApi, visitsApi, staffApi } from "../services/api";

const WS_URL = import.meta.env.VITE_WS_URL || "http://localhost:5000";

export default function useDashboardData(user) {
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const socketRef = useRef(null);
  const role = getNormalizedRole(user);

  const fetchData = useCallback(async () => {
    if (!role) return;
    try {
      let out = {};
      if (role === "Receptionist" || role === "Nurse") {
        const [q, s, r] = await Promise.all([queueApi.list(), dashboardApi.stats(), resourcesApi.list()]);
        out.queue = q.data || [];
        out.stats = s.data || {};
        out.resources = r.data || [];
        try { const rd = await resourcesApi.roomsWithDoctors(); out.roomDoctors = rd.data || []; }
        catch (_) { out.roomDoctors = []; }
      }
      if (role === "Doctor") {
        const [v, s, r] = await Promise.all([visitsApi.active(), dashboardApi.stats(), resourcesApi.list()]);
        out.visits = v.data || [];
        out.stats = s.data || {};
        out.resources = r.data || [];
        try { const [rd, docs] = await Promise.all([resourcesApi.roomsWithDoctors(), resourcesApi.doctors()]); out.roomDoctors = rd.data || []; out.doctors = docs.data || []; }
        catch (_) { out.roomDoctors = []; out.doctors = []; }
      }
      if (role === "Chief" || role === "Admin") {
        const [l, st, sat] = await Promise.all([dashboardApi.live(), staffApi.availability(), dashboardApi.saturation()]);
        out.live = l.data || {};
        out.staff = st.data || [];
        out.saturation = sat.data || {};
      }
      setData(out);
      setError(null);
    } catch (e) {
      setError(e.message || "Erreur de chargement");
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    fetchData();
    const iv = setInterval(fetchData, 30_000);
    return () => clearInterval(iv);
  }, [fetchData]);

  useEffect(() => {
    if (!user) return;
    const token = localStorage.getItem("picu_token");
    const socket = io(WS_URL, { auth: { token }, transports: ["websocket", "polling"], reconnectionAttempts: 5, autoConnect: false });
    socketRef.current = socket;
    socket.on("queue:updated", () => { if (role === "Receptionist" || role === "Nurse") fetchData(); });
    socket.on("visit:status_changed", () => { if (role === "Doctor" || role === "Nurse" || role === "Receptionist") fetchData(); });
    socket.on("dashboard:snapshot", () => { fetchData(); });
    socket.on("patient:updated", () => { fetchData(); });
    socket.on("patient:archived", () => { fetchData(); });
    socket.on("patient:restored", () => { fetchData(); });
    socket.on("visit:timeline_updated", () => { if (role === "Doctor") fetchData(); });
    socket.on("connect_error", (e) => console.warn("[WS]", e.message));
    const connectTimer = setTimeout(() => { socket.connect(); }, 0);
    return () => { clearTimeout(connectTimer); socket.off(); socket.disconnect(); };
  }, [user, role, fetchData]);

  return { data, loading, error, refetch: fetchData };
}
