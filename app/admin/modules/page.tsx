"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Module {
  id: number;
  title: string | null;
  position: number | null;
  published: boolean | null;
  _count: { lessons: number };
}

export default function AdminModulesPage() {
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  async function load() {
    const res = await fetch("/api/admin/modules");
    const data = await res.json();
    setModules(data);
    setLoading(false);
  }

  // Initial route data intentionally populates local list state after mount.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    await fetch("/api/admin/modules", {
      method: "POST",
      body: JSON.stringify({ title: newTitle }),
      headers: { "Content-Type": "application/json" },
    });
    setNewTitle("");
    setCreating(false);
    load();
  }

  async function togglePublished(id: number, current: boolean | null) {
    await fetch(`/api/admin/modules/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ published: !current }),
      headers: { "Content-Type": "application/json" },
    });
    load();
  }

  async function handleDelete(id: number) {
    if (!confirm("確定刪除此單元？課堂和學習進度也會一併刪除。")) return;
    await fetch(`/api/admin/modules/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <>
      <h1 className="adm-title">課程管理</h1>

      {/* New module form */}
      <form onSubmit={handleCreate} className="adm-row">
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="新增單元名稱…"
          aria-label="新增單元名稱"
          className="adm-input adm-input--auto"
          style={{ flex: "1 1 16rem" }}
        />
        <button type="submit" disabled={creating} className="adm-btn">
          {creating ? "新增中…" : "+ 新增單元"}
        </button>
      </form>

      {loading ? (
        <p className="adm-muted">載入中…</p>
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table adm-table--mid">
            <thead>
              <tr>
                {["排序", "單元名稱", "課堂數", "狀態", "操作"].map((h) => (
                  <th key={h} scope="col">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {modules.map((m) => (
                <tr key={m.id}>
                  <td className="adm-num">{m.position ?? "—"}</td>
                  <td>
                    <Link href={`/admin/modules/${m.id}`} className="adm-code">
                      {m.title ?? "（無標題）"}
                    </Link>
                  </td>
                  <td className="adm-num">{m._count.lessons}</td>
                  <td>
                    <button
                      onClick={() => togglePublished(m.id, m.published)}
                      className={`adm-pill ${m.published ? "adm-pill--ok" : "adm-pill--off"}`}
                    >
                      {m.published ? "已發布" : "草稿"}
                    </button>
                  </td>
                  <td>
                    <div className="adm-row">
                      <Link href={`/admin/modules/${m.id}`} className="adm-btn-text">編輯</Link>
                      <button onClick={() => handleDelete(m.id)} className="adm-btn-text adm-btn-text--danger">
                        刪除
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {modules.length === 0 && <p className="adm-empty">尚無課程資料。</p>}
        </div>
      )}
    </>
  );
}
