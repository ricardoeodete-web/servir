# Envio automático de lembretes por WhatsApp

## O que já funciona sem nada extra
Em **Lembretes** (menu do app) o Servir calcula quem deve receber cada aviso:
- **1º aviso:** 32 horas antes do horário do evento.
- **2º aviso:** 10 horas antes do horário do evento.
Quando chega a hora, o voluntário aparece em "Para enviar agora" e o botão **WhatsApp** abre a conversa com a
mensagem pronta (nome, evento, data, hora, dia da semana e função já preenchidos). O líder só toca em enviar.
Os textos e os horários podem ser editados na própria página.

## Envio 100% automático (sem ninguém tocar)
O WhatsApp não permite que um site envie mensagens sozinho. É preciso um serviço de envio, que o senhor contrata:
- **API oficial do WhatsApp (Meta Cloud API):** segura e aprovada, mas exige conta Meta Business, número
  dedicado e **modelos de mensagem aprovados pela Meta** (as duas mensagens viram modelos com variáveis).
- **Serviços brasileiros (Z-API, Evolution API etc.):** mais simples de ligar ao WhatsApp comum, pagos; por serem
  não oficiais, há risco de bloqueio do número. Use um número da igreja, não o pessoal.

### Passos (depois de escolher o serviço)
1. Instale a CLI do Supabase no computador e faça `supabase login` e `supabase link --project-ref cftcemvosvphuuymkrmj`.
2. Cadastre os segredos (nunca no GitHub):
   `supabase secrets set WHATSAPP_API_URL=... WHATSAPP_API_TOKEN=... CRON_SECRET=uma-senha-longa`
3. Publique a função: `supabase functions deploy enviar-lembretes --no-verify-jwt`
4. Ajuste em `supabase/functions/enviar-lembretes/index.ts` o corpo do envio para o formato do seu serviço.
5. No SQL Editor, rode `supabase/automacao-whatsapp.sql` (trocando `SEU_CRON_SECRET`). Ele roda a função a cada 10 minutos.
6. Cada envio feito grava a hora no cadastro da escala, então ninguém recebe a mesma mensagem duas vezes e o app
   mostra o lembrete como "Enviado".

> Esta função é um modelo e **não foi testada**, porque depende da sua conta no serviço de WhatsApp.
> Teste primeiro com um voluntário de teste (o seu número).
> Nunca use a chave `service_role` fora do Supabase; dentro da função ela já existe automaticamente.
