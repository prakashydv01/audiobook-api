"use client";

import { useState } from "react";
import styles from "../legal.module.css";

export default function DeleteAccount() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!confirm("Delete this account and all its data? This cannot be undone.")) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <div>
        <h1>Delete your Vozra account</h1>
        <p className={styles.muted}>Vozra – Audio Books</p>
        <p>
          Use this page to delete your account and its data without opening the app. You can also do it in the app:
          Profile, then Delete account.
        </p>
        <p>This permanently deletes:</p>
        <ul>
          <li>your account (name, email and password),</li>
          <li>your listening progress and history,</li>
          <li>your favorites and bookmarks,</li>
          <li>your notification token.</li>
        </ul>
        <p>Deleting cannot be undone. Books downloaded on a phone stay on that phone until you remove the app.</p>

        {done ? (
          <p className={styles.done} role="status">Your account and data have been deleted.</p>
        ) : (
          <form className={styles.card} onSubmit={submit}>
            <label>
              Email
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label>
              Password
              <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <button disabled={busy || !email || !password}>{busy ? "Deleting…" : "Delete my account"}</button>
          </form>
        )}
      </div>
    </main>
  );
}