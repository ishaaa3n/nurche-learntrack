export type UserRole = "ADMIN" | "TEACHER";

export interface User {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
}

export interface AuthToken {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  user: User;
}

export interface AdminDashboardData {
  total_teachers: number;
  total_modules: number;
  total_assignments: number;
  completed_assignments: number;
  pending_assignments: number;
  overall_completion_percentage: number;
  recent_activities: Array<{
    teacher_id: string;
    teacher_name: string;
    module_title: string;
    activity: string;
    occurred_at: string;
  }>;
}

export interface TeacherModule {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty_level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  estimated_duration: number;
}

export interface TeacherAssignment {
  id: string;
  module: TeacherModule;
  due_date: string;
  status: "ASSIGNED" | "IN_PROGRESS" | "COMPLETED";
  overdue: boolean;
}

export interface TeacherProgressData {
  total_assigned: number;
  completed: number;
  pending: number;
  overdue: number;
  completion_percentage: number;
  upcoming_deadlines: Array<{
    assignment_id: string;
    module_title: string;
    due_date: string;
  }>;
}

export interface TeacherRecord {
  id: string;
  full_name: string;
  email: string;
  is_active: boolean;
  created_at: string;
  phone_number: string | null;
  department: string | null;
  joining_date: string | null;
}

export interface ModuleRecord extends TeacherModule {
  learning_objectives: string[];
  content: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface AdminAssignment {
  id: string;
  teacher_id: string;
  teacher_name: string;
  module_id: string;
  module_title: string;
  assigned_by: string;
  assigned_at: string;
  due_date: string;
  status: "ASSIGNED" | "IN_PROGRESS" | "COMPLETED";
  started_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
}

export interface AdminProgressItem {
  assignment_id: string;
  teacher_id: string;
  teacher_name: string;
  module_id: string;
  module_title: string;
  assigned_at: string;
  due_date: string;
  status: "ASSIGNED" | "IN_PROGRESS" | "COMPLETED";
  completed_at: string | null;
  overdue: boolean;
  completion_records: Array<{ id: string; completion_notes: string; submitted_at: string }>;
}
