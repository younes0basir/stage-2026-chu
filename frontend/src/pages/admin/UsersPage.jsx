import { useState, useEffect, useCallback, useRef } from 'react';
import { usersApi, rolesApi, authApi } from '../../services/api';

const ROLE_COLORS = {
  Admin: { bg: '#fef2f2', text: '#b91c1c', border: '#fca5a5' },
  Doctor: { bg: '#f0fdf4', text: '#166534', border: '#bbf7d0' },
  Nurse: { bg: '#f0f9ff', text: '#1e40af', border: '#bfdbfe' },
  Receptionist: { bg: '#eef2ff', text: '#3730a3', border: '#c7d2fe' },
  Chief: { bg: '#fffbeb', text: '#92400e', border: '#fde68a' },
  Assistant: { bg: '#f5f3ff', text: '#5b21b6', border: '#ddd6fe' },
};

function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-lg bg-gray-200 ${className}`} />;
}

function RoleBadge({ role }) {
  const c = ROLE_COLORS[role] || { bg: '#f3f4f6', text: '#6b7280', border: '#e5e7eb' };
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
      style={{ background: c.bg, color: c.text, border: `1px solid ${c.border}` }}
    >
      {role}
    </span>
  );
}

function ConfirmDialog({ open, title, message, onConfirm, onCancel, loading, danger = false }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl animate-fadeIn">
        <h3 className="text-lg font-bold text-gray-900">{title}</h3>
        <p className="mt-2 text-sm text-gray-500">{message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onCancel} className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all">
            Annuler
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`rounded-xl px-4 py-2 text-sm font-semibold text-white transition-all ${
              danger ? 'bg-red-500 hover:bg-red-600 shadow-lg shadow-red-500/30' : 'bg-indigo-500 hover:bg-indigo-600 shadow-lg shadow-indigo-500/30'
            } disabled:opacity-50`}
          >
            {loading ? 'Patientez…' : 'Confirmer'}
          </button>
        </div>
      </div>
    </div>
  );
}

function UserModal({ open, onClose, user, roles, onSave }) {
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', phone: '', password: '', role_id: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      if (user) {
        setForm({
          first_name: user.first_name || '',
          last_name: user.last_name || '',
          email: user.email || '',
          phone: user.phone || '',
          password: '',
          role_id: '',
        });
      } else {
        setForm({ first_name: '', last_name: '', email: '', phone: '', password: '', role_id: roles[0]?.id || '' });
      }
      setError('');
    }
  }, [open, user, roles]);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.first_name || !form.last_name || !form.email) {
      setError('Nom, prénom et email sont requis.');
      return;
    }
    if (!user && !form.password) {
      setError('Mot de passe requis pour un nouvel utilisateur.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      if (user) {
        await usersApi.update(user.id, {
          first_name: form.first_name,
          last_name: form.last_name,
          email: form.email,
          phone: form.phone,
        });
      } else {
        const res = await authApi.register({
          first_name: form.first_name,
          last_name: form.last_name,
          email: form.email,
          phone: form.phone,
          password: form.password,
        });
        if (form.role_id && res.data?.user?.id) {
          await usersApi.assignRole(res.data.user.id, parseInt(form.role_id));
        }
      }
      onSave();
      onClose();
    } catch (e) {
      setError(e.message || 'Erreur lors de l\'enregistrement');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl animate-slideUp">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-lg font-bold text-gray-900">{user ? 'Modifier l\'utilisateur' : 'Ajouter un utilisateur'}</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">Prénom</label>
              <input required value={form.first_name} onChange={e => setForm({...form, first_name: e.target.value})}
                className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none transition-all focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">Nom</label>
              <input required value={form.last_name} onChange={e => setForm({...form, last_name: e.target.value})}
                className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none transition-all focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">Email</label>
            <input required type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})}
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none transition-all focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100" />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">Téléphone</label>
            <input type="tel" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})}
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none transition-all focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100" />
          </div>

          {!user && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">Mot de passe</label>
                <input required type="password" value={form.password} onChange={e => setForm({...form, password: e.target.value})}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none transition-all focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">Rôle</label>
                <select value={form.role_id} onChange={e => setForm({...form, role_id: e.target.value})}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none transition-all focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100">
                  <option value="">Sélectionner un rôle</option>
                  {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
            </>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all">
              Annuler
            </button>
            <button type="submit" disabled={saving}
              className="rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition-all hover:bg-indigo-600 disabled:opacity-50">
              {saving ? 'Enregistrement…' : user ? 'Mettre à jour' : 'Créer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [showInactive, setShowInactive] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [toast, setToast] = useState(null);

  const searchRef = useRef(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [u, r] = await Promise.all([
        usersApi.list({ search, role: roleFilter, is_active: showInactive ? undefined : 'true' }),
        rolesApi.list(),
      ]);
      setUsers(u.data || []);
      setRoles(r.data || []);
    } catch (e) {
      setError(e.message || 'Erreur de chargement');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, showInactive]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  async function handleToggleActive(u) {
    setConfirm({
      title: u.is_active ? 'Désactiver l\'utilisateur ?' : 'Activer l\'utilisateur ?',
      message: `${u.first_name} ${u.last_name} (${u.email}) — ${u.is_active ? 'Ne pourra plus se connecter.' : 'Pourra à nouveau se connecter.'}`,
      danger: u.is_active,
      async onConfirm() {
        try {
          await usersApi.update(u.id, { is_active: !u.is_active });
          showToast(`Utilisateur ${u.is_active ? 'désactivé' : 'activé'}`);
          await fetchData();
        } catch (e) {
          showToast(e.message || 'Erreur', 'error');
        }
      },
    });
  }

  async function handleAssignRole(u, roleId) {
    try {
      await usersApi.assignRole(u.id, parseInt(roleId));
      showToast('Rôle ajouté');
      await fetchData();
    } catch (e) {
      showToast(e.message || 'Erreur', 'error');
    }
  }

  return (
    <div className="space-y-5 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">👥 Utilisateurs</h1>
          <p className="mt-1 text-sm text-gray-500">Gestion des comptes et des rôles</p>
        </div>
        <button
          onClick={() => { setEditUser(null); setModalOpen(true); }}
          className="flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition-all hover:bg-indigo-600 hover:shadow-xl"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Ajouter
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span className="flex-1">{error}</span>
          <button onClick={fetchData} className="rounded-lg border border-red-200 bg-white px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-50">
            Réessayer
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={searchRef}
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher par nom ou email…"
            className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 text-sm outline-none transition-all focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100"
          />
        </div>
        <select
          value={roleFilter}
          onChange={e => setRoleFilter(e.target.value)}
          className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none transition-all focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100"
        >
          <option value="">Tous les rôles</option>
          {roles.map(r => <option key={r.id} value={r.name}>{r.name}</option>)}
        </select>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={showInactive} onChange={e => setShowInactive(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-indigo-500 focus:ring-indigo-400" />
          <span className="text-sm text-gray-600">Inclure inactifs</span>
        </label>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="h-6 w-20 rounded-full" />
                <Skeleton className="h-8 w-16 rounded-lg" />
              </div>
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-sm text-gray-400">
            <span className="mb-3 text-4xl">👤</span>
            <p className="font-medium">Aucun utilisateur trouvé</p>
            <p className="mt-1 text-xs">Essayez de modifier vos filtres de recherche</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {users.map(u => (
              <div key={u.id} className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-gray-50/80">
                <div
                  className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ background: ROLE_COLORS[u.roles?.[0]]?.text || '#6b7280' }}
                >
                  {(u.first_name?.[0] || '?').toUpperCase()}{(u.last_name?.[0] || '').toUpperCase()}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-gray-900">
                      {u.first_name} {u.last_name}
                    </span>
                    {!u.is_active && (
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500">Inactif</span>
                    )}
                    {u.is_available && (
                      <span className="h-2 w-2 rounded-full bg-green-500" title="Disponible" />
                    )}
                  </div>
                  <div className="text-xs text-gray-400">{u.email}{u.phone ? ` · ${u.phone}` : ''}</div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(u.roles || []).map(role => (
                    <RoleBadge key={role} role={role} />
                  ))}
                  <div className="relative group">
                    <button className="ml-1 rounded-lg p-1 text-gray-300 hover:bg-gray-100 hover:text-indigo-500 transition-colors">
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                    </button>
                    <div className="absolute right-0 top-full z-10 mt-1 hidden rounded-xl border border-gray-200 bg-white py-1 shadow-xl group-hover:block min-w-[180px]">
                      <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Ajouter un rôle</div>
                      {roles.filter(r => !(u.roles || []).includes(r.name)).map(r => (
                        <button key={r.id} onClick={() => handleAssignRole(u, r.id)}
                          className="w-full px-3 py-1.5 text-left text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                          + {r.name}
                        </button>
                      ))}
                      {roles.filter(r => !(u.roles || []).includes(r.name)).length === 0 && (
                        <div className="px-3 py-2 text-xs text-gray-400">Tous les rôles déjà attribués</div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { setEditUser(u); setModalOpen(true); }}
                    className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 transition-all hover:bg-gray-50 hover:border-gray-300"
                  >
                    Modifier
                  </button>
                  <button
                    onClick={() => handleToggleActive(u)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      u.is_active
                        ? 'border border-red-200 text-red-600 hover:bg-red-50'
                        : 'border border-green-200 text-green-600 hover:bg-green-50'
                    }`}
                  >
                    {u.is_active ? 'Désactiver' : 'Activer'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border px-4 py-3 shadow-2xl animate-slideUp ${
          toast.type === 'success' ? 'border-green-200 bg-green-50 text-green-700' : 'border-red-200 bg-red-50 text-red-700'
        }`}>
          <span>{toast.type === 'success' ? '✅' : '❌'}</span>
          <span className="text-sm font-medium">{toast.msg}</span>
        </div>
      )}

      <UserModal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditUser(null); }}
        user={editUser}
        roles={roles}
        onSave={() => { showToast(editUser ? 'Utilisateur mis à jour' : 'Utilisateur créé'); fetchData(); }}
      />

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        danger={confirm?.danger}
        onCancel={() => setConfirm(null)}
        onConfirm={async () => { await confirm?.onConfirm(); setConfirm(null); }}
      />
    </div>
  );
}
