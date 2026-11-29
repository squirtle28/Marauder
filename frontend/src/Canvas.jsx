import { useCallback, useEffect, useRef, useState } from "react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import { api } from "./api";

const W = 5000, H = 4000, NODE_W = 220, NODE_H = 84;
const COLORS = ["#f2c14e", "#7bd3c1", "#8fb8ff", "#f08fa0", "#c3a6ff"];

export default function Canvas({ user, onSignOut }) {
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [selected, setSelected] = useState(null);
  const [linkFrom, setLinkFrom] = useState(null); // set while in connect mode
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const view = useRef({ scale: 1, positionX: 0, positionY: 0 });
  const drag = useRef(null);

  const fail = (e) => (e.status === 401 ? onSignOut() : setError(e.message));

  useEffect(() => {
    api.graph().then((g) => { setNodes(g.nodes); setEdges(g.edges); }).catch(fail);
  }, []);

  const addNode = async () => {
    const { scale, positionX, positionY } = view.current;
    const jitter = () => (Math.random() - 0.5) * 60;
    const x = (-positionX + window.innerWidth / 2) / scale - NODE_W / 2 + jitter();
    const y = (-positionY + window.innerHeight / 2) / scale - NODE_H / 2 + jitter();
    try {
      const n = await api.addNode({
        title: "Untitled idea", content: "", x, y,
        color: COLORS[nodes.length % COLORS.length],
      });
      setNodes((ns) => [...ns, n]);
      setSelected(n.id);
    } catch (e) { fail(e); }
  };

  const patchNode = useCallback((id, changes) =>
    setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, ...changes } : n))), []);

  const saveNode = (id, changes) => api.updateNode(id, changes).catch(fail);

  const removeNode = async (id) => {
    try {
      await api.deleteNode(id);
      setNodes((ns) => ns.filter((n) => n.id !== id));
      setEdges((es) => es.filter((e) => e.source !== id && e.target !== id));
      setSelected(null);
    } catch (e) { fail(e); }
  };

  const removeEdge = async (id) => {
    try { await api.deleteEdge(id); setEdges((es) => es.filter((e) => e.id !== id)); }
    catch (e) { fail(e); }
  };

  // --- dragging nodes (scale-aware so it feels right at any zoom) ---
  const onPointerDown = (e, node) => {
    if (connecting) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: node.id, sx: e.clientX, sy: e.clientY, ox: node.x, oy: node.y, moved: false };
    setSelected(node.id);
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const s = view.current.scale;
    d.moved = true;
    patchNode(d.id, {
      x: Math.max(0, Math.min(W - NODE_W, d.ox + (e.clientX - d.sx) / s)),
      y: Math.max(0, Math.min(H - NODE_H, d.oy + (e.clientY - d.sy) / s)),
    });
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved) {
      setNodes((ns) => {
        const n = ns.find((x) => x.id === d.id);
        if (n) saveNode(n.id, { x: n.x, y: n.y });
        return ns;
      });
    }
  };

  const onNodeClick = async (node) => {
    if (!connecting) return;
    if (!linkFrom) return setLinkFrom(node.id);
    if (linkFrom === node.id) return setLinkFrom(null);
    try {
      const edge = await api.addEdge({ source: linkFrom, target: node.id });
      setEdges((es) => [...es, edge]);
    } catch (e) { fail(e); }
    setLinkFrom(null);
    setConnecting(false);
  };

  const sel = nodes.find((n) => n.id === selected);
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

  return (
    <div className="stage">
      <TransformWrapper
        initialScale={1} minScale={0.25} maxScale={2.5}
        initialPositionX={-W / 2 + window.innerWidth / 2}
        initialPositionY={-H / 2 + window.innerHeight / 2}
        limitToBounds={false} doubleClick={{ disabled: true }}
        panning={{ excluded: ["node", "panel"] }}
        onTransformed={(_, s) => (view.current = s)}
        onInit={(r) => (view.current = r.state)}
      >
        {({ zoomIn, zoomOut, resetTransform }) => (
          <>
            <header className="bar">
              <strong className="brand">Marauder</strong>
              <button onClick={addNode}>Add node</button>
              <button className={connecting ? "on" : ""}
                      onClick={() => { setConnecting(!connecting); setLinkFrom(null); }}>
                {connecting ? (linkFrom ? "Pick the second node" : "Pick the first node") : "Link nodes"}
              </button>
              <span className="grow" />
              <button onClick={() => zoomOut()} aria-label="Zoom out">−</button>
              <button onClick={() => zoomIn()} aria-label="Zoom in">+</button>
              <button onClick={() => resetTransform()}>Reset view</button>
              <button className="quiet" onClick={onSignOut}>Sign out ({user.email})</button>
            </header>

            <TransformComponent wrapperClass="wrap" contentClass="content">
              <div className="canvas" style={{ width: W, height: H }}>
                <svg width={W} height={H} className="edges">
                  {edges.map((e) => {
                    const a = byId[e.source], b = byId[e.target];
                    if (!a || !b) return null;
                    const x1 = a.x + NODE_W / 2, y1 = a.y + NODE_H / 2;
                    const x2 = b.x + NODE_W / 2, y2 = b.y + NODE_H / 2;
                    const mx = (x1 + x2) / 2;
                    return (
                      <g key={e.id} className="edge" onDoubleClick={() => removeEdge(e.id)}>
                        <path d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} />
                        <path className="hit" d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} />
                      </g>
                    );
                  })}
                </svg>
                {nodes.map((n) => (
                  <div key={n.id}
                       className={`node ${selected === n.id ? "sel" : ""} ${linkFrom === n.id ? "from" : ""} ${connecting ? "linking" : ""}`}
                       style={{ left: n.x, top: n.y, width: NODE_W, minHeight: NODE_H, "--c": n.color }}
                       onPointerDown={(e) => onPointerDown(e, n)}
                       onPointerMove={onPointerMove} onPointerUp={onPointerUp}
                       onClick={() => onNodeClick(n)}>
                    <h3>{n.title}</h3>
                    {n.content && <p>{n.content.slice(0, 90)}{n.content.length > 90 ? "…" : ""}</p>}
                  </div>
                ))}
              </div>
            </TransformComponent>
          </>
        )}
      </TransformWrapper>

      {nodes.length === 0 && (
        <div className="empty">Your map is empty. Select “Add node” to place your first idea.</div>
      )}
      {error && <div className="toast" onClick={() => setError("")}>{error}</div>}

      {sel && (
        <aside className="panel">
          <input value={sel.title} maxLength={120}
                 onChange={(e) => patchNode(sel.id, { title: e.target.value })}
                 onBlur={() => sel.title.trim() && saveNode(sel.id, { title: sel.title })} />
          <textarea value={sel.content} rows={8} placeholder="Notes"
                    onChange={(e) => patchNode(sel.id, { content: e.target.value })}
                    onBlur={() => saveNode(sel.id, { content: sel.content })} />
          <div className="swatches">
            {COLORS.map((c) => (
              <button key={c} aria-label={`Color ${c}`} style={{ background: c }}
                      className={c === sel.color ? "active" : ""}
                      onClick={() => { patchNode(sel.id, { color: c }); saveNode(sel.id, { color: c }); }} />
            ))}
          </div>
          <p className="muted small">Double-click a line to remove the link.</p>
          <button className="danger" onClick={() => removeNode(sel.id)}>Delete node</button>
        </aside>
      )}
    </div>
  );
}
