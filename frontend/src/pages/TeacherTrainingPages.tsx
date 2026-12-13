import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, BookOpen, Check, ChevronLeft, ChevronRight, CircleCheck, Clock3, FileText, List, PlayCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { H5P, type H5PXAPIEvent } from "h5p-standalone";
import frameJs from "h5p-standalone/dist/frame.bundle.js?url";
import frameCss from "h5p-standalone/dist/styles/h5p.css?url";
import { api, apiAssetUrl, ApiError } from "../api/client";
import type { H5PLaunch, ModuleResource, TeacherAssignment } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { Button, Card } from "../components/ui";

function PageError({ error }: { error: unknown }) {
  return <Card className="load-error"><div><strong>We couldn’t open this training.</strong><p>{error instanceof ApiError ? error.message : "Please try again."}</p></div><Link to="/teacher/training">Back to my training</Link></Card>;
}

function lessonPercent(assignment: TeacherAssignment) {
  if (assignment.status === "COMPLETED") return 100;
  const total = assignment.module.lessons.length;
  return total ? Math.round(assignment.completed_lesson_ids.length / total * 100) : 0;
}

function assignmentState(assignment: TeacherAssignment) {
  if (assignment.status === "COMPLETED") return "Completed";
  if (assignment.overdue) return "Overdue";
  return assignment.status === "IN_PROGRESS" ? "In progress" : "Ready to start";
}

export function TeacherTrainingListPage() {
  const { accessToken } = useAuth();
  const assignments = useQuery({ queryKey: ["teacher", "assignments"], queryFn: () => api.teacherAssignments(accessToken!), enabled: Boolean(accessToken) });
  return <div className="dashboard-page teacher-learning-page">
    <div className="page-heading-row"><div><p className="eyebrow">YOUR LEARNING PATH</p><h1>My training</h1><p className="page-subtitle">Open an assigned module and continue from where you left off.</p></div><Link className="admin-secondary-link" to="/teacher/dashboard"><ArrowLeft size={15} /> Overview</Link></div>
    {assignments.isLoading ? <div className="admin-loading">Loading your training…</div> : assignments.isError ? <PageError error={assignments.error} /> : assignments.data?.length ? <div className="teacher-module-grid">{assignments.data.map((assignment) => <Link className="teacher-module-card" to={`/teacher/training/${assignment.id}`} key={assignment.id}>
      <div className="teacher-module-card-top"><span className="module-category">{assignment.module.category}</span><span className={`status-pill ${assignment.status === "COMPLETED" ? "status-active" : assignment.overdue ? "status-inactive" : ""}`}>{assignmentState(assignment)}</span></div>
      <h2>{assignment.module.title}</h2><p>{assignment.module.description}</p>
      <div className="teacher-module-progress"><div><span>Lesson progress</span><strong>{lessonPercent(assignment)}%</strong></div><span className="teacher-module-progress-track"><i style={{ width: `${lessonPercent(assignment)}%` }} /></span></div>
      <div className="teacher-module-card-footer"><span><Clock3 size={14} /> {assignment.module.estimated_duration} min · Due {new Date(assignment.due_date).toLocaleDateString()}</span><span className="teacher-module-open">{assignment.status === "COMPLETED" ? "Review" : "Open module"} <ArrowUpRight size={15} /></span></div>
    </Link>)}</div> : <Card className="admin-empty teacher-training-empty"><BookOpen size={25} /><strong>No training assigned yet</strong><span>Your administrator’s assignments will appear here.</span></Card>}
  </div>;
}

function ResourceLink({ resource, assignmentId, refresh, attempt }: { resource: ModuleResource; assignmentId: string; refresh: () => void; attempt?: TeacherAssignment["h5p_activity_attempts"][number] }) {
  if (resource.resource_type === "H5P") return <H5PActivity resource={resource} assignmentId={assignmentId} refresh={refresh} attempt={attempt} />;
  return <StandardResourceLink resource={resource} />;
}

function H5PActivity({ resource, assignmentId, refresh, attempt }: { resource: ModuleResource; assignmentId: string; refresh: () => void; attempt?: TeacherAssignment["h5p_activity_attempts"][number] }) {
  const { accessToken } = useAuth();
  const [launch, setLaunch] = useState<H5PLaunch | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resultError, setResultError] = useState("");
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!launch || !container.current || !accessToken) return;
    let active = true;
    const onXapi = (event: H5PXAPIEvent) => {
      const statement = event.data?.statement;
      const verbParts = statement?.verb?.id?.split("/") ?? [];
      const verb = verbParts[verbParts.length - 1];
      if (!statement || (verb !== "completed" && statement.result?.completion !== true)) return;
      const score = statement.result?.score;
      const percentage = score && typeof score.raw === "number" && typeof score.max === "number" && score.max > 0
        ? Math.round(score.raw / score.max * 1000) / 10
        : null;
      void api.recordH5PActivityCompletion(accessToken, assignmentId, resource.id, {
        statement_id: statement.id || crypto.randomUUID(),
        score_percentage: percentage,
        passed: typeof statement.result?.success === "boolean" ? statement.result.success : null,
      }).then(() => { if (active) { setResultError(""); refresh(); } }).catch((cause: unknown) => {
        if (active) setResultError(cause instanceof ApiError ? cause.message : "Could not save this activity result.");
      });
    };
    void (async () => {
      try {
        await new H5P(container.current!, {
          id: `${assignmentId}-${resource.id}`,
          h5pJsonPath: apiAssetUrl(launch.content_url),
          frameJs,
          frameCss,
          fullScreen: true,
        });
        if (active) H5P.externalDispatcher.on("xAPI", onXapi);
      } catch {
        if (active) setError("This H5P package could not be opened. Check that it includes all required libraries.");
      }
    })();
    return () => { active = false; H5P.externalDispatcher.off("xAPI", onXapi); };
  }, [accessToken, assignmentId, launch, refresh, resource.id]);
  async function openActivity() {
    if (!accessToken) return;
    setLoading(true);
    setError("");
    try { setLaunch(await api.launchH5PActivity(accessToken, assignmentId, resource.id)); }
    catch (cause) { setError(cause instanceof ApiError ? cause.message : "Could not open this activity."); }
    finally { setLoading(false); }
  }
  return <div className="lesson-resource h5p-activity">
    <div className="lesson-resource-header"><BookOpen size={17} /><span><strong>{resource.title}</strong><small>Interactive H5P activity{attempt?.score_percentage !== null && attempt?.score_percentage !== undefined ? ` · Latest score ${attempt.score_percentage}%` : ""}</small></span>
      {attempt ? <span className="lesson-complete-label"><CircleCheck size={16} /> Activity complete</span> : !launch && <button className="lesson-resource-action" type="button" onClick={() => void openActivity()} disabled={loading}>{loading ? "Loading…" : "Start activity"}</button>}
    </div>
    {error && <span className="lesson-resource-error" role="alert">{error}</span>}
    {resultError && <span className="lesson-resource-error" role="alert">{resultError}</span>}
    {launch && <div className="h5p-player" ref={container} />}
  </div>;
}

function StandardResourceLink({ resource }: { resource: ModuleResource }) {
  const { accessToken } = useAuth();
  const [source, setSource] = useState<string | null>(resource.url);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => { if (source?.startsWith("blob:")) URL.revokeObjectURL(source); }, [source]);
  const Icon = resource.resource_type === "VIDEO" ? PlayCircle : FileText;
  async function loadResource() {
    if (source || !accessToken) return;
    setLoading(true);
    setError("");
    try {
      const blob = await api.moduleResourceFile(accessToken, resource.id);
      setSource(URL.createObjectURL(blob));
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not load this resource.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (resource.resource_type === "VIDEO" && !resource.url) void loadResource();
  }, [resource.id]);
  const inlineVideo = resource.resource_type === "VIDEO" && source;
  const inlinePdf = resource.resource_type === "PDF" && source;
  const isVideo = resource.resource_type === "VIDEO";
  const vttCaptions = resource.transcript_url && /\.vtt(?:$|\?)/i.test(resource.transcript_url);
  return <div className="lesson-resource">
    <div className="lesson-resource-header"><Icon size={17} /><span><strong>{resource.title}</strong><small>{resource.original_filename || resource.resource_type.toLowerCase()}{resource.file_size ? ` · ${(resource.file_size / 1024 / 1024).toFixed(1)} MB` : ""}</small></span>
      {!isVideo && (resource.url ? <a className="lesson-resource-action" href={resource.url} target="_blank" rel="noopener noreferrer">Open <ArrowUpRight size={14} /></a> : resource.resource_type === "PRESENTATION" ? source ? <a className="lesson-resource-action" href={source} download={resource.original_filename || resource.title}>Download <ArrowUpRight size={14} /></a> : <button className="lesson-resource-action" type="button" onClick={() => void loadResource()} disabled={loading}>{loading ? "Loading…" : "Download"}</button> : source ? <button className="lesson-resource-action" type="button" onClick={() => setSource(null)}>Close preview</button> : <button className="lesson-resource-action" type="button" onClick={() => void loadResource()} disabled={loading}>{loading ? "Loading…" : "Preview"}</button>)}
    </div>
    {isVideo && (inlineVideo ? <video className="lesson-resource-video" aria-label={resource.title} controls preload="metadata" crossOrigin="anonymous" src={source}>{vttCaptions && <track kind="captions" src={resource.transcript_url!} srcLang="en" label="Captions" default />}</video> : <div className="lesson-resource-video-loading" role="status">{loading ? "Loading video…" : "Video is unavailable."}</div>)}
    {inlinePdf && <iframe className="lesson-resource-pdf" title={resource.title} src={source} />}
    {resource.transcript_url && !vttCaptions && <a className="lesson-transcript-link" href={resource.transcript_url} target="_blank" rel="noopener noreferrer">Open transcript or captions</a>}
    {error && <span className="lesson-resource-error" role="alert">{error}</span>}
  </div>;
}

type CoursePlayerStep =
  | { type: "lesson"; title: string; lesson: TeacherAssignment["module"]["lessons"][number] }
  | { type: "practice"; title: string }
  | { type: "quiz"; title: string }
  | { type: "reflection"; title: string };

export function TeacherCoursePlayerPage() {
  const { assignmentId = "" } = useParams();
  const { accessToken } = useAuth();
  const client = useQueryClient();
  const [activeStep, setActiveStep] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(() => window.matchMedia("(min-width: 701px)").matches);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const [showTranscript, setShowTranscript] = useState(false);
  const assignment = useQuery({ queryKey: ["teacher", "assignment", assignmentId], queryFn: () => api.teacherAssignment(accessToken!, assignmentId), enabled: Boolean(accessToken && assignmentId) });
  const refresh = useCallback(() => {
    void client.invalidateQueries({ queryKey: ["teacher", "assignment", assignmentId] });
    void client.invalidateQueries({ queryKey: ["teacher", "assignments"] });
    void client.invalidateQueries({ queryKey: ["teacher", "dashboard"] });
  }, [client, assignmentId]);
  const start = useMutation({ mutationFn: () => api.startAssignment(accessToken!, assignmentId), onSuccess: refresh });
  const completeLesson = useMutation({ mutationFn: (lessonId: string) => api.completeLesson(accessToken!, assignmentId, lessonId), onSuccess: refresh });
  const submitQuiz = useMutation({ mutationFn: () => api.submitQuiz(accessToken!, assignmentId, Object.entries(answers).map(([question_id, selected_option]) => ({ question_id, selected_option }))), onSuccess: refresh });
  const complete = useMutation({ mutationFn: (completionNotes: string) => api.completeAssignment(accessToken!, assignmentId, completionNotes), onSuccess: refresh });

  useEffect(() => {
    setActiveStep(0);
    setAnswers({});
    setNotes("");
    setShowTranscript(false);
  }, [assignmentId]);

  if (assignment.isLoading) return <div className="course-player-loading">Loading your course…</div>;
  if (assignment.isError || !assignment.data) return <PageError error={assignment.error} />;

  const current = assignment.data;
  const module = current.module;
  const steps: CoursePlayerStep[] = [
    ...module.lessons.map((lesson) => ({ type: "lesson" as const, title: lesson.title, lesson })),
    ...(module.practice_prompt ? [{ type: "practice" as const, title: "Classroom practice" }] : []),
    ...(module.questions.length ? [{ type: "quiz" as const, title: "Knowledge check" }] : []),
    { type: "reflection", title: "Reflection" },
  ];
  const selectedIndex = Math.min(activeStep, steps.length - 1);
  const selected = steps[selectedIndex];
  const allLessonsDone = module.lessons.every((lesson) => current.completed_lesson_ids.includes(lesson.id));
  const quizPassed = !module.questions.length || current.latest_quiz_attempt?.passed === true;
  const lessonProgress = lessonPercent(current);
  const canComplete = allLessonsDone && quizPassed;
  const completedCount = current.status === "COMPLETED"
    ? steps.length
    : current.completed_lesson_ids.length + (quizPassed && module.questions.length ? 1 : 0);

  function submitAnswers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (Object.keys(answers).length === module.questions.length) submitQuiz.mutate();
  }

  function submitNotes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    complete.mutate(notes);
  }

  function selectStep(index: number) {
    setActiveStep(Math.max(0, Math.min(index, steps.length - 1)));
    setShowTranscript(false);
  }

  return <div className={`course-player-page ${sidebarOpen ? "course-player-sidebar-open" : "course-player-sidebar-closed"}`}>
    <header className="course-player-topbar">
      <div className="course-player-brand-row">
        <Link className="course-player-brand" to="/teacher/training"><img src="/images/logo.png" alt="Nurche" /><span>Learning</span></Link>
        <span className="course-player-breadcrumb-divider">/</span>
        <span className="course-player-category">{module.category}</span>
        <span className="course-player-breadcrumb-divider">/</span>
        <span className="course-player-module-name" title={module.title}>{module.title}</span>
      </div>
      <div className="course-player-top-actions">
        <div className="course-player-step-arrows"><button className="course-player-icon-button" type="button" aria-label="Previous section" onClick={() => selectStep(selectedIndex - 1)} disabled={selectedIndex === 0}><ChevronLeft size={20} /></button><button className="course-player-icon-button" type="button" aria-label="Next section" onClick={() => selectStep(selectedIndex + 1)} disabled={selectedIndex === steps.length - 1}><ChevronRight size={20} /></button></div>
        <button className="course-player-syllabus-toggle" type="button" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)}><List size={16} /> Syllabus</button>
      </div>
    </header>

    <div className="course-player-body">
      <aside className={`course-player-syllabus ${sidebarOpen ? "is-open" : ""}`} aria-label="Course syllabus">
        <div className="course-player-syllabus-heading"><p>YOUR TRAINING</p><h1>{module.title}</h1><span>{module.lessons.length} {module.lessons.length === 1 ? "lesson" : "lessons"}{module.questions.length ? ` · ${module.questions.length} knowledge check ${module.questions.length === 1 ? "question" : "questions"}` : ""}</span></div>
        <nav className="course-player-step-list" aria-label="Course sections">{steps.map((step, index) => {
          const lessonDone = step.type === "lesson" && current.completed_lesson_ids.includes(step.lesson.id);
          const stepIcon = lessonDone ? <Check size={15} /> : step.type === "lesson" ? <PlayCircle size={15} /> : step.type === "quiz" ? <CircleCheck size={15} /> : step.type === "practice" ? <BookOpen size={15} /> : <FileText size={15} />;
          return <button type="button" key={step.type === "lesson" ? step.lesson.id : step.type} className={`course-player-step ${selectedIndex === index ? "is-selected" : ""} ${lessonDone ? "is-complete" : ""}`} onClick={() => selectStep(index)} aria-current={selectedIndex === index ? "step" : undefined}>
            <span className="course-player-step-icon">{stepIcon}</span><span className="course-player-step-copy"><strong>{step.title}</strong><small>{step.type === "lesson" ? `${step.lesson.resources.length ? step.lesson.resources.map((resource) => resource.resource_type).join(" · ") : "Reading"} · Lesson ${module.lessons.findIndex((lesson) => lesson.id === step.lesson.id) + 1}` : step.type === "practice" ? "Try it in your classroom" : step.type === "quiz" ? `${module.questions.length} ${module.questions.length === 1 ? "question" : "questions"}` : current.status === "COMPLETED" ? "Submitted" : "Final step"}</small></span>
          </button>;
        })}</nav>
        <div className="course-player-progress-panel"><div className="course-player-progress-label"><span>Course progress</span><strong>{lessonProgress}%</strong></div><div className="course-player-progress-track"><span style={{ width: `${lessonProgress}%` }} /></div><div className="course-player-progress-footer"><span>{completedCount} of {steps.length} sections</span><span>{current.status === "COMPLETED" ? "Complete" : "In progress"}</span></div></div>
        <div className="course-player-sidebar-footer"><Link to="/teacher/training"><ArrowLeft size={16} /> My training</Link><span>{current.status === "COMPLETED" ? "Training complete" : `Due ${new Date(current.due_date).toLocaleDateString()}`}</span></div>
      </aside>

      <main className="course-player-main">
        <div className="course-player-content">
          <div className="course-player-main-heading"><div><p className="course-player-eyebrow">{selected.type === "lesson" ? `LESSON ${module.lessons.findIndex((lesson) => lesson.id === selected.lesson.id) + 1} OF ${module.lessons.length}` : selected.type.toUpperCase()}</p><h2>{selected.title}</h2></div><span className={`course-player-status ${current.status === "COMPLETED" ? "is-done" : ""}`}>{current.status === "COMPLETED" ? "Completed" : current.overdue ? "Overdue" : current.status === "IN_PROGRESS" ? "In progress" : "Ready to start"}</span></div>
          {current.status === "ASSIGNED" && <div className="course-player-start-row"><span>Start this training when you’re ready.</span><Button className="course-player-primary-button" onClick={() => start.mutate()} disabled={start.isPending}>{start.isPending ? "Starting…" : "Start training"}</Button></div>}

          {selected.type === "lesson" && <>
            <section className={`course-player-media-stage ${selected.lesson.resources.some((resource) => resource.resource_type === "VIDEO") ? "course-player-media-stage-video" : ""}`} aria-label="Lesson materials">
              {selected.lesson.resources.length ? <div className="course-player-resource-list">{selected.lesson.resources.map((resource) => {
                const attempts = current.h5p_activity_attempts.filter((attempt) => attempt.resource_id === resource.id);
                return <ResourceLink key={resource.id} resource={resource} assignmentId={assignmentId} refresh={refresh} attempt={attempts[attempts.length - 1]} />;
              })}</div> : <div className="course-player-reading-placeholder"><BookOpen size={42} /><span>Lesson reading</span><small>Read the lesson notes below, then mark this section complete.</small></div>}
            </section>
            {selected.lesson.resources.some((resource) => resource.transcript_url && !/\.vtt(?:$|\?)/i.test(resource.transcript_url)) && <div className="course-player-transcript-wrap"><Button variant="outline" className="course-player-transcript-button" onClick={() => setShowTranscript((show) => !show)}><List size={16} /> {showTranscript ? "Hide transcript" : "Show transcript"}</Button>{showTranscript && selected.lesson.resources.filter((resource) => resource.transcript_url && !/\.vtt(?:$|\?)/i.test(resource.transcript_url)).map((resource) => <a className="course-player-transcript-link" href={resource.transcript_url!} target="_blank" rel="noopener noreferrer" key={resource.id}>{resource.title} transcript <ArrowUpRight size={14} /></a>)}</div>}
            <section className="course-player-notes"><p className="course-player-eyebrow">LESSON NOTES</p><p>{selected.lesson.content}</p></section>
            <div className="course-player-lesson-actions">{current.completed_lesson_ids.includes(selected.lesson.id) ? <span className="course-player-complete-label"><CircleCheck size={17} /> Lesson complete</span> : current.status !== "COMPLETED" && <Button className="course-player-primary-button" onClick={() => completeLesson.mutate(selected.lesson.id)} disabled={completeLesson.isPending || selected.lesson.resources.filter((resource) => resource.resource_type === "H5P").some((resource) => !current.h5p_completed_resource_ids.includes(resource.id))}>{completeLesson.isPending ? "Saving…" : "Mark lesson complete"}</Button>}{completeLesson.isError && <span className="course-player-error" role="alert">{completeLesson.error instanceof ApiError ? completeLesson.error.message : "Could not save lesson progress."}</span>}</div>
          </>}

          {selected.type === "practice" && <section className="course-player-activity-card"><div className="course-player-activity-icon"><BookOpen size={22} /></div><p className="course-player-eyebrow">PUT IT INTO PRACTICE</p><h3>Try this in your classroom</h3><p>{module.practice_prompt}</p><Button className="course-player-primary-button" onClick={() => selectStep(selectedIndex + 1)}>Continue</Button></section>}

          {selected.type === "quiz" && <section className="course-player-activity-card"><div className="course-player-activity-icon"><CircleCheck size={22} /></div><p className="course-player-eyebrow">KNOWLEDGE CHECK · PASS {module.passing_score}%</p><h3>Check your understanding</h3>{!allLessonsDone && <p className="course-player-helper">Complete every lesson to unlock this check.</p>}<form className="course-player-quiz" onSubmit={submitAnswers}>{module.questions.map((question, questionIndex) => {
              const feedback = current.latest_quiz_attempt?.feedback.find((item) => item.question_id === question.id);
              return <fieldset className="course-player-question" key={question.id} disabled={!allLessonsDone || current.status === "COMPLETED"}><legend>{questionIndex + 1}. {question.prompt}</legend>{question.options.map((option, optionIndex) => <label className="course-player-answer" key={optionIndex}><input type="radio" name={question.id} checked={answers[question.id] === optionIndex} onChange={() => setAnswers((selectedAnswers) => ({ ...selectedAnswers, [question.id]: optionIndex }))} />{option}</label>)}{feedback && <p className={`course-player-feedback ${feedback.correct ? "is-correct" : ""}`}>{feedback.explanation}</p>}</fieldset>;
            })}{current.latest_quiz_attempt && <p className="course-player-helper">Latest score: {current.latest_quiz_attempt.score_percentage}% · {current.latest_quiz_attempt.passed ? "Passed" : "Try again"}</p>}{current.status !== "COMPLETED" && <Button className="course-player-primary-button" disabled={!allLessonsDone || Object.keys(answers).length !== module.questions.length || submitQuiz.isPending}>{submitQuiz.isPending ? "Checking…" : current.latest_quiz_attempt?.passed ? "Retake knowledge check" : "Submit answers"}</Button>}{submitQuiz.isError && <p className="course-player-error" role="alert">{submitQuiz.error instanceof ApiError ? submitQuiz.error.message : "Could not submit your answers."}</p>}</form></section>}

          {selected.type === "reflection" && <section className="course-player-activity-card"><div className="course-player-activity-icon"><FileText size={22} /></div><p className="course-player-eyebrow">FINAL STEP</p><h3>{module.reflection_prompt || "What will you take into your classroom?"}</h3>{!canComplete && !current.completed_at && <p className="course-player-helper">Finish every lesson{module.questions.length ? " and pass the knowledge check" : ""} before submitting your reflection.</p>}{current.status === "COMPLETED" ? <div className="course-player-complete-label"><CircleCheck size={18} /> Training complete</div> : <form className="course-player-reflection" onSubmit={submitNotes}><label htmlFor="course-player-reflection">Practice notes and reflection</label><textarea id="course-player-reflection" value={notes} onChange={(event) => setNotes(event.target.value)} required minLength={1} maxLength={10000} rows={6} placeholder="Describe what you practised, what you learned, and how you will use it." /><Button className="course-player-primary-button" disabled={!canComplete || !notes.trim() || complete.isPending}>{complete.isPending ? "Submitting…" : "Submit and complete training"}</Button>{complete.isError && <p className="course-player-error" role="alert">{complete.error instanceof ApiError ? complete.error.message : "Could not complete this training."}</p>}</form>}{current.completion_records.map((record) => <div className="course-player-submitted-reflection" key={record.id}><strong>Your submitted notes</strong><p>{record.completion_notes}</p></div>)}</section>}

          <footer className="course-player-bottom-nav"><span>{selectedIndex + 1} / {steps.length}</span><div><Button variant="outline" className="course-player-secondary-button" onClick={() => selectStep(selectedIndex - 1)} disabled={selectedIndex === 0}><ChevronLeft size={16} /> Previous</Button><Button className="course-player-primary-button" onClick={() => selectStep(selectedIndex + 1)} disabled={selectedIndex === steps.length - 1}><span>Next section</span><ChevronRight size={16} /></Button></div></footer>
        </div>
      </main>
    </div>
  </div>;
}
