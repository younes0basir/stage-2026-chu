import RoleDashboard from "../components/RoleDashboard";

export default function QueuePage({ initialTab }) {
  return <RoleDashboard initialTab={initialTab ?? 2} />;
}
