export default function getNormalizedRole(user) {
  if (!user) return "Admin";
  let rawRole = "";
  if (typeof user.role === "string") rawRole = user.role;
  else if (Array.isArray(user.roles)) rawRole = user.roles[0];
  else if (typeof user.roles === "string") {
    if (user.roles.startsWith("[") && user.roles.endsWith("]")) {
      try { const p = JSON.parse(user.roles); if (Array.isArray(p)) rawRole = p[0]; } catch (e) { rawRole = user.roles; }
    } else rawRole = user.roles.split(",")[0];
  }
  if (!rawRole) return "Admin";
  const lower = String(rawRole).toLowerCase().trim();
  if (lower.includes("receptionist") || lower.includes("accueil") || lower.includes("recep")) return "Receptionist";
  if (lower.includes("nurse") || lower.includes("infirmier")) return "Nurse";
  if (lower.includes("doctor") || lower.includes("medecin") || lower.includes("médecin")) return "Doctor";
  if (lower.includes("chief") || lower.includes("chef")) return "Chief";
  if (lower.includes("admin")) return "Admin";
  return "Admin";
}
