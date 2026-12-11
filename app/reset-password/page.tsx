"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/use-theme";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [theme, toggleTheme] = useTheme();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") ?? "");
    const confirm = String(data.get("confirm") ?? "");

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setPending(true);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setPending(false);

    if (updateError) {
      setError(updateError.message);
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
        <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}>
          {theme === "light" ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
          <span className="theme-label">{theme === "light" ? "Dark" : "Light"}</span>
        </button>
      </header>
      <main className="auth-main">
        <section className="auth-card" aria-labelledby="reset-title">
          <p className="eyebrow"><span className="eyebrow-line" /> ACCOUNT RECOVERY</p>
          <h1 id="reset-title">Set a new password<span className="heading-dot" aria-hidden="true">.</span></h1>
          <p className="auth-subtitle">Choose a new password for your Meridian account.</p>
          <form className="task-form auth-form" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="reset-password">New password <span className="required-mark" aria-hidden="true">*</span></label>
              <input id="reset-password" name="password" type="password" placeholder="At least 6 characters" minLength={6} required autoComplete="new-password" />
            </div>
            <div className="field">
              <label htmlFor="reset-confirm">Confirm password <span className="required-mark" aria-hidden="true">*</span></label>
              <input id="reset-confirm" name="confirm" type="password" placeholder="Repeat your password" minLength={6} required autoComplete="new-password" />
            </div>
            {error && <p className="auth-message auth-error" role="alert">{error}</p>}
            <button type="submit" className="button-primary auth-submit" disabled={pending}>
              {pending ? "Updating..." : "Update password"}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            <Link href="/" className="auth-back">
              <ArrowLeft size={15} aria-hidden="true" /> Back to board
            </Link>
          </form>
        </section>
      </main>
    </div>
  );
}
