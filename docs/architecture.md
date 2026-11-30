# Arkitektur

Fire dele: **GitHub** (issues, labels, kommentarer, PR'er), **n8n** (orkestrator), **runner** (starter kodeagenten) og **kodeagent** (Claude Code).

```mermaid
flowchart LR
    Dev([Dig]) -- skriver issue / sætter Approved / merger --> GH[(GitHub<br/>issues + labels + PR)]
    N8N[n8n<br/>4 workflows] -- poller hvert minut --> GH
    N8N -- 01 refine --> LLM[Ollama<br/>lokal model]
    N8N -- 02 start: POST /start --> R[Runner<br/>Node.js, port 8787]
    R -- git checkout issue-N<br/>claude -p --> A[Kodeagent<br/>Claude Code]
    A -- ændrer kode --> Repo[(Lokalt klon<br/>chess/)]
    R -- git push --> GH
    N8N -- 04 results: GET /results --> R
    N8N -- åbner PR, sætter labels --> GH
    N8N -- 03 track: Waiting / Your QA --> GH
```

## Tilstandsmaskine (label = tilstand)

```mermaid
stateDiagram-v2
    [*] --> Ideas: du skriver issue
    Ideas --> Refining: n8n 01
    Refining --> ReadyForApproval: AI skriver spec eller spørgsmål
    ReadyForApproval --> Refining: du kommenterer
    ReadyForApproval --> Approved: DU sætter label
    Approved --> Building: n8n 02 (fabrikken er ledig)
    Building --> WaitingForYou: agent har spørgsmål
    WaitingForYou --> Approved: du svarer
    Building --> Stuck: fejl / 30 min
    Stuck --> Approved: du genstarter
    Building --> YourQA: PR åbnet (n8n 04)
    YourQA --> Approved: du kommenterer
    YourQA --> Done: PR merget
    YourQA --> Stuck: PR lukket uden merge
    Done --> [*]
```

## Hvem må hvad

| Aktør | Må | Må ikke |
|---|---|---|
| Dig | Alt, især sætte **Approved** og merge | – |
| AI-trinnet (Ollama) | Skrive kommentarer, flytte Ideas→Refining→Ready for approval | Sætte Approved, merge |
| n8n | Ændre labels, kommentere, åbne PR | Merge, push kode |
| Runner | Oprette branch `issue-N`, pushe den | Pushe til `main`, åbne PR (det gør n8n) |
| Kodeagent | Læse/skrive filer og køre test/node/npm i klonen | Pushe, ændre `.github/`, kende GitHub-token |

## Designvalg

- **Polling frem for webhooks:** GitHub kan ikke kalde en laptop.
- **Én label = én tilstand:** n8n bruger `PUT /issues/N/labels`, som erstatter alle labels, så et issue aldrig har to tilstande.
- **Kommentarmarkør:** alle kommentarer fra fabrikken starter med `<!-- factory:ai -->` eller `<!-- factory:agent -->`. Alt andet er din kommentar, og den sender opgaven videre.
- **Kun dine issues:** workflows filtrerer på `creator=<din login>`, så fremmede issues aldrig bygges.
- **Runner svarer straks (202)** og arbejder i baggrunden. n8n henter resultatet via `GET /results`, som tømmer køen.
- **Én opgave ad gangen:** workflow 02 starter intet, hvis et issue allerede har labelen Building, og runneren afviser med 409, hvis den er optaget.
- **Timeout:** runneren dræber agenten efter 30 minutter og melder `stuck`.
