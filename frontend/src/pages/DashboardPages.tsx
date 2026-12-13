import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowUpRight, BookOpen, CheckCircle2, Clock3, GraduationCap, UsersRound } from "lucide-react";
import type { CSSProperties } from "react";
import { api, ApiError } from "../api/client";
import type { AdminDashboardData, TeacherAssignment, TeacherProgressData } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { Card, Button } from "../components/ui";
import { Link } from "react-router-dom";

function dateLabel(value: string) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(value));
}

function relativeTime(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function DashboardLoading() {
  return <div className="dashboard-loading" role="status" aria-label="Loading dashboard"><div /><div /><div /><div /></div>;
}

function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return <Card className="load-error"><div><strong>We couldn’t load this dashboard.</strong><p>{message}</p></div><Button variant="outline" onClick={retry}>Try again</Button></Card>;
}

function MetricCard({ label, value, detail, icon: Icon, tone = "green" }: {
  label: string; value: string | number; detail: string; icon: typeof UsersRound; tone?: "green" | "amber" | "navy";
}) {
  return (
    <Card className="metric-card">
      <div className={`metric-icon metric-icon-${tone}`}><Icon size={19} strokeWidth={1.8} /></div>
      <p>{label}</p>
      <div className="metric-value">{value}</div>
      <span className="metric-detail">{detail}</span>
    </Card>
  );
}

export function AdminDashboardPage() {
  const { accessToken, user } = useAuth();
  const dashboard = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: () => api.adminDashboard(accessToken!),
    enabled: Boolean(accessToken),
  });

  return (
    <div className="dashboard-page">
      <div className="page-heading-row">
        <div><p className="eyebrow">OVERVIEW</p><h1>Good morning, {user?.full_name.split(" ")[0]}</h1><p className="page-subtitle">Here’s how teacher training is progressing.</p></div>
        <span className="today-label">{new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date())}</span>
      </div>
      {dashboard.isLoading ? <DashboardLoading /> : dashboard.isError ? <LoadError message={dashboard.error instanceof ApiError ? dashboard.error.message : "Please try again."} retry={() => void dashboard.refetch()} /> : (
        <AdminDashboardContent data={dashboard.data!} />
      )}
    </div>
  );
}

function AdminDashboardContent({ data }: { data: AdminDashboardData }) {
  const completed = data.completed_assignments;
  const pending = data.pending_assignments;
  const total = data.total_assignments;
  const completion = data.overall_completion_percentage;
  return (
    <>
      <div className="metric-grid metric-grid-four">
        <MetricCard label="Registered teachers" value={data.total_teachers} detail="Teacher accounts" icon={UsersRound} />
        <MetricCard label="Training modules" value={data.total_modules} detail="Available to assign" icon={BookOpen} tone="navy" />
        <MetricCard label="Module assignments" value={total} detail={`${pending} still in progress`} icon={Activity} tone="amber" />
        <Card className="completion-metric-card">
          <div className="completion-ring" style={{ "--progress": `${completion}%` } as CSSProperties}><span>{completion}%</span></div>
          <div><p>Overall completion</p><span>{completed} of {total} assignments complete</span></div>
        </Card>
      </div>

      <div className="admin-dashboard-grid">
        <Card className="completion-panel">
          <div className="panel-heading"><div><p className="eyebrow">AT A GLANCE</p><h2>Training completion</h2></div><span className="panel-icon"><GraduationCap size={19} /></span></div>
          {total ? <>
            <div className="completion-bar" aria-label={`${completed} completed, ${pending} pending`}><span className="bar-completed" style={{ width: `${completion}%` }} /><span className="bar-pending" style={{ width: `${Math.max(0, 100 - completion)}%` }} /></div>
            <div className="bar-legend"><span><i className="legend-dot legend-dot-green" />Completed <strong>{completed}</strong></span><span><i className="legend-dot legend-dot-amber" />Pending <strong>{pending}</strong></span></div>
          </> : <div className="empty-panel"><GraduationCap size={28} /><strong>Your training overview will appear here</strong><p>Create a module and assign training to see progress.</p></div>}
        </Card>

        <Card className="quick-start-panel">
          <div className="panel-heading"><div><p className="eyebrow">NEXT STEPS</p><h2>Build the learning path</h2></div><span className="panel-icon panel-icon-sage"><ArrowUpRight size={19} /></span></div>
          <p className="quick-start-copy">Create clear, focused training and keep every teacher moving toward classroom readiness.</p>
          <div className="next-step-list"><Link to="/admin/modules"><span>01</span><span>Create a training module <ArrowUpRight size={15} /></span></Link><Link to="/admin/assignments"><span>02</span><span>Assign training with due dates <ArrowUpRight size={15} /></span></Link><Link to="/admin/progress"><span>03</span><span>Follow teacher progress <ArrowUpRight size={15} /></span></Link></div>
        </Card>
      </div>

      <Card className="activity-panel">
        <div className="panel-heading"><div><p className="eyebrow">LATEST UPDATES</p><h2>Recent teacher activity</h2></div></div>
        {data.recent_activities.length ? <div className="activity-list">
          {data.recent_activities.slice(0, 6).map((activity, index) => <div className="activity-row" key={`${activity.teacher_id}-${activity.occurred_at}-${index}`}>
            <span className="activity-avatar">{activity.teacher_name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span>
            <span className="activity-copy"><strong>{activity.teacher_name}</strong><span>{activity.activity} <b>{activity.module_title}</b></span></span>
            <time>{relativeTime(activity.occurred_at)}</time>
          </div>)}
        </div> : <div className="activity-empty"><Activity size={20} /><span>Teacher activity will appear here as training begins.</span></div>}
      </Card>
    </>
  );
}

export function TeacherDashboardPage() {
  const { accessToken, user } = useAuth();
  const dashboard = useQuery({
    queryKey: ["teacher", "dashboard"],
    queryFn: async () => Promise.all([api.teacherProgress(accessToken!), api.teacherAssignments(accessToken!)] as const),
    enabled: Boolean(accessToken),
  });
  return (
    <div className="dashboard-page">
      <div className="page-heading-row">
        <div><p className="eyebrow">YOUR OVERVIEW</p><h1>Welcome back, {user?.full_name.split(" ")[0]}</h1><p className="page-subtitle">Your next step toward the classroom is ready.</p></div>
        <span className="readiness-pill"><span /> Teacher readiness</span>
      </div>
      {dashboard.isLoading ? <DashboardLoading /> : dashboard.isError ? <LoadError message={dashboard.error instanceof ApiError ? dashboard.error.message : "Please try again."} retry={() => void dashboard.refetch()} /> : (
        <TeacherDashboardContent progress={dashboard.data![0]} assignments={dashboard.data![1]} />
      )}
    </div>
  );
}

function TeacherDashboardContent({ progress, assignments }: { progress: TeacherProgressData; assignments: TeacherAssignment[] }) {
  const continueAssignment = assignments.find((assignment) => assignment.status === "IN_PROGRESS") ?? assignments.find((assignment) => assignment.status === "ASSIGNED");
  const nearestDeadline = progress.upcoming_deadlines[0];
  return (
    <>
      <div className="metric-grid metric-grid-four">
        <MetricCard label="Assigned modules" value={progress.total_assigned} detail="In your learning path" icon={BookOpen} tone="navy" />
        <MetricCard label="Completed" value={progress.completed} detail="Steps you’ve finished" icon={CheckCircle2} />
        <MetricCard label="Pending" value={progress.pending} detail="Ready when you are" icon={Clock3} tone="amber" />
        <MetricCard label="Overdue" value={progress.overdue} detail="Past their due date" icon={Activity} tone={progress.overdue ? "amber" : "green"} />
      </div>

      <div className="teacher-dashboard-grid">
        <Card className="continue-panel">
          <div className="continue-panel-top"><span className="panel-icon panel-icon-sage"><BookOpen size={19} /></span><span className="module-category">{continueAssignment?.module.category ?? "YOUR LEARNING PATH"}</span></div>
          <div className="progress-module-content">
            <p className="eyebrow">CONTINUE LEARNING</p>
            <h2>{continueAssignment?.module.title ?? "Your training is ready when you are"}</h2>
            <p>{continueAssignment?.module.description ?? "Your administrator will assign training modules here. Once assigned, you can read the content and complete each module at your own pace."}</p>
          </div>
          <div className="continue-panel-footer">
            <span>{continueAssignment ? `${continueAssignment.module.estimated_duration} min · Due ${dateLabel(continueAssignment.due_date)}` : "A steady path toward classroom readiness"}</span>
            {continueAssignment && <span className="module-state-label">{continueAssignment.status === "IN_PROGRESS" ? "In progress" : "Ready to start"}</span>}
          </div>
          {continueAssignment && <Link className="teacher-continue-link" to={`/teacher/training/${continueAssignment.id}`}>{continueAssignment.status === "IN_PROGRESS" ? "Continue this module" : "Open this module"}<ArrowUpRight size={16} /></Link>}
        </Card>

        <Card className="teacher-progress-panel">
          <div className="panel-heading"><div><p className="eyebrow">YOUR PROGRESS</p><h2>Training path</h2></div></div>
          <div className="teacher-progress-summary">
            <div className="large-completion-ring" style={{ "--progress": `${progress.completion_percentage}%` } as CSSProperties}><span>{progress.completion_percentage}%</span></div>
            <div><strong>{progress.completed} of {progress.total_assigned} modules complete</strong><span>Every completed step brings you closer to a confident first class.</span></div>
          </div>
          <div className="path-stage-list">
            <span><i className="stage-check"><CheckCircle2 size={15} /></i>Completed <b>{progress.completed}</b></span>
            <span><i className="stage-pending" />In progress <b>{assignments.filter((a) => a.status === "IN_PROGRESS").length}</b></span>
            <span><i className="stage-upcoming" />Assigned <b>{assignments.filter((a) => a.status === "ASSIGNED").length}</b></span>
          </div>
        </Card>
      </div>

      <Card className="deadlines-panel">
        <div className="panel-heading"><div><p className="eyebrow">KEEP YOUR MOMENTUM</p><h2>Upcoming deadlines</h2></div><Clock3 className="panel-heading-icon" size={19} /></div>
        {nearestDeadline ? <div className="deadline-feature"><span className="deadline-date"><b>{dateLabel(nearestDeadline.due_date).split(" ")[1]}</b><small>{dateLabel(nearestDeadline.due_date).split(" ")[0]}</small></span><span className="deadline-copy"><strong>{nearestDeadline.module_title}</strong><span>Due {dateLabel(nearestDeadline.due_date)}</span></span><span className="deadline-chip">Coming up</span></div> : <div className="deadline-empty">No upcoming deadlines. You’re all caught up.</div>}
      </Card>
    </>
  );
}
