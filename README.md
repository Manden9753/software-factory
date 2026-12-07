# Software Factory (AI-Agenter-E2026, slutprojekt)

En lille softwarefabrik: du skriver grove opgaver som GitHub-issues, et AI-trin i n8n omskriver dem til specifikationer, og en kodeagent (Claude Code) bygger dem i en egen branch. Du godkender og merger. Fabrikken bygger et skakspil i `chess/`.

Niveau: **Basis A + B**. Se [arkitektur](docs/architecture.md), [specifikationsskabelon](docs/spec-template.md) og [prompt til AI-trinnet](docs/prompt-refine.md).

```
.
├── n8n/                 4 workflows som JSON (genereres af tools/build-workflows.py)
├── runner/runner.js     Basis B: starter agenten, pusher branchen
├── chess/               det fabrikken bygger
├── tasks/               de 11 skak-opgaver som rå ideer
├── scripts/             labels, issues, manuel agentstart (Basis A)
├── docs/                arkitektur, skabelon, prompt, rapportskelet
└── docker-compose.yml   n8n
```

## Opsætning (første gang)

Forudsætninger: Git, Node 18+, Docker, [GitHub CLI](https://cli.github.com) (`gh auth login`), Claude Code (`claude`). AI-trinnet bruger **Groq** (gratis plan med begrænsning på antal kald) og kræver en Groq API-nøgle fra console.groq.com.

1. **Repository:** opret et offentligt repo på GitHub, push denne mappe, og klon det lokalt. Runneren arbejder i dit lokale klon.
2. **Labels:** `bash scripts/setup-labels.sh`
3. **n8n:** `docker compose up -d` og åbn http://localhost:5678.
   - Opret en credential af typen **GitHub API** med et personligt access token (scope `repo`) og kald den `GitHub account`.
   - Skift `YOUR-GITHUB-LOGIN/software-factory` i hver workflows **Config**-node til dit repo (eller ret `DEFAULT_REPO` i `tools/build-workflows.py` og kør `python3 tools/build-workflows.py`).
   - Opret en credential af typen **Header Auth** kaldet `Groq token`: Name `Authorization`, Value `Bearer <Groq API-nøgle>`.
   - Importér `n8n/01-refine.json`, `02-start.json`, `03-track.json`, `04-results.json`, vælg credential på alle GitHub-noder, og aktivér dem.
4. **Runner (Basis B):**
   ```bash
   REPO_DIR=/sti/til/dit/lokale/klon node runner/runner.js
   ```
   Test: `curl localhost:8787/health`.
5. **Opgaver:** `bash scripts/create-chess-issues.sh` opretter de 11 skak-issues med labelen Ideas.

## Dagligt flow

1. Skriv et issue (label **Ideas**). Inden for et minut sætter n8n **Refining**, og AI'en skriver en spec eller stiller spørgsmål, og issuet får **Ready for approval**.
2. Læs AI'ens version. Kommentér for at sende den tilbage, eller sæt selv **Approved**.
3. Hvis fabrikken er ledig, starter workflow 02 runneren og sætter **Building**.
4. Agenten har et spørgsmål: issuet får **Waiting for you**. Svar i en kommentar, så går det tilbage til Approved.
5. Færdig: n8n åbner en PR og sætter **Your QA**. Gennemgå diffen og merge, eller kommentér for at sende den tilbage.
6. Merget PR giver **Done**.

**Basis A uden runner:** deaktivér workflow 02 og 04, og kør `bash scripts/start-agent.sh <issue-nummer>` selv.

## Sikkerhed

- Kun issues oprettet af dig behandles.
- Agenten får ingen GitHub-token og pusher ikke. Runneren pusher.
- Agenten må kun bruge de værktøjer, der står i `ALLOWED_TOOLS` i runneren.
- Intet når `main` uden din merge.
- Kendt begrænsning: Basis B isolerer ikke agenten i en container. Det er det avancerede niveau.

## Kendte begrænsninger

- `GET /results` tømmer køen. Går n8n ned midt i et kald, kan et resultat gå tabt. Issuet står så i Building, og du kan sætte det til Approved igen.
- Runneren holder tilstand i hukommelsen og mister den ved genstart.
