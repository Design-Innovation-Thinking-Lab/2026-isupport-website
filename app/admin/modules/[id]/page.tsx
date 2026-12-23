"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

interface Lesson {
  id: number;
  title: string | null;
  position: number | null;
  durationSeconds: number | null;
  audioUrl: string | null;
  description: string | null;
}

interface Module {
  id: number;
  title: string | null;
  description: string | null;
  position: number | null;
  published: boolean | null;
  lessons: Lesson[];
}

const BLANK_LESSON = { title: "", position: "", durationSeconds: "", audioUrl: "", description: "" };

export default function AdminModuleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [mod, setMod] = useState<Module | null>(null);
  const [loading, setLoading] = useState(true);

  // Module edit state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [position, setPosition] = useState("");
  const [published, setPublished] = useState(false);
  const [saving, setSaving] = useState(false);

  // New lesson form
  const [newLesson, setNewLesson] = useState({ ...BLANK_LESSON });
  const [addingLesson, setAddingLesson] = useState(false);

  // Editing lesson
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editLesson, setEditLesson] = useState({ ...BLANK_LESSON });

  async function load() {
    const res = await fetch(`/api/admin/modules/${id}`);
    if (!res.ok) { router.push("/admin/modules"); return; }
    const data: Module = await res.json();
    setMod(data);
    setTitle(data.title ?? "");
    setDescription(data.description ?? "");
    setPosition(String(data.position ?? ""));
    setPublished(data.published ?? false);
    setLoading(false);
  }

  // Initial route data intentionally populates local form state after mount.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [id]);

  async function saveModule(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await fetch(`/api/admin/modules/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ title, description, position: position ? parseInt(position) : null, published }),
      headers: { "Content-Type": "application/json" },
    });
    setSaving(false);
    load();
  }

  async function addLesson(e: React.FormEvent) {
    e.preventDefault();
    setAddingLesson(true);
    await fetch("/api/admin/lessons", {
      method: "POST",
      body: JSON.stringify({
        learningModuleId: parseInt(id),
        title: newLesson.title,
        position: newLesson.position ? parseInt(newLesson.position) : null,
        durationSeconds: newLesson.durationSeconds ? parseInt(newLesson.durationSeconds) : null,
        audioUrl: newLesson.audioUrl || null,
        description: newLesson.description || null,
      }),
      headers: { "Content-Type": "application/json" },
    });
    setNewLesson({ ...BLANK_LESSON });
    setAddingLesson(false);
    load();
  }

  async function saveLesson(lessonId: number) {
    await fetch(`/api/admin/lessons/${lessonId}`, {
      method: "PATCH",
      body: JSON.stringify({
        title: editLesson.title,
        position: editLesson.position ? parseInt(editLesson.position) : null,
        durationSeconds: editLesson.durationSeconds ? parseInt(editLesson.durationSeconds) : null,
        audioUrl: editLesson.audioUrl || null,
        description: editLesson.description || null,
      }),
      headers: { "Content-Type": "application/json" },
    });
    setEditingId(null);
    load();
  }

  async function deleteLesson(lessonId: number) {
    if (!confirm("確定刪除此課堂？")) return;
    await fetch(`/api/admin/lessons/${lessonId}`, { method: "DELETE" });
    load();
  }

  if (loading) return <p className="adm-muted">載入中…</p>;

  return (
    <>
      <Link href="/admin/modules" className="adm-back">← 課程列表</Link>

      {/* Module edit */}
      <section className="adm-panel" aria-labelledby="module-edit-title">
        <h1 id="module-edit-title" className="adm-title">編輯單元</h1>
        <form onSubmit={saveModule} className="adm-form">
          <div className="adm-fields">
            <label className="adm-field">
              單元名稱
              <input value={title} onChange={(e) => setTitle(e.target.value)} className="adm-input" />
            </label>
            <label className="adm-field">
              排序位置
              <input type="number" value={position} onChange={(e) => setPosition(e.target.value)} className="adm-input" />
            </label>
          </div>
          <label className="adm-field">
            描述
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="adm-input" />
          </label>
          <div className="adm-row">
            <label className="adm-check">
              <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
              已發布
            </label>
            <button type="submit" disabled={saving} className="adm-btn">
              {saving ? "儲存中…" : "儲存"}
            </button>
          </div>
        </form>
      </section>

      {/* Lessons */}
      <section className="adm-panel" aria-labelledby="lessons-title">
        <h2 id="lessons-title" className="adm-h2">
          課堂列表 <span className="adm-muted">（{mod?.lessons.length ?? 0} 堂）</span>
        </h2>

        {/* Existing lessons */}
        <div className="adm-lesson-list">
          {mod?.lessons.map((l) => (
            <div key={l.id} className="adm-lesson">
              {editingId === l.id ? (
                <>
                  <div className="adm-fields">
                    <label className="adm-field">
                      標題
                      <input value={editLesson.title} onChange={(e) => setEditLesson({ ...editLesson, title: e.target.value })} className="adm-input" />
                    </label>
                    <label className="adm-field">
                      排序
                      <input type="number" value={editLesson.position} onChange={(e) => setEditLesson({ ...editLesson, position: e.target.value })} className="adm-input" />
                    </label>
                    <label className="adm-field">
                      時長（秒）
                      <input type="number" value={editLesson.durationSeconds} onChange={(e) => setEditLesson({ ...editLesson, durationSeconds: e.target.value })} className="adm-input" />
                    </label>
                  </div>
                  <label className="adm-field">
                    音檔 URL
                    <input value={editLesson.audioUrl} onChange={(e) => setEditLesson({ ...editLesson, audioUrl: e.target.value })} className="adm-input" />
                  </label>
                  <label className="adm-field">
                    描述
                    <textarea value={editLesson.description} onChange={(e) => setEditLesson({ ...editLesson, description: e.target.value })} rows={2} className="adm-input" />
                  </label>
                  <div className="adm-row">
                    <button onClick={() => saveLesson(l.id)} className="adm-btn">
                      儲存
                    </button>
                    <button onClick={() => setEditingId(null)} className="adm-btn adm-btn--quiet">
                      取消
                    </button>
                  </div>
                </>
              ) : (
                <div className="adm-lesson-head">
                  <div>
                    <strong>{l.title ?? "（無標題）"}</strong>
                    <span className="adm-muted adm-ml">
                      #{l.position ?? "—"} {l.durationSeconds ? `· ${Math.floor(l.durationSeconds / 60)}分${l.durationSeconds % 60}秒` : ""}
                    </span>
                  </div>
                  <div className="adm-row">
                    <button
                      onClick={() => {
                        setEditingId(l.id);
                        setEditLesson({
                          title: l.title ?? "",
                          position: String(l.position ?? ""),
                          durationSeconds: String(l.durationSeconds ?? ""),
                          audioUrl: l.audioUrl ?? "",
                          description: l.description ?? "",
                        });
                      }}
                      className="adm-btn-text"
                    >
                      編輯
                    </button>
                    <button onClick={() => deleteLesson(l.id)} className="adm-btn-text adm-btn-text--danger">
                      刪除
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
          {mod?.lessons.length === 0 && <p className="adm-muted">尚無課堂。</p>}
        </div>

        {/* Add lesson */}
        <div className="adm-divider">
          <h3 className="adm-h3">新增課堂</h3>
          <form onSubmit={addLesson} className="adm-form">
            <div className="adm-fields">
              <label className="adm-field">
                標題 *
                <input required value={newLesson.title} onChange={(e) => setNewLesson({ ...newLesson, title: e.target.value })} className="adm-input" />
              </label>
              <label className="adm-field">
                排序
                <input type="number" value={newLesson.position} onChange={(e) => setNewLesson({ ...newLesson, position: e.target.value })} className="adm-input" />
              </label>
              <label className="adm-field">
                時長（秒）
                <input type="number" value={newLesson.durationSeconds} onChange={(e) => setNewLesson({ ...newLesson, durationSeconds: e.target.value })} className="adm-input" />
              </label>
            </div>
            <label className="adm-field">
              音檔 URL
              <input value={newLesson.audioUrl} onChange={(e) => setNewLesson({ ...newLesson, audioUrl: e.target.value })} className="adm-input" />
            </label>
            <label className="adm-field">
              描述
              <textarea value={newLesson.description} onChange={(e) => setNewLesson({ ...newLesson, description: e.target.value })} rows={2} className="adm-input" />
            </label>
            <div>
              <button type="submit" disabled={addingLesson} className="adm-btn">
                {addingLesson ? "新增中…" : "+ 新增課堂"}
              </button>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}
