import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../store/AppStore';
import { listProfiles, updateProfile, type ProfileRow } from '../lib/cloud';
import { Icon } from './Icons';

const ROLE_LABEL: Record<ProfileRow['role'], string> = {
  master: 'Administrador Master',
  leader: 'Líder',
  volunteer: 'Voluntário',
};

/** Painel do master (modo Supabase): quem pode entrar e com qual papel. */
export function CloudAccess() {
  const { state, toast, cloud } = useApp();
  const [rows, setRows] = useState<ProfileRow[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setRows(await listProfiles());
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (id: string, patch: Partial<ProfileRow>) => {
    try {
      await updateProfile(id, patch);
      setRows((prev) => prev?.map((r) => (r.id === id ? { ...r, ...patch } : r)) ?? prev);
      toast('Acesso atualizado. A pessoa vê a mudança ao entrar de novo.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível salvar.', 'error');
    }
  };

  return (
    <section className="panel" id="acessos-cloud">
      <header className="panel-head compact">
        <div>
          <h2>Acessos de usuários</h2>
          <p>Quem criou conta no app e o papel de cada um</p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>
          <Icon name="refresh" size={15} /> Atualizar
        </button>
      </header>
      {error && <p className="muted-text small" role="alert">{error}</p>}
      {!rows && !error && <p className="muted-text small">Carregando…</p>}
      <div style={{ display: 'grid', gap: 10 }}>
        {rows?.map((row) => (
          <div key={row.id} className="cloud-access-row" style={{ display: 'grid', gap: 6, padding: '10px 0', borderTop: '1px solid var(--line, #e5e7eb)' }}>
            <div>
              <strong>{row.name || row.email}</strong>
              <div className="muted-text small">{row.email}</div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select
                className="input"
                aria-label={`Papel de ${row.name}`}
                value={row.role}
                onChange={(e) => void save(row.id, { role: e.target.value as ProfileRow['role'] })}
              >
                {(Object.keys(ROLE_LABEL) as ProfileRow['role'][]).map((r) => (
                  <option key={r} value={r}>{ROLE_LABEL[r]}</option>
                ))}
              </select>
              <select
                className="input"
                aria-label={`Cadastro de voluntário de ${row.name}`}
                value={row.volunteer_id ?? ''}
                onChange={(e) => void save(row.id, { volunteer_id: e.target.value || null })}
              >
                <option value="">Sem cadastro de voluntário</option>
                {state.volunteers.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
            {row.role === 'leader' && (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {state.departments.map((d) => {
                  const on = row.department_ids?.includes(d.id);
                  return (
                    <label key={d.id} className="small" style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                      <input
                        type="checkbox"
                        checked={!!on}
                        onChange={() =>
                          void save(row.id, {
                            department_ids: on
                              ? row.department_ids.filter((x) => x !== d.id)
                              : [...(row.department_ids ?? []), d.id],
                          })
                        }
                      />
                      {d.name}
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="muted-text small" style={{ marginTop: 10 }}>
        Quem cria conta entra como voluntário. Ligue a pessoa ao cadastro dela em Pessoas e,
        se for líder, marque os departamentos.
      </p>
      <button
        type="button"
        className="btn btn-soft btn-sm btn-block"
        disabled={state.departments.length > 0 || state.volunteers.length > 0}
        onClick={cloud.importDemo}
      >
        <Icon name="sparkles" size={15} /> Importar dados de demonstração
      </button>
      <p className="muted-text small">Só funciona com o banco vazio, para testar o app com pessoas e escalas de exemplo.</p>
    </section>
  );
}
