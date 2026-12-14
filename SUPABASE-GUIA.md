# Servir + Supabase — passo a passo

Projeto Supabase: `cftcemvosvphuuymkrmj`
URL do projeto: `https://cftcemvosvphuuymkrmj.supabase.co` (já preenchida no app)

## 1. Criar as tabelas (uma vez)
1. Entre em supabase.com > seu projeto > **SQL Editor** > **New query**.
2. Abra o arquivo `supabase/schema.sql`, copie tudo, cole e clique **Run**.
3. Deve aparecer "Success". Pode rodar de novo sem problema (é seguro repetir).

## 2. Pegar a chave pública
1. **Project Settings > API** (ou "API Keys").
2. Copie a chave **anon / public** (começa com `eyJ...` ou `sb_publishable_...`).
3. NUNCA use nem envie a chave **service_role** / **secret**. Ela dá acesso total ao banco.

## 3. Colocar a chave no app
Abra `index.html` e preencha:
```js
window.SERVIR_CONFIG = { supabaseUrl: "https://cftcemvosvphuuymkrmj.supabase.co", supabaseAnonKey: "sb_publishable_6vmRB6SV3K1B4MeSOKY1rQ_VUUtVw8I" };
```
(No GitHub Pages, edite o `index.html` direto no site do GitHub e faça commit.)
A chave anon pode ficar no site: quem protege os dados são as regras do banco (RLS) do schema.sql.

## 4. Configurar o login
**Authentication > Sign In / Providers > Email**:
- Para testar rápido, desligue **Confirm email**. Se deixar ligado, cada pessoa confirma pelo link do e-mail.
**Authentication > URL Configuration**: em **Site URL** coloque o endereço do seu GitHub Pages (ex.: `https://seuusuario.github.io/servir/`).

## 5. Primeiro acesso
1. Abra o app e clique **Criar conta**. **A primeira conta criada vira Administrador Master.**
2. Em **Configurações > Permissões > Acessos de usuários**: defina quem é Líder e ligue cada conta ao cadastro do voluntário.
3. Opcional: **Importar dados de demonstração** (só com o banco vazio) para testar.
4. Quem criar conta depois entra como Voluntário (só Início, Escalas e Meu cadastro).
   Se o e-mail dele já estiver no cadastro de voluntários, a conta é ligada automaticamente.

## GitHub Pages
Settings > Pages > Deploy from a branch > `main` / root. Suba o `index.html` (arquivo único) na raiz.

## Limites atuais
- Sincronização por atualização a cada ~30 s (não é tempo real instantâneo).
- Fotos ficam dentro do banco (pequenas, 256 px). Depois dá para migrar para o Storage.
- Avisos: dentro do app + botão de WhatsApp. Notificação no celular fica para uma fase futura.
- Líderes têm poder sobre todos os departamentos (limite por departamento é próximo passo).
- Voluntários conseguem ler telefone/e-mail dos outros pela API (anotações internas são só da liderança).

## Lembretes por WhatsApp
Veja `AUTOMACAO-WHATSAPP.md` (lembretes 32h e 10h antes do evento).
