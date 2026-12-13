import { useState, type FormEvent } from "react";
import type { ModuleCreatePayload, ModuleResource } from "../api/types";
import { Button, Card, Input } from "./ui";

interface LessonDraft {
  title: string;
  content: string;
  resource_title: string;
  resource_type: ModuleResource["resource_type"];
  resource_url: string;
  transcript_url: string;
}

interface QuestionDraft {
  prompt: string;
  options: string;
  correct_option: number;
  explanation: string;
}

const newLesson = (): LessonDraft => ({ title: "", content: "", resource_title: "", resource_type: "VIDEO", resource_url: "", transcript_url: "" });
const newQuestion = (): QuestionDraft => ({ prompt: "", options: "", correct_option: 0, explanation: "" });

export function ModuleAuthoringForm({ onSubmit, onCancel, isPending, error }: {
  onSubmit: (data: ModuleCreatePayload) => void;
  onCancel: () => void;
  isPending: boolean;
  error?: string;
}) {
  const [lessons, setLessons] = useState<LessonDraft[]>([newLesson()]);
  const [questions, setQuestions] = useState<QuestionDraft[]>([newQuestion()]);
  const [validation, setValidation] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsedQuestions = questions.map((question) => ({
      ...question,
      options: question.options.split("\n").map((option) => option.trim()).filter(Boolean),
    }));
    if (lessons.some((lesson) => !lesson.title.trim() || !lesson.content.trim())) {
      setValidation("Add a title and lesson content to every lesson.");
      return;
    }
    if (parsedQuestions.some((question) => question.options.length < 2 || question.correct_option >= question.options.length)) {
      setValidation("Each knowledge check needs at least two options and a valid correct answer.");
      return;
    }
    for (const lesson of lessons) {
      if (lesson.resource_url && (!lesson.resource_title.trim() || !/^https?:\/\//i.test(lesson.resource_url))) {
        setValidation("For each resource URL, add a title and use an http or https address.");
        return;
      }
      if (lesson.transcript_url && !/^https?:\/\//i.test(lesson.transcript_url)) {
        setValidation("Transcript links must start with http or https.");
        return;
      }
    }
    setValidation("");
    const lessonPayload = lessons.map((lesson) => ({
      title: lesson.title.trim(),
      content: lesson.content.trim(),
      resources: lesson.resource_url ? [{
        title: lesson.resource_title.trim(),
        resource_type: lesson.resource_type,
        url: lesson.resource_url.trim(),
        transcript_url: lesson.transcript_url.trim() || null,
      }] : [],
    }));
    onSubmit({
      title: String(form.get("title")).trim(),
      description: String(form.get("description")).trim(),
      category: String(form.get("category")).trim(),
      difficulty_level: String(form.get("difficulty_level")) as ModuleCreatePayload["difficulty_level"],
      estimated_duration: Number(form.get("estimated_duration")),
      learning_objectives: String(form.get("learning_objectives")).split("\n").map((item) => item.trim()).filter(Boolean),
      content: lessonPayload.map((lesson, index) => `${index + 1}. ${lesson.title}\n${lesson.content}`).join("\n\n"),
      lessons: lessonPayload,
      questions: parsedQuestions.map(({ prompt, options, correct_option, explanation }) => ({ prompt: prompt.trim(), options, correct_option, explanation: explanation.trim() })),
      passing_score: Number(form.get("passing_score")),
      practice_prompt: String(form.get("practice_prompt")).trim(),
      reflection_prompt: String(form.get("reflection_prompt")).trim(),
    });
  }

  return <Card className="admin-form-card module-authoring-card">
    <div className="module-authoring-heading"><div><h2>Create a training module</h2><p>Build a short path with lessons, useful resources, a knowledge check and classroom practice.</p></div><span>Admin authoring</span></div>
    <form className="admin-form-grid" onSubmit={submit}>
      <label>Module title<Input name="title" required maxLength={200} /></label>
      <label>Category<Input name="category" required maxLength={120} placeholder="Classroom practice" /></label>
      <label>Estimated time (minutes)<Input name="estimated_duration" type="number" min="1" required /></label>
      <label>Difficulty<select name="difficulty_level" defaultValue="BEGINNER"><option value="BEGINNER">Beginner</option><option value="INTERMEDIATE">Intermediate</option><option value="ADVANCED">Advanced</option></select></label>
      <label className="admin-field-wide">Short description<textarea name="description" required rows={2} /></label>
      <label className="admin-field-wide">Learning objectives <small>One objective per line</small><textarea name="learning_objectives" required rows={3} /></label>

      <div className="admin-field-wide module-builder-section">
        <div className="module-builder-title"><div><h3>Lessons</h3><p>Write focused sections, link a resource now, or upload a video, PDF, or slide deck after saving.</p></div><Button type="button" variant="outline" onClick={() => setLessons((items) => [...items, newLesson()])}>Add lesson</Button></div>
        {lessons.map((lesson, index) => <section className="module-builder-item" key={index}><div className="module-builder-item-heading"><strong>Lesson {index + 1}</strong>{lessons.length > 1 && <button type="button" className="module-remove-action" onClick={() => setLessons((items) => items.filter((_, itemIndex) => itemIndex !== index))}>Remove</button>}</div><label>Lesson title<Input value={lesson.title} onChange={(event) => setLessons((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item))} required maxLength={200} /></label><label>Lesson content<textarea value={lesson.content} onChange={(event) => setLessons((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, content: event.target.value } : item))} required rows={5} /></label><div className="module-resource-fields"><label>Resource title (optional)<Input value={lesson.resource_title} onChange={(event) => setLessons((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, resource_title: event.target.value } : item))} /></label><label>Type<select value={lesson.resource_type} onChange={(event) => setLessons((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, resource_type: event.target.value as ModuleResource["resource_type"] } : item))}><option value="VIDEO">Video</option><option value="PDF">PDF</option><option value="PRESENTATION">Presentation</option><option value="LINK">Link</option></select></label><label>Resource URL<Input type="url" placeholder="https://…" value={lesson.resource_url} onChange={(event) => setLessons((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, resource_url: event.target.value } : item))} /></label>{lesson.resource_type === "VIDEO" && lesson.resource_url && <label>Transcript or captions URL<Input type="url" placeholder="https://…" value={lesson.transcript_url} onChange={(event) => setLessons((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, transcript_url: event.target.value } : item))} /></label>}</div></section>)}
      </div>

      <div className="admin-field-wide module-builder-section">
        <div className="module-builder-title"><div><h3>Knowledge check</h3><p>Teachers receive an explanation for each answer and can retry until they pass.</p></div><Button type="button" variant="outline" onClick={() => setQuestions((items) => [...items, newQuestion()])}>Add question</Button></div>
        {questions.map((question, index) => {
          const options = question.options.split("\n").map((option) => option.trim()).filter(Boolean);
          return <section className="module-builder-item" key={index}><div className="module-builder-item-heading"><strong>Question {index + 1}</strong>{questions.length > 1 && <button type="button" className="module-remove-action" onClick={() => setQuestions((items) => items.filter((_, itemIndex) => itemIndex !== index))}>Remove</button>}</div><label>Question<textarea value={question.prompt} onChange={(event) => setQuestions((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, prompt: event.target.value } : item))} required rows={2} /></label><label>Answer options <small>One option per line</small><textarea value={question.options} onChange={(event) => setQuestions((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, options: event.target.value } : item))} required rows={4} /></label><label>Correct answer<select value={question.correct_option} onChange={(event) => setQuestions((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, correct_option: Number(event.target.value) } : item))}>{options.map((option, optionIndex) => <option value={optionIndex} key={optionIndex}>{option || `Option ${optionIndex + 1}`}</option>)}</select></label><label>Answer explanation<textarea value={question.explanation} onChange={(event) => setQuestions((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, explanation: event.target.value } : item))} required rows={2} /></label></section>;
        })}
        <label className="module-passing-score">Passing score (%)<Input name="passing_score" type="number" min="1" max="100" defaultValue="70" required /></label>
      </div>

      <label className="admin-field-wide">Practical exercise<textarea name="practice_prompt" required rows={3} placeholder="Describe a classroom practice task the teacher can try." /></label>
      <label className="admin-field-wide">Reflection prompt<textarea name="reflection_prompt" required rows={2} placeholder="What should the teacher reflect on before submitting completion notes?" /></label>
      {validation && <div className="module-form-error" role="alert">{validation}</div>}
      {error && <div className="module-form-error" role="alert">{error}</div>}
      <div className="admin-form-actions"><Button type="button" variant="outline" onClick={onCancel}>Cancel</Button><Button disabled={isPending}>{isPending ? "Saving module…" : "Save training module"}</Button></div>
    </form>
  </Card>;
}
