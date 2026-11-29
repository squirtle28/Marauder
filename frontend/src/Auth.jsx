import { useState } from "react";
import { api, setToken } from "./api";

export default function Auth({ onAuthed }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = async () => {
    setError("");
    try {
      const res = await (mode === "login" ? api.login : api.register)({ email, password });
      setToken(res.access_token);
      onAuthed(res.user);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <main className="auth">
      <div className="auth-card">
        <h1>Marauder</h1>
        <p className="muted">Map what you know. Pan and zoom through it.</p>
        <label>Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                 onKeyDown={(e) => e.key === "Enter" && submit()} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" onClick={submit}>
          {mode === "login" ? "Sign in" : "Create account"}
        </button>
        <button className="link" onClick={() => setMode(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "New here? Create an account" : "Have an account? Sign in"}
        </button>
      </div>
    </main>
  );
}
