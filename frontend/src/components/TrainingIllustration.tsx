import { BookOpen, Check, Clock3, Sparkles } from "lucide-react";

export function TrainingIllustration() {
  return (
    <div className="training-illustration" aria-hidden="true">
      <div className="training-cards">
        <div className="training-card lesson-card">
          <span className="artifact-line artifact-line-strong" />
          <span className="artifact-line" />
          <span className="artifact-line artifact-line-short" />
          <span className="artifact-tag">Lesson 02</span>
        </div>
        <div className="training-card checklist-card">
          <div className="checklist-row"><span className="checkmark"><Check size={13} strokeWidth={3} /></span><span className="artifact-line" /></div>
          <div className="checklist-row"><span className="checklist-dot" /><span className="artifact-line artifact-line-green" /></div>
        </div>
        <div className="training-card progress-card">
          <svg viewBox="0 0 72 72" className="progress-ring">
            <circle className="progress-track" cx="36" cy="36" r="28" />
            <circle className="progress-value" cx="36" cy="36" r="28" />
          </svg>
          <span>68%</span>
        </div>
      </div>

      <svg className="learning-path" viewBox="0 0 640 120" preserveAspectRatio="none">
        <path d="M34 73 C130 8 191 10 282 61 S430 115 606 20" />
      </svg>
      <div className="path-label path-label-learn">Learn</div>
      <div className="path-label path-label-practice">Practice</div>
      <div className="path-label path-label-ready">Ready to teach</div>

      <div className="classroom-scene">
        <div className="open-book"><BookOpen size={76} strokeWidth={1.4} /></div>
        <div className="teacher-figure">
          <span className="figure-head teacher-head" />
          <span className="figure-body teacher-body" />
          <span className="teacher-arm" />
        </div>
        <div className="learner-figure learner-one"><span className="figure-head" /><span className="figure-body" /></div>
        <div className="learner-figure learner-two"><span className="figure-head" /><span className="figure-body" /></div>
        <div className="learner-figure learner-three"><span className="figure-head" /><span className="figure-body" /></div>
        <span className="scene-ground" />
      </div>
      <div className="floating-note"><Sparkles size={15} /> Thoughtful teaching starts here</div>
      <div className="floating-deadline"><Clock3 size={14} /> Small steps, steady progress</div>
    </div>
  );
}
