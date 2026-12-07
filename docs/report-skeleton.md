# Rapport (maks. 5 sider)

Foreslået fordeling: 1 side arkitektur, 1 side skabelon og AI-trin, 1 side implementering, 1,5 side evaluering, 0,5 side refleksion.

## 1. Arkitektur (1 side)
- Diagram: se `docs/architecture.md`
- Valg af kodeagent (Claude Code) og model: evner, omkostninger, begrænsninger
- Valg af AI-model i n8n (Ollama lokalt -> Groq i skyen): hvorfor, og hvad den ikke kan

## 2. Specifikationsskabelon og AI-trin (1 side)
- Skabelonen og begrundelse for hvert felt (`docs/spec-template.md`)
- Promptens designvalg (`docs/prompt-refine.md`): STATUS-format, max 5 spørgsmål, verificerbare kriterier
- Ét eksempel: rå opgave -> AI-output (indsæt fra et rigtigt issue)

## 3. Implementering (1 side)
- De fire workflows (01 refine, 02 start, 03 track, 04 results)
- Runneren: 202 med det samme, timeout 30 min, én opgave ad gangen
- Tilstandsmaskinen med labels

## 4. Evaluering (1,5 side)
Tabel over mindst 5 kørte opgaver:

| Issue | Løst første gang? | Spørgsmål fra agent | Stuck? | Tid | Hvor greb jeg ind |
|---|---|---|---|---|---|
| | | | | | |

- Hvad virkede
- Hvad stoppede
- Hvor måtte jeg gribe ind

## 5. Tilladelser og sikkerhed (indgår i 3 eller 4)
- Hvad agenten må og ikke må uden mig (tabel i `docs/architecture.md`)
- Hvad der ikke er løst (ingen container-isolering på Basis B)

## 6. Refleksion og fremtidigt arbejde (0,5 side)
- Mod avanceret: Docker-isolering, kontrol af agentens arbejde, Neo4j-hukommelse
