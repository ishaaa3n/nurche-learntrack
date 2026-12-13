import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, BookOpen, Clock3, FileUp, MoreHorizontal, Plus, RotateCcw, Search, Trash2, UsersRound, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { Button, Card, Input } from "../components/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/interfaces-select";
import { ModuleAuthoringForm, type ModuleUploadDraft } from "../components/ModuleAuthoringForm";
import type { ModuleRecord, ModuleUpdatePayload } from "../api/types";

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

function pluralize(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function cleanModuleDescription(description: string) {
  return description.replace(/^\s*[-*•]\s+/gm, "").trim();
}

function moduleStatus(module: ModuleRecord): "DRAFT" | "PUBLISHED" | "ARCHIVED" {
  return module.archived_at ? "ARCHIVED" : "PUBLISHED";
}

type ModuleStatusFilter = "ACTIVE" | "ALL" | "PUBLISHED" | "DRAFT" | "ARCHIVED";
type ModuleSort = "UPDATED" | "TITLE" | "DURATION";

function ModuleResourceUploadPanel({ module, token }: { module: ModuleRecord; token: string }) {
  const client = useQueryClient();
  const [lessonId, setLessonId] = useState(module.lessons[0]?.id ?? "");
  const [resourceType, setResourceType] = useState<"VIDEO" | "PDF" | "PRESENTATION" | "H5P">("VIDEO");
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
      if (resourceType !== "H5P") data.append("resource_type", resourceType);
      if (title.trim()) data.append("title", title.trim());
      if (transcriptUrl.trim()) data.append("transcript_url", transcriptUrl.trim());
      return resourceType === "H5P"
        ? api.uploadH5PActivity(token, module.id, lessonId, data)
        : api.uploadModuleResource(token, module.id, lessonId, data);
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
    <label>Lesson<Select value={lessonId} onValueChange={setLessonId}><SelectTrigger aria-label="Lesson" className="w-full"><SelectValue /></SelectTrigger><SelectContent>{module.lessons.map((lesson) => <SelectItem value={lesson.id} key={lesson.id}>{lesson.title}</SelectItem>)}</SelectContent></Select></label>
    <label>File type<Select value={resourceType} onValueChange={(value) => setResourceType(value as typeof resourceType)}><SelectTrigger aria-label="File type" className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="VIDEO">Video</SelectItem><SelectItem value="PDF">PDF</SelectItem><SelectItem value="PRESENTATION">Presentation</SelectItem><SelectItem value="H5P">Interactive H5P activity</SelectItem></SelectContent></Select></label>
    <label>Display title (optional)<Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} placeholder="Defaults to the filename" /></label>
    <label className="module-upload-file">Choose file<Input ref={fileInput} type="file" accept={resourceType === "H5P" ? ".h5p,application/zip" : resourceType === "VIDEO" ? ".mp4,.webm,video/mp4,video/webm" : resourceType === "PDF" ? ".pdf,application/pdf" : ".ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"} onChange={(event) => setFile(event.target.files?.[0] ?? null)} required /></label>
    {resourceType === "VIDEO" && <label className="module-upload-transcript">Captions or transcript URL (optional)<Input type="url" value={transcriptUrl} onChange={(event) => setTranscriptUrl(event.target.value)} placeholder="https://…" /></label>}
    <div className="module-upload-submit"><small>{resourceType === "H5P" ? "H5P package with included libraries · up to 50 MB" : "MP4/WebM, PDF, PPT/PPTX · up to 50 MB"}</small><Button disabled={!file || upload.isPending}><FileUp size={15} />{upload.isPending ? "Uploading…" : resourceType === "H5P" ? "Upload activity" : "Upload material"}</Button></div>
  </form>{upload.isSuccess && <Notice>Material uploaded and available to assigned teachers.</Notice>}{upload.isError && <AdminError error={upload.error} />}</div>;
}

export function AdminTeachersPage() {
  const { accessToken } = useAuth();
  const client = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const teacherDialogRef = useRef<HTMLElement>(null);
  const teachers = useQuery({ queryKey: ["admin", "teachers"], queryFn: () => api.teachers(accessToken!), enabled: Boolean(accessToken) });
  const create = useMutation({ mutationFn: (data: { full_name: string; email: string; password: string; department?: string }) => api.createTeacher(accessToken!, data), onSuccess: () => { void client.invalidateQueries({ queryKey: ["admin", "teachers"] }); void client.invalidateQueries({ queryKey: ["admin", "dashboard"] }); setFormOpen(false); } });
  const toggle = useMutation({ mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) => api.updateTeacher(accessToken!, id, { is_active }), onSuccess: () => { void client.invalidateQueries({ queryKey: ["admin", "teachers"] }); } });
  useEffect(() => {
    if (!formOpen) return;
    const previousOverflow = document.body.style.overflow;
    const focusToRestore = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    teacherDialogRef.current?.querySelector<HTMLButtonElement>("[data-teacher-dialog-close]")?.focus();
    function handleDialogKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setFormOpen(false);
        return;
      }
      if (event.key !== "Tab" || !teacherDialogRef.current) return;
      const focusable = Array.from(teacherDialogRef.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex='-1'])"));
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("keydown", handleDialogKeyDown);
    return () => {
      document.removeEventListener("keydown", handleDialogKeyDown);
      document.body.style.overflow = previousOverflow;
      focusToRestore?.focus();
    };
  }, [formOpen]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    create.mutate({ full_name: String(form.get("full_name")), email: String(form.get("email")), password: String(form.get("password")), department: String(form.get("department") || "") || undefined });
  }
  return <AdminPage eyebrow="PEOPLE" title="Teachers" description="Create teacher accounts and manage who can access training." action={<Button onClick={() => setFormOpen(true)}><Plus size={17} /> Add teacher</Button>}>
    {toggle.isError && <AdminError error={toggle.error} />}
    {teachers.isLoading ? <div className="admin-loading">Loading teachers…</div> : teachers.isError ? <AdminError error={teachers.error} /> : <Card className="admin-table-card"><div className="admin-table-heading"><div><UsersRound size={18} /><strong>{teachers.data?.total ?? 0} teacher accounts</strong></div></div>{teachers.data?.items.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Teacher</th><th>Department</th><th>Joined</th><th>Status</th><th /></tr></thead><tbody>{teachers.data.items.map((teacher) => <tr key={teacher.id}><td><strong>{teacher.full_name}</strong><small>{teacher.email}</small></td><td>{teacher.department || "—"}</td><td>{new Date(teacher.created_at).toLocaleDateString()}</td><td><span className={`status-pill ${teacher.is_active ? "status-active" : "status-inactive"}`}>{teacher.is_active ? "Active" : "Inactive"}</span></td><td><Button variant="outline" className="small-action" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: teacher.id, is_active: !teacher.is_active })}>{teacher.is_active ? "Deactivate" : "Reactivate"}</Button></td></tr>)}</tbody></table></div> : <div className="admin-empty"><UsersRound size={25} /><strong>No teachers yet</strong><span>Add a teacher to start assigning training.</span></div>}</Card>}
    {formOpen && <div className="module-authoring-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}>
      <section ref={teacherDialogRef} className="module-authoring-dialog module-assignment-dialog" role="dialog" aria-modal="true" aria-labelledby="create-teacher-title" tabIndex={-1}>
        <Card className="admin-form-card module-assignment-card">
          <div className="module-dialog-heading"><div><p className="eyebrow">PEOPLE</p><h2 id="create-teacher-title">Create a teacher account</h2><p>Share the temporary password with the teacher so they can sign in.</p></div><button className="module-dialog-close" type="button" data-teacher-dialog-close aria-label="Close create teacher dialog" onClick={() => setFormOpen(false)}><X size={18} /></button></div>
          <form className="admin-form-grid" onSubmit={submit}>
            <label>Full name<Input name="full_name" required maxLength={160} /></label>
            <label>Email<Input name="email" type="email" required /></label>
            <label>Temporary password<Input name="password" type="password" minLength={12} required /><small>At least 12 characters</small></label>
            <label>Department (optional)<Input name="department" maxLength={120} /></label>
            <div className="admin-form-actions"><Button type="button" variant="ghost" onClick={() => setFormOpen(false)}>Cancel</Button><Button disabled={create.isPending}>{create.isPending ? "Creating..." : "Create teacher"}</Button></div>
          </form>
          {create.isError && <AdminError error={create.error} />}
        </Card>
      </section>
    </div>}
  </AdminPage>;
}

export function AdminModulesPage() {
  const { accessToken } = useAuth();
  const client = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [formDirty, setFormDirty] = useState(false);
  const [isSavingModule, setIsSavingModule] = useState(false);
  const [moduleSaveError, setModuleSaveError] = useState<string | null>(null);
  const [pendingModuleId, setPendingModuleId] = useState<string | null>(null);
  const completedModuleUploads = useRef(new Set<string>());
  const [editingModule, setEditingModule] = useState<ModuleRecord | null>(null);
  const [assigningModule, setAssigningModule] = useState<ModuleRecord | null>(null);
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<string[]>([]);
  const [teacherSearch, setTeacherSearch] = useState("");
  const [dueDate, setDueDate] = useState("");
  const moduleDialogRef = useRef<HTMLElement>(null);
  const statusTabsRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ModuleStatusFilter>("ACTIVE");
  const [sortBy, setSortBy] = useState<ModuleSort>("UPDATED");
  const modules = useQuery({ queryKey: ["admin", "modules"], queryFn: () => api.modules(accessToken!, true), enabled: Boolean(accessToken) });
  const teachers = useQuery({ queryKey: ["admin", "teachers"], queryFn: () => api.teachers(accessToken!), enabled: Boolean(accessToken && assigningModule) });
  const refreshModules = () => {
    void client.invalidateQueries({ queryKey: ["admin", "modules"] });
    void client.invalidateQueries({ queryKey: ["admin", "dashboard"] });
  };
  const create = useMutation({ mutationFn: (data: Parameters<typeof api.createModule>[1]) => api.createModule(accessToken!, data), onSuccess: refreshModules });
  const update = useMutation({ mutationFn: ({ id, data }: { id: string; data: ModuleUpdatePayload }) => api.updateModule(accessToken!, id, data), onSuccess: refreshModules });
  const archive = useMutation({ mutationFn: (id: string) => api.archiveModule(accessToken!, id), onSuccess: refreshModules });
  const restore = useMutation({ mutationFn: (id: string) => api.restoreModule(accessToken!, id), onSuccess: refreshModules });
  const permanentDelete = useMutation({ mutationFn: (id: string) => api.deleteModule(accessToken!, id), onSuccess: refreshModules });
  async function saveModuleAuthoring(data: ModuleUpdatePayload, uploads: ModuleUploadDraft[], moduleToEdit?: ModuleRecord) {
    if (!accessToken) return;
    setIsSavingModule(true);
    setModuleSaveError(null);
    try {
      const savedModule = moduleToEdit
        ? await update.mutateAsync({ id: moduleToEdit.id, data })
        : pendingModuleId
          ? await api.updateModule(accessToken, pendingModuleId, data)
          : await create.mutateAsync(data);
      if (!moduleToEdit && !pendingModuleId) setPendingModuleId(savedModule.id);
      for (const upload of uploads) {
        const lesson = savedModule.lessons[upload.lesson_index];
        if (!lesson) throw new Error(`Could not find Lesson ${upload.lesson_index + 1} for an attached file.`);
        const uploadKey = `${lesson.id}:${upload.resource_type}:${upload.file.name}:${upload.file.size}:${upload.file.lastModified}`;
        if (completedModuleUploads.current.has(uploadKey)) continue;
        const body = new FormData();
        body.append("file", upload.file);
        body.append("title", upload.file.name);
        if (upload.resource_type === "H5P") await api.uploadH5PActivity(accessToken, savedModule.id, lesson.id, body);
        else {
          body.append("resource_type", upload.resource_type);
          await api.uploadModuleResource(accessToken, savedModule.id, lesson.id, body);
        }
        completedModuleUploads.current.add(uploadKey);
      }
      await client.invalidateQueries({ queryKey: ["admin", "modules"] });
      await client.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      completedModuleUploads.current.clear();
      if (moduleToEdit) setEditingModule(null);
      else {
        setFormOpen(false);
        setFormDirty(false);
        setPendingModuleId(null);
      }
    } catch (error) {
      setModuleSaveError(error instanceof ApiError ? error.message : error instanceof Error ? error.message : "Could not save the module or upload its lesson files.");
    } finally {
      setIsSavingModule(false);
    }
  }
  const assign = useMutation({
    mutationFn: (data: { teacher_ids: string[]; module_ids: string[]; due_date: string }) => api.createAssignments(accessToken!, data),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["admin", "assignments"] });
      void client.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      void client.invalidateQueries({ queryKey: ["admin", "progress"] });
      setAssigningModule(null);
      setSelectedTeacherIds([]);
      setTeacherSearch("");
      setDueDate("");
    },
  });
  const allModules = modules.data?.items ?? [];
  const statusCounts = allModules.reduce<Record<"DRAFT" | "PUBLISHED" | "ARCHIVED", number>>((counts, module) => {
    counts[moduleStatus(module)] += 1;
    return counts;
  }, { DRAFT: 0, PUBLISHED: 0, ARCHIVED: 0 });
  const statusTabs: Array<{ value: ModuleStatusFilter; label: string; count: number }> = [
    { value: "ACTIVE", label: "Active", count: statusCounts.PUBLISHED + statusCounts.DRAFT },
    { value: "ALL", label: "All", count: allModules.length },
    { value: "PUBLISHED", label: "Published", count: statusCounts.PUBLISHED },
    { value: "DRAFT", label: "Draft", count: statusCounts.DRAFT },
    { value: "ARCHIVED", label: "Archived", count: statusCounts.ARCHIVED },
  ];
  const filteredModules = allModules.filter((module) => {
    const status = moduleStatus(module);
    const query = search.trim().toLowerCase();
    const matchesStatus = statusFilter === "ALL"
      || (statusFilter === "ACTIVE" ? status !== "ARCHIVED" : status === statusFilter);
    return matchesStatus
      && (!query || module.title.toLowerCase().includes(query) || module.category.toLowerCase().includes(query));
  });
  const visibleModules = [...filteredModules].sort((first, second) => {
    if (statusFilter === "ALL") {
      const archivedOrder = Number(Boolean(first.archived_at)) - Number(Boolean(second.archived_at));
      if (archivedOrder !== 0) return archivedOrder;
    }
    if (sortBy === "TITLE") return first.title.localeCompare(second.title);
    if (sortBy === "DURATION") return first.estimated_duration - second.estimated_duration;
    return second.updated_at.localeCompare(first.updated_at);
  });

  function closeCreateForm() {
    const prompt = pendingModuleId
      ? "This module is saved, but some lesson files may still need uploading. Close the editor?"
      : "Discard unsaved module changes?";
    if ((formDirty || pendingModuleId) && !window.confirm(prompt)) return false;
    setFormOpen(false);
    setFormDirty(false);
    setPendingModuleId(null);
    setModuleSaveError(null);
    completedModuleUploads.current.clear();
    return true;
  }

  const closeCreateFormRef = useRef(closeCreateForm);
  closeCreateFormRef.current = closeCreateForm;

  useEffect(() => {
    if (!formOpen && !editingModule && !assigningModule) return;
    const previousOverflow = document.body.style.overflow;
    const focusToRestore = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    moduleDialogRef.current?.querySelector<HTMLButtonElement>("[data-module-dialog-close]")?.focus();
    function handleDialogKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (formOpen) closeCreateFormRef.current();
        else if (editingModule) setEditingModule(null);
        else setAssigningModule(null);
        return;
      }
      if (event.key !== "Tab" || !moduleDialogRef.current) return;
      const focusable = Array.from(moduleDialogRef.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex='-1'])"))
        .filter((element) => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("keydown", handleDialogKeyDown);
    return () => {
      document.removeEventListener("keydown", handleDialogKeyDown);
      document.body.style.overflow = previousOverflow;
      focusToRestore?.focus();
    };
  }, [formOpen, editingModule, assigningModule]);

  function archiveModule(module: ModuleRecord) {
    if (window.confirm(`Archive “${module.title}”? Teachers will not be able to start new assignments from it.`)) archive.mutate(module.id);
  }

  function deleteModule(module: ModuleRecord) {
    if (window.confirm(`Permanently delete “${module.title}”? This cannot be undone.`)) permanentDelete.mutate(module.id);
  }

  const activeTeachers = teachers.data?.items.filter((teacher) => teacher.is_active) ?? [];
  const filteredTeachers = activeTeachers.filter((teacher) => {
    const query = teacherSearch.trim().toLowerCase();
    return !query || teacher.full_name.toLowerCase().includes(query) || teacher.email.toLowerCase().includes(query);
  });

  function submitAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assigningModule || !dueDate || selectedTeacherIds.length === 0) return;
    assign.mutate({
      teacher_ids: selectedTeacherIds,
      module_ids: [assigningModule.id],
      due_date: new Date(dueDate).toISOString(),
    });
  }

  function handleStatusTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % statusTabs.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + statusTabs.length) % statusTabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = statusTabs.length - 1;
    else return;
    event.preventDefault();
    setStatusFilter(statusTabs[nextIndex].value);
    statusTabsRef.current?.querySelectorAll<HTMLButtonElement>("[role='tab']")[nextIndex]?.focus();
  }

  return <div className="dashboard-page admin-page">
    <div className="admin-module-content">
      <div className="module-list-toolbar">
        <div className="module-list-count"><BookOpen size={18} /><strong>{pluralize(visibleModules.length, "training module")}</strong></div>
        <div className="module-list-controls">
          <label className="module-search"><span className="sr-only">Search modules by title or category</span><Search size={16} aria-hidden="true" /><Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search modules" /></label>
          <div className="module-filter-controls">
            <div className="module-status-tabs" role="tablist" aria-label="Filter modules by status" ref={statusTabsRef}>
              {statusTabs.map((tab, index) => <button type="button" id={`module-status-${tab.value.toLowerCase()}`} role="tab" aria-controls="module-results" aria-selected={statusFilter === tab.value} tabIndex={statusFilter === tab.value ? 0 : -1} className={`module-status-tab ${statusFilter === tab.value ? "is-selected" : ""}`} key={tab.value} onClick={() => setStatusFilter(tab.value)} onKeyDown={(event) => handleStatusTabKeyDown(event, index)}>{tab.label}<span>{tab.count}</span></button>)}
            </div>
            <div className="module-sort-select"><Select value={sortBy} onValueChange={(value) => setSortBy(value as ModuleSort)}><SelectTrigger aria-label="Sort modules" className="h-10 w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="UPDATED">Recently updated</SelectItem><SelectItem value="TITLE">Title A–Z</SelectItem><SelectItem value="DURATION">Duration</SelectItem></SelectContent></Select></div>
          </div>
          <span className="module-new-button-wrap"><Button className="module-new-button" onClick={() => { setPendingModuleId(null); completedModuleUploads.current.clear(); setModuleSaveError(null); setFormOpen(true); setEditingModule(null); }}><Plus size={16} /> New module</Button></span>
        </div>
      </div>
      {archive.isError && <AdminError error={archive.error} />}
      {restore.isError && <AdminError error={restore.error} />}
      {permanentDelete.isError && <AdminError error={permanentDelete.error} />}
      <div id="module-results" role="tabpanel" aria-labelledby={`module-status-${statusFilter.toLowerCase()}`}>
      {modules.isLoading ? <div className="admin-loading">Loading modules…</div> : modules.isError ? <AdminError error={modules.error} /> : visibleModules.length ? <div className="admin-module-grid">{visibleModules.map((module) => {
          const status = moduleStatus(module);
          const materialCount = module.lessons.reduce((count, lesson) => count + lesson.resources.length, 0);
          const canAssign = status === "PUBLISHED" && module.lessons.length > 0;
          return <article className="admin-module-card" key={module.id}>
            <div className="module-card-top"><div className="module-card-heading-meta"><span className="module-card-category">{module.category}</span><span className={`status-pill module-card-status ${status === "PUBLISHED" ? "status-active" : status === "ARCHIVED" ? "status-archived" : "status-draft"}`}>{status.toLowerCase()}</span></div><span className="module-card-duration"><Clock3 size={14} aria-hidden="true" /> {module.estimated_duration} min</span></div>
            <div className="module-card-title"><h2><button type="button" className="module-card-title-link" aria-label={`Open ${module.title} module`} disabled={status === "ARCHIVED"} onClick={() => setEditingModule(module)}>{module.title}</button></h2></div>
            <p className="module-card-description">{cleanModuleDescription(module.description)}</p>
            <div className="module-card-meta"><span className="module-difficulty-pill">{module.difficulty_level.toLowerCase()}</span><span className="module-card-separator">·</span><span>{pluralize(module.lessons.length, "lesson")}</span><span className="module-card-separator">·</span><span>{pluralize(module.questions.length, "quiz question")}</span><span className="module-card-separator">·</span>
              <details className="module-materials"><summary>{pluralize(materialCount, "material")}</summary>{accessToken && <ModuleResourceUploadPanel key={module.id} module={module} token={accessToken} />}</details>
            </div>
            <div className="module-card-footer"><Button variant="outline" className="module-card-action" disabled={status === "ARCHIVED"} title={status === "ARCHIVED" ? "Archived modules cannot be edited." : undefined} onClick={() => { if (!formOpen || closeCreateForm()) setEditingModule(module); }}>Edit</Button>{status === "ARCHIVED" ? <Button className="module-card-action" disabled={restore.isPending} onClick={() => restore.mutate(module.id)}><RotateCcw size={14} /> Restore</Button> : <Button className="module-card-action" disabled={!canAssign} title={!canAssign ? status !== "PUBLISHED" ? "Only published modules can be assigned." : "Add at least one lesson before assigning this module." : undefined} onClick={() => { assign.reset(); setSelectedTeacherIds([]); setTeacherSearch(""); setDueDate(""); setAssigningModule(module); }}>Assign</Button>}
              <details className="module-card-menu"><summary aria-label={`More actions for ${module.title}`}><MoreHorizontal size={20} /></summary><div className="module-card-menu-items" aria-label="Module actions">{status === "ARCHIVED" ? <button type="button" disabled={permanentDelete.isPending} onClick={() => deleteModule(module)}><Trash2 size={15} /> Delete</button> : <button type="button" disabled={archive.isPending} onClick={() => archiveModule(module)}><Archive size={15} /> Archive</button>}</div></details>
            </div>
          </article>;
        })}</div> : allModules.length ? <div className="module-filter-empty"><BookOpen size={25} /><div><strong>No modules match these filters.</strong><span>Try another status, sort order, or search term.</span></div><Button variant="outline" onClick={() => { setSearch(""); setStatusFilter("ACTIVE"); setSortBy("UPDATED"); }}>Clear filters</Button></div> : <div className="admin-empty"><BookOpen size={25} /><strong>No modules yet</strong><span>Create a learning module before assigning teacher training.</span><Button onClick={() => { setFormOpen(true); setEditingModule(null); }}><Plus size={16} /> Create your first module</Button></div>}
      </div>
      {update.isError && !editingModule && <AdminError error={update.error} />}
    </div>
    {editingModule && <div className="module-authoring-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingModule(null); }}>
      <section ref={moduleDialogRef} className="module-authoring-dialog module-edit-dialog" role="dialog" aria-modal="true" aria-labelledby={`edit-module-title-${editingModule.id}`} tabIndex={-1}>
        <ModuleAuthoringForm initialModule={editingModule} onCancel={() => setEditingModule(null)} onDirtyChange={() => undefined} onSubmit={(data, uploads) => { void saveModuleAuthoring(data, uploads, editingModule); }} isPending={isSavingModule || update.isPending} error={moduleSaveError ?? (update.isError ? update.error instanceof ApiError ? update.error.message : "Could not update this module." : undefined)} />
      </section>
    </div>}
    {assigningModule && <div className="module-authoring-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setAssigningModule(null); }}>
      <section ref={moduleDialogRef} className="module-authoring-dialog module-assignment-dialog" role="dialog" aria-modal="true" aria-labelledby={`assign-module-title-${assigningModule.id}`} tabIndex={-1}>
        <Card className="admin-form-card module-assignment-card">
          <div className="module-dialog-heading"><div><p className="eyebrow">ASSIGN TRAINING</p><h2 id={`assign-module-title-${assigningModule.id}`}>Choose teachers</h2><p>Assign <strong>{assigningModule.title}</strong> and set a due date.</p></div><button className="module-dialog-close" type="button" data-module-dialog-close aria-label="Close assign training dialog" onClick={() => setAssigningModule(null)}><X size={18} /></button></div>
          <form className="module-assignment-form" onSubmit={submitAssignment}>
            <label className="module-assignment-due-date">Due date and time<Input type="datetime-local" min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)} value={dueDate} onChange={(event) => setDueDate(event.target.value)} required /></label>
            <div className="module-teacher-picker">
              <div className="module-teacher-picker-heading"><strong>Active teachers</strong><span>{selectedTeacherIds.length} selected</span></div>
              <label className="module-teacher-search"><span className="sr-only">Search active teachers</span><Search size={16} aria-hidden="true" /><Input type="search" value={teacherSearch} onChange={(event) => setTeacherSearch(event.target.value)} placeholder="Search teachers" /></label>
              {teachers.isLoading ? <div className="admin-loading">Loading teachers…</div> : teachers.isError ? <AdminError error={teachers.error} /> : !activeTeachers.length ? <div className="module-teacher-empty">No active teachers are available to assign.</div> : filteredTeachers.length ? <div className="module-teacher-list">{filteredTeachers.map((teacher) => <label className="module-teacher-option" key={teacher.id}><input type="checkbox" checked={selectedTeacherIds.includes(teacher.id)} onChange={() => setSelectedTeacherIds((selected) => selected.includes(teacher.id) ? selected.filter((id) => id !== teacher.id) : [...selected, teacher.id])} /><span><strong>{teacher.full_name}</strong><small>{teacher.email}{teacher.department ? ` · ${teacher.department}` : ""}</small></span></label>)}</div> : <div className="module-teacher-empty">No teachers match this search.</div>}
            </div>
            {assign.isError && <AdminError error={assign.error} />}
            <div className="admin-form-actions"><Button type="button" variant="ghost" onClick={() => setAssigningModule(null)}>Cancel</Button><Button disabled={assign.isPending || teachers.isLoading || selectedTeacherIds.length === 0 || !dueDate}>{assign.isPending ? "Assigning…" : `Assign to ${selectedTeacherIds.length} ${selectedTeacherIds.length === 1 ? "teacher" : "teachers"}`}</Button></div>
          </form>
        </Card>
      </section>
    </div>}
    {formOpen && <div className="module-authoring-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeCreateForm(); }}>
      <section ref={moduleDialogRef} className="module-authoring-dialog" role="dialog" aria-modal="true" aria-labelledby="create-module-title" tabIndex={-1}>
        <ModuleAuthoringForm onSubmit={(data, uploads) => { void saveModuleAuthoring(data, uploads); }} onCancel={closeCreateForm} onDirtyChange={setFormDirty} isPending={isSavingModule || create.isPending} error={moduleSaveError ?? (create.isError ? (create.error instanceof ApiError ? create.error.message : "Could not save the module. Try again.") : undefined)} />
      </section>
    </div>}
  </div>;
}

export function AdminAssignmentsPage() {
  const { accessToken } = useAuth(); const client = useQueryClient();
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<string[]>([]);
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>([]);
  const teachers = useQuery({ queryKey: ["admin", "teachers"], queryFn: () => api.teachers(accessToken!), enabled: Boolean(accessToken) });
  const modules = useQuery({ queryKey: ["admin", "modules"], queryFn: () => api.modules(accessToken!), enabled: Boolean(accessToken) });
  const assignments = useQuery({ queryKey: ["admin", "assignments"], queryFn: () => api.assignments(accessToken!), enabled: Boolean(accessToken) });
  const create = useMutation({ mutationFn: (data: { teacher_ids: string[]; module_ids: string[]; due_date: string }) => api.createAssignments(accessToken!, data), onSuccess: () => { void client.invalidateQueries({ queryKey: ["admin", "assignments"] }); void client.invalidateQueries({ queryKey: ["admin", "dashboard"] }); void client.invalidateQueries({ queryKey: ["admin", "progress"] }); setSelectedTeacherIds([]); setSelectedModuleIds([]); } });
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!selectedTeacherIds.length || !selectedModuleIds.length) return; const form = new FormData(event.currentTarget); create.mutate({ teacher_ids: form.getAll("teacher_ids").map(String), module_ids: form.getAll("module_ids").map(String), due_date: new Date(String(form.get("due_date"))).toISOString() }); }
  const activeTeachers = teachers.data?.items.filter((teacher) => teacher.is_active) ?? [];
  return <AdminPage eyebrow="LEARNING PATHS" title="Assign training" description="Choose teachers, select modules and set a due date." action={<Link className="admin-secondary-link" to="/admin/modules">Manage modules</Link>}>
    <Card className="admin-form-card"><h2>New assignment</h2>{!activeTeachers.length || !modules.data?.items.length ? <Notice>Add at least one active teacher and one module before creating assignments. <Link to={!modules.data?.items.length ? "/admin/modules" : "/admin/teachers"}>Go to setup →</Link></Notice> : <form className="admin-form-grid" onSubmit={submit}>
      <fieldset className="admin-multi-select"><legend>Teachers</legend><small>Select one or more teachers</small><div className="admin-multi-select-options">{activeTeachers.map((teacher) => <label key={teacher.id}><input type="checkbox" name="teacher_ids" value={teacher.id} checked={selectedTeacherIds.includes(teacher.id)} onChange={() => setSelectedTeacherIds((selected) => selected.includes(teacher.id) ? selected.filter((id) => id !== teacher.id) : [...selected, teacher.id])} /><span>{teacher.full_name}<small>{teacher.email}</small></span></label>)}</div></fieldset>
      <fieldset className="admin-multi-select"><legend>Modules</legend><small>Select one or more modules</small><div className="admin-multi-select-options">{modules.data.items.map((module) => <label key={module.id}><input type="checkbox" name="module_ids" value={module.id} checked={selectedModuleIds.includes(module.id)} onChange={() => setSelectedModuleIds((selected) => selected.includes(module.id) ? selected.filter((id) => id !== module.id) : [...selected, module.id])} /><span>{module.title}<small>{module.category}</small></span></label>)}</div></fieldset>
      <label>Due date<Input name="due_date" type="datetime-local" min={new Date().toISOString().slice(0, 16)} required /></label><div className="admin-form-actions"><Button disabled={create.isPending || teachers.isLoading || modules.isLoading || !selectedTeacherIds.length || !selectedModuleIds.length}>{create.isPending ? "Assigning…" : "Assign selected training"}</Button></div></form>}{create.isError && <AdminError error={create.error} />}</Card>
    <Card className="admin-table-card"><div className="admin-table-heading"><div><BookOpen size={18} /><strong>Assigned training</strong></div><span>{assignments.data?.total ?? 0} assignments</span></div>{assignments.isLoading ? <div className="admin-loading">Loading assignments…</div> : assignments.isError ? <AdminError error={assignments.error} /> : assignments.data?.items.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Teacher</th><th>Module</th><th>Due date</th><th>Status</th></tr></thead><tbody>{assignments.data.items.map((item) => <tr key={item.id}><td><strong>{item.teacher_name}</strong></td><td>{item.module_title}</td><td>{new Date(item.due_date).toLocaleDateString()}</td><td><span className="status-pill">{item.status.toLowerCase().replace("_", " ")}</span></td></tr>)}</tbody></table></div> : <div className="admin-empty"><strong>No assignments yet</strong><span>Create the first learning path above.</span></div>}</Card>
  </AdminPage>;
}

export function AdminProgressPage() {
  const { accessToken } = useAuth();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ASSIGNED" | "IN_PROGRESS" | "COMPLETED" | "OVERDUE">("ALL");
  const progress = useQuery({ queryKey: ["admin", "progress"], queryFn: () => api.adminProgress(accessToken!), enabled: Boolean(accessToken) });
  const filteredItems = (progress.data?.items ?? []).filter((item) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || item.teacher_name.toLowerCase().includes(query) || item.module_title.toLowerCase().includes(query);
    const matchesStatus = statusFilter === "ALL"
      || (statusFilter === "OVERDUE" ? item.overdue : item.status === statusFilter);
    return matchesSearch && matchesStatus;
  });
  function clearFilters() { setSearch(""); setStatusFilter("ALL"); }
  return <AdminPage eyebrow="TEACHER READINESS" title="Training progress" description="See what teachers have started, completed and still need to do.">
    <Card className="admin-table-card">
      <div className="admin-table-heading"><div><UsersRound size={18} /><strong>Teacher progress</strong></div><span>{filteredItems.length} of {progress.data?.total ?? 0} assignments</span></div>
      <div className="progress-filter-toolbar">
        <label className="progress-filter-search"><span className="sr-only">Search by teacher or module</span><Search size={16} aria-hidden="true" /><Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search teachers or modules" /></label>
        <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}><SelectTrigger aria-label="Filter progress by status" className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ALL">All statuses</SelectItem><SelectItem value="ASSIGNED">Assigned</SelectItem><SelectItem value="IN_PROGRESS">In progress</SelectItem><SelectItem value="COMPLETED">Completed</SelectItem><SelectItem value="OVERDUE">Overdue</SelectItem></SelectContent></Select>
      </div>
      {progress.isLoading ? <div className="admin-loading">Loading progress…</div> : progress.isError ? <AdminError error={progress.error} /> : progress.data?.items.length ? filteredItems.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Teacher</th><th>Training module</th><th>Lessons</th><th>Knowledge check</th><th>H5P activities</th><th>Due date</th><th>Status</th><th>Completion notes</th></tr></thead><tbody>{filteredItems.map((item) => <tr key={item.assignment_id}><td><strong>{item.teacher_name}</strong></td><td>{item.module_title}</td><td>{item.completed_lessons} / {item.total_lessons}</td><td>{item.latest_quiz_score === null ? "Not attempted" : `${item.latest_quiz_score}% · ${item.quiz_passed ? "Passed" : "Retry needed"}`}</td><td>{item.total_h5p_activities ? `${item.completed_h5p_activities} / ${item.total_h5p_activities}${item.latest_h5p_score !== null ? ` · ${item.latest_h5p_score}%` : ""}` : "—"}</td><td>{new Date(item.due_date).toLocaleDateString()}{item.overdue && <small className="overdue-note">Overdue</small>}</td><td><span className={`status-pill ${item.status === "COMPLETED" ? "status-active" : ""}`}>{item.status.toLowerCase().replace("_", " ")}</span></td><td>{item.completion_records.length ? item.completion_records.map((record) => <span className="completion-note" key={record.id}>{record.completion_notes || "Completed"}</span>) : "—"}</td></tr>)}</tbody></table></div> : <div className="admin-empty"><strong>No progress matches these filters</strong><span>Try a different search or status.</span><Button variant="outline" onClick={clearFilters}>Clear filters</Button></div> : <div className="admin-empty"><UsersRound size={25} /><strong>No training progress yet</strong><span>Assign modules to teachers to begin tracking readiness.</span><Link to="/admin/assignments">Assign training →</Link></div>}
    </Card>
  </AdminPage>;
}
