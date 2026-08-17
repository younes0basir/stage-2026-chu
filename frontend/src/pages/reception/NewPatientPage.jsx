/**
 * NewPatientPage.jsx — Enregistrement complet d'un patient
 * PICU – CHU Hassan II, Fès
 *
 * Flux correct :
 *   Étape 1 → POST /api/patients       (dossier patient)
 *   Étape 2 → POST /api/visits         (visite + motif)
 *             → setImmediate AI triage  (backend auto)
 *             → INSERT INTO queue       (backend auto)
 *
 * Sans l'étape 2 aucune visite n'existe, donc le patient
 * n'apparaît jamais dans la file d'attente.
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { patientsApi, visitsApi } from "../../services/api";

// ─── Constants ────────────────────────────────────────────────────────────────

const ARRIVAL_MODES = [
  { value: "Self", label: "🚶 Venue autonome" },
  { value: "Ambulance", label: "🚑 Ambulance" },
  { value: "Referred", label: "📋 Référé médecin" },
  { value: "Family", label: "👨‍👩‍👧 Accompagné famille" },
  { value: "Police", label: "🚔 Police / urgence civile" },
];

const COMPLAINT_SUGGESTIONS = [
  "Douleur thoracique",
  "Difficultés respiratoires",
  "Douleur abdominale",
  "Traumatisme crânien",
  "Fracture suspectée",
  "Fièvre élevée",
  "Convulsions",
  "Accident vasculaire",
  "Perte de connaissance",
  "Brûlure",
  "Intoxication",
  "Allergie sévère",
];

// ─── Tiny UI primitives ───────────────────────────────────────────────────────

function Label({ children, required }) {
  return (
    <label
      style={{
        display: "block",
        fontSize: 11,
        fontWeight: 700,
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        color: "#6b7280",
        marginBottom: 5,
      }}
    >
      {children}
      {required && <span style={{ color: "#ef4444", marginLeft: 3 }}>*</span>}
    </label>
  );
}

function InputField({ label, error, required, children }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
      <Label required={required}>{label}</Label>
      {children}
      {error && (
        <p
          role="alert"
          style={{ fontSize: 11, color: "#ef4444", marginTop: 4 }}
        >
          ⚠ {error}
        </p>
      )}
    </div>
  );
}

const inputStyle = {
  width: "100%",
  padding: "10px 14px",
  borderRadius: 10,
  border: "1px solid #e5e7eb",
  background: "#f9fafb",
  fontSize: 13,
  color: "#111827",
  outline: "none",
  transition: "all .15s",
  boxSizing: "border-box",
};

const inputFocusStyle = {
  ...inputStyle,
  border: "1px solid #6366f1",
  background: "#fff",
  boxShadow: "0 0 0 3px #6366f122",
};

function SmartInput({
  name,
  value,
  onChange,
  onFocus,
  onBlur,
  focused,
  ...rest
}) {
  return (
    <input
      name={name}
      value={value}
      onChange={onChange}
      onFocus={onFocus}
      onBlur={onBlur}
      style={focused ? inputFocusStyle : inputStyle}
      {...rest}
    />
  );
}

// Step indicator
function Steps({ current }) {
  const steps = [
    { n: 1, label: "Dossier patient" },
    { n: 2, label: "Motif de visite" },
    { n: 3, label: "Confirmé" },
  ];
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 0,
        marginBottom: 28,
      }}
    >
      {steps.map((s, i) => (
        <div
          key={s.n}
          style={{
            display: "flex",
            alignItems: "center",
            flex: i < steps.length - 1 ? 1 : "none",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 4,
            }}
          >
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: 13,
                background:
                  current > s.n
                    ? "#10b981"
                    : current === s.n
                      ? "#6366f1"
                      : "#e5e7eb",
                color: current >= s.n ? "#fff" : "#9ca3af",
                transition: "all .3s",
              }}
            >
              {current > s.n ? "✓" : s.n}
            </div>
            <span
              style={{
                fontSize: 10,
                fontWeight: current === s.n ? 700 : 500,
                color:
                  current === s.n
                    ? "#6366f1"
                    : current > s.n
                      ? "#10b981"
                      : "#9ca3af",
                whiteSpace: "nowrap",
              }}
            >
              {s.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div
              style={{
                flex: 1,
                height: 2,
                background: current > s.n ? "#10b981" : "#e5e7eb",
                margin: "0 8px",
                marginBottom: 20,
                transition: "background .3s",
              }}
            />
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function NewPatientPage() {
  const navigate = useNavigate();

  // Step 1 state
  const [patientForm, setPatientForm] = useState({
    first_name: "",
    last_name: "",
    national_id: "",
    birth_date: "",
    gender: "M",
    phone: "",
    address: "",
  });
  const [patientErrors, setPatientErrors] = useState({});
  const [focused, setFocused] = useState(null);

  // Step 2 state
  const [visitForm, setVisitForm] = useState({
    arrival_mode: "Self",
    chief_complaint: "",
  });
  const [visitErrors, setVisitErrors] = useState({});
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Flow state
  const [step, setStep] = useState(1); // 1 | 2 | 3
  const [patient, setPatient] = useState(null);
  const [visit, setVisit] = useState(null);
  const [loading, setLoading] = useState(false);
  const [globalError, setGlobalError] = useState(null);

  // ── Step 1: create patient ──────────────────────────────────────────────────

  function validatePatient() {
    const errs = {};
    if (!patientForm.first_name.trim()) errs.first_name = "Prénom requis";
    if (!patientForm.last_name.trim()) errs.last_name = "Nom requis";
    setPatientErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleCreatePatient(e) {
    e.preventDefault();
    if (!validatePatient()) return;
    setLoading(true);
    setGlobalError(null);
    try {
      const res = await patientsApi.create({
        ...patientForm,
        national_id: patientForm.national_id.trim() || null,
        phone: patientForm.phone.trim() || null,
        address: patientForm.address.trim() || null,
        birth_date: patientForm.birth_date || null,
      });
      setPatient(res.data);
      setStep(2);
    } catch (err) {
      setGlobalError(err.message || "Erreur lors de la création du patient");
    } finally {
      setLoading(false);
    }
  }

  // ── Step 2: create visit (triggers AI triage → queue) ──────────────────────

  function validateVisit() {
    const errs = {};
    if (!visitForm.chief_complaint.trim())
      errs.chief_complaint = "Motif de consultation requis";
    setVisitErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleCreateVisit(e) {
    e.preventDefault();
    if (!validateVisit()) return;
    setLoading(true);
    setGlobalError(null);
    try {
      const res = await visitsApi.create({
        patient_id: patient.id,
        arrival_mode: visitForm.arrival_mode,
        chief_complaint: visitForm.chief_complaint.trim(),
        symptoms: [],
      });
      setVisit(res.data);
      setStep(3);
    } catch (err) {
      setGlobalError(err.message || "Erreur lors de la création de la visite");
    } finally {
      setLoading(false);
    }
  }

  // ── Shared field helpers ────────────────────────────────────────────────────

  const setPF = (e) => {
    setPatientForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setPatientErrors((er) => ({ ...er, [e.target.name]: null }));
  };

  const setVF = (e) => {
    setVisitForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setVisitErrors((er) => ({ ...er, [e.target.name]: null }));
  };

  // ── RENDER ─────────────────────────────────────────────────────────────────

  return (
    <div style={{ maxWidth: 640, margin: "0 auto", fontFamily: "inherit" }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          marginBottom: 28,
        }}
      >
        <button
          onClick={() =>
            step > 1 && step < 3
              ? setStep(step - 1)
              : navigate("/dashboard/patients")
          }
          style={{
            width: 38,
            height: 38,
            borderRadius: 10,
            border: "1px solid #e5e7eb",
            background: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            flexShrink: 0,
          }}
          aria-label="Retour"
        >
          <svg
            width="16"
            height="16"
            fill="none"
            viewBox="0 0 24 24"
            stroke="#374151"
            strokeWidth="2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>
        <div>
          <h1
            style={{
              fontSize: 22,
              fontWeight: 800,
              color: "#111827",
              margin: 0,
            }}
          >
            Nouvelle admission
          </h1>
          <p
            style={{ fontSize: 12, color: "#6b7280", margin: 0, marginTop: 2 }}
          >
            {step === 1 && "Étape 1/2 — Informations du patient"}
            {step === 2 &&
              `Étape 2/2 — Motif de visite · Patient: ${patient?.first_name} ${patient?.last_name}`}
            {step === 3 && "✅ Admission confirmée — patient en file d'attente"}
          </p>
        </div>
      </div>

      {/* Step indicator */}
      <Steps current={step} />

      {/* Global error */}
      {globalError && (
        <div
          role="alert"
          style={{
            marginBottom: 16,
            padding: "12px 16px",
            borderRadius: 12,
            background: "#fef2f2",
            border: "1px solid #fca5a5",
            fontSize: 13,
            color: "#b91c1c",
          }}
        >
          ⚠️ {globalError}
        </div>
      )}

      {/* ─── STEP 1 ─── */}
      {step === 1 && (
        <form
          onSubmit={handleCreatePatient}
          noValidate
          style={{
            background: "#fff",
            borderRadius: 20,
            border: "1px solid #f3f4f6",
            padding: 28,
            boxShadow: "0 2px 12px rgba(0,0,0,.04)",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 16,
            }}
          >
            <InputField
              label="Prénom"
              required
              error={patientErrors.first_name}
            >
              <SmartInput
                name="first_name"
                placeholder="Prénom"
                value={patientForm.first_name}
                onChange={setPF}
                focused={focused === "first_name"}
                onFocus={() => setFocused("first_name")}
                onBlur={() => setFocused(null)}
                autoFocus
              />
            </InputField>

            <InputField
              label="Nom de famille"
              required
              error={patientErrors.last_name}
            >
              <SmartInput
                name="last_name"
                placeholder="Nom"
                value={patientForm.last_name}
                onChange={setPF}
                focused={focused === "last_name"}
                onFocus={() => setFocused("last_name")}
                onBlur={() => setFocused(null)}
              />
            </InputField>

            <InputField
              label="CIN / N° Identité"
              error={patientErrors.national_id}
            >
              <SmartInput
                name="national_id"
                placeholder="Ex: AB123456"
                value={patientForm.national_id}
                onChange={setPF}
                focused={focused === "national_id"}
                onFocus={() => setFocused("national_id")}
                onBlur={() => setFocused(null)}
              />
            </InputField>

            <InputField label="Téléphone" error={patientErrors.phone}>
              <SmartInput
                name="phone"
                type="tel"
                placeholder="06XXXXXXXX"
                value={patientForm.phone}
                onChange={setPF}
                focused={focused === "phone"}
                onFocus={() => setFocused("phone")}
                onBlur={() => setFocused(null)}
              />
            </InputField>

            <InputField
              label="Date de naissance"
              error={patientErrors.birth_date}
            >
              <SmartInput
                name="birth_date"
                type="date"
                value={patientForm.birth_date}
                onChange={setPF}
                focused={focused === "birth_date"}
                onFocus={() => setFocused("birth_date")}
                onBlur={() => setFocused(null)}
              />
            </InputField>

            <InputField label="Sexe">
              <select
                name="gender"
                value={patientForm.gender}
                onChange={setPF}
                style={inputStyle}
              >
                <option value="M">👨 Homme</option>
                <option value="F">👩 Femme</option>
              </select>
            </InputField>

            <InputField
              label="Adresse"
              error={patientErrors.address}
              style={{ gridColumn: "1 / -1" }}
            >
              <SmartInput
                name="address"
                placeholder="Adresse complète (optionnel)"
                value={patientForm.address}
                onChange={setPF}
                focused={focused === "address"}
                onFocus={() => setFocused("address")}
                onBlur={() => setFocused(null)}
                style={{ ...inputStyle, gridColumn: "1 / -1" }}
              />
            </InputField>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 10,
              marginTop: 24,
              paddingTop: 20,
              borderTop: "1px solid #f3f4f6",
            }}
          >
            <button
              type="button"
              onClick={() => navigate("/dashboard/patients")}
              style={{
                padding: "10px 20px",
                borderRadius: 10,
                border: "1px solid #e5e7eb",
                background: "#fff",
                fontSize: 13,
                fontWeight: 600,
                color: "#6b7280",
                cursor: "pointer",
              }}
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              style={{
                padding: "10px 24px",
                borderRadius: 10,
                border: "none",
                background: loading ? "#d1d5db" : "#6366f1",
                color: loading ? "#9ca3af" : "#fff",
                fontSize: 13,
                fontWeight: 700,
                cursor: loading ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              {loading && (
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  style={{ animation: "spin 1s linear infinite" }}
                >
                  <path d="M21 12a9 9 0 11-6.219-8.56" />
                </svg>
              )}
              {loading ? "Enregistrement…" : "Suivant — Motif de visite →"}
            </button>
          </div>
        </form>
      )}

      {/* ─── STEP 2 ─── */}
      {step === 2 && (
        <form
          onSubmit={handleCreateVisit}
          noValidate
          style={{
            background: "#fff",
            borderRadius: 20,
            border: "1px solid #f3f4f6",
            padding: 28,
            boxShadow: "0 2px 12px rgba(0,0,0,.04)",
          }}
        >
          {/* Patient recap chip */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 14px",
              borderRadius: 12,
              background: "#f0fdf4",
              border: "1px solid #86efac",
              marginBottom: 22,
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                background: "#10b981",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: 14,
                flexShrink: 0,
              }}
            >
              {(patient?.first_name?.[0] || "?").toUpperCase()}
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#065f46" }}>
                ✅ {patient?.first_name} {patient?.last_name}
              </div>
              <div style={{ fontSize: 11, color: "#059669" }}>
                Dossier créé · ID #{patient?.id}
                {patient?.national_id ? ` · CIN: ${patient.national_id}` : ""}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {/* Chief complaint with suggestions */}
            <InputField
              label="Motif principal de consultation"
              required
              error={visitErrors.chief_complaint}
            >
              <div style={{ position: "relative" }}>
                <SmartInput
                  name="chief_complaint"
                  placeholder="Ex: Douleur thoracique, difficultés respiratoires…"
                  value={visitForm.chief_complaint}
                  onChange={setVF}
                  focused={focused === "chief_complaint"}
                  onFocus={() => {
                    setFocused("chief_complaint");
                    setShowSuggestions(true);
                  }}
                  onBlur={() => {
                    setFocused(null);
                    setTimeout(() => setShowSuggestions(false), 200);
                  }}
                  autoFocus
                />
                {showSuggestions && visitForm.chief_complaint.length < 3 && (
                  <div
                    style={{
                      position: "absolute",
                      top: "100%",
                      left: 0,
                      right: 0,
                      zIndex: 20,
                      background: "#fff",
                      border: "1px solid #e5e7eb",
                      borderRadius: 10,
                      boxShadow: "0 8px 24px rgba(0,0,0,.1)",
                      marginTop: 4,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        padding: "6px 10px",
                        fontSize: 10,
                        fontWeight: 700,
                        color: "#9ca3af",
                        textTransform: "uppercase",
                      }}
                    >
                      Motifs fréquents
                    </div>
                    {COMPLAINT_SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setVisitForm((f) => ({ ...f, chief_complaint: s }));
                          setVisitErrors((er) => ({
                            ...er,
                            chief_complaint: null,
                          }));
                          setShowSuggestions(false);
                        }}
                        style={{
                          width: "100%",
                          textAlign: "left",
                          padding: "8px 14px",
                          fontSize: 13,
                          color: "#374151",
                          background: "transparent",
                          border: "none",
                          cursor: "pointer",
                          display: "block",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = "#f8fafc";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = "transparent";
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <p style={{ fontSize: 11, color: "#9ca3af", marginTop: 4 }}>
                💡 Le triage IA utilisera ce motif pour calculer la priorité
                automatiquement
              </p>
            </InputField>

            {/* Arrival mode */}
            <InputField label="Mode d'arrivée">
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 8,
                }}
              >
                {ARRIVAL_MODES.map((m) => {
                  const active = visitForm.arrival_mode === m.value;
                  return (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() =>
                        setVisitForm((f) => ({ ...f, arrival_mode: m.value }))
                      }
                      style={{
                        padding: "9px 12px",
                        borderRadius: 10,
                        border: active
                          ? "2px solid #6366f1"
                          : "2px solid #e5e7eb",
                        background: active ? "#eef2ff" : "#f9fafb",
                        color: active ? "#3730a3" : "#374151",
                        fontSize: 12,
                        fontWeight: active ? 700 : 500,
                        cursor: "pointer",
                        textAlign: "left",
                        transition: "all .15s",
                      }}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </InputField>
          </div>

          {/* AI triage info banner */}
          <div
            style={{
              marginTop: 20,
              padding: "12px 14px",
              borderRadius: 12,
              background: "#f5f3ff",
              border: "1px solid #ddd6fe",
              display: "flex",
              gap: 10,
              alignItems: "flex-start",
            }}
          >
            <span style={{ fontSize: 18, flexShrink: 0 }}>🤖</span>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#5b21b6" }}>
                Triage automatique par IA
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: "#7c3aed",
                  marginTop: 2,
                  lineHeight: 1.5,
                }}
              >
                Dès la visite créée, l'IA analyse le motif et attribue une
                priorité (P1–P5). Le patient est automatiquement ajouté à la
                file d'attente. L'infirmier peut ajuster la priorité à tout
                moment.
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 10,
              marginTop: 24,
              paddingTop: 20,
              borderTop: "1px solid #f3f4f6",
            }}
          >
            <button
              type="button"
              onClick={() => setStep(1)}
              style={{
                padding: "10px 20px",
                borderRadius: 10,
                border: "1px solid #e5e7eb",
                background: "#fff",
                fontSize: 13,
                fontWeight: 600,
                color: "#6b7280",
                cursor: "pointer",
              }}
            >
              ← Retour
            </button>
            <button
              type="submit"
              disabled={loading}
              style={{
                padding: "10px 24px",
                borderRadius: 10,
                border: "none",
                background: loading ? "#d1d5db" : "#6366f1",
                color: loading ? "#9ca3af" : "#fff",
                fontSize: 13,
                fontWeight: 700,
                cursor: loading ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              {loading && (
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  style={{ animation: "spin 1s linear infinite" }}
                >
                  <path d="M21 12a9 9 0 11-6.219-8.56" />
                </svg>
              )}
              {loading
                ? "Création de la visite…"
                : "✅ Admettre & lancer triage IA"}
            </button>
          </div>
        </form>
      )}

      {/* ─── STEP 3 — Success ─── */}
      {step === 3 && (
        <div
          style={{
            background: "#fff",
            borderRadius: 20,
            border: "1px solid #f3f4f6",
            padding: 32,
            boxShadow: "0 2px 12px rgba(0,0,0,.04)",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 56, marginBottom: 16 }}>✅</div>
          <h2
            style={{
              fontSize: 20,
              fontWeight: 800,
              color: "#065f46",
              marginBottom: 6,
            }}
          >
            Patient admis avec succès
          </h2>
          <p style={{ fontSize: 13, color: "#6b7280", marginBottom: 24 }}>
            Le triage IA est en cours — le patient sera ajouté à la file
            d'attente dans quelques secondes.
          </p>

          {/* Summary card */}
          <div
            style={{
              background: "#f9fafb",
              border: "1px solid #e5e7eb",
              borderRadius: 14,
              padding: "16px 20px",
              textAlign: "left",
              marginBottom: 24,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            {[
              [
                "👤 Patient",
                `${patient?.first_name} ${patient?.last_name} — ID #${patient?.id}`,
              ],
              ["🆔 CIN", patient?.national_id || "Non renseigné"],
              ["📋 Motif", visitForm.chief_complaint],
              [
                "🚶 Arrivée",
                ARRIVAL_MODES.find((m) => m.value === visitForm.arrival_mode)
                  ?.label || visitForm.arrival_mode,
              ],
              ["🏷️ Code visite", visit?.unique_code || "—"],
            ].map(([label, value]) => (
              <div
                key={label}
                style={{ display: "flex", gap: 8, fontSize: 13 }}
              >
                <span
                  style={{ fontWeight: 700, color: "#374151", minWidth: 120 }}
                >
                  {label}
                </span>
                <span style={{ color: "#6b7280" }}>{value}</span>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div
            style={{
              display: "flex",
              gap: 10,
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <button
              onClick={() => navigate("/dashboard")}
              style={{
                padding: "11px 22px",
                borderRadius: 12,
                border: "none",
                background: "#6366f1",
                color: "#fff",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              📋 Voir la file d'attente
            </button>
            <button
              onClick={() => {
                setPatientForm({
                  first_name: "",
                  last_name: "",
                  national_id: "",
                  birth_date: "",
                  gender: "M",
                  phone: "",
                  address: "",
                });
                setVisitForm({ arrival_mode: "Self", chief_complaint: "" });
                setPatient(null);
                setVisit(null);
                setPatientErrors({});
                setVisitErrors({});
                setGlobalError(null);
                setStep(1);
              }}
              style={{
                padding: "11px 22px",
                borderRadius: 12,
                border: "1px solid #e5e7eb",
                background: "#fff",
                color: "#374151",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              ➕ Nouveau patient
            </button>
            <button
              onClick={() => navigate("/dashboard/patients")}
              style={{
                padding: "11px 22px",
                borderRadius: 12,
                border: "1px solid #e5e7eb",
                background: "#fff",
                color: "#374151",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              👥 Liste des patients
            </button>
          </div>
        </div>
      )}

      {/* spin animation */}
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
