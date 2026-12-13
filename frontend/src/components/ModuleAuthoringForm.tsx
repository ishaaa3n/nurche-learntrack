import { useRef, useState, type FormEvent } from "react";
import { Check, X } from "lucide-react";
import type { ModuleCreatePayload, ModuleRecord, ModuleResource } from "../api/types";
import { Button, Card, Input } from "./ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/interfaces-select";

interface LessonDraft {
  id?: string;
  resource_id?: string;
  title: string;
  content: string;
  resource_title: string;
  resource_type: ModuleResource["resource_type"];
  resource_url: string;
  transcript_url: string;
  resource_file: File | null;
  existing_uploaded_resources: ModuleResource[];
}

export interface ModuleUploadDraft {
  lesson_index: number;
  resource_type: "VIDEO" | "PDF" | "PRESENTATION" | "H5P";
  file: File;
}

interface QuestionDraft {
  id?: string;
  prompt: string;
  options: string;
  correct_option: number;
  explanation: string;
}

const STEPS = [
  { title: "Module details", subtitle: "Set the learning goal" },
  { title: "Lessons", subtitle: "Add learning content" },
  { title: "Knowledge check", subtitle: "Optional assessment" },
  { title: "Classroom practice", subtitle: "Apply the learning" },
  { title: "Reflection", subtitle: "Finish the module" },
];

const newLesson = (): LessonDraft => ({ title: "", content: "", resource_title: "", resource_type: "VIDEO", resource_url: "", transcript_url: "", resource_file: null, existing_uploaded_resources: [] });
const newQuestion = (): QuestionDraft => ({ prompt: "", options: "", correct_option: 0, explanation: "" });

export function ModuleAuthoringForm({ onSubmit, onCancel, onDirtyChange, isPending, error, initialModule }: {
  onSubmit: (data: ModuleCreatePayload, uploads: ModuleUploadDraft[]) => void;
  onCancel: () => void;
  onDirtyChange: (dirty: boolean) => void;
  isPending: boolean;
  error?: string;
  initialModule?: ModuleRecord;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [difficultyLevel, setDifficultyLevel] = useState<ModuleCreatePayload["difficulty_level"]>(initialModule?.difficulty_level ?? "BEGINNER");
  const [lessons, setLessons] = useState<LessonDraft[]>(() => initialModule?.lessons.length ? initialModule.lessons.map((lesson) => {
    const resource = lesson.resources.find((item) => item.url && item.resource_type !== "H5P");
    const uploadedResource = lesson.resources.find((item) => item.original_filename);
    const resourceType = resource?.resource_type ?? uploadedResource?.resource_type ?? "VIDEO";
    return { id: lesson.id, resource_id: resource?.id, title: lesson.title, content: lesson.content, resource_title: resource?.title ?? "", resource_type: resourceType, resource_url: resource?.url ?? "", transcript_url: resource?.transcript_url ?? "", resource_file: null, existing_uploaded_resources: lesson.resources.filter((item) => item.original_filename || !item.url) };
  }) : [newLesson()]);
  const [questions, setQuestions] = useState<QuestionDraft[]>(() => initialModule?.questions.map((question) => ({ id: question.id, prompt: question.prompt, options: question.options.join("\n"), correct_option: question.correct_option, explanation: question.explanation })) ?? []);
  const [validation, setValidation] = useState("");

  function validateStep(step: number) {
    const panel = formRef.current?.querySelector(`[data-authoring-step="${step}"]`);
    const controls = panel?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select");
    const invalid = controls && Array.from(controls).find((control) => !control.checkValidity());
    if (invalid) {
      setValidation("Complete the required fields in this step before continuing.");
      if (step === activeStep) invalid.reportValidity();
      return false;
    }
    if (step === 0) {
      const objectives = String(new FormData(formRef.current!).get("learning_objectives") ?? "").split("\n").map((item) => item.trim()).filter(Boolean);
      if (!objectives.length) {
        setValidation("Add at least one learning objective.");
        return false;
      }
    }
    if (step === 1) {
      if (lessons.some((lesson) => !lesson.title.trim() || !lesson.content.trim())) {
        setValidation("Add a title and lesson content to every lesson.");
        return false;
      }
      if (lessons.some((lesson) => lesson.resource_type !== "H5P" && lesson.resource_url && (!lesson.resource_title.trim() || !/^https?:\/\//i.test(lesson.resource_url)))) {
        setValidation("For each resource URL, add a title and use an http or https address.");
        return false;
      }
      if (lessons.some((lesson) => lesson.transcript_url && !/^https?:\/\//i.test(lesson.transcript_url))) {
        setValidation("Transcript links must start with http or https.");
        return false;
      }
      if (lessons.some((lesson) => (lesson.resource_file?.size ?? 0) > 50 * 1024 * 1024)) {
        setValidation("Lesson files must be 50 MB or smaller.");
        return false;
      }
    }
    if (step === 2 && questions.some((question) => {
      const options = question.options.split("\n").map((option) => option.trim()).filter(Boolean);
      return !question.prompt.trim() || !question.explanation.trim() || options.length < 2 || question.correct_option >= options.length;
    })) {
      setValidation("Each question needs a prompt, explanation, at least two options, and a valid correct answer.");
      return false;
    }
    setValidation("");
    return true;
  }

  function goToStep(nextStep: number) {
    if (nextStep > activeStep) {
      for (let step = activeStep; step < nextStep; step += 1) {
        if (!validateStep(step)) {
          setActiveStep(step);
          return;
        }
      }
    }
    setValidation("");
    setActiveStep(nextStep);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (activeStep < STEPS.length - 1) {
      goToStep(activeStep + 1);
      return;
    }
    for (let step = 0; step < STEPS.length; step += 1) {
      if (!validateStep(step)) {
        setActiveStep(step);
        return;
      }
    }
    const form = new FormData(event.currentTarget);
    const parsedQuestions = questions.map((question) => ({
      ...question,
      options: question.options.split("\n").map((option) => option.trim()).filter(Boolean),
    }));
    const lessonPayload = lessons.map((lesson) => ({
      ...(lesson.id ? { id: lesson.id } : {}),
      title: lesson.title.trim(),
      content: lesson.content.trim(),
      resources: lesson.resource_type !== "H5P" && lesson.resource_url ? [{
        ...(lesson.resource_id ? { id: lesson.resource_id } : {}),
        title: lesson.resource_title.trim(),
        resource_type: lesson.resource_type,
        url: lesson.resource_url.trim(),
        transcript_url: lesson.transcript_url.trim() || null,
      }] : [],
    }));
    const payload: ModuleCreatePayload = {
      title: String(form.get("title")).trim(),
      description: String(form.get("description")).trim(),
      category: String(form.get("category")).trim(),
      difficulty_level: String(form.get("difficulty_level")) as ModuleCreatePayload["difficulty_level"],
      estimated_duration: Number(form.get("estimated_duration")),
      learning_objectives: String(form.get("learning_objectives")).split("\n").map((item) => item.trim()).filter(Boolean),
      content: lessonPayload.map((lesson, index) => `${index + 1}. ${lesson.title}\n${lesson.content}`).join("\n\n"),
      lessons: lessonPayload,
      questions: parsedQuestions.map(({ id, prompt, options, correct_option, explanation }) => ({ ...(id ? { id } : {}), prompt: prompt.trim(), options, correct_option, explanation: explanation.trim() })),
      passing_score: questions.length ? Number(form.get("passing_score")) : 70,
      practice_prompt: String(form.get("practice_prompt")).trim(),
      reflection_prompt: String(form.get("reflection_prompt")).trim(),
    };
    const uploads = lessons.flatMap((lesson, lesson_index) => lesson.resource_file && lesson.resource_type !== "LINK"
      ? [{ lesson_index, resource_type: lesson.resource_type as ModuleUploadDraft["resource_type"], file: lesson.resource_file }]
      : []);
    onSubmit(payload, uploads);
  }

  function skipKnowledgeCheck() {
    setQuestions([]);
    setValidation("");
    setActiveStep(3);
  }

  return <Card className="admin-form-card module-authoring-card">
    <div className="module-authoring-heading"><div><h2 id={initialModule ? `edit-module-title-${initialModule.id}` : "create-module-title"}>{initialModule ? "Edit training module" : "Create a training module"}</h2><p>Build a guided learning path with lessons, optional assessment, classroom practice, and reflection.</p></div><div className="module-authoring-heading-actions"><span>Admin authoring</span><button className="module-authoring-close" type="button" data-module-dialog-close aria-label={initialModule ? "Close edit module dialog" : "Close create module dialog"} onClick={onCancel}><X size={18} /></button></div></div>
    <form ref={formRef} className="module-authoring-form" onInput={() => onDirtyChange(true)} onSubmit={submit} noValidate>
      <div className="module-authoring-layout">
        <nav className="module-authoring-path" aria-label="Module setup steps">
          <p className="eyebrow">MODULE PATH</p>
          <div className="module-authoring-mobile-progress" aria-live="polite">
            <span>Step {activeStep + 1} of {STEPS.length} · {STEPS[activeStep].title}</span>
            <span className="module-authoring-progress-track"><span style={{ width: `${((activeStep + 1) / STEPS.length) * 100}%` }} /></span>
          </div>
          {STEPS.map((step, index) => <button type="button" key={step.title} className={`module-authoring-path-step ${activeStep === index ? "is-current" : ""} ${activeStep > index ? "is-done" : ""} ${index > activeStep ? "is-upcoming" : ""}`} onClick={() => goToStep(index)} disabled={index > activeStep + 1} aria-current={activeStep === index ? "step" : undefined}>
            <span className="module-authoring-path-node">{activeStep > index ? <Check size={14} /> : index + 1}</span><span><strong>{step.title}</strong><small>{index === 2 ? questions.length ? `${questions.length} questions` : "Optional · can skip" : activeStep > index ? "Ready" : step.subtitle}</small></span>
          </button>)}
        </nav>

        <div className="module-authoring-stage">
          <section data-authoring-step="0" className={`module-authoring-step ${activeStep === 0 ? "is-active" : ""}`}>
            <div className="module-authoring-step-heading"><p className="eyebrow">STEP 1 OF 5</p><h3>Module details</h3><p>Set the focus and learning objectives for this training.</p></div>
            <div className="admin-form-grid"><label>Module title<Input name="title" defaultValue={initialModule?.title} required maxLength={200} /></label><label>Category<Input name="category" defaultValue={initialModule?.category} required maxLength={120} placeholder="Classroom practice" /></label><label>Estimated time (minutes)<Input name="estimated_duration" type="number" min="1" defaultValue={initialModule?.estimated_duration} required /></label><div className="module-authoring-select-field"><span>Difficulty</span><input type="hidden" name="difficulty_level" value={difficultyLevel} /><Select value={difficultyLevel} onValueChange={(value) => { setDifficultyLevel(value as ModuleCreatePayload["difficulty_level"]); onDirtyChange(true); }}><SelectTrigger aria-label="Difficulty" className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="BEGINNER">Beginner</SelectItem><SelectItem value="INTERMEDIATE">Intermediate</SelectItem><SelectItem value="ADVANCED">Advanced</SelectItem></SelectContent></Select></div><label className="admin-field-wide">Short description<textarea name="description" defaultValue={initialModule?.description} required rows={3} /></label><label className="admin-field-wide">Learning objectives <small>One objective per line</small><textarea name="learning_objectives" defaultValue={initialModule?.learning_objectives.join("\n")} required rows={3} /></label></div>
          </section>

          <section data-authoring-step="1" className={`module-authoring-step ${activeStep === 1 ? "is-active" : ""}`}>
            <div className="module-authoring-step-heading"><p className="eyebrow">STEP 2 OF 5</p><h3>Lessons</h3><p>Add lesson content, then choose its type to link or upload the matching file.</p></div>
            <div className="module-builder-section"><div className="module-builder-title"><div><h4>Lesson content</h4><p>Each lesson becomes a step in the teacher’s learning path.</p></div><Button type="button" variant="outline" onClick={() => { onDirtyChange(true); setLessons((items) => [...items, newLesson()]); }}>Add lesson</Button></div>
              {lessons.map((lesson, index) => <section className="module-builder-item" key={lesson.id ?? index}>
                <div className="module-builder-item-heading"><strong>Lesson {index + 1}</strong>{lessons.length > 1 && <button type="button" className="module-remove-action" onClick={() => { onDirtyChange(true); setLessons((items) => items.filter((_, itemIndex) => itemIndex !== index)); }}>Remove</button>}</div>
                <label>Lesson title<Input value={lesson.title} onChange={(event) => setLessons((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item))} required maxLength={200} /></label>
                <label>Lesson content<textarea value={lesson.content} onChange={(event) => setLessons((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, content: event.target.value } : item))} required rows={5} /></label>
                <div className="module-resource-fields">
                  <label>Resource title (optional)<Input value={lesson.resource_title} onChange={(event) => setLessons((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, resource_title: event.target.value } : item))} /></label>
                  <label>Type<Select value={lesson.resource_type} onValueChange={(value) => { onDirtyChange(true); setLessons((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, resource_type: value as ModuleResource["resource_type"], resource_file: null, transcript_url: value === "VIDEO" ? item.transcript_url : "" } : item)); }}><SelectTrigger aria-label={`Lesson ${index + 1} resource type`} className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="VIDEO">Video</SelectItem><SelectItem value="PDF">PDF</SelectItem><SelectItem value="PRESENTATION">Presentation</SelectItem><SelectItem value="H5P">Interactive H5P</SelectItem><SelectItem value="LINK">Link</SelectItem></SelectContent></Select></label>
                  {lesson.resource_type !== "H5P" && <label>Resource URL (optional)<Input type="url" placeholder="https://…" value={lesson.resource_url} onChange={(event) => setLessons((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, resource_url: event.target.value } : item))} /></label>}
                  {lesson.resource_type === "VIDEO" && lesson.resource_url && <label>Transcript or captions URL<Input type="url" placeholder="https://…" value={lesson.transcript_url} onChange={(event) => setLessons((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, transcript_url: event.target.value } : item))} /></label>}
                  {lesson.existing_uploaded_resources.length > 0 && <div className="module-existing-uploads"><strong>Existing uploaded materials</strong>{lesson.existing_uploaded_resources.map((resource) => <span key={resource.id}>{resource.title} · {resource.original_filename ?? resource.resource_type}</span>)}</div>}
                  {lesson.resource_type !== "LINK" && <label>{lesson.resource_type === "VIDEO" ? "Video file (MP4 or WebM)" : lesson.resource_type === "PDF" ? "PDF file" : lesson.resource_type === "PRESENTATION" ? "Presentation file (PPT or PPTX)" : "Interactive H5P package (.h5p)"}<Input key={`${lesson.id ?? index}-${lesson.resource_type}`} className="module-authoring-file" type="file" accept={lesson.resource_type === "VIDEO" ? ".mp4,.webm,video/mp4,video/webm" : lesson.resource_type === "PDF" ? ".pdf,application/pdf" : lesson.resource_type === "PRESENTATION" ? ".ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation" : ".h5p,application/zip"} onChange={(event) => { onDirtyChange(true); setLessons((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, resource_file: event.target.files?.[0] ?? null } : item)); }} /></label>}
                </div>
              </section>)}
            </div>
          </section>

          <section data-authoring-step="2" className={`module-authoring-step ${activeStep === 2 ? "is-active" : ""}`}>
            <div className="module-authoring-step-heading"><p className="eyebrow">STEP 3 OF 5 · OPTIONAL</p><h3>Knowledge check</h3><p>Add questions if you want teachers to take an assessment. Skip this step to create the module without a knowledge check.</p></div>
            {questions.length === 0 && <div className="module-optional-empty"><strong>No knowledge check added</strong><span>You can skip this step or add questions below.</span></div>}
            <div className="module-builder-section"><div className="module-builder-title"><div><h4>Assessment questions</h4><p>Teachers receive an explanation for each answer and can retry until they pass.</p></div><Button type="button" variant="outline" onClick={() => { onDirtyChange(true); setQuestions((items) => [...items, newQuestion()]); }}>Add question</Button></div>
              {questions.map((question, index) => {
                const options = question.options.split("\n").map((option) => option.trim()).filter(Boolean);
                return <section className="module-builder-item" key={question.id ?? index}><div className="module-builder-item-heading"><strong>Question {index + 1}</strong><button type="button" className="module-remove-action" onClick={() => { onDirtyChange(true); setQuestions((items) => items.filter((_, itemIndex) => itemIndex !== index)); }}>Remove</button></div><label>Question<textarea value={question.prompt} onChange={(event) => setQuestions((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, prompt: event.target.value } : item))} required rows={2} /></label><label>Answer options <small>One option per line</small><textarea value={question.options} onChange={(event) => setQuestions((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, options: event.target.value } : item))} required rows={4} /></label><label>Correct answer<Select value={String(question.correct_option)} onValueChange={(value) => { onDirtyChange(true); setQuestions((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, correct_option: Number(value) } : item)); }}><SelectTrigger aria-label={`Question ${index + 1} correct answer`} className="w-full"><SelectValue /></SelectTrigger><SelectContent>{options.map((option, optionIndex) => <SelectItem value={String(optionIndex)} key={optionIndex}>{option || `Option ${optionIndex + 1}`}</SelectItem>)}</SelectContent></Select></label><label>Answer explanation<textarea value={question.explanation} onChange={(event) => setQuestions((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, explanation: event.target.value } : item))} required rows={2} /></label></section>;
              })}
              {questions.length > 0 && <label className="module-passing-score">Passing score (%)<Input name="passing_score" type="number" min="1" max="100" defaultValue={initialModule?.passing_score ?? 70} required /></label>}
            </div>
            {questions.length > 0 && <Button type="button" variant="outline" onClick={skipKnowledgeCheck}>Remove questions and skip this step</Button>}
          </section>

          <section data-authoring-step="3" className={`module-authoring-step ${activeStep === 3 ? "is-active" : ""}`}>
            <div className="module-authoring-step-heading"><p className="eyebrow">STEP 4 OF 5</p><h3>Classroom practice</h3><p>Give teachers a practical activity to try with their class.</p></div>
            <div className="admin-form-grid"><label className="admin-field-wide">Practical exercise<textarea name="practice_prompt" defaultValue={initialModule?.practice_prompt ?? ""} required rows={5} placeholder="Describe a classroom practice task the teacher can try." /></label></div>
          </section>

          <section data-authoring-step="4" className={`module-authoring-step ${activeStep === 4 ? "is-active" : ""}`}>
            <div className="module-authoring-step-heading"><p className="eyebrow">STEP 5 OF 5</p><h3>Reflection</h3><p>Set the prompt teachers will answer when they finish the training.</p></div>
            <div className="admin-form-grid"><label className="admin-field-wide">Reflection prompt<textarea name="reflection_prompt" defaultValue={initialModule?.reflection_prompt ?? ""} required rows={4} placeholder="What should the teacher reflect on before submitting completion notes?" /></label></div>
          </section>

          {validation && <div className="module-form-error" role="alert">{validation}</div>}
          {error && <div className="module-form-error" role="alert">{error}</div>}
          <div className="module-authoring-navigation"><Button type="button" variant="ghost" onClick={activeStep === 0 ? onCancel : () => goToStep(activeStep - 1)}>{activeStep === 0 ? "Cancel" : "Back"}</Button>{activeStep === 2 && <Button type="button" variant="outline" onClick={skipKnowledgeCheck}>Skip knowledge check</Button>}<Button disabled={isPending}>{isPending ? initialModule ? "Saving changes…" : "Saving module…" : activeStep === STEPS.length - 1 ? initialModule ? "Save changes" : "Save training module" : activeStep === 2 && questions.length === 0 ? "Continue without check" : "Continue"}</Button></div>
        </div>
      </div>
    </form>
  </Card>;
}
