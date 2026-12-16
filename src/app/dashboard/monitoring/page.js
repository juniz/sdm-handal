"use client";

import { useState, useEffect, useRef, useCallback, Fragment } from "react";
import { 
  Activity, 
  Clock, 
  AlertTriangle, 
  RefreshCcw, 
  ShieldAlert, 
  Download,
  CalendarDays,
  PieChart,
  Cpu,
  HardDrive,
  Database,
  History,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { getClientToken } from "@/lib/client-auth";
import LogViewer from "@/components/development/LogViewer";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:3001";

// SSE reconnect with exponential backoff
const SSE_BACKOFF = [3000, 6000, 12000, 30000];

const getCronDomainBadge = (jobName) => {
  if (jobName.toLowerCase().includes("approval") || jobName.toLowerCase().includes("penilaian")) {
    return <Badge className="bg-sky-100 text-sky-800 border-sky-200 font-bold text-[10px] mr-1.5">SDM-Penilaian</Badge>;
  }
  if (jobName.toLowerCase().includes("log") || jobName.toLowerCase().includes("rotation")) {
    return <Badge className="bg-slate-100 text-slate-700 border-slate-200 font-bold text-[10px] mr-1.5">System-Log</Badge>;
  }
  return <Badge className="bg-indigo-100 text-indigo-800 border-indigo-200 font-bold text-[10px] mr-1.5">Backend-Task</Badge>;
};

const getEndpointDomainBadge = (path = "") => {
  const p = path.toLowerCase();
  if (p.includes("pegawai") || p.includes("sdm") || p.includes("cuti") || p.includes("presensi")) {
    return <Badge className="bg-sky-50 text-sky-700 border-sky-200 text-[9px] px-1 py-0 font-bold">SDM</Badge>;
  }
  if (p.includes("auth") || p.includes("login") || p.includes("profile")) {
    return <Badge className="bg-amber-50 text-amber-700 border-amber-200 text-[9px] px-1 py-0 font-bold">Keamanan</Badge>;
  }
  if (p.includes("pasien") || p.includes("dokter") || p.includes("rawat") || p.includes("bios")) {
    return <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[9px] px-1 py-0 font-bold">SIMRS</Badge>;
  }
  return null;
};

export default function MonitoringPage() {
  const [summary, setSummary] = useState(null);
  const [traffic, setTraffic] = useState([]);
  const [slowEndpoints, setSlowEndpoints] = useState([]);
  const [errors, setErrors] = useState([]);
  const [authEvents, setAuthEvents] = useState([]);
  const [slowQueries, setSlowQueries] = useState([]);
  const [cronJobs, setCronJobs] = useState([]);
  const [triggeringJob, setTriggeringJob] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedErrorIdx, setExpandedErrorIdx] = useState(null);
  const [expandedSlowIdx, setExpandedSlowIdx] = useState(null);
  const [expandedQueryIdx, setExpandedQueryIdx] = useState(null);
  const [expandedCronIdx, setExpandedCronIdx] = useState(null);

  const [activeTab, setActiveTab] = useState("overview");
  const [cronFilter, setCronFilter] = useState("");
  const [logFilter, setLogFilter] = useState("");
  const [auditFilter, setAuditFilter] = useState("");
  const [selectedCronJob, setSelectedCronJob] = useState(null);
  const [selectedHistoryJob, setSelectedHistoryJob] = useState(null);
  const [historyData, setHistoryData] = useState([]);
  const [historyMeta, setHistoryMeta] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [expandedHistoryIdx, setExpandedHistoryIdx] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const humanizeCron = (expression) => {
    if (!expression) return "Jadwal kustom";
    if (expression === "0 0 * * *") return "Setiap hari pukul 00:00 WIB";
    if (expression === "0 5 0 * * *") return "Setiap hari pukul 00:05 WIB";
    if (expression.startsWith("*/")) {
      const mins = expression.split(" ")[0].replace("*/", "");
      return `Setiap ${mins} menit`;
    }
    return `Jadwal: ${expression}`;
  };

  const showToast = (message, type = "info") => {
    setToastMessage({ message, type, id: Date.now() });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Helper to format local Date object to YYYY-MM-DD
  const formatDateLocal = (date) => {
    if (!date) return "";
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  // Date range filter
  const today = new Date().toISOString().split("T")[0];
  const [dateRange, setDateRange] = useState({
    from: new Date(),
    to: new Date(),
  });

  // SSE and controlled LogViewer states
  const [logs, setLogs] = useState([]);
  const [isPaused, setIsPaused] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const logQueueRef = useRef([]);
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef(null);

  const buildDateParams = () => {
    const params = new URLSearchParams();
    if (dateRange?.from) params.set("from", formatDateLocal(dateRange.from));
    if (dateRange?.to) params.set("to", formatDateLocal(dateRange.to));
    return params.toString() ? `?${params.toString()}` : "";
  };

  const fetchCronJobs = useCallback(async () => {
    const token = getClientToken();
    const headers = {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/monitor/cron-jobs`, { headers });
      if (res.ok) {
        const json = await res.json();
        const rawData = json.data;
        const jobList = Array.isArray(rawData)
          ? rawData
          : Array.isArray(rawData?.data)
          ? rawData.data
          : Array.isArray(json)
          ? json
          : [];
        setCronJobs(jobList);
      }
    } catch (err) {
      console.error("Failed to fetch cron jobs status:", err);
    }
  }, []);

  const handleTriggerCron = (jobName) => {
    if (triggeringJob) return;
    setSelectedCronJob(jobName);
  };

  const executeTriggerCron = async () => {
    if (!selectedCronJob || triggeringJob) return;
    const jobName = selectedCronJob;
    setSelectedCronJob(null);
    setTriggeringJob(jobName);
    const token = getClientToken();
    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/monitor/cron-jobs/${encodeURIComponent(jobName)}/trigger`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (res.ok) {
        showToast(json.message || `Cron job ${jobName} berhasil dipicu.`, "success");
        await fetchCronJobs();
      } else {
        showToast(`Gagal memicu cron job: ${json.message || "Unknown error"}`, "error");
      }
    } catch (err) {
      console.error("Error triggering cron job:", err);
      showToast("Gagal memicu cron job: Terjadi kesalahan jaringan", "error");
    } finally {
      setTriggeringJob(null);
    }
  };

  const fetchCronHistory = useCallback(async (jobName, page = 1) => {
    if (!jobName) return;
    setIsHistoryLoading(true);
    setExpandedHistoryIdx(null);
    const token = getClientToken();
    try {
      const res = await fetch(
        `${BACKEND_URL}/api/v1/monitor/cron-jobs/${encodeURIComponent(jobName)}/history?page=${page}&limit=10`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );
      if (res.ok) {
        const json = await res.json();
        setHistoryData(Array.isArray(json.data) ? json.data : []);
        setHistoryMeta({
          total: json.total ?? 0,
          page: json.page ?? page,
          limit: json.limit ?? 10,
          totalPages: json.totalPages ?? 1,
        });
      } else {
        showToast("Gagal memuat riwayat cron job", "error");
      }
    } catch (err) {
      console.error("Failed to fetch cron history:", err);
      showToast("Gagal memuat riwayat cron job: Terjadi kesalahan jaringan", "error");
    } finally {
      setIsHistoryLoading(false);
    }
  }, []);

  const openHistoryModal = (jobName) => {
    setSelectedHistoryJob(jobName);
    fetchCronHistory(jobName, 1);
  };

  const renderCronStatusBadge = (job) => {
    if (job.isRunning) {
      return <Badge className="bg-amber-100 text-amber-800 border-amber-200 animate-pulse font-bold text-[10px]">BERJALAN...</Badge>;
    }
    switch (job.lastStatus) {
      case "SUCCESS":
        return <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 font-bold text-[10px]">SUKSES</Badge>;
      case "FAILED":
        return <Badge className="bg-rose-100 text-rose-800 border-rose-200 font-bold text-[10px]">GAGAL</Badge>;
      default:
        return <Badge className="bg-slate-100 text-slate-600 border-slate-200 font-bold text-[10px]">BELUM PERNAH</Badge>;
    }
  };


  const fetchData = useCallback(async () => {
    setIsLoading(true);
    const token = getClientToken();
    const headers = {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
    const qs = buildDateParams();

    try {
      const [summaryRes, trafficRes, slowRes, errorsRes, authRes, queriesRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/v1/monitor/summary${qs}`, { headers }),
        fetch(`${BACKEND_URL}/api/v1/monitor/traffic${qs}`, { headers }),
        fetch(`${BACKEND_URL}/api/v1/monitor/slow-endpoints${qs}`, { headers }),
        fetch(`${BACKEND_URL}/api/v1/monitor/errors?limit=10${qs ? "&" + qs.slice(1) : ""}`, { headers }),
        fetch(`${BACKEND_URL}/api/v1/monitor/auth-events?limit=10${qs ? "&" + qs.slice(1) : ""}`, { headers }),
        fetch(`${BACKEND_URL}/api/v1/monitor/slow-queries?limit=10${qs ? "&" + qs.slice(1) : ""}`, { headers }),
      ]);

      if (summaryRes.ok) {
        const resJson = await summaryRes.json();
        setSummary(resJson.data || null);
      }
      if (trafficRes.ok) {
        const resJson = await trafficRes.json();
        setTraffic(resJson.data || []);
      }
      if (slowRes.ok) {
        const resJson = await slowRes.json();
        setSlowEndpoints(resJson.data || []);
      }
      if (errorsRes.ok) {
        const resJson = await errorsRes.json();
        setErrors(resJson.data?.data || []);
      }
      if (authRes.ok) {
        const resJson = await authRes.json();
        setAuthEvents(resJson.data?.data || []);
      }
      if (queriesRes.ok) {
        const resJson = await queriesRes.json();
        setSlowQueries(resJson.data?.data || []);
      }
      await fetchCronJobs();
    } catch (err) {
      console.error("Failed to fetch monitoring data:", err);
    } finally {
      setIsLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchData hanya perlu berubah saat dateRange/fetchCronJobs berubah; buildDateParams dibuat ulang tiap render dan membaca dateRange yang sudah ada di dependency
  }, [dateRange, fetchCronJobs]);

  const handleRealtimeLog = (payload) => {
    const { type, entry } = payload;
    if (!entry) return;

    // Only apply real-time updates to chart/summary if today's date is currently viewed.
    const todayStr = new Date().toISOString().split("T")[0];
    const isShowingToday = (!dateRange?.from || formatDateLocal(dateRange.from) === todayStr) && 
                           (!dateRange?.to || formatDateLocal(dateRange.to) === todayStr);

    if (!isShowingToday) return;

    const isError = type === "error" || (type === "graphql" && entry.hasError);

    // 1. Update Summary KPIs
    setSummary((prev) => {
      if (!prev) return null;
      const nextTotal = prev.totalRequests + 1;
      const prevErrors = Math.round(prev.totalRequests * (prev.errorRate / 100));
      const nextErrors = isError ? prevErrors + 1 : prevErrors;
      const errorRate = nextTotal > 0 ? (nextErrors / nextTotal) * 100 : 0;
      const latency = type === "traffic" ? entry.responseTimeMs : (type === "graphql" ? entry.durationMs : 0);
      let nextAvg = prev.avgResponseTime;
      if (latency > 0 && !isError) {
        const prevSuccessful = prev.totalRequests * (1 - prev.errorRate / 100);
        const nextSuccessful = prevSuccessful + 1;
        const prevSum = prevSuccessful * prev.avgResponseTime;
        nextAvg = (prevSum + latency) / nextSuccessful;
      }
      const nextMethods = [...(prev.methods || [])];
      const method = entry.method || (type === "graphql" ? "POST" : null);
      if (method) {
        const idx = nextMethods.findIndex(m => m.name === method);
        if (idx !== -1) {
          nextMethods[idx] = { ...nextMethods[idx], value: nextMethods[idx].value + 1 };
        } else {
          nextMethods.push({ name: method, value: 1 });
        }
      }
      return {
        totalRequests: nextTotal,
        errorRate: parseFloat(errorRate.toFixed(2)),
        avgResponseTime: parseFloat(nextAvg.toFixed(0)),
        methods: nextMethods
      };
    });

    // 2. Update Traffic chart
    if (entry.timestamp) {
      try {
        const hour = new Date(entry.timestamp).getHours();
        setTraffic((prev) => {
          if (!prev || prev.length === 0) return prev;
          const next = [...prev];
          if (next[hour]) {
            next[hour] = { ...next[hour], [isError ? "errors" : "requests"]: next[hour][isError ? "errors" : "requests"] + 1 };
          }
          return next;
        });
      } catch { /* ignore */ }
    }

    // 3. Update Slow Endpoints
    const latency = type === "traffic" ? entry.responseTimeMs : (type === "graphql" ? entry.durationMs : 0);
    if (latency > 0) {
      const method = type === "traffic" ? entry.method : "GQL";
      const path = type === "traffic" ? entry.path : `${entry.operationType || "query"} ${entry.operationName}`;
      setSlowEndpoints((prev) => {
        const next = [...prev];
        const idx = next.findIndex(e => e.method === method && e.path === path);
        if (idx !== -1) {
          const item = next[idx];
          const nextCalls = item.calls + 1;
          const nextAvg = (item.avgResponseTime * item.calls + latency) / nextCalls;
          next[idx] = { ...item, calls: nextCalls, avgResponseTime: parseFloat(nextAvg.toFixed(0)) };
        } else {
          next.push({ method, path, avgResponseTime: latency, calls: 1 });
        }
        return next.sort((a, b) => b.avgResponseTime - a.avgResponseTime).slice(0, 10);
      });
    }

    // 4. Update Errors table
    if (isError) {
      setErrors((prev) => {
        const newError = {
          method: entry.method || "GQL",
          path: entry.path || `${entry.operationType || "query"} ${entry.operationName}`,
          errorMessage: entry.errorMessage || (entry.errors ? entry.errors[0]?.message : "GraphQL Error"),
          stackTrace: entry.stackTrace || (entry.errors ? JSON.stringify(entry.errors, null, 2) : ""),
          statusCode: entry.statusCode || 500,
          timestamp: entry.timestamp
        };
        return [newError, ...prev].slice(0, 10);
      });
    }

    // 5. Update Auth events
    if (type === "auth") {
      setAuthEvents((prev) => [entry, ...prev].slice(0, 10));
    }
  };

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // SSE manager with exponential backoff reconnect and 500ms queue batching
  useEffect(() => {
    if (isPaused) return;

    let es = null;
    let retryCount = 0;
    let cancelled = false;

    const flushInterval = setInterval(() => {
      if (logQueueRef.current.length === 0) return;
      const batch = [...logQueueRef.current];
      logQueueRef.current = [];

      setLogs((prev) => {
        const next = [...prev, ...batch];
        return next.length > 200 ? next.slice(next.length - 200) : next;
      });

      batch.forEach((payload) => {
        handleRealtimeLog(payload);
      });
    }, 500);

    const connect = () => {
      if (cancelled) return;

      const token = getClientToken();
      const streamUrl = `${BACKEND_URL}/api/v1/monitor/logs/stream?token=${encodeURIComponent(token || "")}`;
      es = new EventSource(streamUrl, { withCredentials: true });

      es.onopen = () => {
        if (cancelled) { es.close(); return; }
        retryCount = 0;
        setIsConnected(true);
      };

      es.onmessage = (event) => {
        try {
          const rawPayload = JSON.parse(event.data);
          const payload = rawPayload.data ? rawPayload.data : rawPayload;
          if (!payload || !payload.entry) return;

          logQueueRef.current.push(payload);
        } catch (err) {
          console.error("Error parsing log stream event:", err);
        }
      };

      es.onerror = () => {
        if (cancelled) return;
        es.close();
        setIsConnected(false);
        // Exponential backoff: 3s → 6s → 12s → 30s → 30s...
        const delay = SSE_BACKOFF[Math.min(retryCount, SSE_BACKOFF.length - 1)];
        retryCount++;
        retryTimerRef.current = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      cancelled = true;
      clearInterval(flushInterval);
      clearTimeout(retryTimerRef.current);
      if (es) { es.close(); }
      setIsConnected(false);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- koneksi realtime (SSE) dibuat sekali per status pause; handleRealtimeLog dibuat ulang tiap render dan akan menyambung ulang SSE
  }, [isPaused]);

  // --- SVG CHARTS ---

  // Traffic line chart with dual lines (requests + error rate overlay)
  const renderTrafficChart = () => {
    if (traffic.length === 0) return null;

    const width = 600;
    const height = 180;
    const padding = 25;
    const maxReq = Math.max(...traffic.map(d => d.requests + d.errors), 10);

    const toX = (i) => padding + (i * (width - padding * 2)) / (traffic.length - 1);
    const toY = (val, maxVal) => height - padding - (val / maxVal) * (height - padding * 2);

    // Request line points
    const reqPoints = traffic.map((d, i) => ({
      x: toX(i), y: toY(d.requests, maxReq), ...d
    }));
    // Error line points (use same y scale for visual comparison)
    const errPoints = traffic.map((d, i) => ({
      x: toX(i), y: toY(d.errors, maxReq)
    }));

    const buildPath = (pts) => {
      if (pts.length === 0) return "";
      let p = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length; i++) {
        p += ` L ${pts[i].x} ${pts[i].y}`;
      }
      return p;
    };

    const reqPath = buildPath(reqPoints);
    const errPath = buildPath(errPoints);
    const reqAreaPath = `${reqPath} L ${reqPoints[reqPoints.length - 1].x} ${height - padding} L ${reqPoints[0].x} ${height - padding} Z`;

    return (
      <div className="relative w-full h-[220px]">
        <div className="absolute top-0 right-0 flex items-center gap-4 text-[10px] font-medium pr-1">
          <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-sky-500 rounded" />Requests</span>
          <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-rose-400 rounded" />Errors</span>
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full">
          <defs>
            <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
            const y = padding + ratio * (height - padding * 2);
            const val = Math.round(maxReq * (1 - ratio));
            return (
              <g key={idx} className="opacity-20">
                <line x1={padding} y1={y} x2={width - padding} y2={y} stroke="#cbd5e1" strokeDasharray="3,3" />
                <text x={padding - 5} y={y + 4} textAnchor="end" fontSize="9" fill="#64748b" className="font-mono">{val}</text>
              </g>
            );
          })}

          <path d={reqAreaPath} fill="url(#chartGradient)" />
          <path d={reqPath} fill="none" stroke="#0ea5e9" strokeWidth="2.5" strokeLinecap="round" />
          <path d={errPath} fill="none" stroke="#fb7185" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="4,2" />

          {reqPoints.map((pt, i) => {
            if (i % 4 !== 0) return null;
            return (
              <text key={i} x={pt.x} y={height - 5} textAnchor="middle" fontSize="9" fill="#64748b" className="font-mono opacity-80">
                {pt.hour}
              </text>
            );
          })}
        </svg>
      </div>
    );
  };

  // Method Distribution donut chart
  const renderMethodDonut = () => {
    const methods = summary?.methods;
    if (!methods || methods.length === 0) {
      return <div className="text-slate-400 text-sm text-center py-8">Tidak ada data method.</div>;
    }

    const COLORS = ["#0ea5e9", "#8b5cf6", "#10b981", "#f59e0b", "#ef4444", "#64748b"];
    const total = methods.reduce((s, m) => s + m.value, 0);
    const cx = 80; const cy = 80; const r = 65; const ir = 42;

    // Special case for a single method (100% donut)
    if (methods.length === 1) {
      const m = methods[0];
      const color = COLORS[0];
      const strokeWidth = r - ir;
      const midRadius = (r + ir) / 2;
      return (
        <div className="flex items-center gap-4">
          <svg viewBox="0 0 160 160" className="w-[120px] h-[120px] flex-shrink-0">
            <circle
              cx={cx}
              cy={cy}
              r={midRadius}
              fill="none"
              stroke={color}
              strokeWidth={strokeWidth}
              opacity="0.9"
            />
            <text x={cx} y={cy - 5} textAnchor="middle" fontSize="13" fontWeight="bold" fill="#1e293b">{total}</text>
            <text x={cx} y={cy + 11} textAnchor="middle" fontSize="8" fill="#64748b">req</text>
          </svg>
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex items-center gap-2 text-xs">
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
              <span className="font-mono font-semibold text-slate-700 w-10">{m.name}</span>
              <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                <div className="h-full rounded-full transition-all duration-300" style={{ width: `100%`, backgroundColor: color }} />
              </div>
              <span className="text-slate-500 text-[10px] w-8 text-right">100%</span>
            </div>
          </div>
        </div>
      );
    }

    let startAngle = -Math.PI / 2;
    const slices = methods.map((m, i) => {
      const frac = m.value / total;
      const angle = Math.min(frac * 2 * Math.PI, 2 * Math.PI - 0.001);
      const endAngle = startAngle + angle;
      const x1 = cx + r * Math.cos(startAngle);
      const y1 = cy + r * Math.sin(startAngle);
      const x2 = cx + r * Math.cos(endAngle);
      const y2 = cy + r * Math.sin(endAngle);
      const ix1 = cx + ir * Math.cos(startAngle);
      const iy1 = cy + ir * Math.sin(startAngle);
      const ix2 = cx + ir * Math.cos(endAngle);
      const iy2 = cy + ir * Math.sin(endAngle);
      const largeArc = angle > Math.PI ? 1 : 0;
      const d = `M ${ix1} ${iy1} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} L ${ix2} ${iy2} A ${ir} ${ir} 0 ${largeArc} 0 ${ix1} ${iy1} Z`;
      const slice = { d, color: COLORS[i % COLORS.length], name: m.name, value: m.value, pct: Math.round(frac * 100) };
      startAngle = endAngle;
      return slice;
    });

    return (
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 160 160" className="w-[120px] h-[120px] flex-shrink-0">
          {slices.map((s, i) => (
            <path key={i} d={s.d} fill={s.color} opacity="0.9" />
          ))}
          <text x={cx} y={cy - 5} textAnchor="middle" fontSize="13" fontWeight="bold" fill="#1e293b">{total}</text>
          <text x={cx} y={cy + 11} textAnchor="middle" fontSize="8" fill="#64748b">req</text>
        </svg>
        <div className="space-y-1.5 flex-1 min-w-0">
          {slices.map((s, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
              <span className="font-mono font-semibold text-slate-700 w-10">{s.name}</span>
              <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                <div className="h-full rounded-full transition-all duration-300" style={{ width: `${s.pct}%`, backgroundColor: s.color }} />
              </div>
              <span className="text-slate-500 text-[10px] w-8 text-right">{s.pct}%</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Slow Endpoints horizontal bar chart
  const renderSlowEndpointsBar = () => {
    if (slowEndpoints.length === 0) {
      return <div className="text-slate-400 text-sm text-center py-8">Tidak ada data latency.</div>;
    }

    const top5 = slowEndpoints.slice(0, 5);
    const maxMs = Math.max(...top5.map(e => e.avgResponseTime), 1);
    const METHOD_COLORS = { GET: "#10b981", POST: "#8b5cf6", PUT: "#f59e0b", DELETE: "#ef4444", GQL: "#6366f1", PATCH: "#0ea5e9" };

    return (
      <div className="space-y-3">
        {top5.map((ep, i) => {
          const pct = (ep.avgResponseTime / maxMs) * 100;
          const color = METHOD_COLORS[ep.method] || "#64748b";
          return (
            <div key={i} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0">
              <div 
                className="space-y-1 cursor-pointer hover:bg-slate-50 p-1.5 rounded transition-colors"
                onClick={() => setExpandedSlowIdx(expandedSlowIdx === i ? null : i)}
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 min-w-0 flex-1 mr-2">
                    <span className="font-bold px-1.5 py-0.5 rounded text-[10px] flex-shrink-0" style={{ backgroundColor: `${color}20`, color }}>
                      {ep.method}
                    </span>
                    {getEndpointDomainBadge(ep.path)}
                    <span className="font-mono text-slate-600 truncate">{ep.path}</span>
                  </div>
                  <span className="text-slate-800 font-semibold flex-shrink-0">{ep.avgResponseTime} ms</span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: color }}
                  />
                </div>
                <div className="flex justify-between items-center text-[10px] text-slate-400">
                  <span>{ep.calls}x panggilan</span>
                  <span className="text-[#0093dd] text-[9px] hover:underline">
                    {expandedSlowIdx === i ? "Tutup detail" : "Lihat detail execution"}
                  </span>
                </div>
              </div>

              {expandedSlowIdx === i && ep.slowestCall && (
                <div className="mt-2 bg-slate-900 text-slate-200 p-3 rounded-lg font-mono text-[10px] space-y-2 border border-slate-800 animate-in fade-in slide-in-from-top-1 duration-150">
                  <div className="flex justify-between border-b border-slate-800 pb-1.5 mb-1.5 text-slate-400">
                    <span className="font-bold text-slate-300">SLOWEST EXECUTION DETAILS</span>
                    <span>{new Date(ep.slowestCall.timestamp).toLocaleString()}</span>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 text-slate-300">
                    <div>
                      <span className="text-slate-500 font-bold">Latency:</span>{" "}
                      <span className="text-rose-400 font-semibold">{ep.slowestCall.durationMs} ms</span>
                    </div>
                    <div>
                      <span className="text-slate-500 font-bold">Client IP:</span> <span>{ep.slowestCall.ip}</span>
                    </div>
                  </div>

                  {ep.slowestCall.userAgent && (
                    <div className="truncate text-slate-300">
                      <span className="text-slate-500 font-bold">User Agent:</span> <span className="text-[9px]">{ep.slowestCall.userAgent}</span>
                    </div>
                  )}

                  {ep.slowestCall.query && Object.keys(ep.slowestCall.query).length > 0 && (
                    <div>
                      <div className="text-slate-500 font-bold mb-1">Query Parameters:</div>
                      <pre className="bg-slate-950 p-2 rounded overflow-x-auto text-[9px] text-sky-300 max-h-[100px]">
                        {JSON.stringify(ep.slowestCall.query, null, 2)}
                      </pre>
                    </div>
                  )}

                  {ep.slowestCall.variables && Object.keys(ep.slowestCall.variables).length > 0 && (
                    <div>
                      <div className="text-slate-500 font-bold mb-1">GraphQL Variables:</div>
                      <pre className="bg-slate-950 p-2 rounded overflow-x-auto text-[9px] text-purple-300 max-h-[100px]">
                        {JSON.stringify(ep.slowestCall.variables, null, 2)}
                      </pre>
                    </div>
                  )}

                  {ep.slowestCall.body && Object.keys(ep.slowestCall.body).length > 0 && (
                    <div>
                      <div className="text-slate-500 font-bold mb-1">Request Body / Payload:</div>
                      <pre className="bg-slate-950 p-2 rounded overflow-x-auto text-[9px] text-emerald-300 max-h-[100px]">
                        {JSON.stringify(ep.slowestCall.body, null, 2)}
                      </pre>
                    </div>
                  )}

                  {!ep.slowestCall.query && !ep.slowestCall.body && !ep.slowestCall.variables && (
                    <div className="text-slate-500 italic py-1">Tidak ada payload atau query parameters terdeteksi.</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const formatUptime = (seconds) => {
    if (!seconds) return "0 detik";
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;

    const parts = [];
    if (d > 0) parts.push(`${d} hari`);
    else {
      if (h > 0) parts.push(`${h} jam`);
      if (m > 0) parts.push(`${m} menit`);
      if (h === 0 && m === 0) parts.push(`${s} detik`);
    }
    return parts.join(" ");
  };

  const renderResourcesCard = () => {
    const res = summary?.resources;
    if (!res) {
      return (
        <div className="h-[180px] flex items-center justify-center text-slate-400 text-sm">
          Menunggu data resource...
        </div>
      );
    }

    const cpuVal = res.cpu ?? 0;
    const heapUsed = res.memory?.heapUsed ?? 0;
    const heapTotal = res.memory?.heapTotal ?? 0;
    const rss = res.memory?.rss ?? 0;
    const memoryPercent = heapTotal > 0 ? (heapUsed / heapTotal) * 100 : 0;

    return (
      <div className="space-y-4">
        {/* CPU and Uptime Stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-slate-50/50 rounded-lg border border-slate-100/50">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">CPU Load</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-bold text-slate-700">{cpuVal.toFixed(1)}%</span>
              <span className="text-[10px] text-slate-400">/{res.cores} Cores</span>
            </div>
            {/* Tiny progress bar */}
            <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all duration-500 ${
                  cpuVal > 80 ? "bg-rose-500" : cpuVal > 50 ? "bg-amber-500" : "bg-sky-500"
                }`}
                style={{ width: `${Math.min(100, cpuVal)}%` }}
              />
            </div>
          </div>

          <div className="p-3 bg-slate-50/50 rounded-lg border border-slate-100/50">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Server Uptime</span>
            <div className="text-[11px] font-semibold text-slate-700 mt-2 truncate" title={formatUptime(res.uptime)}>
              {formatUptime(res.uptime)}
            </div>
            <span className="text-[10px] text-slate-400 block mt-1">Sejak startup terakhir</span>
          </div>
        </div>

        {/* Node.js Heap Memory */}
        <div className="p-3 bg-slate-50/50 rounded-lg border border-slate-100/50 space-y-2">
          <div className="flex justify-between items-center text-[10px]">
            <span className="uppercase font-bold tracking-wider text-slate-400">Node.js Heap Memory</span>
            <span className="font-semibold text-slate-600">{heapUsed} MB / {heapTotal} MB</span>
          </div>
          
          <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all duration-500 ${
                memoryPercent > 85 ? "bg-rose-500" : memoryPercent > 60 ? "bg-amber-500" : "bg-indigo-500"
              }`}
              style={{ width: `${Math.min(100, memoryPercent)}%` }}
            />
          </div>

          <div className="flex justify-between text-[10px] text-slate-500">
            <span>RSS (Total OS): <strong>{rss} MB</strong></span>
            <span>Usage: <strong>{memoryPercent.toFixed(1)}%</strong></span>
          </div>
        </div>

        {/* Runtime info */}
        <div className="flex justify-between items-center text-[10px] text-slate-400 px-1 border-t border-slate-100 pt-3">
          <span>Runtime: <strong>Node.js {res.nodeVersion}</strong></span>
          <span className="capitalize">OS: <strong>{res.platform}</strong></span>
        </div>
      </div>
    );
  };

  const handleDownloadLogs = (type) => {
    const token = getClientToken();
    const date = dateRange?.to ? formatDateLocal(dateRange.to) : today;
    const url = `${BACKEND_URL}/api/v1/monitor/logs/download?type=${type}&date=${date}`;
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => {
        if (!res.ok) throw new Error("Unauthorized");
        return res.blob();
      })
      .then(blob => {
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = downloadUrl;
        a.download = `${type}-${date}.log`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      })
      .catch(() => showToast("Gagal mengunduh file log: Akses ditolak", "error"));
  };

  const filteredCronJobs = Array.isArray(cronJobs)
    ? cronJobs.filter(
        (job) =>
          job.name.toLowerCase().includes(cronFilter.toLowerCase()) ||
          (job.description && job.description.toLowerCase().includes(cronFilter.toLowerCase())) ||
          (job.cronExpression && job.cronExpression.includes(cronFilter)),
      )
    : [];

  const filteredSlowQueries = Array.isArray(slowQueries)
    ? slowQueries.filter((q) => q.query.toLowerCase().includes(auditFilter.toLowerCase()))
    : [];

  const filteredErrors = Array.isArray(errors)
    ? errors.filter(
        (e) =>
          e.path.toLowerCase().includes(auditFilter.toLowerCase()) ||
          e.errorMessage.toLowerCase().includes(auditFilter.toLowerCase()),
      )
    : [];

  const filteredLogs = logs.filter((log) => {
    if (!logFilter) return true;
    const text = JSON.stringify(log).toLowerCase();
    return text.includes(logFilter.toLowerCase());
  });

  return (
    <div className="flex-1 space-y-6 p-4 md:p-8 pt-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">System Monitor</h2>
          <p className="text-slate-500 text-sm">Pantau traffic, performa latency, error rate, dan log audit backend secara real-time.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Date Range Filter */}
          <DateRangePicker value={dateRange} onChange={setDateRange} />
          <Button onClick={fetchData} variant="outline" className="h-9 border-slate-200" disabled={isLoading}>
            <RefreshCcw className={`mr-2 h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button onClick={() => handleDownloadLogs("traffic")} variant="default" className="h-9 bg-[#0093dd] hover:bg-[#007ebb]">
            <Download className="mr-2 h-4 w-4" />
            Unduh Log Traffic
          </Button>
        </div>
      </div>

      {/* Navigation Tab Bar */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 space-x-1 sm:space-x-2">
        <button
          onClick={() => setActiveTab("overview")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "overview"
              ? "border-[#0093dd] text-[#0093dd]"
              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
          }`}
        >
          Ikhtisar &amp; Resource
        </button>
        <button
          onClick={() => setActiveTab("cron")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "cron"
              ? "border-[#0093dd] text-[#0093dd]"
              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
          }`}
        >
          Cron Job Backend
        </button>
        <button
          onClick={() => setActiveTab("logs")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "logs"
              ? "border-[#0093dd] text-[#0093dd]"
              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
          }`}
        >
          Live Terminal Stream
        </button>
        <button
          onClick={() => setActiveTab("audit")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "audit"
              ? "border-[#0093dd] text-[#0093dd]"
              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
          }`}
        >
          Audit Error &amp; Database
        </button>
      </div>

      {/* Overview Tab Content */}
      {activeTab === "overview" && (
        <>
          {/* KPI Summary Cards */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="border-slate-100 shadow-sm bg-gradient-to-br from-white to-blue-50/20">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Total Requests</CardTitle>
                <Activity className="h-4 w-4 text-[#0093dd]" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-800">{summary?.totalRequests ?? 0}</div>
                <p className="text-xs text-slate-500 mt-1">Total traffic HTTP &amp; GraphQL terdeteksi</p>
              </CardContent>
            </Card>

            <Card className="border-slate-100 shadow-sm bg-gradient-to-br from-white to-purple-50/20">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Rata-rata Latency</CardTitle>
                <Clock className="h-4 w-4 text-purple-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-slate-800">{summary?.avgResponseTime ?? 0} ms</div>
                <p className="text-xs text-slate-500 mt-1">Waktu pemrosesan request HTTP &amp; GraphQL</p>
              </CardContent>
            </Card>

            <Card className="border-slate-100 shadow-sm bg-gradient-to-br from-white to-rose-50/20">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Error Rate</CardTitle>
                <AlertTriangle className="h-4 w-4 text-rose-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-rose-600">{summary?.errorRate ?? 0}%</div>
                <p className="text-xs text-slate-500 mt-1">Rasio request berakhir kegagalan</p>
              </CardContent>
            </Card>
          </div>

          {/* Charts Row */}
          <div className="grid gap-4 md:grid-cols-3">
            {/* Traffic Chart (dual line) */}
            <Card className="col-span-2 border-slate-100 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base font-semibold text-slate-700">Volume Traffic per Jam</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading && traffic.length === 0 ? (
                  <div className="h-[180px] flex items-center justify-center text-slate-400">Memuat grafik...</div>
                ) : renderTrafficChart()}
              </CardContent>
            </Card>

            {/* Method Distribution Donut */}
            <Card className="border-slate-100 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base font-semibold text-slate-700">Distribusi Method</CardTitle>
                <PieChart className="h-4 w-4 text-slate-400" />
              </CardHeader>
              <CardContent>
                {renderMethodDonut()}
              </CardContent>
            </Card>
          </div>

          {/* Slow Endpoints + Server Resources Row */}
          <div className="grid gap-4 md:grid-cols-3">
            {/* Slow Endpoints Bar Chart */}
            <Card className="col-span-2 border-slate-100 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base font-semibold text-slate-700">Endpoint Terlambat (Top 5)</CardTitle>
              </CardHeader>
              <CardContent>
                {renderSlowEndpointsBar()}
              </CardContent>
            </Card>

            {/* Server Resources Card */}
            <Card className="border-slate-100 shadow-sm bg-gradient-to-br from-white to-slate-50/10">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-base font-semibold text-slate-700 flex items-center">
                  <Cpu className="h-4 w-4 mr-2 text-indigo-500 animate-pulse" />
                  Resource Server
                </CardTitle>
                <HardDrive className="h-4 w-4 text-slate-400" />
              </CardHeader>
              <CardContent>
                {renderResourcesCard()}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* Cron Jobs Tab Content */}
      {activeTab === "cron" && (
        <Card className="border-slate-100 shadow-sm">
          <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <CardTitle className="text-base font-semibold text-slate-700 flex items-center">
              <CalendarDays className="h-4 w-4 text-sky-500 mr-2" />
              Pemantauan &amp; Jadwal Cron Job Backend
            </CardTitle>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Input
                placeholder="Cari nama, deskripsi, atau jadwal cron..."
                value={cronFilter}
                onChange={(e) => setCronFilter(e.target.value)}
                className="max-w-xs text-xs h-8"
              />
              <Button variant="outline" size="sm" onClick={fetchCronJobs} className="text-xs h-7 border-slate-200 flex-shrink-0">
                <RefreshCcw className="h-3 w-3 mr-1" />
                Refresh Status
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Nama &amp; Deskripsi Job</TableHead>
                    <TableHead className="w-[120px] text-xs">Jadwal (Cron)</TableHead>
                    <TableHead className="w-[110px] text-xs">Status</TableHead>
                    <TableHead className="w-[140px] text-xs">Eksekusi Terakhir</TableHead>
                    <TableHead className="w-[140px] text-xs">Eksekusi Berikutnya</TableHead>
                    <TableHead className="w-[130px] text-xs text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!Array.isArray(filteredCronJobs) || filteredCronJobs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-slate-400 py-8 text-xs">
                        Tidak ada data Cron Job terdaftar.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredCronJobs.map((job, idx) => (
                      <Fragment key={idx}>
                        <TableRow
                          className="hover:bg-slate-50 cursor-pointer"
                          onClick={() => setExpandedCronIdx(expandedCronIdx === idx ? null : idx)}
                        >
                          <TableCell className="text-xs">
                            <div className="font-bold text-slate-800 flex items-center">
                              {getCronDomainBadge(job.name)}
                              {job.name}
                            </div>
                            <div className="text-slate-500 text-[11px]">{job.description || "-"}</div>
                          </TableCell>
                          <TableCell className="text-xs">
                            <code className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-mono text-[11px]">
                              {job.cronExpression || "-"}
                            </code>
                            <div className="text-slate-500 text-[10px] mt-0.5" title={humanizeCron(job.cronExpression)}>
                              {humanizeCron(job.cronExpression)}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs">
                            {renderCronStatusBadge(job)}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600 font-mono">
                            {job.lastRunTime ? (
                              <div>
                                <div>{new Date(job.lastRunTime).toLocaleTimeString("id-ID", { hour12: false })}</div>
                                <div className="text-[10px] text-slate-400">
                                  {job.lastDurationMs != null ? `${job.lastDurationMs} ms` : ""}
                                </div>
                              </div>
                            ) : (
                              "-"
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600 font-mono">
                            {job.nextRunTime ? (
                              <div>
                                <div>{new Date(job.nextRunTime).toLocaleDateString("id-ID")}</div>
                                <div className="text-[10px] text-slate-400">
                                  {new Date(job.nextRunTime).toLocaleTimeString("id-ID", { hour12: false })}
                                </div>
                              </div>
                            ) : (
                              "-"
                            )}
                          </TableCell>
                          <TableCell className="text-right text-xs" onClick={(e) => e.stopPropagation()}>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs border-slate-200 text-slate-700 hover:bg-slate-100 mr-1.5"
                              onClick={() => openHistoryModal(job.name)}
                            >
                              <History className="h-3 w-3 mr-1 text-slate-500" />
                              Riwayat
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs border-sky-200 text-sky-700 hover:bg-sky-50"
                              disabled={job.isRunning || triggeringJob === job.name}
                              onClick={() => handleTriggerCron(job.name)}
                            >
                              {triggeringJob === job.name ? (
                                <RefreshCcw className="h-3 w-3 animate-spin mr-1" />
                              ) : (
                                <RefreshCcw className="h-3 w-3 mr-1" />
                              )}
                              Jalankan
                            </Button>
                          </TableCell>
                        </TableRow>

                        {expandedCronIdx === idx && (
                          <TableRow className="bg-slate-50/50">
                            <TableCell colSpan={6} className="p-3">
                              <div className="space-y-2">
                                <div className="text-xs font-bold text-slate-600">Detail Eksekusi Terakhir ({job.name}):</div>
                                {job.lastStatus === "FAILED" ? (
                                  <pre className="bg-slate-900 text-rose-300 p-3 rounded-lg font-mono text-[10px] whitespace-pre-wrap overflow-x-auto max-h-[150px]">
                                    {job.lastError || "Terjadi kesalahan tanpa detail error message."}
                                  </pre>
                                ) : job.lastResultSummary ? (
                                  <pre className="bg-slate-900 text-emerald-300 p-3 rounded-lg font-mono text-[10px] whitespace-pre-wrap overflow-x-auto max-h-[150px]">
                                    {job.lastResultSummary}
                                  </pre>
                                ) : (
                                  <div className="text-slate-400 italic text-xs">Belum ada ringkasan hasil eksekusi recorded.</div>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                      </Fragment>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Logs Tab Content */}
      {activeTab === "logs" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Input
              placeholder="Filter live stream log..."
              value={logFilter}
              onChange={(e) => setLogFilter(e.target.value)}
              className="max-w-xs text-xs h-8"
            />
          </div>
          <LogViewer
            logs={filteredLogs}
            isConnected={isConnected}
            isPaused={isPaused}
            setIsPaused={setIsPaused}
            onClear={() => setLogs([])}
          />
        </div>
      )}

      {/* Audit Tab Content */}
      {activeTab === "audit" && (
        <>
          <div className="flex items-center justify-between gap-4 mb-4">
            <Input
              placeholder="Cari query SQL, path endpoint, atau error message..."
              value={auditFilter}
              onChange={(e) => setAuditFilter(e.target.value)}
              className="max-w-xs text-xs h-8"
            />
          </div>

          {/* Slow Database Queries Card */}
          <Card className="border-slate-100 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base font-semibold text-slate-700 flex items-center">
                <Database className="h-4 w-4 text-indigo-500 mr-2" />
                Query Database Lambat (&gt;100ms)
              </CardTitle>
              <Button variant="outline" size="sm" onClick={() => handleDownloadLogs("query")} className="text-xs h-7 border-slate-200">
                Unduh Log Query
              </Button>
            </CardHeader>
            <CardContent>
              <div className="max-h-[350px] overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[120px] text-xs">Waktu</TableHead>
                      <TableHead className="w-[100px] text-xs">Koneksi</TableHead>
                      <TableHead className="text-xs">SQL Query</TableHead>
                      <TableHead className="w-[100px] text-xs text-right">Durasi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSlowQueries.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-slate-400 py-10 text-xs">Tidak ada query lambat tercatat.</TableCell>
                      </TableRow>
                    ) : (
                      filteredSlowQueries.map((q, idx) => (
                        <Fragment key={idx}>
                          <TableRow
                            className="hover:bg-slate-50 cursor-pointer"
                            onClick={() => setExpandedQueryIdx(expandedQueryIdx === idx ? null : idx)}
                          >
                            <TableCell className="text-xs font-mono text-slate-500">
                              {new Date(q.timestamp).toLocaleTimeString("id-ID", { hour12: false })}
                            </TableCell>
                            <TableCell className="text-xs">
                              <Badge className="bg-slate-100 text-slate-700 border-none font-bold text-[10px] uppercase">{q.connection || "default"}</Badge>
                            </TableCell>
                            <TableCell className="text-xs">
                              <div className="font-mono text-slate-600 truncate max-w-[500px]" title={q.query}>{q.query}</div>
                            </TableCell>
                            <TableCell className="text-right text-xs">
                              <Badge className="bg-amber-100 text-amber-800 border-none font-bold">{q.durationMs} ms</Badge>
                            </TableCell>
                          </TableRow>
                          {expandedQueryIdx === idx && (
                            <TableRow className="bg-slate-50/50">
                              <TableCell colSpan={4} className="p-3">
                                <div className="space-y-2">
                                  <div className="bg-slate-900 text-indigo-300 p-3 rounded-lg font-mono text-[10px] whitespace-pre-wrap overflow-x-auto max-h-[200px]">
                                    {q.query}
                                  </div>
                                  {q.parameters && q.parameters.length > 0 && (
                                    <div className="text-xs">
                                      <div className="text-slate-500 font-bold mb-1">Parameters:</div>
                                      <pre className="bg-slate-950 p-2 rounded text-[10px] text-slate-300 font-mono overflow-x-auto max-h-[100px]">
                                        {JSON.stringify(q.parameters, null, 2)}
                                      </pre>
                                    </div>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </Fragment>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Errors + Auth Tables */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Recent Errors */}
            <Card className="border-slate-100 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base font-semibold text-slate-700 flex items-center">
                  <AlertTriangle className="h-4 w-4 text-rose-500 mr-2" />
                  Exception &amp; Error Terbaru
                </CardTitle>
                <Button variant="outline" size="sm" onClick={() => handleDownloadLogs("error")} className="text-xs h-7 border-slate-200">
                  Unduh Log Error
                </Button>
              </CardHeader>
              <CardContent>
                <div className="max-h-[300px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[80px] text-xs">Method</TableHead>
                        <TableHead className="text-xs">Path &amp; Message</TableHead>
                        <TableHead className="w-[80px] text-xs text-right">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredErrors.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-slate-400 py-10 text-xs">Tidak ada error tercatat.</TableCell>
                        </TableRow>
                      ) : filteredErrors.map((err, idx) => (
                        <Fragment key={idx}>
                          <TableRow
                            className="hover:bg-slate-50 cursor-pointer"
                            onClick={() => setExpandedErrorIdx(expandedErrorIdx === idx ? null : idx)}
                          >
                            <TableCell className="font-bold text-xs">{err.method}</TableCell>
                            <TableCell className="text-xs">
                              <div className="font-mono text-slate-600 truncate max-w-[250px]">{err.path}</div>
                              <div className="text-rose-600 font-medium truncate max-w-[250px]">{err.errorMessage}</div>
                            </TableCell>
                            <TableCell className="text-right text-xs">
                              <Badge variant="destructive">{err.statusCode}</Badge>
                            </TableCell>
                          </TableRow>
                          {expandedErrorIdx === idx && (
                            <TableRow className="bg-slate-50/50">
                              <TableCell colSpan={3} className="p-3">
                                <div className="bg-slate-900 text-slate-200 p-3 rounded-lg font-mono text-[10px] whitespace-pre-wrap overflow-x-auto max-h-[150px]">
                                  {err.stackTrace || "No stack trace available."}
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </Fragment>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            {/* Recent Auth Events */}
            <Card className="border-slate-100 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base font-semibold text-slate-700 flex items-center">
                  <ShieldAlert className="h-4 w-4 text-amber-500 mr-2" />
                  Log Audit Keamanan (Auth)
                </CardTitle>
                <Button variant="outline" size="sm" onClick={() => handleDownloadLogs("auth")} className="text-xs h-7 border-slate-200">
                  Unduh Log Auth
                </Button>
              </CardHeader>
              <CardContent>
                <div className="max-h-[300px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[120px] text-xs">Waktu</TableHead>
                        <TableHead className="text-xs">Event / IP</TableHead>
                        <TableHead className="text-xs">Keterangan / Alasan</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {authEvents.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-slate-400 py-10 text-xs">Tidak ada log keamanan tercatat.</TableCell>
                        </TableRow>
                      ) : authEvents.map((evt, idx) => (
                        <TableRow key={idx} className="hover:bg-slate-50">
                          <TableCell className="text-xs font-mono text-slate-500">
                            {new Date(evt.timestamp).toLocaleTimeString()}
                          </TableCell>
                          <TableCell className="text-xs">
                            <Badge className="bg-amber-100 text-amber-800 border-none font-bold text-[10px] mb-1">{evt.event}</Badge>
                            <div className="font-mono text-slate-500 text-[10px]">{evt.ip}</div>
                          </TableCell>
                          <TableCell className="text-xs text-slate-600">{evt.reason || evt.path}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <AlertDialog open={!!selectedCronJob} onOpenChange={(open) => !open && setSelectedCronJob(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Konfirmasi Trigger Cron Job</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menjalankan cron job <strong className="text-slate-800 font-semibold">{selectedCronJob}</strong> secara manual sekarang?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setSelectedCronJob(null)}>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={executeTriggerCron} className="bg-[#0093dd] hover:bg-[#007ebb]">
              Ya, Jalankan Sekarang
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!selectedHistoryJob} onOpenChange={(open) => !open && setSelectedHistoryJob(null)}>
        <DialogContent className="sm:max-w-4xl max-h-[85vh] flex flex-col p-6 overflow-hidden">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <History className="h-4 w-4 text-sky-600" />
              Riwayat Eksekusi & Audit: <span className="font-mono text-sky-700">{selectedHistoryJob}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Log eksekusi cron otomatis maupun pemicuan manual (Retensi 30 hari).
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center justify-between py-2 border-b border-slate-100">
            <Badge variant="outline" className="text-xs font-normal text-slate-600">
              Total: <span className="font-semibold text-slate-900 ml-1">{historyMeta.total}</span> eksekusi
            </Badge>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs text-slate-600 hover:bg-slate-50"
              onClick={() => fetchCronHistory(selectedHistoryJob, historyMeta.page)}
              disabled={isHistoryLoading}
            >
              <RefreshCcw className={`h-3 w-3 mr-1.5 ${isHistoryLoading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto border rounded-lg">
            <Table>
              <TableHeader className="bg-slate-50 sticky top-0 z-10">
                <TableRow>
                  <TableHead className="text-xs font-semibold text-slate-600">Waktu Mulai</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-600">Tipe Trigger</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-600">Status</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-600">Durasi</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-600">Dipicu Oleh</TableHead>
                  <TableHead className="text-xs font-semibold text-slate-600 text-right">Detail Hasil</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isHistoryLoading && historyData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-10 text-xs text-slate-400">
                      <RefreshCcw className="h-4 w-4 animate-spin mx-auto mb-2 text-slate-400" />
                      Memuat riwayat eksekusi...
                    </TableCell>
                  </TableRow>
                ) : historyData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-10 text-xs text-slate-400 italic">
                      Belum ada riwayat eksekusi tercatat di database.
                    </TableCell>
                  </TableRow>
                ) : (
                  historyData.map((log, idx) => (
                    <Fragment key={log.id || idx}>
                      <TableRow
                        className="hover:bg-slate-50 cursor-pointer"
                        onClick={() => setExpandedHistoryIdx(expandedHistoryIdx === idx ? null : idx)}
                      >
                        <TableCell className="text-xs font-mono text-slate-600">
                          {log.startedAt ? (
                            <div>
                              <div>{new Date(log.startedAt).toLocaleDateString("id-ID")}</div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                {new Date(log.startedAt).toLocaleTimeString("id-ID", { hour12: false })}
                              </div>
                            </div>
                          ) : (
                            "-"
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {log.triggerType === "MANUAL_WEB" ? (
                            <Badge className="bg-purple-100 text-purple-800 border-purple-200 font-bold text-[10px]">
                              MANUAL_WEB
                            </Badge>
                          ) : (
                            <Badge className="bg-sky-100 text-sky-800 border-sky-200 font-bold text-[10px]">
                              SCHEDULER
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {log.status === "SUCCESS" ? (
                            <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 font-bold text-[10px]">
                              SUKSES
                            </Badge>
                          ) : log.status === "FAILED" ? (
                            <Badge className="bg-rose-100 text-rose-800 border-rose-200 font-bold text-[10px]">
                              GAGAL
                            </Badge>
                          ) : (
                            <Badge className="bg-amber-100 text-amber-800 border-amber-200 animate-pulse font-bold text-[10px]">
                              BERJALAN
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs font-mono text-slate-600">
                          {log.durationMs != null ? `${log.durationMs} ms` : "-"}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-medium text-slate-700">
                            {log.triggeredBy || (log.triggerType === "SCHEDULER" ? "Sistem (Cron)" : "-")}
                          </div>
                          {log.ipAddress && (
                            <div className="text-[10px] text-slate-400 font-mono">{log.ipAddress}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-right text-xs" onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-6 text-[11px] px-2 text-slate-600 hover:text-slate-900"
                            onClick={() => setExpandedHistoryIdx(expandedHistoryIdx === idx ? null : idx)}
                          >
                            {expandedHistoryIdx === idx ? (
                              <>Tutup <ChevronUp className="h-3 w-3 ml-1" /></>
                            ) : (
                              <>Lihat <ChevronDown className="h-3 w-3 ml-1" /></>
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>

                      {expandedHistoryIdx === idx && (
                        <TableRow className="bg-slate-50/70">
                          <TableCell colSpan={6} className="p-3">
                            <div className="space-y-2">
                              {log.errorMessage && (
                                <div>
                                  <div className="text-[11px] font-semibold text-rose-700 mb-1">Pesan Error:</div>
                                  <pre className="bg-rose-950/10 border border-rose-200 text-rose-800 p-2.5 rounded font-mono text-[11px] whitespace-pre-wrap max-h-[180px] overflow-y-auto">
                                    {log.errorMessage}
                                  </pre>
                                </div>
                              )}
                              {log.resultSummary && (
                                <div>
                                  <div className="text-[11px] font-semibold text-slate-700 mb-1">Ringkasan Hasil (Result Summary):</div>
                                  <pre className="bg-slate-900 text-emerald-300 p-2.5 rounded font-mono text-[11px] whitespace-pre-wrap max-h-[180px] overflow-y-auto">
                                    {(() => {
                                      try {
                                        return JSON.stringify(JSON.parse(log.resultSummary), null, 2);
                                      } catch {
                                        return log.resultSummary;
                                      }
                                    })()}
                                  </pre>
                                </div>
                              )}
                              {!log.errorMessage && !log.resultSummary && (
                                <div className="text-slate-400 italic text-xs">Tidak ada payload atau detail log tercatat.</div>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-600">
            <div>
              Halaman {historyMeta.page} dari {historyMeta.totalPages || 1} (Total {historyMeta.total} eksekusi)
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                disabled={historyMeta.page <= 1 || isHistoryLoading}
                onClick={() => fetchCronHistory(selectedHistoryJob, historyMeta.page - 1)}
              >
                Sebelumnya
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                disabled={historyMeta.page >= (historyMeta.totalPages || 1) || isHistoryLoading}
                onClick={() => fetchCronHistory(selectedHistoryJob, historyMeta.page + 1)}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {toastMessage && (
        <div className={`fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-lg shadow-lg text-xs font-medium border ${
          toastMessage.type === "error" ? "bg-rose-900 text-rose-100 border-rose-700" :
          toastMessage.type === "success" ? "bg-emerald-900 text-emerald-100 border-emerald-700" :
          "bg-slate-900 text-slate-100 border-slate-700"
        }`}>
          {toastMessage.message}
        </div>
      )}
    </div>
  );
}
