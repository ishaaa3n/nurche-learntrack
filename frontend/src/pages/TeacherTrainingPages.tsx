import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, BookOpen, Check, CircleCheck, Clock3, FileText, PlayCircle } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { ModuleResource, TeacherAssignment } from "../api/types";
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

function ResourceLink({ resource }: { resource: ModuleResource }) {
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
  const inlineVideo = resource.resource_type === "VIDEO" && source;
  const inlinePdf = resource.resource_type === "PDF" && source;
  const vttCaptions = resource.transcript_url && /\.vtt(?:$|\?)/i.test(resource.transcript_url);
  return <div className="lesson-resource">
    <div className="lesson-resource-header"><Icon size={17} /><span><strong>{resource.title}</strong><small>{resource.original_filename || resource.resource_type.toLowerCase()}{resource.file_size ? ` · ${(resource.file_size / 1024 / 1024).toFixed(1)} MB` : ""}</small></span>
      {resource.url ? <a className="lesson-resource-action" href={resource.url} target="_blank" rel="noopener noreferrer">Open <ArrowUpRight size={14} /></a> : resource.resource_type === "PRESENTATION" ? source ? <a className="lesson-resource-action" href={source} download={resource.original_filename || resource.title}>Download <ArrowUpRight size={14} /></a> : <button className="lesson-resource-action" type="button" onClick={() => void loadResource()} disabled={loading}>{loading ? "Loading…" : "Download"}</button> : source && !resource.url ? <button className="lesson-resource-action" type="button" onClick={() => setSource(null)}>Close preview</button> : <button className="lesson-resource-action" type="button" onClick={() => void loadResource()} disabled={loading}>{loading ? "Loading…" : "Preview"}</button>}
    </div>
    {inlineVideo && <video className="lesson-resource-video" controls preload="metadata" crossOrigin="anonymous" src={source}>{vttCaptions && <track kind="captions" src={resource.transcript_url!} srcLang="en" label="Captions" default />}</video>}
    {inlinePdf && <iframe className="lesson-resource-pdf" title={resource.title} src={source} />}
    {resource.transcript_url && !vttCaptions && <a className="lesson-transcript-link" href={resource.transcript_url} target="_blank" rel="noopener noreferrer">Open transcript or captions</a>}
    {error && <span className="lesson-resource-error" role="alert">{error}</span>}
  </div>;
}

export function TeacherModulePage() {
  const { assignmentId = "" } = useParams();
  const { accessToken } = useAuth();
  const client = useQueryClient();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const assignment = useQuery({ queryKey: ["teacher", "assignment", assignmentId], queryFn: () => api.teacherAssignment(accessToken!, assignmentId), enabled: Boolean(accessToken && assignmentId) });
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ["teacher", "assignment", assignmentId] });
    void client.invalidateQueries({ queryKey: ["teacher", "assignments"] });
    void client.invalidateQueries({ queryKey: ["teacher", "dashboard"] });
  };
  const start = useMutation({ mutationFn: () => api.startAssignment(accessToken!, assignmentId), onSuccess: refresh });
  const completeLesson = useMutation({ mutationFn: (lessonId: string) => api.completeLesson(accessToken!, assignmentId, lessonId), onSuccess: refresh });
  const submitQuiz = useMutation({ mutationFn: () => api.submitQuiz(accessToken!, assignmentId, Object.entries(answers).map(([question_id, selected_option]) => ({ question_id, selected_option }))), onSuccess: refresh });
  const complete = useMutation({ mutationFn: (completionNotes: string) => api.completeAssignment(accessToken!, assignmentId, completionNotes), onSuccess: refresh });

  if (assignment.isLoading) return <div className="admin-loading">Loading module…</div>;
  if (assignment.isError || !assignment.data) return <PageError error={assignment.error} />;
  const current = assignment.data;
  const module = current.module;
  const allLessonsDone = module.lessons.every((lesson) => current.completed_lesson_ids.includes(lesson.id));
  const quizPassed = !module.questions.length || current.latest_quiz_attempt?.passed === true;
  const canComplete = allLessonsDone && quizPassed;

  function submitAnswers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (Object.keys(answers).length !== module.questions.length) return;
    submitQuiz.mutate();
  }
  function submitNotes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    complete.mutate(notes);
  }

  return <div className="dashboard-page teacher-learning-page teacher-module-page">
    <Link className="training-back-link" to="/teacher/training"><ArrowLeft size={16} /> My training</Link>
    <Card className="module-intro-card"><div className="module-intro-meta"><span>{module.category}</span><span>{module.difficulty_level.toLowerCase()}</span><span><Clock3 size={14} /> {module.estimated_duration} minutes</span><span className={`status-pill ${current.status === "COMPLETED" ? "status-active" : ""}`}>{assignmentState(current)}</span></div><h1>{module.title}</h1><p>{module.description}</p><div className="module-objectives"><strong>By the end, you will be able to</strong><ul>{module.learning_objectives.map((objective, index) => <li key={index}>{objective}</li>)}</ul></div>{current.status === "ASSIGNED" && <Button onClick={() => start.mutate()} disabled={start.isPending}>{start.isPending ? "Starting…" : "Start this training"}</Button>}{start.isError && <p className="module-action-error">{start.error instanceof ApiError ? start.error.message : "Could not start this module."}</p>}</Card>

    {module.lessons.length > 0 ? <section className="module-learning-section"><div className="module-section-heading"><div><p className="eyebrow">LESSONS</p><h2>Learn at your own pace</h2></div><span>{current.completed_lesson_ids.length} of {module.lessons.length} complete</span></div>
      <div className="module-lesson-list">{module.lessons.map((lesson, index) => {
        const done = current.completed_lesson_ids.includes(lesson.id);
        return <Card className="module-lesson-card" key={lesson.id}><div className="module-lesson-heading"><span className={`module-lesson-number ${done ? "module-lesson-done" : ""}`}>{done ? <Check size={17} /> : String(index + 1).padStart(2, "0")}</span><div><p className="eyebrow">LESSON {index + 1}</p><h3>{lesson.title}</h3></div>{done && <span className="lesson-complete-label"><CircleCheck size={16} /> Complete</span>}</div><div className="module-lesson-content">{lesson.content}</div>{lesson.resources.length > 0 && <div className="lesson-resource-list">{lesson.resources.map((resource) => <ResourceLink resource={resource} key={resource.id} />)}</div>}{current.status !== "COMPLETED" && !done && <Button variant="outline" className="lesson-complete-button" onClick={() => completeLesson.mutate(lesson.id)} disabled={completeLesson.isPending}>{completeLesson.isPending ? "Saving…" : "Mark lesson complete"}</Button>}</Card>;
      })}</div>{completeLesson.isError && <div className="module-action-error" role="alert">{completeLesson.error instanceof ApiError ? completeLesson.error.message : "Could not save lesson progress."}</div>}</section> : <Card className="module-legacy-content"><p className="eyebrow">TRAINING CONTENT</p><div>{module.content}</div></Card>}

    {module.practice_prompt && <Card className="module-practice-card"><p className="eyebrow">PUT IT INTO PRACTICE</p><h2>Try this in your classroom</h2><p>{module.practice_prompt}</p></Card>}

    {module.questions.length > 0 && <Card className="module-quiz-card"><div className="module-section-heading"><div><p className="eyebrow">KNOWLEDGE CHECK</p><h2>Check your understanding</h2></div><span>Pass: {module.passing_score}%</span></div>{!allLessonsDone && <p className="module-hint">Complete the lessons above to unlock the knowledge check.</p>}<form onSubmit={submitAnswers}>{module.questions.map((question, questionIndex) => {
        const feedback = current.latest_quiz_attempt?.feedback.find((item) => item.question_id === question.id);
        return <fieldset className="module-question" key={question.id} disabled={!allLessonsDone || current.status === "COMPLETED"}><legend>{questionIndex + 1}. {question.prompt}</legend>{question.options.map((option, optionIndex) => <label className="module-answer-option" key={optionIndex}><input type="radio" name={question.id} checked={answers[question.id] === optionIndex} onChange={() => setAnswers((selected) => ({ ...selected, [question.id]: optionIndex }))} />{option}</label>)}{feedback && <div className={`quiz-feedback ${feedback.correct ? "quiz-feedback-correct" : "quiz-feedback-try"}`}><strong>{feedback.correct ? "That’s right." : "Review this one."}</strong> {feedback.explanation}</div>}</fieldset>;
      })}<div className="module-quiz-footer">{current.latest_quiz_attempt && <span>Latest: {current.latest_quiz_attempt.score_percentage}% · {current.latest_quiz_attempt.passed ? "Passed" : "Try again"}</span>}{current.status !== "COMPLETED" && <Button disabled={!allLessonsDone || Object.keys(answers).length !== module.questions.length || submitQuiz.isPending}>{submitQuiz.isPending ? "Checking…" : current.latest_quiz_attempt?.passed ? "Retake knowledge check" : "Submit answers"}</Button>}</div></form>{submitQuiz.isError && <div className="module-action-error" role="alert">{submitQuiz.error instanceof ApiError ? submitQuiz.error.message : "Could not submit your answers."}</div>}</Card>}

    {current.status === "COMPLETED" ? <Card className="module-completed-card"><CircleCheck size={22} /><div><strong>Training complete</strong><span>Submitted {current.completed_at ? new Date(current.completed_at).toLocaleDateString() : ""}</span></div></Card> : <Card className="module-reflection-card"><p className="eyebrow">REFLECT AND COMPLETE</p><h2>{module.reflection_prompt || "What will you take into your classroom?"}</h2>{!canComplete && <p className="module-hint">Finish each lesson{module.questions.length ? " and pass the knowledge check" : ""} before submitting your reflection.</p>}<form onSubmit={submitNotes}><label htmlFor="training-reflection">Practice notes and reflection</label><textarea id="training-reflection" value={notes} onChange={(event) => setNotes(event.target.value)} required minLength={1} maxLength={10000} rows={5} placeholder="Describe what you practiced, what you learned, and how you will use it." />{complete.isError && <div className="module-action-error" role="alert">{complete.error instanceof ApiError ? complete.error.message : "Could not complete this training."}</div>}<Button disabled={!canComplete || !notes.trim() || complete.isPending}>{complete.isPending ? "Submitting…" : "Submit and complete training"}</Button></form>{current.completion_records.map((record) => <div className="previous-reflection" key={record.id}><strong>Your submitted notes</strong><p>{record.completion_notes}</p></div>)}</Card>}
  </div>;
}
