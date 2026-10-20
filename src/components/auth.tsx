"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { browserClient } from "@/lib/browser";
import { Notice } from "./ui";
export function Login() {
  const router = useRouter(),
    [mode, setMode] = useState<"signin" | "reset">("signin"),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const d = new FormData(e.currentTarget);
    try {
      const db = browserClient(),
        email = String(d.get("email")).trim();
      if (mode === "reset") {
        const { error } = await db.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=/password`,
        });
        if (error) throw error;
        setMessage(
          "If this account is eligible, a password reset email will arrive. Open it in this browser.",
        );
      } else {
        const { error } = await db.auth.signInWithPassword({
          email,
          password: String(d.get("password")),
        });
        if (error) throw error;
        router.replace("/console");
        router.refresh();
      }
    } catch {
      setError(
        mode === "signin"
          ? "Sign-in failed. Check your credentials and try again."
          : "Could not request recovery. Try again shortly.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="form-stack">
      <label>
        Email address
        <input
          type="email"
          name="email"
          autoComplete="username"
          required
          maxLength={254}
        />
      </label>
      {mode === "signin" && (
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
          />
        </label>
      )}
      {error && <Notice error>{error}</Notice>}
      {message && <Notice>{message}</Notice>}
      <button className="button" disabled={busy}>
        {busy
          ? "Please wait…"
          : mode === "signin"
            ? "Sign in"
            : "Send recovery email"}
        <ArrowRight size={17} />
      </button>
      <button
        type="button"
        className="text-link"
        onClick={() => {
          setMode(mode === "signin" ? "reset" : "signin");
          setMessage("");
          setError("");
        }}
      >
        {mode === "signin" ? "Forgot password?" : "Back to sign in"}
      </button>
    </form>
  );
}
export function Security() {
  const router = useRouter(),
    [factor, setFactor] = useState(""),
    [qr, setQr] = useState(""),
    [secret, setSecret] = useState(""),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    browserClient()
      .auth.mfa.listFactors()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setError("Could not load authenticators. Sign in again.");
        else {
          setFactor(data.totp.find((f) => f.status === "verified")?.id ?? "");
          setReady(true);
        }
      })
      .catch(() => {
        if (active) setError("Security service unavailable. Retry shortly.");
      });
    return () => {
      active = false;
    };
  }, []);
  async function enroll() {
    setBusy(true);
    setError("");
    try {
      const db = browserClient();
      const { data, error } = await db.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `Finoredesk admin ${new Date().toISOString().slice(0, 16)}`,
        issuer: "Finoredesk Admin",
      });
      if (error) throw error;
      setFactor(data.id);
      setQr(data.totp.qr_code);
      setSecret(data.totp.secret);
    } catch {
      setError(
        "Could not start enrollment. Check your authenticator settings or retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function verify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { error } = await browserClient().auth.mfa.challengeAndVerify({
        factorId: factor,
        code: String(new FormData(e.currentTarget).get("code")),
      });
      if (error) throw error;
      router.replace(
        sessionStorage.getItem("admin-password-return") === "1"
          ? "/password"
          : "/console",
      );
      sessionStorage.removeItem("admin-password-return");
      router.refresh();
    } catch {
      setError(
        "Code could not be verified. Enter a current authenticator code.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <ShieldCheck size={32} />
      <h1>
        {qr
          ? "Connect your authenticator."
          : factor
            ? "Verify your identity."
            : "Protect platform access."}
      </h1>
      <p className="muted">
        Every platform staff role requires multi-factor authentication.
      </p>
      {qr && (
        <>
          <img className="qr" src={qr} alt="Authenticator enrollment QR code" />
          <details>
            <summary>Enter setup key manually</summary>
            <code className="secret">{secret}</code>
          </details>
        </>
      )}
      {factor ? (
        <form onSubmit={verify} className="form-stack">
          <label>
            Authenticator code
            <input
              name="code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              autoComplete="one-time-code"
              required
            />
          </label>
          <button className="button" disabled={busy}>
            {busy ? "Verifying…" : "Verify and continue"}
          </button>
        </form>
      ) : (
        <button className="button" disabled={!ready || busy} onClick={enroll}>
          Set up authenticator
        </button>
      )}
      {error && <Notice error>{error}</Notice>}
    </>
  );
}
export function Password() {
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const d = new FormData(e.currentTarget),
      password = String(d.get("password"));
    if (password !== d.get("confirm")) {
      setError("Passwords must match.");
      setBusy(false);
      return;
    }
    try {
      const db = browserClient();
      const aal = await db.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal.error) throw aal.error;
      if (aal.data.currentLevel !== "aal2") {
        sessionStorage.setItem("admin-password-return", "1");
        router.replace("/security");
        return;
      }
      const { error } = await db.auth.updateUser({ password });
      if (error) throw error;
      router.replace("/console?password=changed");
      router.refresh();
    } catch {
      setError(
        "Could not update the password. Check the password policy or request a fresh recovery link.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="form-stack">
      <label>
        New password
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          required
        />
      </label>
      <small>At least 12 characters.</small>
      <label>
        Confirm password
        <input
          name="confirm"
          type="password"
          autoComplete="new-password"
          minLength={12}
          required
        />
      </label>
      {error && <Notice error>{error}</Notice>}
      <button className="button" disabled={busy}>
        {busy ? "Saving…" : "Update password"}
      </button>
    </form>
  );
}
