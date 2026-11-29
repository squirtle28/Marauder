import { useEffect, useState } from "react";
import { api, hasToken, setToken } from "./api";
import Auth from "./Auth.jsx";
import Canvas from "./Canvas.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!hasToken());

  useEffect(() => {
    if (!hasToken()) return;
    api.me().then(setUser).catch(() => setToken(null)).finally(() => setReady(true));
  }, []);

  const signOut = () => { setToken(null); setUser(null); };

  if (!ready) return null;
  return user ? <Canvas user={user} onSignOut={signOut} /> : <Auth onAuthed={setUser} />;
}
