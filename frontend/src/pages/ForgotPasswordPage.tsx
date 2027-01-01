import { useState, type FormEvent } from "react";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { AuthLayout } from "../components/auth/AuthLayout";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { cn } from "../lib/cn";
import { forgotPasswordRequest } from "../services/auth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailError(null);
    setApiError(null);
    setConfirmation(null);

    const trimmed = email.trim();
    if (!trimmed) {
      setEmailError("Please enter the email address linked to your account.");
      return;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setEmailError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await forgotPasswordRequest(trimmed);
      setConfirmation(response.message);
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : "Unable to process your request right now.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your account email to request password recovery instructions."
    >
      <div className="space-y-4">
        {apiError ? (
          <Alert tone="error" title="Request failed">
            {apiError}
          </Alert>
        ) : null}

        {confirmation ? (
          <div className="space-y-4">
            <Alert tone="info" title="Recovery request received">
              <div className="flex items-start gap-2">
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>{confirmation}</span>
              </div>
            </Alert>
            <Link to="/login" className="block">
              <Button variant="primary" className="w-full py-2.5">
                <ArrowLeft className="h-4 w-4" />
                Back to sign in
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="forgot-email"
                className="mb-1.5 block text-sm font-medium text-navy-800"
              >
                Email address
              </label>
              <input
                id="forgot-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError(null);
                }}
                placeholder="you@organization.org"
                disabled={submitting}
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? "forgot-email-error" : undefined}
                className={cn(
                  "block w-full border bg-surface px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-navy-500/70 transition-colors focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:bg-surface-subtle disabled:text-navy-500",
                  emailError ? "border-severity-high" : "border-surface-line",
                )}
              />
              {emailError ? (
                <p
                  id="forgot-email-error"
                  role="alert"
                  className="mt-1.5 text-xs text-severity-high"
                >
                  {emailError}
                </p>
              ) : null}
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full py-2.5"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending request...
                </>
              ) : (
                "Send reset instructions"
              )}
            </Button>
          </form>
        )}

        <div className="lane-divider my-6" aria-hidden="true" />

        <div className="text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 transition-colors hover:text-accent"
          >
            <ArrowLeft className="h-4 w-4" />
            Return to sign in
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
