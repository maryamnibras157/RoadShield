import { useState, type FormEvent } from "react";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { AuthLayout } from "../components/auth/AuthLayout";
import { PasswordInput } from "../components/auth/PasswordInput";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { useAuth } from "../context/AuthContext";
import { cn } from "../lib/cn";

interface FieldErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const checks = [
    { label: "At least 8 characters", met: password.length >= 8 },
    { label: "One uppercase letter", met: /[A-Z]/.test(password) },
    { label: "One lowercase letter", met: /[a-z]/.test(password) },
    { label: "One number", met: /\d/.test(password) },
  ];

  function validate(): boolean {
    const errors: FieldErrors = {};
    const cleanedName = fullName.trim();
    const cleanedEmail = email.trim();

    if (cleanedName.length < 2) {
      errors.fullName = "Please enter your full name (at least 2 characters).";
    }
    if (!cleanedEmail) {
      errors.email = "Please enter your email address.";
    } else if (!EMAIL_PATTERN.test(cleanedEmail)) {
      errors.email = "Please enter a valid email address.";
    }
    if (password.length < 8) {
      errors.password = "Password must be at least 8 characters long.";
    } else if (!checks.every((item) => item.met)) {
      errors.password = "Password must include uppercase, lowercase, and a number.";
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = "Passwords do not match.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!validate()) {
      return;
    }

    setSubmitting(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      });
      navigate("/", { replace: true });
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Unable to create your account right now. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Register to access RoadShield road safety intelligence tools."
    >
      <div className="space-y-4">
        {formError ? (
          <Alert tone="error" title="Registration failed">
            {formError}
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="register-name"
              className="mb-1.5 block text-sm font-medium text-navy-800"
            >
              Full name
            </label>
            <input
              id="register-name"
              name="fullName"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (fieldErrors.fullName) {
                  setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                }
              }}
              placeholder="Your full name"
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.fullName)}
              aria-describedby={
                fieldErrors.fullName ? "register-name-error" : undefined
              }
              className={cn(
                "block w-full border bg-surface px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-500/70 transition-colors focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:bg-surface-subtle disabled:text-navy-500",
                fieldErrors.fullName ? "border-severity-high" : "border-surface-line",
              )}
            />
            {fieldErrors.fullName ? (
              <p
                id="register-name-error"
                role="alert"
                className="mt-1.5 text-xs text-severity-high"
              >
                {fieldErrors.fullName}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="mb-1.5 block text-sm font-medium text-navy-800"
            >
              Email address
            </label>
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              placeholder="you@organization.org"
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={
                fieldErrors.email ? "register-email-error" : undefined
              }
              className={cn(
                "block w-full border bg-surface px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-500/70 transition-colors focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:bg-surface-subtle disabled:text-navy-500",
                fieldErrors.email ? "border-severity-high" : "border-surface-line",
              )}
            />
            {fieldErrors.email ? (
              <p
                id="register-email-error"
                role="alert"
                className="mt-1.5 text-xs text-severity-high"
              >
                {fieldErrors.email}
              </p>
            ) : null}
          </div>

          <div>
            <PasswordInput
              id="register-password"
              label="Password"
              value={password}
              onChange={(val) => {
                setPassword(val);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              autoComplete="new-password"
              placeholder="Create a strong password"
              error={fieldErrors.password}
              disabled={submitting}
            />
            <ul className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
              {checks.map((check) => (
                <li
                  key={check.label}
                  className={cn(
                    "flex items-center gap-1.5",
                    check.met ? "text-status-ok" : "text-navy-500",
                  )}
                >
                  <Check
                    className={cn(
                      "h-3 w-3 shrink-0",
                      check.met ? "opacity-100" : "opacity-35",
                    )}
                  />
                  <span>{check.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <PasswordInput
            id="register-confirm-password"
            label="Confirm password"
            value={confirmPassword}
            onChange={(val) => {
              setConfirmPassword(val);
              if (fieldErrors.confirmPassword) {
                setFieldErrors((prev) => ({
                  ...prev,
                  confirmPassword: undefined,
                }));
              }
            }}
            autoComplete="new-password"
            placeholder="Re-enter your password"
            error={fieldErrors.confirmPassword}
            disabled={submitting}
          />

          <Button
            type="submit"
            variant="primary"
            className="mt-2 w-full py-2.5"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating account...
              </>
            ) : (
              <>
                Create account
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </form>

        <div className="lane-divider my-6" aria-hidden="true" />

        <p className="text-center text-sm text-navy-600">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-accent transition-colors hover:text-accent-hover hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
