import RoleDashboard from '../components/RoleDashboard';

/**
 * DashboardPage — delegates entirely to RoleDashboard,
 * which auto-detects the authenticated user's role.
 */
export default function DashboardPage() {
  return <RoleDashboard />;
}
