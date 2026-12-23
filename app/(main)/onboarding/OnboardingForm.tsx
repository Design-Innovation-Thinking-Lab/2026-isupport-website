"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface Profile {
  careRelationship?: string | null;
  careStage?: string | null;
  city?: string | null;
  experienceYears?: number | null;
  role?: string | null;
  workplace?: string | null;
}

interface Props {
  userType?: string | null;
  caregiverType?: string | null;
  initialProfile: Profile | null;
}

const CITIES = [
  "台北市", "新北市", "桃園市", "台中市", "台南市", "高雄市",
  "基隆市", "新竹市", "嘉義市", "新竹縣", "苗栗縣", "彰化縣",
  "南投縣", "雲林縣", "嘉義縣", "屏東縣", "宜蘭縣", "花蓮縣",
  "台東縣", "澎湖縣", "金門縣", "連江縣",
];

export default function OnboardingForm({ userType, caregiverType, initialProfile }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [city, setCity] = useState(initialProfile?.city ?? "");
  const [careRelationship, setCareRelationship] = useState(initialProfile?.careRelationship ?? "");
  const [careStage, setCareStage] = useState(initialProfile?.careStage ?? "");
  const [experienceYears, setExperienceYears] = useState(String(initialProfile?.experienceYears ?? ""));
  const [role, setRole] = useState(initialProfile?.role ?? "");
  const [workplace, setWorkplace] = useState(initialProfile?.workplace ?? "");

  const isCaregiver = caregiverType === "family_caregiver";
  const isMedical = userType === "medical_staff";

  const selectStyle: React.CSSProperties = {
    width: "100%",
    padding: "0.6rem 0.75rem",
    border: "1px solid var(--color-border)",
    borderRadius: "8px",
    fontSize: "1rem",
    background: "white",
  };

  const inputStyle: React.CSSProperties = {
    ...selectStyle,
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/profile", {
      method: "PATCH",
      body: JSON.stringify({
        city: city || null,
        careRelationship: careRelationship || null,
        careStage: careStage || null,
        experienceYears: experienceYears ? parseInt(experienceYears) : null,
        role: role || null,
        workplace: workplace || null,
      }),
      headers: { "Content-Type": "application/json" },
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "儲存失敗");
      setLoading(false);
      return;
    }
    router.push("/member");
    router.refresh();
  }

  return (
    <div
      style={{
        background: "var(--color-surface)",
        borderRadius: "12px",
        padding: "2rem",
        boxShadow: "var(--shadow-sm)",
        border: "1px solid var(--color-border)",
      }}
    >
      <h2 style={{ textAlign: "center", marginBottom: "0.5rem", fontSize: "1.4rem" }}>
        完善個人資料
      </h2>
      <p style={{ textAlign: "center", color: "var(--color-text-muted)", fontSize: "0.9rem", marginBottom: "1.75rem" }}>
        這些資料有助於我們提供更適合您的學習內容（全部選填）
      </p>

      {error && (
        <div style={{ color: "var(--color-error)", marginBottom: "1rem", padding: "0.75rem 1rem", background: "#fee2e2", borderRadius: "8px", fontSize: "0.9rem" }}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {/* City — everyone */}
        <div style={{ marginBottom: "1.25rem" }}>
          <label style={{ display: "block", marginBottom: "0.4rem", fontWeight: 500 }}>
            所在縣市
          </label>
          <select value={city} onChange={(e) => setCity(e.target.value)} style={selectStyle}>
            <option value="">請選擇（可略）</option>
            {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {/* Caregiver-specific fields */}
        {isCaregiver && (
          <>
            <div style={{ marginBottom: "1.25rem" }}>
              <label style={{ display: "block", marginBottom: "0.4rem", fontWeight: 500 }}>
                與被照顧者的關係
              </label>
              <select value={careRelationship} onChange={(e) => setCareRelationship(e.target.value)} style={selectStyle}>
                <option value="">請選擇（可略）</option>
                <option value="spouse">配偶</option>
                <option value="parent">父母</option>
                <option value="child">子女</option>
                <option value="sibling">兄弟姐妹</option>
                <option value="other">其他</option>
              </select>
            </div>

            <div style={{ marginBottom: "1.25rem" }}>
              <label style={{ display: "block", marginBottom: "0.4rem", fontWeight: 500 }}>
                失智症嚴重程度（目前階段）
              </label>
              <select value={careStage} onChange={(e) => setCareStage(e.target.value)} style={selectStyle}>
                <option value="">請選擇（可略）</option>
                <option value="mild">輕度</option>
                <option value="moderate">中度</option>
                <option value="severe">重度</option>
                <option value="unknown">不確定</option>
              </select>
            </div>

            <div style={{ marginBottom: "1.25rem" }}>
              <label style={{ display: "block", marginBottom: "0.4rem", fontWeight: 500 }}>
                擔任照顧者年資
              </label>
              <select value={experienceYears} onChange={(e) => setExperienceYears(e.target.value)} style={selectStyle}>
                <option value="">請選擇（可略）</option>
                <option value="0">不到 1 年</option>
                <option value="2">1–3 年</option>
                <option value="5">3–7 年</option>
                <option value="10">7 年以上</option>
              </select>
            </div>
          </>
        )}

        {/* Medical staff fields */}
        {isMedical && (
          <>
            <div style={{ marginBottom: "1.25rem" }}>
              <label style={{ display: "block", marginBottom: "0.4rem", fontWeight: 500 }}>
                職稱 / 角色
              </label>
              <input
                type="text"
                placeholder="例如：護理師、社工、醫師"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div style={{ marginBottom: "1.25rem" }}>
              <label style={{ display: "block", marginBottom: "0.4rem", fontWeight: 500 }}>
                服務單位
              </label>
              <input
                type="text"
                placeholder="例如：XX 醫院、XX 日照中心"
                value={workplace}
                onChange={(e) => setWorkplace(e.target.value)}
                style={inputStyle}
              />
            </div>
          </>
        )}

        <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.5rem" }}>
          <button
            type="button"
            onClick={() => router.push("/")}
            style={{
              flex: 1,
              padding: "0.7rem",
              borderRadius: "999px",
              border: "1px solid var(--color-border)",
              background: "white",
              cursor: "pointer",
              fontWeight: 500,
              color: "var(--color-text-muted)",
            }}
          >
            先跳過
          </button>
          <button
            type="submit"
            disabled={loading}
            style={{
              flex: 2,
              padding: "0.7rem",
              borderRadius: "999px",
              backgroundColor: "var(--color-primary)",
              color: "white",
              fontWeight: 600,
              border: "none",
              cursor: loading ? "not-allowed" : "pointer",
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? "儲存中…" : "儲存並繼續"}
          </button>
        </div>
      </form>
    </div>
  );
}
