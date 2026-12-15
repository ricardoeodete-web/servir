# SERVIR — Gestão de Voluntários

Um app de gestão de voluntários para igrejas, com marca e conteúdo demo originais. O foco é o ciclo completo de escalas + um módulo de **Música** com repertório, cifras, transposição e projeção. Incluso Gestão do Kids. Gestão de Visitantes.
Tudo em um só lugar

## Como rodar

```bash
npm install
npm run dev
```

Abra o endereço exibido pelo Vite (padrão `http://localhost:5173`).

```bash
npm run build     # checagem TypeScript + build de produção
npm run preview   # serve o build localmente (com proxy do Deezer)
```

## Perfis de demonstração

Na tela de login, use qualquer e-mail/senha ou escolha um perfil:

- **Administrador Master** — acesso total, configurações, relatórios e todos os departamentos.
- **Líder de Louvor** — escopo no departamento de Louvor; cria escalas e gerencia a equipe.
- **Voluntária (Mariana Souza)** — confirma presença, solicita troca, faz check-in e registra o termômetro emocional.

Os dados ficam no `localStorage` (`servir-app-state-v1`). Para voltar ao estado inicial, use **Restaurar demo** na barra lateral ou apague essa chave.

## O que está implementado

### Escalas e pessoas
- Escalas recorrentes (semanal, quinzenal, mensal) geradas como eventos independentes.
- Escala automática determinística: distribui carga, evita sobrecarga, respeita validações, indisponibilidades, funções e o limite de um evento por dia.
- Atribuições manuais preservadas; vagas com sub-local (ex.: Berçário, Telão, Portão).
- Publicação, confirmação, check-in com pontos, trocas com aprovação da liderança.
- Setlist, cronograma e relatório por evento.
- Cuidado com pessoas: aniversários, ranking/gamificação, termômetro emocional e pedidos de conversa.
- Permissões por perfil (Master, líder de departamento, voluntário) com navegação adaptada.

### Música
- Repertório da igreja + catálogo global de cache.
- Busca híbrida: primeiro o catálogo local, depois Deezer (proxy `/api/deezer`) e LRCLIB.
- Conversão de texto tradicional com acordes para ChordPro, preservando o alinhamento exato das colunas.
- Editor ChordPro com prévia e seções (`{Verso}`, `{Refrão}`, etc.).
- Transposição por meio tom ou tom direto, incluindo acordes com baixo invertido (`D/F#`).
- Visualização “Cifra + letra” ou “Apenas letra”, com ajuste de fonte.
- Exportação `.txt` para projeção (Holyrics/ProPresenter): sem acordes, sem marcações de seção e com uma linha em branco entre estrofes.
- Ao usar um resultado da web, escolha entre **Salvar no Repertório da Igreja** ou **Adicionar apenas ao Setlist** do evento.

## YouTube (opcional)

A busca de link no YouTube é opcional e usa a YouTube Data API v3:

```bash
# .env.local
VITE_YOUTUBE_API_KEY=sua_chave
```

Sem a chave, o app continua funcionando com Deezer + LRCLIB.

## Estrutura

```
src/
  components/        # shell, UI kit, visualizador/editor de cifras, busca web
  components/event/  # setlist, cronograma, check-in, relatório
  data/seed.ts       # dados demo originais
  lib/               # parser ChordPro, transposição, projeção, busca, utilidades
  pages/             # Login, Início, Escalas, evento, Pessoas, Música, Configurações
  store/AppStore.tsx # estado global, regras de negócio e persistência
  styles/            # design system e responsividade
```

## Créditos

Marca, textos, músicas e dados de exemplo são originais desta demonstração. Nenhum conteúdo proprietário de terceiros foi reproduzido.

## Novidades desta versão

- **Escalas:** "Escalar vários eventos", grade de escala (funções × eventos), filtros, modo calendário, "Gerar escala automática" para um ou vários dias.
- **Escala automática:** respeita a prioridade das funções do voluntário (P1, P2, P3 = ordem em que as funções foram marcadas no cadastro) e nunca repete a pessoa no mesmo dia.
- **Perfil do voluntário** completo, **Aniversariantes** com filtro por mês e WhatsApp, **Notificações**, **Organização** (departamentos, funções, times, tags) e **Configurações avançadas**.
- **Música:** busca na web (Deezer, iTunes, LRCLIB) com tela de conferência dos links (YouTube, Spotify, Deezer, Cifra Club, Letras) e foto da capa. Para o YouTube automático, copie `.env.example` para `.env` e preencha `VITE_YOUTUBE_API_KEY`. Nunca publique chaves no GitHub.
- Os dados de demonstração mudaram de versão: o app reinicia o `localStorage` na primeira abertura.
