import React, { useMemo, useState } from 'react';
import type { AppNotification } from '../types';
import { useApp } from '../store/AppStore';
import { cx, normalize } from '../lib/utils';
import { Badge, EmptyState, Modal, PageHead } from '../components/ui';
import { Icon } from '../components/Icons';

const KIND_LABEL: Record<AppNotification['kind'], string> = {
  escala: 'Escala',
  bloqueio: 'Bloqueio de datas',
  disponibilidade: 'Disponibilidade',
  aviso: 'Aviso',
};

function fmtStamp(iso: string): { day: string; time: string } {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { day: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

export function NotificacoesPage() {
  const { state, markNotificationRead, markAllNotificationsRead } = useApp();
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const list = useMemo(() => {
    const q = normalize(query);
    return [...state.notifications]
      .filter((n) => !q || normalize(n.subject).includes(q) || normalize(n.body).includes(q))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [state.notifications, query]);

  const unread = state.notifications.filter((n) => !n.read).length;
  const open = state.notifications.find((n) => n.id === openId);

  return (
    <div className="notifications-page">
      <PageHead
        eyebrow="Central de avisos"
        title="Notificações"
        subtitle="Tudo o que o Servir avisou para a liderança e para os voluntários."
        actions={
          <button type="button" className="btn btn-ghost" disabled={!unread} onClick={markAllNotificationsRead}>
            <Icon name="check" size={16} /> Marcar todas como lidas
          </button>
        }
      />

      <section className="panel">
        <span className="input-with-icon notif-search">
          <input
            className="input"
            placeholder="Pesquisar notificações"
            aria-label="Pesquisar notificações"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Icon name="search" size={17} />
        </span>

        {list.length === 0 ? (
          <EmptyState icon="bell" title="Nenhuma notificação" text="Quando houver avisos de escala, bloqueio de datas ou disponibilidade, eles aparecem aqui." />
        ) : (
          <div className="table-scroll">
            <table className="data-table notif-table">
              <thead>
                <tr><th>Assunto</th><th>Data</th><th /></tr>
              </thead>
              <tbody>
                {list.map((n) => {
                  const stamp = fmtStamp(n.createdAt);
                  return (
                    <tr key={n.id} className={cx(!n.read && 'is-unread')}>
                      <td>
                        <span className="notif-subject">
                          {!n.read && <i className="unread-dot" aria-label="Não lida" />}
                          {n.subject}
                        </span>
                        <small>{KIND_LABEL[n.kind]}</small>
                      </td>
                      <td className="notif-date">
                        {stamp.day}
                        <br />
                        {stamp.time}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={cx('link-btn', n.read && 'is-muted')}
                          onClick={() => {
                            setOpenId(n.id);
                            markNotificationRead(n.id);
                          }}
                        >
                          Ver mais
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {open && (
        <Modal open onClose={() => setOpenId(null)} title={open.subject} subtitle={`${KIND_LABEL[open.kind]} · ${fmtStamp(open.createdAt).day} às ${fmtStamp(open.createdAt).time}`}>
          <p className="notif-body">{open.body}</p>
          <div className="notif-actions">
            <Badge tone="success" dot>Lida</Badge>
            <button type="button" className="link-btn" onClick={() => { markNotificationRead(open.id, false); setOpenId(null); }}>
              Marcar como não lida
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
