// Edge Function "enviar-lembretes" — Servir Voluntários
// Envia os dois lembretes de escala (padrão: 32h e 10h antes) por WhatsApp.
// MODELO NÃO TESTADO: precisa de uma conta em um serviço de WhatsApp (veja AUTOMACAO-WHATSAPP.md).
//
// Segredos (Supabase > Edge Functions > Secrets) — NUNCA colocar no GitHub:
//   WHATSAPP_API_URL     endereço de envio do seu provedor (ex.: https://api.z-api.io/instances/XXX/token/YYY/send-text)
//   WHATSAPP_API_TOKEN   chave do provedor (opcional, vai como Bearer)
//   CRON_SECRET          senha qualquer, a mesma usada no agendamento do SQL
//   (SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem dentro das Edge Functions)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const MSG1 = `Lembrete:

Olá {nome}! Você está escalado(a) em {evento} no dia {data} às {hora} ({dia_semana}) como {funcao}.

Não esqueça de acessar seu app Servir e ficar por dentro de tudo.

Obrigado.`;

const MSG2 = `Oi {nome}! Hoje contamos com você! ❤️

Sua presença faz diferença. Seu serviço transforma experiências. Sua vida faz parte da missão.

Não estamos apenas organizando um culto. Estamos preparando um ambiente onde pessoas podem encontrar Jesus, experimentar o amor de Deus e encontrar uma família.

E você faz parte disso!

Até mais! 🙌`;

const TZ = 'America/Sao_Paulo';

function fill(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/\{(\w+)\}/g, (all, k) => vars[k] ?? all);
}

function phoneOf(raw: string) {
  const d = (raw || '').replace(/\D/g, '');
  if (d.length < 10) return '';
  return d.length <= 11 ? `55${d}` : d;
}

// "2026-12-14" + "18:00" no horário de Brasília (UTC-3, sem horário de verão desde 2019)
function startOf(date: string, time: string) {
  return new Date(`${date}T${time || '00:00'}:00-03:00`);
}

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) {
    return new Response('não autorizado', { status: 401 });
  }
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const [{ data: cfgRow }, { data: events }, { data: assignments }, { data: volunteers }, { data: positions }] =
    await Promise.all([
      db.from('app_settings').select('data').eq('id', 'main').maybeSingle(),
      db.from('events').select('id,data'),
      db.from('assignments').select('id,event_id,volunteer_id,data'),
      db.from('volunteers').select('id,data'),
      db.from('positions').select('id,data'),
    ]);

  const cfg = cfgRow?.data ?? {};
  if (cfg.autoReminders === false) return Response.json({ enviados: 0, motivo: 'lembretes desligados' });
  const hours = [cfg.reminder1Hours ?? 32, cfg.reminder2Hours ?? 10];
  const texts = [cfg.reminder1Text || MSG1, cfg.reminder2Text || MSG2];

  const evMap = new Map((events ?? []).map((e) => [e.id, e.data]));
  const volMap = new Map((volunteers ?? []).map((v) => [v.id, v.data]));
  const posMap = new Map((positions ?? []).map((p) => [p.id, p.data]));
  const now = Date.now();
  let enviados = 0;
  const erros: string[] = [];

  for (const row of assignments ?? []) {
    const ev = evMap.get(row.event_id);
    const vol = volMap.get(row.volunteer_id);
    if (!ev || !vol || vol.active === false) continue;
    if (ev.status === 'cancelada' || ev.status === 'nao_realizada') continue;
    const start = startOf(ev.date, ev.startTime).getTime();
    if (start <= now) continue;
    const phone = phoneOf(vol.phone);
    if (!phone) continue;
    const a = row.data ?? {};
    const sendAt2 = start - hours[1] * 3600_000;

    for (const stage of [1, 2] as const) {
      const key = stage === 1 ? 'r1' : 'r2';
      if (a.reminders?.[key]) continue;
      const sendAt = start - hours[stage - 1] * 3600_000;
      if (now < sendAt) continue;
      if (stage === 1 && now >= sendAt2) continue; // 1º aviso já perdeu o sentido
      const d = new Date(start);
      const text = fill(texts[stage - 1], {
        nome: String(vol.nickname || vol.name || '').trim().split(/\s+/)[0],
        evento: ev.title,
        data: d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }),
        hora: ev.startTime,
        dia_semana: d.toLocaleDateString('pt-BR', { weekday: 'long', timeZone: TZ }),
        funcao: posMap.get(a.positionId)?.name ?? 'Voluntário',
      });
      try {
        // Ajuste este corpo ao formato do seu provedor (Z-API, Evolution API, Twilio, Meta Cloud API...)
        const res = await fetch(Deno.env.get('WHATSAPP_API_URL')!, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(Deno.env.get('WHATSAPP_API_TOKEN') ? { Authorization: `Bearer ${Deno.env.get('WHATSAPP_API_TOKEN')}` } : {}),
          },
          body: JSON.stringify({ phone, message: text }),
        });
        if (!res.ok) throw new Error(`provedor respondeu ${res.status}`);
        a.reminders = { ...a.reminders, [key]: new Date().toISOString() };
        await db.from('assignments').update({ data: a }).eq('id', row.id);
        enviados++;
      } catch (e) {
        erros.push(`${vol.name}: ${(e as Error).message}`);
      }
    }
  }
  return Response.json({ enviados, erros });
});
