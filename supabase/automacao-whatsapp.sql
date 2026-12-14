-- Agenda a função "enviar-lembretes" para rodar a cada 10 minutos.
-- Rode DEPOIS de publicar a função (veja AUTOMACAO-WHATSAPP.md).
-- Troque SEU_CRON_SECRET pela mesma senha cadastrada nos Secrets da função.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('servir-lembretes') where exists (select 1 from cron.job where jobname = 'servir-lembretes');

select cron.schedule(
  'servir-lembretes',
  '*/10 * * * *',
  $$
  select net.http_post(
    url := 'https://cftcemvosvphuuymkrmj.supabase.co/functions/v1/enviar-lembretes',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'SEU_CRON_SECRET'),
    body := '{}'::jsonb
  );
  $$
);
