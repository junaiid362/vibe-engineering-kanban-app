"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/use-theme";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [theme, toggleTheme] = useTheme();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const errorCode = new URLSearchParams(window.location.search).get("error");
    if (errorCode === "auth_callback") {
      setError("Authentication link is invalid or expired. Please try again.");
    }
  }, []);

  function switchMode(next: "signin" | "signup" | "forgot") {
    setMode(next);
    setError("");
    setNotice("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const fullName = String(data.get("fullName") ?? "").trim();

    if (!email || (mode !== "forgot" && !password) || (mode === "signup" && !fullName)) {
      setError("Please fill in all required fields.");
      return;
    }

    setPending(true);
    const supabase = createClient();

    if (mode === "forgot") {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      setPending(false);
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setNotice("If an account exists for that email, a password reset link has been sent.");
      return;
    }

    const result = mode === "signin"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
    setPending(false);

    if (result.error) {
      setError(result.error.message);
      return;
    }
    if (mode === "signup" && !result.data.session) {
      setNotice("Account created. Check your email to confirm, then sign in.");
      setMode("signin");
      return;
    }
    router.push("/");
    router.refresh();
  }

  const heading = mode === "signin" ? "Welcome back" : mode === "signup" ? "Join the team" : "Reset password";
  const subtitle = mode === "signin"
    ? "Sign in to open your team board."
    : mode === "signup"
      ? "Create an account to collaborate on the board."
      : "Enter your email and we will send you a reset link.";

  return (
    <div className="auth-shell" data-theme={theme}>
      <header className="topbar">
        <div className="brand-lockup">
          <span className="brand-name">meridian<span className="brand-dot">.</span></span>
          <span className="brand-divider" />
          <span className="workspace-name">Team workspace</span>
        </div>
        <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}>
          {theme === "light" ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
          <span className="theme-label">{theme === "light" ? "Dark" : "Light"}</span>
        </button>
      </header>
      <main className="auth-main">
        <section className="auth-card" aria-labelledby="auth-title">
          <p className="eyebrow"><span className="eyebrow-line" /> SHARED TEAM BOARD</p>
          <h1 id="auth-title">{heading}<span className="heading-dot" aria-hidden="true">.</span></h1>
          <p className="auth-subtitle">{subtitle}</p>
          {mode !== "forgot" && (
            <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
              <button type="button" role="tab" aria-selected={mode === "signin"} className={mode === "signin" ? "auth-tab-active" : ""} onClick={() => switchMode("signin")}>Sign in</button>
              <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "auth-tab-active" : ""} onClick={() => switchMode("signup")}>Create account</button>
            </div>
          )}
          <form className="task-form auth-form" onSubmit={handleSubmit}>
            {mode === "signup" && (
              <div className="field">
                <label htmlFor="auth-name">Full name <span className="required-mark" aria-hidden="true">*</span></label>
                <input id="auth-name" name="fullName" placeholder="Alex Morgan" maxLength={80} required autoComplete="name" />
              </div>
            )}
            <div className="field">
              <label htmlFor="auth-email">Email <span className="required-mark" aria-hidden="true">*</span></label>
              <input id="auth-email" name="email" type="email" placeholder="alex@company.com" required autoComplete="email" />
            </div>
            {mode !== "forgot" && (
              <div className="field">
                <div className="field-label-row">
                  <label htmlFor="auth-password">Password <span className="required-mark" aria-hidden="true">*</span></label>
                  {mode === "signin" && (
                    <button type="button" className="field-link" onClick={() => switchMode("forgot")}>Forgot password?</button>
                  )}
                </div>
                <input id="auth-password" name="password" type="password" placeholder="At least 6 characters" minLength={6} required autoComplete={mode === "signin" ? "current-password" : "new-password"} />
              </div>
            )}
            {error && <p className="auth-message auth-error" role="alert">{error}</p>}
            {notice && <p className="auth-message auth-notice" role="status">{notice}</p>}
            <button type="submit" className="button-primary auth-submit" disabled={pending}>
              {pending ? "Working..." : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            {mode === "forgot" && (
              <button type="button" className="auth-back" onClick={() => switchMode("signin")}>
                <ArrowLeft size={15} aria-hidden="true" /> Back to sign in
              </button>
            )}
          </form>
        </section>
      </main>
    </div>
  );
}
