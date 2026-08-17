import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { patientsApi } from '../../services/api';

export default function PatientsList() {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Pagination & Search state
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await patientsApi.list(page, 15, search);
      setPatients(res.data || []);
      if (res.pagination) {
        setTotalPages(res.pagination.pages);
        setTotalItems(res.pagination.total);
      }
    } catch (err) {
      setError(err.message || 'Erreur lors du chargement des patients');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  // Debounced search effect
  useEffect(() => {
    const handler = setTimeout(() => {
      setPage(1); // reset to page 1 on new search
      fetchPatients();
    }, 500);
    return () => clearTimeout(handler);
  }, [search, fetchPatients]);

  // Normal fetch effect for page changes
  useEffect(() => {
    fetchPatients();
  }, [page, fetchPatients]);

  return (
    <div className="flex flex-col gap-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight leading-tight">Dossiers Patients</h2>
          <p className="text-sm text-gray-500 mt-1 leading-relaxed">Gérez la base de données des patients ({totalItems} enregistrés)</p>
        </div>
        <Link 
          to="/dashboard/patients/new" 
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white font-semibold text-sm shadow-md shadow-sky-500/30 hover-lift min-h-[44px]"
          style={{ background: 'linear-gradient(135deg, #0369a1, #0ea5e9)' }}
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Nouveau Patient
        </Link>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200">
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            id="patient-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom, CIN ou téléphone..."
            className="w-full pl-11 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white text-gray-900 text-sm outline-none transition-all focus:border-sky-500 focus:ring-3 focus:ring-sky-100 min-h-[44px]"
          />
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
        {error && (
          <div className="p-4 bg-red-50 border-b border-red-100 text-red-600 text-sm font-medium">
            ⚠️ {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-200 text-xs uppercase tracking-wider font-semibold text-gray-500">
                <th className="px-6 py-4">Patient</th>
                <th className="px-6 py-4">CIN</th>
                <th className="px-6 py-4">Sexe & Âge</th>
                <th className="px-6 py-4">Téléphone</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && patients.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-gray-400">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <div className="w-8 h-8 border-4 border-gray-200 border-t-sky-500 rounded-full animate-spin"></div>
                      <p className="text-sm">Chargement des données...</p>
                    </div>
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-gray-400">
                    <div className="text-4xl mb-3 opacity-50">📭</div>
                    <p className="text-sm font-medium">Aucun patient trouvé</p>
                  </td>
                </tr>
              ) : (
                patients.map(p => {
                  // Calculate age
                  const age = p.birth_date ? Math.floor((new Date() - new Date(p.birth_date).getTime()) / 3.15576e+10) : '?';
                  return (
                    <tr key={p.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-sky-100 flex items-center justify-center text-sky-700 font-bold text-sm">
                            {(p.first_name?.[0] || '?').toUpperCase()}{(p.last_name?.[0] || '?').toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-gray-900">{p.first_name} {p.last_name}</p>
                            <p className="text-xs text-gray-500 font-mono mt-0.5">ID: {p.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm font-medium text-gray-700 bg-gray-100 px-2.5 py-1 rounded-md">
                          {p.national_id || 'N/A'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-700">
                          {p.gender === 'M' ? 'Homme' : p.gender === 'F' ? 'Femme' : p.gender} <span className="text-gray-400 mx-1">•</span> {age} ans
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {p.phone || '—'}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button className="p-3 text-gray-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center" title="Historique" aria-label="Voir l'historique du patient">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </button>
                          <button className="p-3 text-gray-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center" title="Nouvelle Visite" aria-label="Créer une nouvelle visite">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-gray-100 flex items-center justify-between bg-gray-50/50">
            <span className="text-sm text-gray-500">
              Page {page} sur {totalPages}
            </span>
            <div className="flex gap-2">
              <button 
                disabled={page === 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="px-4 py-3 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all min-h-[44px]"
              >
                Précédent
              </button>
              <button 
                disabled={page === totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                className="px-4 py-3 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all min-h-[44px]"
              >
                Suivant
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
