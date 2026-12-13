import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, BookOpen, FileUp, Plus, UsersRound } from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { Button, Card, Input } from "../components/ui";
import { ModuleAuthoringForm } from "../components/ModuleAuthoringForm";
import type { ModuleRecord } from "../api/types";

function AdminPage({ eyebrow, title, description, action, children }: {
  eyebrow: string; title: string; description: string; action?: ReactNode; children: ReactNode;
}) {
  return <div className="dashboard-page admin-page"><div className="page-heading-row"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="page-subtitle">{description}</p></div>{action}</div>{children}</div>;
}

function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div className={`admin-notice ${error ? "admin-notice-error" : ""}`} role={error ? "alert" : "status"}>{children}</div>;
}

function AdminError({ error }: { error: unknown }) {
  return <Notice error>{error instanceof ApiError ? error.message : "Could not complete that action. Please try again."}</Notice>;
}

function ModuleResourceUploadPanel({ module, token }: { module: ModuleRecord; token: string }) {
  const client = useQueryClient();
  const [lessonId, setLessonId] = useState(module.lessons[0]?.id ?? "");
  const [resourceType, setResourceType] = useState<"VIDEO" | "PDF" | "PRESENTATION">("VIDEO");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [transcriptUrl, setTranscriptUrl] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const upload = useMutation({
    mutationFn: () => {
      if (!file) throw new Error("Choose a file to upload.");
      if (file.size > 50 * 1024 * 1024) throw new Error("Files must be 50 MB or smaller.");
      const data = new FormData();
      data.append("file", file);
      data.append("resource_type", resourceType);
      if (title.trim()) data.append("title", title.trim());
      if (transcriptUrl.trim()) data.append("transcript_url", transcriptUrl.trim());
      return api.uploadModuleResource(token, module.id, lessonId, data);
    },
    onSuccess: () => { void client.invalidateQueries({ queryKey: ["admin", "modules"] }); setFile(null); setTitle(""); setTranscriptUrl(""); if (fileInput.current) fileInput.current.value = ""; },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    upload.mutate();
  }
  if (!module.lessons.length) return <div className="module-upload-empty">Add a lesson before uploading materials.</div>;
  return <div className="module-upload-panel"><div className="module-upload-attached"><strong>Attached materials</strong>{module.lessons.map((lesson) => lesson.resources.map((resource) => <span key={resource.id}>{lesson.title}: {resource.title}{resource.original_filename ? ` · ${resource.original_filename}` : " · linked resource"}</span>))}</div><form className="module-upload-form" onSubmit={submit}>
    <label>Lesson<select value={lessonId} onChange={(event) => setLessonId(event.target.value)}>{module.lessons.map((lesson) => <option value={lesson.id} key={lesson.id}>{lesson.title}</option>)}</select></label>
    <label>File type<select value={resourceType} onChange={(event) => setResourceType(event.target.value as typeof resourceType)}><option value="VIDEO">Video</option><option value="PDF">PDF</option><option value="PRESENTATION">Presentation</option></select></label>
    <label>Display title (optional)<Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} placeholder="Defaults to the filename" /></label>
    <label className="module-upload-file">Choose file<Input ref={fileInput} type="file" accept={resourceType === "VIDEO" ? ".mp4,.webm,video/mp4,video/webm" : resourceType === "PDF" ? ".pdf,application/pdf" : ".ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"} onChange={(event) => setFile(event.target.files?.[0] ?? null)} required /></label>
    {resourceType === "VIDEO" && <label className="module-upload-transcript">Captions or transcript URL (optional)<Input type="url" value={transcriptUrl} onChange={(event) => setTranscriptUrl(event.target.value)} placeholder="https://…" /></label>}
    <div className="module-upload-submit"><small>MP4/WebM, PDF, PPT/PPTX · up to 50 MB</small><Button disabled={!file || upload.isPending}><FileUp size={15} />{upload.isPending ? "Uploading…" : "Upload material"}</Button></div>
  </form>{upload.isSuccess && <Notice>Material uploaded and available to assigned teachers.</Notice>}{upload.isError && <AdminError error={upload.error} />}</div>;
}

export function AdminTeachersPage() {
  const { accessToken } = useAuth();
  const client = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const teachers = useQuery({ queryKey: ["admin", "teachers"], queryFn: () => api.teachers(accessToken!), enabled: Boolean(accessToken) });
  const create = useMutation({ mutationFn: (data: { full_name: string; email: string; password: string; department?: string }) => api.createTeacher(accessToken!, data), onSuccess: () => { void client.invalidateQueries({ queryKey: ["admin", "teachers"] }); void client.invalidateQueries({ queryKey: ["admin", "dashboard"] }); setFormOpen(false); } });
  const toggle = useMutation({ mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) => api.updateTeacher(accessToken!, id, { is_active }), onSuccess: () => { void client.invalidateQueries({ queryKey: ["admin", "teachers"] }); } });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    create.mutate({ full_name: String(form.get("full_name")), email: String(form.get("email")), password: String(form.get("password")), department: String(form.get("department") || "") || undefined });
  }
  return <AdminPage eyebrow="PEOPLE" title="Teachers" description="Create teacher accounts and manage who can access training." action={<Button onClick={() => setFormOpen((open) => !open)}><Plus size={17} /> Add teacher</Button>}>
    {formOpen && <Card className="admin-form-card"><h2>Create a teacher account</h2><p>Share the temporary password with the teacher so they can sign in.</p><form className="admin-form-grid" onSubmit={submit}><label>Full name<Input name="full_name" required maxLength={160} /></label><label>Email<Input name="email" type="email" required /></label><label>Temporary password<Input name="password" type="password" minLength={12} required /><small>At least 12 characters</small></label><label>Department (optional)<Input name="department" maxLength={120} /></label><div className="admin-form-actions"><Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button><Button disabled={create.isPending}>{create.isPending ? "Creating…" : "Create teacher"}</Button></div></form>{create.isError && <AdminError error={create.error} />}</Card>}
    {toggle.isError && <AdminError error={toggle.error} />}
    {teachers.isLoading ? <div className="admin-loading">Loading teachers…</div> : teachers.isError ? <AdminError error={teachers.error} /> : <Card className="admin-table-card"><div className="admin-table-heading"><div><UsersRound size={18} /><strong>{teachers.data?.total ?? 0} teacher accounts</strong></div></div>{teachers.data?.items.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Teacher</th><th>Department</th><th>Joined</th><th>Status</th><th /></tr></thead><tbody>{teachers.data.items.map((teacher) => <tr key={teacher.id}><td><strong>{teacher.full_name}</strong><small>{teacher.email}</small></td><td>{teacher.department || "—"}</td><td>{new Date(teacher.created_at).toLocaleDateString()}</td><td><span className={`status-pill ${teacher.is_active ? "status-active" : "status-inactive"}`}>{teacher.is_active ? "Active" : "Inactive"}</span></td><td><Button variant="outline" className="small-action" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: teacher.id, is_active: !teacher.is_active })}>{teacher.is_active ? "Deactivate" : "Reactivate"}</Button></td></tr>)}</tbody></table></div> : <div className="admin-empty"><UsersRound size={25} /><strong>No teachers yet</strong><span>Add a teacher to start assigning training.</span></div>}</Card>}
  </AdminPage>;
}

export function AdminModulesPage() {
  const { accessToken } = useAuth(); const client = useQueryClient(); const [formOpen, setFormOpen] = useState(false);
  const modules = useQuery({ queryKey: ["admin", "modules"], queryFn: () => api.modules(accessToken!), enabled: Boolean(accessToken) });
  const create = useMutation({ mutationFn: (data: Parameters<typeof api.createModule>[1]) => api.createModule(accessToken!, data), onSuccess: () => { void client.invalidateQueries({ queryKey: ["admin", "modules"] }); void client.invalidateQueries({ queryKey: ["admin", "dashboard"] }); setFormOpen(false); } });
  const archive = useMutation({ mutationFn: (id: string) => api.deleteModule(accessToken!, id), onSuccess: () => { void client.invalidateQueries({ queryKey: ["admin", "modules"] }); void client.invalidateQueries({ queryKey: ["admin", "dashboard"] }); } });
  return <AdminPage eyebrow="LEARNING CONTENT" title="Training modules" description="Build the lessons teachers will use in their learning path." action={<Button onClick={() => setFormOpen((open) => !open)}><Plus size={17} /> Create module</Button>}>
    {formOpen && <ModuleAuthoringForm onSubmit={(data) => create.mutate(data)} onCancel={() => setFormOpen(false)} isPending={create.isPending} error={create.isError ? (create.error instanceof ApiError ? create.error.message : "Could not save the module. Try again.") : undefined} />}
    {archive.isError && <AdminError error={archive.error} />}
    {modules.isLoading ? <div className="admin-loading">Loading modules…</div> : modules.isError ? <AdminError error={modules.error} /> : <Card className="admin-table-card"><div className="admin-table-heading"><div><BookOpen size={18} /><strong>{modules.data?.total ?? 0} training modules</strong></div></div>{modules.data?.items.length ? <div className="admin-module-grid">{modules.data.items.map((module) => <article className="admin-module-card" key={module.id}><div className="admin-module-meta"><span>{module.category}</span><span>{module.estimated_duration} min</span></div><h2>{module.title}</h2><p>{module.description}</p><div className="admin-module-meta admin-module-counts"><span>{module.lessons.length} lessons</span><span>{module.questions.length} quiz questions</span></div><details className="module-resource-manager"><summary><FileUp size={15} /> Add or manage materials ({module.lessons.reduce((count, lesson) => count + lesson.resources.length, 0)})</summary>{accessToken && <ModuleResourceUploadPanel key={module.id} module={module} token={accessToken} />}</details><div className="admin-module-footer"><span>{module.difficulty_level.toLowerCase()}</span><Button variant="outline" className="small-action" disabled={archive.isPending} onClick={() => { if (window.confirm(`Archive “${module.title}”?`)) archive.mutate(module.id); }}><Archive size={14} /> Archive</Button></div></article>)}</div> : <div className="admin-empty"><BookOpen size={25} /><strong>No modules yet</strong><span>Create a learning module before assigning teacher training.</span></div>}</Card>}
  </AdminPage>;
}

export function AdminAssignmentsPage() {
  const { accessToken } = useAuth(); const client = useQueryClient();
  const teachers = useQuery({ queryKey: ["admin", "teachers"], queryFn: () => api.teachers(accessToken!), enabled: Boolean(accessToken) });
  const modules = useQuery({ queryKey: ["admin", "modules"], queryFn: () => api.modules(accessToken!), enabled: Boolean(accessToken) });
  const assignments = useQuery({ queryKey: ["admin", "assignments"], queryFn: () => api.assignments(accessToken!), enabled: Boolean(accessToken) });
  const create = useMutation({ mutationFn: (data: { teacher_ids: string[]; module_ids: string[]; due_date: string }) => api.createAssignments(accessToken!, data), onSuccess: () => { void client.invalidateQueries({ queryKey: ["admin", "assignments"] }); void client.invalidateQueries({ queryKey: ["admin", "dashboard"] }); void client.invalidateQueries({ queryKey: ["admin", "progress"] }); } });
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = new FormData(event.currentTarget); create.mutate({ teacher_ids: form.getAll("teacher_ids").map(String), module_ids: form.getAll("module_ids").map(String), due_date: new Date(String(form.get("due_date"))).toISOString() }); }
  const activeTeachers = teachers.data?.items.filter((teacher) => teacher.is_active) ?? [];
  return <AdminPage eyebrow="LEARNING PATHS" title="Assign training" description="Choose teachers, select modules and set a due date." action={<Link className="admin-secondary-link" to="/admin/modules">Manage modules</Link>}>
    <Card className="admin-form-card"><h2>New assignment</h2>{!activeTeachers.length || !modules.data?.items.length ? <Notice>Add at least one active teacher and one module before creating assignments. <Link to={!modules.data?.items.length ? "/admin/modules" : "/admin/teachers"}>Go to setup →</Link></Notice> : <form className="admin-form-grid" onSubmit={submit}><label>Teachers <small>Use Ctrl/⌘ to select multiple</small><select name="teacher_ids" multiple required size={Math.min(5, activeTeachers.length)}>{activeTeachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.full_name} · {teacher.email}</option>)}</select></label><label>Modules <small>Use Ctrl/⌘ to select multiple</small><select name="module_ids" multiple required size={Math.min(5, modules.data.items.length)}>{modules.data.items.map((module) => <option key={module.id} value={module.id}>{module.title}</option>)}</select></label><label>Due date<Input name="due_date" type="datetime-local" min={new Date().toISOString().slice(0, 16)} required /></label><div className="admin-form-actions"><Button disabled={create.isPending || teachers.isLoading || modules.isLoading}>{create.isPending ? "Assigning…" : "Assign selected training"}</Button></div></form>}{create.isError && <AdminError error={create.error} />}</Card>
    <Card className="admin-table-card"><div className="admin-table-heading"><div><BookOpen size={18} /><strong>Assigned training</strong></div><span>{assignments.data?.total ?? 0} assignments</span></div>{assignments.isLoading ? <div className="admin-loading">Loading assignments…</div> : assignments.isError ? <AdminError error={assignments.error} /> : assignments.data?.items.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Teacher</th><th>Module</th><th>Due date</th><th>Status</th></tr></thead><tbody>{assignments.data.items.map((item) => <tr key={item.id}><td><strong>{item.teacher_name}</strong></td><td>{item.module_title}</td><td>{new Date(item.due_date).toLocaleDateString()}</td><td><span className="status-pill">{item.status.toLowerCase().replace("_", " ")}</span></td></tr>)}</tbody></table></div> : <div className="admin-empty"><strong>No assignments yet</strong><span>Create the first learning path above.</span></div>}</Card>
  </AdminPage>;
}

export function AdminProgressPage() {
  const { accessToken } = useAuth();
  const progress = useQuery({ queryKey: ["admin", "progress"], queryFn: () => api.adminProgress(accessToken!), enabled: Boolean(accessToken) });
  return <AdminPage eyebrow="TEACHER READINESS" title="Training progress" description="See what teachers have started, completed and still need to do.">
    <Card className="admin-table-card"><div className="admin-table-heading"><div><UsersRound size={18} /><strong>Teacher progress</strong></div><span>{progress.data?.total ?? 0} assignments</span></div>{progress.isLoading ? <div className="admin-loading">Loading progress…</div> : progress.isError ? <AdminError error={progress.error} /> : progress.data?.items.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Teacher</th><th>Training module</th><th>Lessons</th><th>Knowledge check</th><th>Due date</th><th>Status</th><th>Completion notes</th></tr></thead><tbody>{progress.data.items.map((item) => <tr key={item.assignment_id}><td><strong>{item.teacher_name}</strong></td><td>{item.module_title}</td><td>{item.completed_lessons} / {item.total_lessons}</td><td>{item.latest_quiz_score === null ? "Not attempted" : `${item.latest_quiz_score}% · ${item.quiz_passed ? "Passed" : "Retry needed"}`}</td><td>{new Date(item.due_date).toLocaleDateString()}{item.overdue && <small className="overdue-note">Overdue</small>}</td><td><span className={`status-pill ${item.status === "COMPLETED" ? "status-active" : ""}`}>{item.status.toLowerCase().replace("_", " ")}</span></td><td>{item.completion_records.length ? item.completion_records.map((record) => <span className="completion-note" key={record.id}>{record.completion_notes || "Completed"}</span>) : "—"}</td></tr>)}</tbody></table></div> : <div className="admin-empty"><UsersRound size={25} /><strong>No training progress yet</strong><span>Assign modules to teachers to begin tracking readiness.</span><Link to="/admin/assignments">Assign training →</Link></div>}</Card>
  </AdminPage>;
}
