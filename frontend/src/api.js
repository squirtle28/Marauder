let token = localStorage.getItem("marauder_token");

export const setToken = (t) => {
  token = t;
  t ? localStorage.setItem("marauder_token", t) : localStorage.removeItem("marauder_token");
};
export const hasToken = () => !!token;

async function request(path, method = "GET", body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const d = data.detail;
    const msg = Array.isArray(d) ? d.map((e) => e.msg).join(", ") : d || "Something went wrong";
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  register: (b) => request("/auth/register", "POST", b),
  login: (b) => request("/auth/login", "POST", b),
  me: () => request("/auth/me"),
  graph: () => request("/graph"),
  addNode: (b) => request("/nodes", "POST", b),
  updateNode: (id, b) => request(`/nodes/${id}`, "PATCH", b),
  deleteNode: (id) => request(`/nodes/${id}`, "DELETE"),
  addEdge: (b) => request("/edges", "POST", b),
  deleteEdge: (id) => request(`/edges/${id}`, "DELETE"),
};
