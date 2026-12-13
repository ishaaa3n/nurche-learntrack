import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Leaf, LoaderCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import { api, ApiError } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { Button, Input, Label } from "../components/ui";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
  remember: z.boolean(),
});

type LoginValues = z.infer<typeof loginSchema>;

function roleHome(role: string) {
  return role === "ADMIN" ? "/admin/dashboard" : "/teacher/dashboard";
}

export function LoginPage() {
  const { setSession, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [helpNotice, setHelpNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", remember: false },
  });

  useEffect(() => {
    if (user) navigate(roleHome(user.role), { replace: true });
  }, [navigate, user]);

  if (user) return null;

  const onSubmit = handleSubmit(async ({ email, password, remember }) => {
    setRequestError("");
    setSubmitting(true);
    try {
      const result = await api.login(email, password);
      setSession(result.access_token, result.user, remember);
      const intendedPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      navigate(intendedPath ?? roleHome(result.user.role), { replace: true });
    } catch (error) {
      setRequestError(error instanceof ApiError ? error.message : "We couldn’t sign you in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <main className="login-page">
      <section className="login-brand-panel">
        <div className="brand-lockup">
          <img src="/images/logo.png" alt="Nurche" />
        </div>
        <div className="brand-copy">
          <p className="eyebrow">TEACHER READINESS</p>
          <h1>Prepare with confidence.<br />Teach with impact.</h1>
          <p className="brand-description">Nurche guides teachers through the structured training, practice, and readiness milestones they need before leading live classes.</p>
        </div>
        <p className="brand-footer">A clear path from learning to leading a class</p>
      </section>

      <section className="login-form-panel">
        <div className="login-card-wrap">
          <div className="login-heading">
            <p className="eyebrow">YOUR TRAINING SPACE</p>
            <h2>Welcome back</h2>
            <p>Sign in to continue your teacher readiness training.</p>
          </div>

          <form className="login-form" onSubmit={onSubmit} noValidate>
            {requestError && <div className="form-alert" role="alert">{requestError}</div>}
            <div className="form-field">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="you@school.edu"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
                {...register("email")}
              />
              {errors.email && <span className="field-error" id="email-error">{errors.email.message}</span>}
            </div>

            <div className="form-field">
              <Label htmlFor="password">Password</Label>
              <div className="password-input-wrap">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "password-error" : undefined}
                  {...register("password")}
                />
                <button
                  className="password-visibility"
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
              {errors.password && <span className="field-error" id="password-error">{errors.password.message}</span>}
            </div>

            <div className="login-options">
              <label className="remember-option"><input type="checkbox" {...register("remember")} /><span>Remember me</span></label>
              <button className="text-action" type="button" onClick={() => setHelpNotice((visible) => !visible)}>Forgot password?</button>
            </div>
            {helpNotice && <p className="help-notice" role="status">Ask your Nurche administrator to reset your password.</p>}

            <Button className="login-submit" type="submit" disabled={submitting}>
              {submitting && <LoaderCircle size={17} className="animate-spin" />}
              {submitting ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <div className="login-divider"><span /></div>
          <p className="account-help">Need an account? <span>Ask your Nurche administrator.</span></p>
          <p className="login-security"><Leaf size={14} /> A supportive space for your professional growth</p>
        </div>
        <div className="login-bottom-note">© {new Date().getFullYear()} Nurche Teacher Training</div>
      </section>
    </main>
  );
}
