import RoleDashboard from "../../components/RoleDashboard";

export default function DoctorConsultationsPage({ initialTab }) {
  return <RoleDashboard initialTab={initialTab ?? 2} />;
}
