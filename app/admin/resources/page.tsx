"use client";

import { useEffect, useState } from "react";

interface Resource {
  id: number;
  title: string | null;
  url: string | null;
  summary: string | null;
  category: string | null;
  reviewedAt: string | null;
}

const EMPTY_FORM = { title: "", url: "", summary: "", category: "", reviewedAt: "" };

export default function AdminResourcesPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    const res = await fetch("/api/admin/resources");
    if (res.ok) setResources(await res.json());
  };

  // Initial route data intentionally populates local list state after mount.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/resources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("新增失敗");
      setForm(EMPTY_FORM);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "發生錯誤");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("確定刪除此資源？")) return;
    await fetch(`/api/admin/resources/${id}`, { method: "DELETE" });
    await load();
  };

  return (
    <>
      <h1 className="adm-title">照顧資源管理</h1>

      {/* Add form */}
      <section className="adm-panel" aria-labelledby="add-resource-title">
        <h2 id="add-resource-title" className="adm-h2">新增資源</h2>
        <form onSubmit={handleSubmit} className="adm-form">
          <div className="adm-fields">
            <label className="adm-field">
              標題
              <input
                className="adm-input"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="資源名稱"
              />
            </label>
            <label className="adm-field">
              分類
              <input
                className="adm-input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="如：政府資訊、衛教文章"
              />
            </label>
          </div>

          <label className="adm-field">
            連結 URL
            <input
              className="adm-input"
              type="url"
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              placeholder="https://..."
            />
          </label>

          <label className="adm-field">
            摘要說明
            <textarea
              className="adm-input"
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="簡短描述此資源的內容與適用對象"
            />
          </label>

          <label className="adm-field">
            審查日期
            <input
              className="adm-input adm-input--auto"
              type="date"
              value={form.reviewedAt}
              onChange={(e) => setForm({ ...form, reviewedAt: e.target.value })}
            />
          </label>

          {error && <p role="alert" className="adm-notice adm-notice--error">{error}</p>}

          <div>
            <button type="submit" disabled={saving} className="adm-btn">
              {saving ? "新增中…" : "新增資源"}
            </button>
          </div>
        </form>
      </section>

      {/* Table */}
      <section className="adm-panel" aria-labelledby="resource-list-title">
        <h2 id="resource-list-title" className="adm-h2">
          資源列表 <span className="adm-muted">（{resources.length} 筆）</span>
        </h2>
        {resources.length === 0 ? (
          <p className="adm-empty">尚無資源，請使用上方表單新增。</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table adm-table--mid">
              <thead>
                <tr>
                  {["標題", "分類", "URL", "審查日期", "操作"].map((h) => (
                    <th key={h} scope="col">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {resources.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.title ?? "—"}</strong></td>
                    <td>
                      {r.category ? <span className="adm-pill adm-pill--info">{r.category}</span> : "—"}
                    </td>
                    <td className="adm-url">
                      {r.url ? (
                        <a href={r.url} target="_blank" rel="noopener noreferrer" className="adm-link">
                          {r.url.length > 40 ? r.url.slice(0, 40) + "…" : r.url}
                        </a>
                      ) : "—"}
                    </td>
                    <td className="adm-num">
                      {r.reviewedAt ? new Date(r.reviewedAt).toLocaleDateString("zh-TW") : "—"}
                    </td>
                    <td>
                      <button onClick={() => handleDelete(r.id)} className="adm-btn adm-btn--danger">
                        刪除
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
