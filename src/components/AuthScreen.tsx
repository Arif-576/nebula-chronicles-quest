import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Logo } from "./Logo";

type Mode = "signin" | "signup";

export function AuthScreen({ onAuthed }: { onAuthed: (username: string) => void }) {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");

  const validate = () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email";
    if (password.length < 6) return "Password must be 6+ characters";
    if (mode === "signup") {
      if (!/^[A-Za-z0-9_]{3,16}$/.test(username))
        return "Username: 3-16 letters / numbers / _";
    }
    return null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null); setInfo(null);
    const v = validate(); if (v) { setErr(v); return; }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: {
            data: { username: username.trim() },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        if (data.session) onAuthed(username.trim());
        else setInfo("Check your inbox to verify your email, then sign in.");
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        // Fast path: derive a name from session metadata, skip extra round-trip.
        const meta = (data.user?.user_metadata as any) || {};
        const fallback = (meta.username ?? email.split("@")[0] ?? "PILOT")
          .toString().toUpperCase().slice(0, 10);
        onAuthed(fallback);
      }
    } catch (e: any) {
      setErr(e?.message ?? "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const sendReset = async () => {
    setErr(null); setInfo(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail)) { setErr("Enter a valid email"); return; }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setInfo("Recovery link sent. Check your inbox.");
      setForgotOpen(false);
    } catch (e: any) {
      setErr(e?.message ?? "Couldn't send reset email");
    } finally {
      setBusy(false);
    }
  };

  const signInGoogle = async () => {
    setErr(null); setInfo(null); setBusy(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) throw result.error;
      if (result.redirected) return;
      const { data } = await supabase.auth.getUser();
      const meta = (data.user?.user_metadata as any) || {};
      const fallback = (meta.username ?? meta.full_name ?? data.user?.email?.split("@")[0] ?? "PILOT")
        .toString().toUpperCase().slice(0, 10);
      onAuthed(fallback);
    } catch (e: any) {
      setErr(e?.message ?? "Google sign-in failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative z-10 mx-auto flex h-full max-w-md flex-col items-center justify-center gap-5 px-6 py-8 text-center">
      <Logo size={88} />
      <h1 className="font-display text-3xl font-black leading-none">
        NEBULAR <span className="text-gradient">ECHO</span>
      </h1>
      <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground">
        {mode === "signin" ? "Pilot Sign-In" : "Enlist New Pilot"}
      </p>

      <form onSubmit={submit} className="w-full glass rounded-2xl p-5 text-left space-y-3">
        {mode === "signup" && (
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded-lg bg-secondary/40 px-4 py-3 text-sm outline-none border border-border focus:border-accent"
            placeholder="Pilot username"
            autoComplete="username"
          />
        )}
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg bg-secondary/40 px-4 py-3 text-sm outline-none border border-border focus:border-accent"
          placeholder="Email"
          autoComplete="email"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg bg-secondary/40 px-4 py-3 text-sm outline-none border border-border focus:border-accent"
          placeholder="Password"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
        />

        {err && <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">{err}</div>}
        {info && <div className="rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-xs text-accent">{info}</div>}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400 px-6 py-3 font-display text-sm font-black tracking-widest text-background neon-glow transition-transform active:scale-95 disabled:opacity-60"
        >
          {busy ? "…" : mode === "signin" ? "▶ ENTER COCKPIT" : "✦ ENLIST"}
        </button>

        {mode === "signin" && !forgotOpen && (
          <button
            type="button"
            onClick={() => { setForgotOpen(true); setForgotEmail(email); setErr(null); setInfo(null); }}
            className="w-full text-[11px] uppercase tracking-[0.3em] text-muted-foreground hover:text-accent"
          >
            Forgot password?
          </button>
        )}

        {forgotOpen && (
          <div className="space-y-2 rounded-lg border border-accent/30 bg-accent/5 p-3">
            <p className="text-[10px] uppercase tracking-widest text-accent">Recover Pilot Access</p>
            <input
              type="email"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              className="w-full rounded-lg bg-secondary/40 px-3 py-2 text-sm outline-none border border-border focus:border-accent"
              placeholder="Email for recovery link"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={sendReset}
                disabled={busy}
                className="flex-1 rounded-full bg-accent px-4 py-2 text-xs font-bold uppercase tracking-widest text-background disabled:opacity-60"
              >
                Send Link
              </button>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="rounded-full border border-border px-4 py-2 text-xs uppercase tracking-widest text-muted-foreground"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </form>

      <div className="flex w-full items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">or</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <button
        type="button"
        onClick={signInGoogle}
        disabled={busy}
        className="flex w-full items-center justify-center gap-3 rounded-full border border-border bg-secondary/40 px-6 py-3 text-sm font-semibold tracking-wide text-foreground transition-colors hover:border-accent disabled:opacity-60"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.4 29.3 35.5 24 35.5c-6.4 0-11.5-5.2-11.5-11.5S17.6 12.5 24 12.5c2.9 0 5.6 1.1 7.7 2.9l5.7-5.7C33.9 6.4 29.2 4.5 24 4.5 13.2 4.5 4.5 13.2 4.5 24S13.2 43.5 24 43.5 43.5 34.8 43.5 24c0-1.2-.1-2.4-.4-3.5z"/>
          <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.5 15.9 18.9 12.5 24 12.5c2.9 0 5.6 1.1 7.7 2.9l5.7-5.7C33.9 6.4 29.2 4.5 24 4.5 16.3 4.5 9.7 8.8 6.3 14.7z"/>
          <path fill="#4CAF50" d="M24 43.5c5.1 0 9.7-1.9 13.2-5l-6.1-5c-2 1.4-4.5 2.2-7.1 2.2-5.3 0-9.7-3.1-11.3-7.5l-6.5 5C9.6 39.1 16.2 43.5 24 43.5z"/>
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.3 4.1-4.2 5.5l6.1 5c-.4.4 6.6-4.8 6.6-14.5 0-1.2-.1-2.4-.2-3.5z"/>
        </svg>
        Continue with Google
      </button>

      <button
        type="button"
        onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setErr(null); setInfo(null); }}
        className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground hover:text-accent"
      >
        {mode === "signin" ? "New pilot? Enlist →" : "← Already a pilot? Sign in"}
      </button>

      <p className="text-[9px] uppercase tracking-widest text-muted-foreground">
        Email verified · Secure session · Your runs save to the cloud
      </p>
    </div>
  );
}