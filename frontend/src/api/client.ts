import type { AdminAssignment, AdminDashboardData, AdminProgressItem, AuthToken, H5PActivityAttempt, H5PLaunch, ModuleCreatePayload, ModuleRecord, ModuleResource, ModuleUpdatePayload, QuizAttempt, TeacherAssignment, TeacherProgressData, TeacherRecord, User } from "./types";

interface Page<T> { items: T[]; total: number; offset: number; limit: number }

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function apiAssetUrl(path: string) {
  return new URL(path, `${API_BASE_URL}/`).toString();
}

async function request<T>(path: string, options: { method?: string; body?: unknown; token?: string } = {}): Promise<T> {
  let response: Response;
  const isFormData = options.body instanceof FormData;
  const requestBody = options.body instanceof FormData ? options.body : options.body ? JSON.stringify(options.body) : undefined;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers: {
        ...(options.body && !isFormData ? { "Content-Type": "application/json" } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: requestBody,
    });
  } catch {
    throw new ApiError("We couldn’t reach Nurche. Check your connection and try again.", 0);
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => null) as {
      error?: { message?: string };
      detail?: string | Array<{ msg?: string }>;
    } | null;
    const detail = Array.isArray(payload?.detail) ? payload.detail[0]?.msg : payload?.detail;
    throw new ApiError(payload?.error?.message ?? detail ?? "Something went wrong. Please try again.", response.status);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

async function requestBlob(path: string, token: string): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    throw new ApiError("We couldn’t reach Nurche. Check your connection and try again.", 0);
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { message?: string }; detail?: string } | null;
    throw new ApiError(payload?.error?.message ?? payload?.detail ?? "Could not load this resource.", response.status);
  }
  return response.blob();
}

export const api = {
  login: (email: string, password: string) =>
    request<AuthToken>("/auth/login", { method: "POST", body: { email, password } }),
  me: (token: string) => request<User>("/auth/me", { token }),
  logout: (token: string) => request<void>("/auth/logout", { method: "POST", token }),
  adminDashboard: (token: string) => request<AdminDashboardData>("/admin/dashboard", { token }),
  teachers: (token: string) => request<Page<TeacherRecord>>("/teachers?limit=100", { token }),
  createTeacher: (token: string, data: { full_name: string; email: string; password: string; department?: string }) =>
    request<TeacherRecord>("/teachers", { method: "POST", token, body: data }),
  updateTeacher: (token: string, id: string, data: { is_active: boolean }) =>
    request<TeacherRecord>(`/teachers/${id}`, { method: "PATCH", token, body: data }),
  modules: (token: string, includeArchived = false) => request<Page<ModuleRecord>>(`/modules?limit=100${includeArchived ? "&include_archived=true" : ""}`, { token }),
  createModule: (token: string, data: ModuleCreatePayload) =>
    request<ModuleRecord>("/modules", { method: "POST", token, body: data }),
  updateModule: (token: string, id: string, data: ModuleUpdatePayload) =>
    request<ModuleRecord>(`/modules/${id}`, { method: "PATCH", token, body: data }),
  archiveModule: (token: string, id: string) => request<void>(`/modules/${id}/archive`, { method: "POST", token }),
  restoreModule: (token: string, id: string) => request<void>(`/modules/${id}/restore`, { method: "POST", token }),
  deleteModule: (token: string, id: string) => request<void>(`/modules/${id}`, { method: "DELETE", token }),
  uploadModuleResource: (token: string, moduleId: string, lessonId: string, data: FormData) =>
    request<ModuleResource>(`/modules/${moduleId}/lessons/${lessonId}/resources`, { method: "POST", token, body: data }),
  uploadH5PActivity: (token: string, moduleId: string, lessonId: string, data: FormData) =>
    request<ModuleResource>(`/modules/${moduleId}/lessons/${lessonId}/h5p-activities`, { method: "POST", token, body: data }),
  moduleResourceFile: (token: string, id: string) => requestBlob(`/resources/${id}/file`, token),
  assignments: (token: string) => request<Page<AdminAssignment>>("/assignments?limit=100", { token }),
  createAssignments: (token: string, data: { teacher_ids: string[]; module_ids: string[]; due_date: string }) =>
    request<AdminAssignment[]>("/assignments", { method: "POST", token, body: data }),
  adminProgress: (token: string) => request<Page<AdminProgressItem>>("/admin/progress?limit=100", { token }),
  teacherProgress: (token: string) => request<TeacherProgressData>("/teacher/my-progress", { token }),
  teacherAssignments: (token: string) => request<TeacherAssignment[]>("/teacher/my-assignments", { token }),
  teacherAssignment: (token: string, id: string) => request<TeacherAssignment>(`/teacher/my-assignments/${id}`, { token }),
  startAssignment: (token: string, id: string) => request<TeacherAssignment>(`/teacher/assignments/${id}/start`, { method: "POST", token }),
  completeLesson: (token: string, assignmentId: string, lessonId: string) => request<TeacherAssignment>(`/teacher/assignments/${assignmentId}/lessons/${lessonId}/complete`, { method: "POST", token }),
  launchH5PActivity: (token: string, assignmentId: string, resourceId: string) => request<H5PLaunch>(`/teacher/assignments/${assignmentId}/h5p-activities/${resourceId}/launch`, { method: "POST", token }),
  recordH5PActivityCompletion: (token: string, assignmentId: string, resourceId: string, result: { statement_id: string; score_percentage: number | null; passed: boolean | null }) => request<H5PActivityAttempt>(`/teacher/assignments/${assignmentId}/h5p-activities/${resourceId}/attempts`, { method: "POST", token, body: result }),
  submitQuiz: (token: string, id: string, answers: Array<{ question_id: string; selected_option: number }>) => request<QuizAttempt>(`/teacher/assignments/${id}/quiz-attempts`, { method: "POST", token, body: { answers } }),
  completeAssignment: (token: string, id: string, completion_notes: string) => request<TeacherAssignment>(`/teacher/assignments/${id}/complete`, { method: "POST", token, body: { completion_notes } }),
};
