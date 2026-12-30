import axios from "axios";
import { createSession } from "./session";

// Ensure HTTPS for production (non-local) URLs to prevent Mixed Content errors
const LOCAL_HOST_RE = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|.*\.local)(:\d+)?$/i;
let resolvedApiBaseUrl =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://127.0.0.1:8080/api" : "/api");
if (resolvedApiBaseUrl.startsWith("http://")) {
  const host = resolvedApiBaseUrl.slice("http://".length).split("/")[0];
  if (!LOCAL_HOST_RE.test(host)) {
    resolvedApiBaseUrl = resolvedApiBaseUrl.replace("http://", "https://");
  }
}
export const apiBaseUrl = resolvedApiBaseUrl;

const api = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

// Pure HttpOnly cookie refresh: browser sends refresh_token cookie and receives fresh access_token cookie
const session = createSession({
  requestRenewal: () =>
    axios.post(`${apiBaseUrl}/auth/refresh`, {}, { withCredentials: true }),
  storage: () => window.localStorage,
});

// Request interceptor
api.interceptors.request.use(
  async (config) => {
    if (typeof window !== "undefined") {
      await session.renewIfDue(config.url);
      if (window.location.pathname.startsWith('/pm')) {
        if (config.headers?.set) {
          config.headers.set("X-Role-View", "pm");
        } else {
          config.headers["X-Role-View"] = "pm";
        }
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

api.interceptors.response.use(
  (response) => {
    if (response?.config?.url?.includes("/auth/login")) session.markRenewed();
    const contentType = response?.headers?.["content-type"] || "";
    const rt = response?.config?.responseType;
    if (
      rt !== "blob" &&
      rt !== "text" &&
      rt !== "arraybuffer" &&
      (contentType.includes("text/html") ||
        (typeof response?.data === "string" && response.data.trimStart().startsWith("<")))
    ) {
      return Promise.reject(
        new Error("API returned HTML instead of JSON. Verify VITE_API_URL is configured.")
      );
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (!originalRequest) {
      return Promise.reject(error);
    }

    // Ignore 401s from login or refresh endpoints to avoid infinite loops
    const reqUrl = originalRequest.url || "";
    if (reqUrl.includes('/auth/login') || reqUrl.includes('/auth/refresh')) {
      return Promise.reject(error);
    }

    if (error.response && error.response.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        await session.renew();
      } catch (err) {
        // Requests that waited for the same renewal get the same error: sign out only once
        if (typeof window !== "undefined" && !err.signedOut) {
          err.signedOut = true;
          localStorage.removeItem("role");
          localStorage.removeItem("user");

          // Force logout by dispatching an event that the root component can listen to
          window.dispatchEvent(new Event("auth:unauthorized"));
        }
        return Promise.reject(err);
      }
      return api(originalRequest);
    }
    return Promise.reject(error);
  },
);

export const projectApi = {
  getAll: () => api.get("/projects").then((res) => res.data),
  getMyProjects: () => api.get("/sub-projects/my-projects").then((res) => res.data),
  getOne: (id) => api.get(`/projects/${id}`).then((res) => res.data),
  create: (data) => api.post("/projects", data).then((res) => res.data),
  update: (id, data) =>
    api.put(`/projects/${id}`, data).then((res) => res.data),
  delete: (id) => api.delete(`/projects/${id}`).then((res) => res.data),
  getContext: (id) =>
    api.get(`/projects/${id}/context`).then((res) => res.data),
  getCloneSuggestions: (id) =>
    api.get(`/projects/${id}/clone-suggestions`).then((res) => res.data),
};

// === Sub-Projects API (formerly Projects) ===
export const subProjectApi = {
  getAll: () => api.get("/sub-projects").then((res) => res.data),
  getMyProjects: () => api.get("/sub-projects/my-projects").then((res) => res.data),
  getDropdown: (params, options) =>
    api.get("/sub-projects/dropdown", { params, ...options }).then((res) => res.data),
  getPaginated: (params) => api.get("/sub-projects/paginated", { params }).then((res) => res.data),
  exportExcel: (params) => api.get("/sub-projects/export", { params, responseType: "blob" }).then((res) => res.data),
  getKpi: () => api.get("/sub-projects/kpi").then((res) => res.data),
  getOne: (id) => api.get(`/sub-projects/${id}`).then((res) => res.data),
  create: (data) => api.post("/sub-projects", data).then((res) => res.data),
  update: (id, data) =>
    api.put(`/sub-projects/${id}`, data).then((res) => res.data),
  delete: (id) => api.delete(`/sub-projects/${id}`).then((res) => res.data),
};

// === Project Groups API (intermediate hierarchy level: MainProject → ProjectGroup → Sub-Project) ===
// Backed by the SubProject model at /api/sub-projects-new. Distinct from subProjectApi above,
// which actually serves daily sheets (the child level).
export const projectGroupApi = {
  getAll: (mainProjectId) =>
    api
      .get("/sub-projects-new", {
        params: mainProjectId ? { main_project_id: mainProjectId } : {},
      })
      .then((res) => res.data),
  getOne: (id) => api.get(`/sub-projects-new/${id}`).then((res) => res.data),
  create: (data) => api.post("/sub-projects-new", data).then((res) => res.data),
  update: (id, data) =>
    api.put(`/sub-projects-new/${id}`, data).then((res) => res.data),
  delete: (id) => api.delete(`/sub-projects-new/${id}`).then((res) => res.data),
};

// === Recommendations API ===
export const recommendationsApi = {
  getByProject: (projectId) =>
    api.get(`/recommendations/project/${projectId}`).then((res) => res.data),
  getDashboard: () =>
    api.get("/recommendations/dashboard").then((res) => res.data),
  getTimeline: (projectId, includeDaily = false) =>
    api
      .get(`/recommendations/project/${projectId}/timeline`, {
        params: { include_daily: includeDaily },
      })
      .then((res) => res.data),
};

// === Encord Analytics API ===
export const analyticsApi = {
  getPmTeamSummary: (pmId) =>
    api.get(`/analytics/pm/${pmId}/team-summary`).then((res) => res.data),
  getDashboardKpis: (options = {}) => {
    const config = options instanceof AbortSignal ? { signal: options } : options;
    return api.get("/analytics/dashboard-kpis", config).then((res) => res.data);
  },
  getProjectAnalytics: (mainProjectId, params) =>
    api
      .get(`/analytics/project/${mainProjectId}`, { params })
      .then((res) => res.data),
  getSummary: (params) =>
    api
      .get("/analytics/summary", {
        params: typeof params === "object" ? params : params ? { range: params } : {},
      })
      .then((res) => res.data),
  // Autonex-only KPIs + daily graph for a project. range = '1' | '7' | '30' | 'custom'
  getAutonexProjectKpis: (subProjectId, params) =>
    api
      .get(`/analytics/autonex/project/${subProjectId}`, {
        params: typeof params === "object" ? params : params ? { range: params } : {},
      })
      .then((res) => res.data),
  // Autonex-only KPIs + daily graph across ALL mapped projects. range = '1' | '7' | '30' | 'custom'
  getAutonexKpis: (params) =>
    api
      .get("/analytics/autonex/kpis", {
        params: typeof params === "object" ? params : params ? { range: params } : {},
      })
      .then((res) => res.data),
  // Dashboard: most active Autonex user + project (this month)
  getAutonexOverview: () =>
    api.get("/analytics/autonex/overview").then((res) => res.data),
  // Admin leaderboard: rank team members by platform hours (range = 'month'|'week'|'day'|'custom')
  getLeaderboard: (params) =>
    api.get("/analytics/leaderboard", { params }).then((res) => res.data),
  // Lightweight ranks for employee cards
  getMyRanks: () =>
    api.get("/analytics/my-ranks").then((res) => res.data),
  // Employee self-service: the signed-in user's own Encord hours/day (last N days),
  // optionally scoped to their current sub-project (adds a per-day team average).
  getMyEncordActivity: ({ days = 7, date_from, date_to, sub_project_id, employee_id } = {}) =>
    api
      .get("/analytics/me/encord-activity", {
        params: {
          days,
          ...(date_from ? { date_from } : {}),
          ...(date_to ? { date_to } : {}),
          ...(sub_project_id ? { sub_project_id } : {}),
          ...(employee_id ? { employee_id } : {}),
        },
      })
      .then((res) => res.data),
  // Manual Encord pull (admin) — optional { date_from, date_to }
  runSync: (body) =>
    api.post("/encord/sync", body || {}).then((res) => res.data),
  getSyncStatus: (jobId) =>
    api.get(`/encord/sync/status/${jobId}`).then((res) => res.data),
  previewSync: () => api.get("/encord/preview").then((res) => res.data),
};

// Backward compatibility alias
export const parentProjectApi = projectApi;

export const employeeApi = {
  getAll: (params) => api.get("/employees", { params }).then((res) => res.data),
  getSlim: (params) => api.get("/employees/slim", { params }).then((res) => res.data),
  getPaginated: (params) => api.get("/employees/paginated", { params }).then((res) => res.data),
  getListPage: (id, limit) => api.get(`/employees/${id}/list-page`, { params: { limit } }).then((res) => res.data.page),
  exportExcel: (params) => api.get("/employees/export", { params, responseType: "blob" }).then((res) => res.data),
  getTeamKpi: () => api.get("/employees/team-kpi").then((res) => res.data),
  getTeamData: () => api.get("/employees/team-data").then((res) => res.data),
  getStats: () => api.get("/employees/stats").then((res) => res.data),
  getOne: (id) => api.get(`/employees/${id}`).then((res) => res.data),
  create: (data) => api.post("/employees", data).then((res) => res.data),
  update: (id, data) =>
    api.put(`/employees/${id}`, data).then((res) => res.data),
  // Self-service login-email change.
  // Step 1: Request OTP
  requestEmailChange: (id, newEmail) =>
    api
      .post(`/employees/${id}/email/request`, { new_email: newEmail })
      .then((res) => res.data),
  // Step 2: Verify OTP
  verifyEmailChange: (id, otp) =>
    api
      .post(`/employees/${id}/email/verify`, { otp })
      .then((res) => res.data),
  delete: (id) => api.delete(`/employees/${id}`).then((res) => res.data),
  getAvailability: (id) =>
    api.get(`/employees/${id}/availability`).then((res) => res.data),
  convertToFulltime: (id, data) =>
    api
      .post(`/employees/${id}/convert-to-fulltime`, data)
      .then((res) => res.data),
  restore: (id) => api.post(`/employees/${id}/restore`).then((res) => res.data),
  getSlackLink: (id) =>
    api.get(`/employees/${id}/slack-link`).then((res) => res.data),
  uploadAvatar: (id, formData) =>
    api
      .post(`/employees/${id}/avatar`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => res.data),
  setAvatarFromSlack: (id) =>
    api.post(`/employees/${id}/avatar/from-slack`).then((res) => res.data),
  deleteAvatar: (id) =>
    api.delete(`/employees/${id}/avatar`).then((res) => res.data),
  // Encord Sync APIs
  triggerEncordSync: (id, payload) =>
    api.post(`/employees/${id}/encord-sync`, payload).then((res) => res.data),
  checkEncordSyncStatus: (id, jobId) =>
    api.get(`/employees/${id}/encord-sync/status/${jobId}`).then((res) => res.data),
  getEncordSyncLogs: (id) =>
    api.get(`/employees/${id}/encord-sync-logs`).then((res) => res.data),
  getActive: () => api.get("/employees/status/active").then((res) => res.data),
  getInactive: () =>
    api.get("/employees/status/inactive").then((res) => res.data),
  getIdle: () => api.get("/employees/status/idle").then((res) => res.data),
};

export const internshipApi = {
  list: (params) => api.get("/internships", { params }).then((res) => res.data),
  summary: () => api.get("/internships/summary").then((res) => res.data),
  exportExcel: (params) =>
    api.get("/internships/export", { params, responseType: "blob" }).then((res) => res.data),
  getReminders: () => api.get("/internships/reminders").then((res) => res.data),
  saveReminders: (data) => api.put("/internships/reminders", data).then((res) => res.data),
  decide: (employeeId, data) =>
    api.put(`/internships/${employeeId}/decision`, data).then((res) => res.data),
  clearDecision: (employeeId) =>
    api.delete(`/internships/${employeeId}/decision`).then((res) => res.data),
};

export const employeeDocumentApi = {
  list: (employeeId) =>
    api.get(`/employees/${employeeId}/documents`).then((res) => res.data),
  summary: (employeeId) =>
    api.get(`/employees/${employeeId}/documents/summary`).then((res) => res.data),
  generate: (employeeId, docType, dynamicData = {}) =>
    api.post(`/employees/${employeeId}/documents/generate`, { doc_type: docType, dynamic_data: dynamicData }).then((res) => res.data),
  upload: (employeeId, formData) =>
    api.post(`/employees/${employeeId}/documents/upload`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }).then((res) => res.data),
  download: (employeeId, docId) =>
    api.get(`/employees/${employeeId}/documents/${docId}/download`).then((res) => res.data),
  remove: (employeeId, docId) =>
    api.delete(`/employees/${employeeId}/documents/${docId}`).then((res) => res.data),
  bulkGenerate: (employeeId) =>
    api.post(`/employees/${employeeId}/documents/bulk-generate`).then((res) => res.data),
  history: (employeeId, docType) =>
    api.get(`/employees/${employeeId}/documents/${docType}/history`).then((res) => res.data),
};

export const allocationApi = {
  getAll: () => api.get("/allocations").then((res) => res.data),
  getSlim: () => api.get("/allocations/slim").then((res) => res.data),
  create: (data) => api.post("/allocations", data).then((res) => res.data),
  /** Bulk assign employees to a project: { project_id, employee_ids, role_tags?, daily_hours? } */
  bulkCreate: (data) => api.post("/allocations/bulk", data).then((res) => res.data),
  update: (id, data) =>
    api.put(`/allocations/${id}`, data).then((res) => res.data),
  delete: (id) => api.delete(`/allocations/${id}`).then((res) => res.data),
  /** Bulk deactivate allocations: { project_id, allocation_ids } */
  bulkDelete: (data) => api.post("/allocations/bulk-delete", data).then((res) => res.data),
  // NEW: Validation and filtering endpoints
  validate: (data) =>
    api.post("/allocations/validate", data).then((res) => res.data),
  getEmployeeStatus: (activeOnly = true) =>
    api
      .get("/allocations/employee-status", {
        params: { active_only: activeOnly },
      })
      .then((res) => res.data),
  getByProject: (projectId) =>
    api.get(`/allocations/by-project/${projectId}`).then((res) => res.data),
  getByEmployee: (employeeId) =>
    api.get(`/allocations/by-employee/${employeeId}`).then((res) => res.data),
  getPage: ({ page = 1, pageSize = 10, search = "", projectView = "active" } = {}) =>
    api
      .get("/allocations/page", {
        params: {
          page,
          page_size: pageSize,
          search,
          project_view: projectView,
        },
      })
      .then((res) => res.data),

  /** Surgical single-row fetch for 0ms React Query Cache Surgery */
  getProjectRow: (projectId) =>
    api.get(`/allocations/project/${projectId}/row`).then((res) => res.data),

  getProjectDetail: (projectId) =>
    api.get(`/allocations/project/${projectId}/detail`).then((res) => res.data),

  getEmployeeProjects: () =>
    api.get("/allocations/employee-projects").then((res) => res.data),
};

export const leaveApi = {
  getTeamSummary: (pmId) => api.get("/leaves/team-summary", { params: { pm_id: pmId } }).then((res) => res.data),
  getAll: (params) => api.get("/leaves", { params }).then((res) => res.data),
  getBalances: (params) => api.get("/leaves/balances", { params }).then((res) => res.data),
  getTodayIds: () => api.get("/leaves/today-ids").then((res) => res.data),
  create: (data) => api.post("/leaves", data).then((res) => res.data),
  update: (id, data) => api.put(`/leaves/${id}`, data).then((res) => res.data),
  delete: (id) => api.delete(`/leaves/${id}`).then((res) => res.data),
  approve: (id, approvedBy, remark) =>
    api
      .patch(
        `/leaves/${id}/approve`,
        { remark: remark || null },
        { params: { approved_by: approvedBy } },
      )
      .then((res) => res.data),
  reject: (id, approvedBy) =>
    api
      .patch(`/leaves/${id}/reject`, null, {
        params: { approved_by: approvedBy },
      })
      .then((res) => res.data),
  undoApprove: (id, approvedBy) =>
    api
      .patch(`/leaves/${id}/undo-approve`, null, {
        params: { approved_by: approvedBy },
      })
      .then((res) => res.data),
  undoReject: (id, approvedBy) =>
    api
      .patch(`/leaves/${id}/undo-reject`, null, {
        params: { approved_by: approvedBy },
      })
      .then((res) => res.data),
  applyToRazorpay: (id) =>
    api.post(`/leaves/${id}/apply-to-razorpay`).then((res) => res.data),
  getCalendar: (month) =>
    api.get("/leaves/calendar", { params: { month } }).then((res) => res.data),
  getHolidays: (year) =>
    api
      .get("/leaves/holidays", { params: year ? { year } : undefined })
      .then((res) => res.data),
  getPage: (params = {}) =>
    api.get("/leaves/page", { params }).then((res) => res.data),

  getKpi: () => api.get("/leaves/kpi").then((res) => res.data),
};

// === Audit Log API (admin only) ===
// Read-only by design — entries are written server-side by the endpoint that
// performed the action. There is no create/update/delete.
export const auditLogApi = {
  // params: { page, page_size, search, category, action_type, actor_id,
  //           actor_role, subject_employee_id, entity_type, date_from, date_to }
  getAll: (params) => api.get("/audit-logs", { params }).then((res) => res.data),
  getStats: () => api.get("/audit-logs/stats").then((res) => res.data),
  getFilters: () => api.get("/audit-logs/filters").then((res) => res.data),
  getForEntity: (entityType, entityId) =>
    api
      .get(`/audit-logs/entity/${entityType}/${entityId}`)
      .then((res) => res.data),
};

export const signupRequestApi = {
  // Step 1 — emails a link to the real signup form, proving the address works.
  requestEmailVerification: (email) =>
    api
      .post("/signup-requests/verify-email", { email })
      .then((res) => res.data),
  // Validates the link's token and returns the verified address to pre-fill.
  checkEmailVerification: (token) =>
    api
      .get("/signup-requests/verify-email/check", { params: { token } })
      .then((res) => res.data),
  // Step 2 — the backend reads the email from verification_token, not from `data`.
  submit: (data) => api.post("/signup-requests", data).then((res) => res.data),
  getAll: (params) =>
    api.get("/signup-requests", { params }).then((res) => res.data),
  getCounts: () => api.get("/signup-requests/counts").then((res) => res.data),
  approve: (id, reviewedBy) =>
    api
      .patch(`/signup-requests/${id}/approve`, null, {
        params: { reviewed_by: reviewedBy },
      })
      .then((res) => res.data),
  reject: (id, reviewedBy, reason) =>
    api
      .patch(
        `/signup-requests/${id}/reject`,
        { reason: reason || null },
        { params: { reviewed_by: reviewedBy } },
      )
      .then((res) => res.data),
  undoReject: (id, reviewedBy) =>
    api
      .patch(`/signup-requests/${id}/undo-reject`, null, {
        params: { reviewed_by: reviewedBy },
      })
      .then((res) => res.data),
  undoApprove: (id, reviewedBy, reason) =>
    api
      .patch(
        `/signup-requests/${id}/undo-approve`,
        { reason: reason || null },
        { params: { reviewed_by: reviewedBy } },
      )
      .then((res) => res.data),
  update: (id, data) =>
    api.patch(`/signup-requests/${id}`, data).then((res) => res.data),
};

export const wfhApi = {
  getAll: (params) => api.get("/wfh", { params }).then((res) => res.data),
  getTodayIds: () => api.get("/wfh/today-ids").then((res) => res.data),
  create: (data) => api.post("/wfh", data).then((res) => res.data),
  update: (id, data) => api.put(`/wfh/${id}`, data).then((res) => res.data),
  approve: (id, approvedBy, remark) =>
    api
      .patch(
        `/wfh/${id}/approve`,
        { remark: remark || null },
        { params: { approved_by: approvedBy } },
      )
      .then((res) => res.data),
  reject: (id, approvedBy, remark) =>
    api
      .patch(
        `/wfh/${id}/reject`,
        { remark: remark || null },
        { params: { approved_by: approvedBy } },
      )
      .then((res) => res.data),
  undoApprove: (id, approvedBy) =>
    api
      .patch(`/wfh/${id}/undo-approve`, null, {
        params: { approved_by: approvedBy },
      })
      .then((res) => res.data),
  undoReject: (id, approvedBy) =>
    api
      .patch(`/wfh/${id}/undo-reject`, null, {
        params: { approved_by: approvedBy },
      })
      .then((res) => res.data),
  delete: (id) => api.delete(`/wfh/${id}`).then((res) => res.data),
  getPage: (params = {}) =>
    api.get("/wfh/page", { params }).then((res) => res.data),
};

export const skillsApi = {
  getSummary: () => api.get("/skills/summary").then((res) => res.data),
  getAll: () => api.get("/skills").then((res) => res.data),
  create: (data) => api.post("/skills", data).then((res) => res.data),
  delete: (id) => api.delete(`/skills/${id}`).then((res) => res.data),
};

// Alias for inconsistency in naming if any
export const skillApi = skillsApi;

// === Vendors API (workforce vendors) ===
export const vendorApi = {
  getAll: () => api.get("/vendors").then((res) => res.data),
  create: (name) => api.post("/vendors", { name }).then((res) => res.data),
  delete: (id) => api.delete(`/vendors/${id}`).then((res) => res.data),
};

// === Auth API ===
export const authApi = {
  signup: (data) => api.post("/auth/signup", data).then((res) => res.data),
  login: (data) => api.post("/auth/login", data).then((res) => res.data),
  forgotPassword: (data) =>
    api.post("/auth/forgot-password", data).then((res) => res.data),
  resetPassword: (token, data) =>
    api
      .post("/auth/reset-password", data, { params: { token } })
      .then((res) => res.data),
  changePassword: (data) =>
    api.post("/auth/change-password", data).then((res) => res.data),
  logout: () => api.post("/auth/logout").then((res) => res.data),
  me: () => api.get("/auth/me").then((res) => res.data),
  verify: () => api.get("/auth/verify").then((res) => res.data),
};

// === Side Projects API ===
export const sideProjectApi = {
  getAll: (params) =>
    api.get("/side-projects", { params }).then((res) => res.data),
  create: (data) => api.post("/side-projects", data).then((res) => res.data),
  update: (id, data) =>
    api.put(`/side-projects/${id}`, data).then((res) => res.data),
  delete: (id) => api.delete(`/side-projects/${id}`).then((res) => res.data),
};

// === Guidelines API ===
export const guidelineApi = {
  getAll: (params) =>
    api.get("/guidelines", { params }).then((res) => res.data),
  getOne: (id) => api.get(`/guidelines/${id}`).then((res) => res.data),
  create: (data) => api.post("/guidelines", data).then((res) => res.data),
  upload: (formData) =>
    api
      .post("/guidelines/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => res.data),
  update: (id, data) =>
    api.put(`/guidelines/${id}`, data).then((res) => res.data),
  delete: (id) => api.delete(`/guidelines/${id}`).then((res) => res.data),
  getForMe: () => api.get("/guidelines/for-me").then((r) => r.data),
};

guidelineApi.getPage = ({
  page = 1,
  pageSize = 12,
  search = "",
  mainProjectId = "",
  subProjectId = "",
  uploadedBy = "",
} = {}) =>
  api
    .get("/guidelines/page", {
      params: {
        page,
        page_size: pageSize,
        search: search || undefined,
        main_project_id: mainProjectId || undefined,
        sub_project_id: subProjectId || undefined,
        uploaded_by: uploadedBy || undefined,
      },
    })
    .then((res) => res.data);

// === Payroll API ===
// The payroll passcode (entered on the Payroll page) is sent with every payroll
// request; the backend rejects payroll calls without it when PAYROLL_PASSCODE is set.
const payrollHeaders = () => {
  const pc = sessionStorage.getItem("payroll_passcode");
  return pc ? { "X-Payroll-Passcode": pc } : {};
};

export const payrollApi = {
  getRuns: () =>
    api
      .get("/payroll/runs", { headers: payrollHeaders() })
      .then((res) => res.data),
  getPreview: (month) =>
    api
      .get("/payroll/preview", { params: { month }, headers: payrollHeaders() })
      .then((res) => res.data),
  save: (data) =>
    api
      .post("/payroll/save", data, { headers: payrollHeaders() })
      .then((res) => res.data),
  // Undo a finalize: unlocks the month back to draft and keeps every saved
  // adjustment / bonus / additional payment, so it can be edited and re-finalized.
  reopen: (month, reopenedBy) =>
    api
      .post(
        "/payroll/reopen",
        { month, reopened_by: reopenedBy ?? null },
        { headers: payrollHeaders() },
      )
      .then((res) => res.data),
  // DESTRUCTIVE — deletes the run and all its adjustments so the month
  // recomputes from the auto leave classification. Not the undo.
  discardRun: (month) =>
    api
      .delete("/payroll/run", {
        params: { month },
        headers: payrollHeaders(),
      })
      .then((res) => res.data),
  getSaved: (month) =>
    api
      .get("/payroll/saved", { params: { month }, headers: payrollHeaders() })
      .then((res) => res.data),
  exportCsvUrl: (month) =>
    `${apiBaseUrl}/payroll/export.csv?month=${month}&passcode=${encodeURIComponent(sessionStorage.getItem("payroll_passcode") || "")}`,
  // Pay — ground-truth salary records (the source the Monthly Pay calc derives from)
  getSalaries: () =>
    api
      .get("/payroll/salaries", { headers: payrollHeaders() })
      .then((res) => res.data),
  updateSalary: (employeeId, baseSalary) =>
    api
      .put(
        `/payroll/salaries/${employeeId}`,
        { base_salary: baseSalary },
        { headers: payrollHeaders() },
      )
      .then((res) => res.data),
  // Salary table — list of actual pay values (the Pay tab's source of truth)
  getSalaryRecords: () =>
    api
      .get("/payroll/salary-records", { headers: payrollHeaders() })
      .then((res) => res.data),
  createSalaryRecord: (employeeId, { baseMonthly, bonusMonthly }) =>
    api
      .post(
        "/payroll/salary-records",
        {
          employee_id: employeeId,
          base_pay_monthly: baseMonthly,
          opt_bonus_monthly: bonusMonthly ?? null,
        },
        { headers: payrollHeaders() },
      )
      .then((res) => res.data),
  updateSalaryRecord: (id, { baseMonthly, bonusMonthly }) =>
    api
      .put(
        `/payroll/salary-records/${id}`,
        {
          base_pay_monthly: baseMonthly,
          opt_bonus_monthly: bonusMonthly ?? null,
        },
        { headers: payrollHeaders() },
      )
      .then((res) => res.data),
  setSalaryRecordStatus: (id, status) =>
    api
      .patch(
        `/payroll/salary-records/${id}/status`,
        { status },
        { headers: payrollHeaders() },
      )
      .then((res) => res.data),
};

// === Referrals API ===
export const referralApi = {
  getAll: (params) => api.get("/referrals", { params }).then((res) => res.data),
  getOne: (id) => api.get(`/referrals/${id}`).then((res) => res.data),
  create: (data) => api.post("/referrals", data).then((res) => res.data),
  updateStatus: (id, status, statusNote) =>
    api
      .patch(`/referrals/${id}/status`, {
        status,
        status_note: statusNote || null,
      })
      .then((res) => res.data),
  delete: (id) => api.delete(`/referrals/${id}`).then((res) => res.data),
};

// === Performance Reviews API ===
export const performanceReviewApi = {
  getAll: (params) =>
    api.get("/performance-reviews", { params }).then((res) => res.data),
  getOne: (id) => api.get(`/performance-reviews/${id}`).then((res) => res.data),
  create: (data) =>
    api.post("/performance-reviews", data).then((res) => res.data),
  update: (id, data) =>
    api.put(`/performance-reviews/${id}`, data).then((res) => res.data),
  delete: (id) =>
    api.delete(`/performance-reviews/${id}`).then((res) => res.data),
};

// === Project-based Monthly Performance Evaluations API (perf_evals) ===
// export const perfEvalApi = {
//   getAll: (params) =>
//     api.get("/perf-evals", { params }).then((res) => res.data),
//   submit: (data) => api.post("/perf-evals", data).then((res) => res.data),
//   // PM review: approvals + PM ratings + per-param feedback + bonus.
//   review: (id, data) =>
//     api.patch(`/perf-evals/${id}/review`, data).then((res) => res.data),
//   delete: (id) => api.delete(`/perf-evals/${id}`).then((res) => res.data),
//   getDashboard: () => api.get("/api/perf-evals/dashboard").then((res) => res.data),

// };

export const perfEvalApi = {
  getAll: (params) =>
    api.get("/perf-evals", { params }).then((res) => res.data),
  exportExcel: (params) =>
    api.get("/perf-evals/export", { params, responseType: "blob" }).then((res) => res.data),
  getAdminKpi: (params) => api.get("/perf-evals/admin-kpi", { params }).then((res) => res.data),
  submit: (data) => api.post("/perf-evals", data).then((res) => res.data),
  // PM review: approvals + PM ratings + per-param feedback + bonus.
  review: (id, data) =>
    api.patch(`/perf-evals/${id}/review`, data).then((res) => res.data),
  delete: (id) => api.delete(`/perf-evals/${id}`).then((res) => res.data),
  getDashboard: () => api.get("/perf-evals/dashboard").then((res) => res.data),
};

// === Notifications API ===
export const notificationApi = {
  getUnreadSummary: () => api.get("/notifications/unread-summary").then((res) => res.data),
  getAll: (userId) =>
    api
      .get("/notifications", { params: { user_id: userId } })
      .then((res) => res.data),
  markRead: (id, userId) =>
    api
      .patch(`/notifications/${id}/read`, null, { params: { user_id: userId } })
      .then((res) => res.data),
  markAllRead: (userId) =>
    api
      .patch("/notifications/read-all", null, { params: { user_id: userId } })
      .then((res) => res.data),
  clearRead: (userId) =>
    api
      .delete("/notifications/clear-read", { params: { user_id: userId } })
      .then((res) => res.data),
};

// === Onboarding API ===
export const onboardingApi = {
  getModules: (includeDrafts = false) =>
    api
      .get("/onboarding/modules", { params: { include_drafts: includeDrafts } })
      .then((res) => res.data),
  getModule: (id) =>
    api.get(`/onboarding/modules/${id}`).then((res) => res.data),
  createModule: (data) =>
    api.post("/onboarding/modules", data).then((res) => res.data),
  updateModule: (id, data) =>
    api.put(`/onboarding/modules/${id}`, data).then((res) => res.data),
  deleteModule: (id) =>
    api.delete(`/onboarding/modules/${id}`).then((res) => res.data),
  reorderModules: (orderedIds) =>
    api
      .post("/onboarding/modules/reorder", { ordered_ids: orderedIds })
      .then((res) => res.data),
  createSection: (moduleId, data) =>
    api
      .post(`/onboarding/modules/${moduleId}/sections`, data)
      .then((res) => res.data),
  deleteSection: (id) =>
    api.delete(`/onboarding/sections/${id}`).then((res) => res.data),
  importQuestions: (moduleId, sectionId, formData) =>
    api
      .post(
        `/onboarding/modules/${moduleId}/sections/${sectionId}/import-questions`,
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      )
      .then((res) => res.data),
  getQuizSampleUrl: () => `${apiBaseUrl}/onboarding/modules/quiz-sample-excel`,
  recordProgress: (moduleId, sectionId, userId = null) =>
    api
      .post("/onboarding/progress/section", {
        module_id: moduleId,
        section_id: sectionId,
        user_id: userId,
      })
      .then((res) => res.data),
  getProgress: (userId) =>
    api.get(`/onboarding/progress/${userId}`).then((res) => res.data),
  submitQuiz: (sectionId, answers, userId = null) =>
    api
      .post("/onboarding/quiz/submit", {
        section_id: sectionId,
        answers,
        user_id: userId,
      })
      .then((res) => res.data),
  getCandidateDashboard: (userId) =>
    api
      .get(`/onboarding/candidates/${userId}/dashboard`)
      .then((res) => res.data),
  getMentees: (mentorId) =>
    api.get(`/onboarding/mentors/${mentorId}/mentees`).then((res) => res.data),
  getNewlyOnboarded: () =>
    api.get("/onboarding/newly-onboarded").then((res) => res.data),
  getTeam: () => api.get("/onboarding/team").then((res) => res.data),
  createTeamMember: (data) =>
    api.post("/onboarding/team", data).then((res) => res.data),
  updateTeamMember: (id, data) =>
    api.put(`/onboarding/team/${id}`, data).then((res) => res.data),
  deleteTeamMember: (id) =>
    api.delete(`/onboarding/team/${id}`).then((res) => res.data),
  importTeam: (formData) =>
    api
      .post("/onboarding/team/bulk-import", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => res.data),
  getTeamSampleUrl: () => `${apiBaseUrl}/onboarding/team/sample-excel`,
  getAnalyticsDashboard: () =>
    api.get("/onboarding/analytics/dashboard").then((res) => res.data),
  getFullAnalytics: () =>
    api.get("/onboarding/analytics/full").then((res) => res.data),
  getReports: () => api.get("/onboarding/reports").then((res) => res.data),
  getReportsExportUrl: () => `${apiBaseUrl}/onboarding/reports/export`,
  exportReports: () =>
    api
      .get("/onboarding/reports/export", { responseType: "blob" })
      .then((res) => res.data),
};

// === Company Settings API ===
export const companySettingsApi = {
  getAll: () => api.get("/company-settings").then((res) => res.data),
  get: (key) => api.get(`/company-settings/${key}`).then((res) => res.data),
  upsert: (key, data) =>
    api.put(`/company-settings/${key}`, data).then((res) => res.data),
  delete: (key) =>
    api.delete(`/company-settings/${key}`).then((res) => res.data),
  getMyIp: () => api.get("/company-settings/my-ip").then((res) => res.data),
};

// === Canteen Menu API ===
export const canteenMenuApi = {
  getMenu: (options = {}) => {
    const config = options instanceof AbortSignal ? { signal: options } : options;
    return api.get("/company-settings/canteen-menu", config).then((res) => res.data);
  },
  updateMenu: (items) => api.put("/company-settings/canteen-menu", { items }).then((res) => res.data),
};

// === WiFi Networks API ===
export const wifiNetworksApi = {
  getAll: () => api.get("/wifi-networks").then((res) => res.data),
  create: (data) => api.post("/wifi-networks", data).then((res) => res.data),
  update: (id, data) =>
    api.put(`/wifi-networks/${id}`, data).then((res) => res.data),
  delete: (id) => api.delete(`/wifi-networks/${id}`).then((res) => res.data),
};

// === Complaints, Warnings and Recognition ===
export const employeeNotesApi = {
  getByEmployee: (employeeId, params = {}) =>
    api.get(`/employee-notes/by-employee/${employeeId}`, { params }).then((r) => r.data),

  create: (payload) =>
    api.post("/employee-notes", payload).then((r) => r.data),

  resolve: (id, payload) =>
    api.post(`/employee-notes/${id}/resolve`, payload).then((r) => r.data),
  delete: (id) =>
    api.delete(`/employee-notes/${id}`).then((r) => r.data),
};

export const badgesApi = {
  getByEmployee: (employeeId, params = {}) =>
    api.get(`/employee-badges/by-employee/${employeeId}`, { params }),
  getLogs: (employeeId) =>
    api.get('/employee-badge-logs', { params: { employee_id: employeeId } }),
};

export const checkinApi = {
  getToday: (options = {}) => {
    const config = options instanceof AbortSignal ? { signal: options } : options;
    return api.get("/checkins/today", config).then((res) => res.data);
  },
  // The signed-in person's own check-in dates in one month ("YYYY-MM").
  getMyMonth: (month_year) =>
    api.get("/checkins/my-month", { params: { month_year } }).then((res) => res.data),
  submit: (data) => api.post("/checkins", data).then((res) => res.data),
  checkOut: (data) => api.post("/checkins/checkout", data).then((res) => res.data),
  // getTeamToday: (params) => api.get("/checkins/team-today", { params }).then((res) => res.data),
  // getAdminPaginated: (params) => api.get("/checkins/admin/paginated", { params }).then((res) => res.data),
  // example – adjust to your actual API helper
  getTeamToday: (params) =>
    api
      .get("/checkins/team-today", {
        params: {
          page: params.page,
          limit: params.limit,
          search: params.search || undefined,
          project_id: params.project_id || undefined,
          status: params.status || undefined,
          time_filter: params.time_filter || undefined,
          time_from: params.time_from || undefined,
          time_to: params.time_to || undefined,
          work_mode: params.work_mode || undefined,
          office_floor: params.office_floor || undefined,
          sentiment: params.sentiment || undefined,
          pm_confirmation: params.pm_confirmation || undefined,
        },
      })
      .then((res) => res.data),   

  getAdminPaginated: (params) =>
    api
      .get("/checkins/admin/paginated", {
        params: {
          page: params.page,
          limit: params.limit,
          search: params.search || undefined,
          project_id: params.project_id || undefined,
          status: params.status || undefined,
          time_filter: params.time_filter || undefined,
          time_from: params.time_from || undefined,
          time_to: params.time_to || undefined,
          work_mode: params.work_mode || undefined,
          office_floor: params.office_floor || undefined,
          sentiment: params.sentiment || undefined,
          pm_confirmation: params.pm_confirmation || undefined,
        },
      })
      .then((res) => res.data),   
  exportAdminExcel: (params) =>
    api.get("/checkins/admin/export", { params, responseType: "blob" }).then((res) => res.data),
  getAdminMatrix: (month_year, params = {}) =>
    api.get("/checkins/admin/matrix", { params: { month_year, ...params } }).then((res) => res.data),
  getTeamMatrix: (month_year, params = {}) =>
    api.get("/checkins/team/matrix", { params: { month_year, ...params } }).then((res) => res.data),
  confirmTeam: (employee_ids) => api.post("/checkins/team/confirm", { employee_ids }).then((res) => res.data),
  getSentimentAnalytics: (params) => {
    const p = typeof params === "object" ? params : { target_date: params };
    return api.get("/checkins/admin/sentiment-analytics", { params: p }).then((res) => res.data);
  },
  getPulseOverview: (params) => api.get("/checkins/pulse/overview", { params }).then((res) => res.data),
  getPulseTiming: (params) => api.get("/checkins/pulse/timing", { params }).then((res) => res.data),
  getPulseAttention: (params) => api.get("/checkins/pulse/attention", { params }).then((res) => res.data),
  nudgeEmployee: (data) => api.post("/checkins/pulse/nudge", data).then((res) => res.data),
};

export const weeklyCompensationApi = {
  getRecords: (params) =>
    api.get("/weekly-compensation", { params }).then((res) => res.data),
  adjustTime: (id, data) => {
    const payload = {
      final_hours: data.final_hours !== undefined ? data.final_hours : data.final_duration_hours,
      final_duration_hours: data.final_hours !== undefined ? data.final_hours : data.final_duration_hours,
      final_duration_seconds: data.final_duration_seconds,
      edit_note: data.edit_note || data.note,
      note: data.note || data.edit_note,
    };
    return api.patch(`/weekly-compensation/${id}/adjust-time`, payload).then((res) => res.data);
  },
  overridePayout: (id, data) => {
    const payload = {
      override_payout: data.override_payout,
      edit_note: data.edit_note || data.note,
      note: data.note || data.edit_note,
    };
    return api.patch(`/weekly-compensation/${id}/payout`, payload).then((res) => res.data);
  },
  approve: (id) =>
    api.post(`/weekly-compensation/${id}/approve`).then((res) => res.data),
  reject: (id) =>
    api.post(`/weekly-compensation/${id}/reject`).then((res) => res.data),
  bulkApprove: (record_ids) => {
    const ids = Array.isArray(record_ids) ? record_ids : Array.from(record_ids || []);
    return api.post("/weekly-compensation/bulk-approve", { ids, record_ids: ids }).then((res) => res.data);
  },
  getRecordById: (id) =>
    api.get(`/weekly-compensation/${id}`).then((res) => res.data),
  exportExcel: (params) =>
    api.get("/weekly-compensation/export", { params, responseType: "blob" }).then((res) => res.data),
};

// === Clusters API (Shared Cohort Management) ===
export const clusterApi = {
  list: (includeArchived = false) =>
    api
      .get("/clusters", { params: { include_archived: includeArchived } })
      .then((res) => res.data),
  get: (id) => api.get(`/clusters/${id}`).then((res) => res.data),
  getMembers: (id) => api.get(`/clusters/${id}/members`).then((res) => res.data),
  getPickerOptions: () =>
    api.get("/clusters/member-picker-options").then((res) => res.data),
  create: (data) => api.post("/clusters", data).then((res) => res.data),
  update: (id, data) => api.put(`/clusters/${id}`, data).then((res) => res.data),
  addMembers: (id, employeeIds) =>
    api
      .post(`/clusters/${id}/members`, { employee_ids: employeeIds })
      .then((res) => res.data),
  removeMember: (id, employeeId) =>
    api.delete(`/clusters/${id}/members/${employeeId}`).then((res) => res.data),
  archive: (id) => api.delete(`/clusters/${id}`).then((res) => res.data),
  restore: (id, data = {}) =>
    api.post(`/clusters/${id}/restore`, data).then((res) => res.data),
};

// === Unified Assignments API ===
export const assignmentApi = {
  list: (params = {}) =>
    api.get("/assignments", { params }).then((res) => res.data),
  create: (data) => api.post("/assignments", data).then((res) => res.data),
  deactivate: (id) =>
    api.post(`/assignments/${id}/deactivate`).then((res) => res.data),
  updateDeadline: (id, newDeadline) =>
    api
      .put(`/assignments/${id}/deadline`, { new_deadline: newDeadline })
      .then((res) => res.data),
};

// === Proctored Assessments API ===
export const assessmentApi = {
  list: (params = {}) =>
    api.get("/assessments", { params }).then((res) => res.data),
  get: (id) => api.get(`/assessments/${id}`).then((res) => res.data),
  getOverview: (id) =>
    api.get(`/assessments/${id}/overview`).then((res) => res.data),
  create: (data) => api.post("/assessments", data).then((res) => res.data),
  update: (id, data) =>
    api.put(`/assessments/${id}`, data).then((res) => res.data),
  archive: (id) => api.delete(`/assessments/${id}`).then((res) => res.data),
  restore: (id, data = {}) =>
    api.post(`/assessments/${id}/restore`, data).then((res) => res.data),

  // Admin / Evaluator Progress & Logs (Paginated + Surgical Row)
  getAdminEnrollments: (params = {}) =>
    api
      .get("/assessments/admin/enrollments", {
        params: {
          page: params.page || 1,
          page_size: params.pageSize || 20,
          search: params.search || undefined,
          status: params.status && params.status !== "all" ? params.status : undefined,
          assessment_id: params.assessmentId || undefined,
          cluster_id: params.clusterId || undefined,
        },
      })
      .then((res) => res.data),
  getAdminEnrollmentRow: (enrollmentId) =>
    api
      .get(`/assessments/admin/enrollments/${enrollmentId}/row`)
      .then((res) => res.data),
  // Assessments + cohorts that exist inside the caller's own visibility scope (PM / Team Lead safe)
  getEvaluatorFilters: () =>
    api.get("/assessments/admin/filters").then((res) => res.data),
  getScorecard: (enrollmentId) =>
    api
      .get(`/assessments/enrollments/${enrollmentId}/scorecard`)
      .then((res) => res.data),
  grantRetest: (enrollmentId, reason) =>
    api
      .post(`/assessments/enrollments/${enrollmentId}/grant-retest`, { reason })
      .then((res) => res.data),
  extendDeadline: (enrollmentId, newDeadline, reason) =>
    api
      .put(`/assessments/enrollments/${enrollmentId}/extend-deadline`, {
        new_deadline: newDeadline,
        reason,
      })
      .then((res) => res.data),
  sendReminders: (payload) =>
    api.post("/assessments/reminders/send", payload).then((res) => res.data),
  getRecordingPlayUrl: (attemptId) =>
    api
      .get(`/assessments/results/${attemptId}/recording/play-url`)
      .then((res) => res.data),

  // Candidate Sitting Lifecycle
  getMyEnrollments: () =>
    api.get("/assessments/my/enrollments").then((res) => res.data),
  startOrResumeAttempt: (enrollmentId, cameraVerified = false) =>
    api
      .post(`/assessments/enrollments/${enrollmentId}/attempts`, {
        camera_verified: cameraVerified,
      })
      .then((res) => res.data),
  autosaveDraft: (attemptId, payload) =>
    api
      .put(`/assessments/attempts/${attemptId}/draft`, payload)
      .then((res) => res.data),
  submitAttempt: (attemptId, payload) =>
    api
      .post(`/assessments/attempts/${attemptId}/submit`, payload)
      .then((res) => res.data),
  getRecordingUploadUrl: (attemptId) =>
    api
      .post(`/assessments/attempts/${attemptId}/recording/upload-url`)
      .then((res) => res.data),
  finalizeRecording: (attemptId) =>
    api
      .post(`/assessments/attempts/${attemptId}/recording/finalize`)
      .then((res) => res.data),
};

export default api;
