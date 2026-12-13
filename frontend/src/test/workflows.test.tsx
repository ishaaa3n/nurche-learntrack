import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import type { AdminProgressItem, ModuleRecord, TeacherAssignment, TeacherRecord, User } from "../api/types";
import { AuthProvider } from "../auth/AuthProvider";
import App from "../App";

const apiMock = vi.hoisted(() => ({
  login: vi.fn(),
  me: vi.fn(),
  logout: vi.fn(),
  adminDashboard: vi.fn(),
  teachers: vi.fn(),
  createTeacher: vi.fn(),
  updateTeacher: vi.fn(),
  modules: vi.fn(),
  createModule: vi.fn(),
  updateModule: vi.fn(),
  archiveModule: vi.fn(),
  restoreModule: vi.fn(),
  deleteModule: vi.fn(),
  uploadModuleResource: vi.fn(),
  uploadH5PActivity: vi.fn(),
  moduleResourceFile: vi.fn(),
  assignments: vi.fn(),
  createAssignments: vi.fn(),
  adminProgress: vi.fn(),
  teacherProgress: vi.fn(),
  teacherAssignments: vi.fn(),
  teacherAssignment: vi.fn(),
  startAssignment: vi.fn(),
  completeLesson: vi.fn(),
  launchH5PActivity: vi.fn(),
  recordH5PActivityCompletion: vi.fn(),
  submitQuiz: vi.fn(),
  completeAssignment: vi.fn(),
}));

vi.mock("../api/client", () => ({
  api: apiMock,
  ApiError: class ApiError extends Error {
    constructor(message: string, readonly status: number) {
      super(message);
    }
  },
  apiAssetUrl: (path: string) => `http://localhost:8000${path}`,
}));

vi.mock("h5p-standalone", () => ({
  default: class H5P {
    static externalDispatcher = { on: vi.fn(), off: vi.fn() };
  },
}));

const adminUser: User = {
  id: "admin-1",
  full_name: "Nurche Admin",
  email: "admin@example.com",
  role: "ADMIN",
  is_active: true,
};

const teacherUser: User = {
  id: "teacher-1",
  full_name: "Asha Teacher",
  email: "asha@example.com",
  role: "TEACHER",
  is_active: true,
};

function moduleRecord(overrides: Partial<ModuleRecord> = {}): ModuleRecord {
  return {
    id: "module-1",
    title: "Positive Classroom Routines",
    description: "Build supportive classroom routines.",
    category: "Classroom practice",
    difficulty_level: "BEGINNER",
    estimated_duration: 30,
    learning_objectives: ["Plan a transition routine"],
    content: "Model and practise the routine.",
    lessons: [{ id: "lesson-1", title: "Teach a Smooth Transition", content: "Model each step.", position: 0, resources: [] }],
    questions: [],
    passing_score: 70,
    practice_prompt: "Practise a transition routine with your class.",
    reflection_prompt: "What changed after you practised?",
    created_by: "admin-1",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    archived_at: null,
    ...overrides,
  };
}

function teacherAssignment(overrides: Partial<TeacherAssignment> = {}): TeacherAssignment {
  return {
    id: "assignment-1",
    module: moduleRecord(),
    assigned_at: "2026-12-01T00:00:00Z",
    due_date: "2027-01-01T00:00:00Z",
    status: "IN_PROGRESS",
    started_at: "2026-12-01T00:00:00Z",
    completed_at: null,
    overdue: false,
    completion_records: [],
    completed_lesson_ids: [],
    latest_quiz_attempt: null,
    h5p_completed_resource_ids: [],
    h5p_activity_attempts: [],
    ...overrides,
  };
}

function adminProgressItem(overrides: Partial<AdminProgressItem> = {}): AdminProgressItem {
  return {
    assignment_id: "assignment-1",
    teacher_id: "teacher-1",
    teacher_name: "Asha Teacher",
    module_id: "module-1",
    module_title: "Positive Classroom Routines",
    assigned_at: "2026-12-01T00:00:00Z",
    due_date: "2027-01-01T00:00:00Z",
    status: "IN_PROGRESS",
    completed_at: null,
    overdue: false,
    completion_records: [],
    completed_lessons: 1,
    total_lessons: 2,
    latest_quiz_score: null,
    quiz_passed: null,
    completed_h5p_activities: 0,
    total_h5p_activities: 0,
    latest_h5p_score: null,
    ...overrides,
  };
}

function renderApp(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function renderAdminPage(page: ReactNode, path = "/admin/dashboard") {
  sessionStorage.setItem("nurche.session", JSON.stringify({ accessToken: "admin-token", user: adminUser }));
  apiMock.me.mockResolvedValue(adminUser);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>{page}</AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function renderTeacherPage(path: string) {
  sessionStorage.setItem("nurche.session", JSON.stringify({ accessToken: "teacher-token", user: teacherUser }));
  apiMock.me.mockResolvedValue(teacherUser);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  Object.values(apiMock).forEach((mock) => mock.mockReset());
});

afterEach(() => cleanup());

describe("frontend training workflows", () => {
  it("signs an administrator in and opens the admin dashboard", async () => {
    const user = userEvent.setup();
    apiMock.login.mockResolvedValue({ access_token: "admin-token", token_type: "bearer", expires_in: 1800, user: adminUser });
    apiMock.me.mockResolvedValue(adminUser);
    apiMock.adminDashboard.mockResolvedValue({
      total_teachers: 3,
      total_modules: 2,
      total_assignments: 4,
      completed_assignments: 1,
      pending_assignments: 3,
      overall_completion_percentage: 25,
      recent_activities: [],
    });
    renderApp("/login");

    await user.type(screen.getByLabelText("Email"), "admin@example.com");
    await user.type(screen.getByLabelText("Password"), "secure-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: "Good morning, Nurche" })).toBeInTheDocument();
    expect(screen.getByText("Registered teachers")).toBeInTheDocument();
    expect(apiMock.login).toHaveBeenCalledWith("admin@example.com", "secure-password");
  });

  it("opens the add teacher popup and creates a teacher account", async () => {
    const user = userEvent.setup();
    apiMock.teachers.mockResolvedValue({ items: [], total: 0, offset: 0, limit: 100 });
    apiMock.createTeacher.mockResolvedValue({
      id: "teacher-2",
      full_name: "Maya Teacher",
      email: "maya@example.com",
      is_active: true,
      created_at: "2026-12-13T00:00:00Z",
      phone_number: null,
      department: "Primary",
      joining_date: null,
    });
    renderAdminPage(<App />, "/admin/teachers");
    await user.click(await screen.findByRole("button", { name: "Add teacher" }));

    const dialog = screen.getByRole("dialog", { name: "Create a teacher account" });
    await user.type(within(dialog).getByLabelText("Full name"), "Maya Teacher");
    await user.type(within(dialog).getByLabelText("Email"), "maya@example.com");
    await user.type(within(dialog).getByLabelText(/Temporary password/), "temporary-pass-12");
    await user.type(within(dialog).getByLabelText("Department (optional)"), "Primary");
    await user.click(within(dialog).getByRole("button", { name: "Create teacher" }));

    await waitFor(() => expect(apiMock.createTeacher).toHaveBeenCalledWith("admin-token", {
      full_name: "Maya Teacher",
      email: "maya@example.com",
      password: "temporary-pass-12",
      department: "Primary",
    }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("creates a structured module from the five-step authoring form", async () => {
    const user = userEvent.setup();
    apiMock.modules.mockResolvedValue({ items: [], total: 0, offset: 0, limit: 100 });
    apiMock.createModule.mockResolvedValue(moduleRecord());
    renderAdminPage(<App />, "/admin/modules");
    await user.click(await screen.findByRole("button", { name: /create your first module/i }));

    await user.type(screen.getByLabelText("Module title"), "Positive Classroom Routines");
    await user.type(screen.getByLabelText("Category"), "Classroom practice");
    await user.type(screen.getByLabelText("Estimated time (minutes)"), "30");
    await user.type(screen.getByLabelText("Short description"), "Build supportive classroom routines.");
    await user.type(screen.getByLabelText(/Learning objectives/), "Plan a transition routine");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    await user.type(screen.getByLabelText("Lesson title"), "Teach a Smooth Transition");
    await user.type(screen.getByLabelText("Lesson content"), "Model each step and practise the routine.");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(screen.getByRole("button", { name: "Continue without check" }));
    await user.type(screen.getByLabelText("Practical exercise"), "Practise a transition routine with your class.");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.type(screen.getByLabelText("Reflection prompt"), "What changed after you practised?");
    await user.click(screen.getByRole("button", { name: "Save training module" }));

    await waitFor(() => expect(apiMock.createModule).toHaveBeenCalledOnce());
    const payload = apiMock.createModule.mock.calls[0][1];
    expect(payload.title).toBe("Positive Classroom Routines");
    expect(payload.lessons).toHaveLength(1);
    expect(payload.lessons[0].title).toBe("Teach a Smooth Transition");
    expect(payload.questions).toEqual([]);
    expect(payload.practice_prompt).toContain("Practise a transition");
  }, 15000);

  it("assigns a module to selected teachers with a due date", async () => {
    const user = userEvent.setup();
    const teachers: TeacherRecord[] = [
      { id: "teacher-1", full_name: "Asha Teacher", email: "asha@example.com", is_active: true, created_at: "2026-12-01T00:00:00Z", phone_number: null, department: "Primary", joining_date: null },
    ];
    apiMock.teachers.mockResolvedValue({ items: teachers, total: 1, offset: 0, limit: 100 });
    apiMock.modules.mockResolvedValue({ items: [moduleRecord()], total: 1, offset: 0, limit: 100 });
    apiMock.assignments.mockResolvedValue({ items: [], total: 0, offset: 0, limit: 100 });
    apiMock.createAssignments.mockResolvedValue([]);
    renderAdminPage(<App />, "/admin/dashboard");
    await user.click(await screen.findByRole("link", { name: "Assignments" }));

    await user.click(await screen.findByRole("checkbox", { name: /Asha Teacher/ }));
    await user.click(screen.getByRole("checkbox", { name: /Positive Classroom Routines/ }));
    fireEvent.change(screen.getByLabelText("Due date"), { target: { value: "2027-01-15T15:00" } });
    await user.click(screen.getByRole("button", { name: "Assign selected training" }));

    await waitFor(() => expect(apiMock.createAssignments).toHaveBeenCalledOnce());
    expect(apiMock.createAssignments.mock.calls[0][1]).toEqual({
      teacher_ids: ["teacher-1"],
      module_ids: ["module-1"],
      due_date: new Date("2027-01-15T15:00").toISOString(),
    });
  });

  it("filters teacher progress and displays completion notes", async () => {
    const user = userEvent.setup();
    apiMock.adminProgress.mockResolvedValue({
      items: [
        adminProgressItem({ completion_records: [{ id: "record-1", completion_notes: "I practised this routine today.", submitted_at: "2026-12-02T00:00:00Z" }] }),
        adminProgressItem({ assignment_id: "assignment-2", teacher_id: "teacher-2", teacher_name: "Dev Teacher", module_title: "Positive Feedback", status: "COMPLETED", completed_at: "2026-12-02T00:00:00Z" }),
      ],
      module_statistics: [],
      total: 2,
      offset: 0,
      limit: 100,
    });
    renderAdminPage(<App />);
    await user.click(await screen.findByRole("link", { name: "Progress" }));

    expect(await screen.findByText("I practised this routine today.")).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox", { name: "Search by teacher or module" }), "Dev");

    expect(screen.getByText("Dev Teacher")).toBeInTheDocument();
    expect(screen.queryByText("Asha Teacher")).not.toBeInTheDocument();
  });

  it("lets a teacher complete a lesson and submit reflection notes", async () => {
    const user = userEvent.setup();
    let currentAssignment = teacherAssignment();
    apiMock.teacherAssignment.mockImplementation(async () => currentAssignment);
    apiMock.completeLesson.mockImplementation(async () => {
      currentAssignment = teacherAssignment({ completed_lesson_ids: ["lesson-1"] });
      return currentAssignment;
    });
    apiMock.completeAssignment.mockImplementation(async (_token: string, _id: string, notes: string) => {
      currentAssignment = teacherAssignment({
        status: "COMPLETED",
        completed_lesson_ids: ["lesson-1"],
        completed_at: "2026-12-02T00:00:00Z",
        completion_records: [{ id: "record-1", completion_notes: notes, submitted_at: "2026-12-02T00:00:00Z" }],
      });
      return currentAssignment;
    });
    renderTeacherPage("/teacher/training/assignment-1");

    await user.click(await screen.findByRole("button", { name: "Mark lesson complete" }));
    expect(await screen.findByText("Lesson complete")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Classroom practice/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.type(screen.getByLabelText("Practice notes and reflection"), "I practised a consistent transition cue.");
    await user.click(screen.getByRole("button", { name: "Submit and complete training" }));

    await waitFor(() => expect(apiMock.completeAssignment).toHaveBeenCalledWith(
      "teacher-token",
      "assignment-1",
      "I practised a consistent transition cue.",
    ));
    expect(await screen.findAllByText("Training complete")).toHaveLength(2);
    expect(screen.getByText("I practised a consistent transition cue.")).toBeInTheDocument();
  });
});
