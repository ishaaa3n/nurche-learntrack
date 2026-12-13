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
  learning_objectives: string[];
  content: string;
  lessons: ModuleLesson[];
  questions: ModuleQuestion[];
  passing_score: number;
  practice_prompt: string | null;
  reflection_prompt: string | null;
}

export interface ModuleResource {
  id: string;
  title: string;
  resource_type: "VIDEO" | "PDF" | "PRESENTATION" | "LINK" | "H5P";
  url: string | null;
  transcript_url: string | null;
  original_filename: string | null;
  content_type: string | null;
  file_size: number | null;
  position: number;
}

export interface ModuleLesson {
  id: string;
  title: string;
  content: string;
  position: number;
  resources: ModuleResource[];
}

export interface ModuleQuestion {
  id: string;
  prompt: string;
  options: string[];
  explanation: string;
  position: number;
}

export interface AdminModuleQuestion extends ModuleQuestion {
  correct_option: number;
}

export interface AdminModule extends Omit<TeacherModule, "questions"> {
  questions: AdminModuleQuestion[];
  created_by: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface ModuleCreatePayload {
  title: string;
  description: string;
  learning_objectives: string[];
  content: string;
  category: string;
  difficulty_level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  estimated_duration: number;
  lessons: Array<{ id?: string; title: string; content: string; resources: Array<{ id?: string; title: string; resource_type: ModuleResource["resource_type"]; url: string; transcript_url: string | null }> }>;
  questions: Array<{ id?: string; prompt: string; options: string[]; correct_option: number; explanation: string }>;
  passing_score: number;
  practice_prompt: string | null;
  reflection_prompt: string | null;
}

export type ModuleUpdatePayload = ModuleCreatePayload;

export interface QuizAttempt {
  id: string;
  score_percentage: number;
  passed: boolean;
  submitted_at: string;
  feedback: Array<{ question_id: string; selected_option: number; correct: boolean; explanation: string }>;
}

export interface TeacherAssignment {
  id: string;
  module: TeacherModule;
  assigned_at: string;
  due_date: string;
  status: "ASSIGNED" | "IN_PROGRESS" | "COMPLETED";
  started_at: string | null;
  completed_at: string | null;
  overdue: boolean;
  completion_records: Array<{ id: string; completion_notes: string; submitted_at: string }>;
  completed_lesson_ids: string[];
  latest_quiz_attempt: QuizAttempt | null;
  h5p_completed_resource_ids: string[];
  h5p_activity_attempts: H5PActivityAttempt[];
}

export interface H5PActivityAttempt {
  id: string;
  resource_id: string;
  score_percentage: number | null;
  passed: boolean | null;
  submitted_at: string;
}

export interface H5PLaunch {
  resource_id: string;
  title: string;
  content_url: string;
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

export interface ModuleRecord extends Omit<TeacherModule, "questions"> {
  questions: AdminModuleQuestion[];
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
  completed_lessons: number;
  total_lessons: number;
  latest_quiz_score: number | null;
  quiz_passed: boolean | null;
  completed_h5p_activities: number;
  total_h5p_activities: number;
  latest_h5p_score: number | null;
}
