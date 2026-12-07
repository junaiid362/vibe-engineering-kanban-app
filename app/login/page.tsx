"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Moon, Sun } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email")).trim();
    const password = String(data.get("password"));
    const fullName = String(data.get("fullName") ?? "").trim();

    if (!email || !password || (mode === "signup" && !fullName)) {
      setError("Please fill in all required fields.");
      return;
    }

    setPending(true);
    const supabase = createClient();
    const result = mode === "signin"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } });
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

  return (
    <div className="auth-shell" data-theme={theme}>
      <header className="topbar">
        <div className="brand-lockup">
          <span className="brand-name">meridian<span className="brand-dot">.</span></span>
          <span className="brand-divider" />
          <span className="workspace-name">Team workspace</span>
        </div>
        <button className="theme-toggle" onClick={() => setTheme(theme === "light" ? "dark" : "light")} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}>
          {theme === "light" ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
          <span className="theme-label">{theme === "light" ? "Dark" : "Light"}</span>
        </button>
      </header>
      <main className="auth-main">
        <section className="auth-card" aria-labelledby="auth-title">
          <p className="eyebrow"><span className="eyebrow-line" /> SHARED TEAM BOARD</p>
          <h1 id="auth-title">{mode === "signin" ? "Welcome back" : "Join the team"}<span className="heading-dot" aria-hidden="true">.</span></h1>
          <p className="auth-subtitle">{mode === "signin" ? "Sign in to open your team board." : "Create an account to collaborate on the board."}</p>
          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button type="button" role="tab" aria-selected={mode === "signin"} className={mode === "signin" ? "auth-tab-active" : ""} onClick={() => { setMode("signin"); setError(""); setNotice(""); }}>Sign in</button>
            <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "auth-tab-active" : ""} onClick={() => { setMode("signup"); setError(""); setNotice(""); }}>Create account</button>
          </div>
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
            <div className="field">
              <label htmlFor="auth-password">Password <span className="required-mark" aria-hidden="true">*</span></label>
              <input id="auth-password" name="password" type="password" placeholder="At least 6 characters" minLength={6} required autoComplete={mode === "signin" ? "current-password" : "new-password"} />
            </div>
            {error && <p className="auth-message auth-error" role="alert">{error}</p>}
            {notice && <p className="auth-message auth-notice" role="status">{notice}</p>}
            <button type="submit" className="button-primary auth-submit" disabled={pending}>
              {pending ? "Working..." : mode === "signin" ? "Sign in" : "Create account"}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
