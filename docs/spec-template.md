# Specifikationsskabelon

AI-trinnet i n8n (workflow 01) omskriver en grov opgave til denne faste skabelon. Skabelonen er en del af promptten i [`prompt-refine.md`](prompt-refine.md).

```markdown
# <kort titel i bydeform>
## What          – hvad skal bygges (2-5 sætninger)
## Why           – formålet (1-2 sætninger)
## Constraints   – teknologi, mapper, stil, hvad agenten ikke må røre
## Out of scope  – hvad der eksplicit IKKE er med
## Acceptance criteria
- [ ] kontrollerbart kriterium (kommando, test eller bestemt fil)
## Dependencies  – andre issues eller "none"
```

## Hvorfor netop disse felter

| Felt | Begrundelse |
|---|---|
| What | Agenten skal have én entydig opgave, ikke et mål. |
| Why | Hjælper agenten med at træffe små valg uden at spørge. |
| Constraints | Det vigtigste sikkerhedsværn: holder agenten i `chess/` og væk fra `.github/`, `n8n/` og `runner/`. |
| Out of scope | Stopper scope creep, som er den mest almindelige fejl hos kodeagenter. |
| Acceptance criteria | Gør dit review hurtigt: du tjekker kriterierne ét for ét. Skal kunne verificeres med en kommando. |
| Dependencies | Opgaver afhænger af hinanden (fx specialtræk kræver regler). Du godkender i rigtig rækkefølge. |

## Alternativ: spørgsmål

Hvis noget vigtigt mangler, svarer AI-trinnet i stedet med `STATUS: QUESTIONS` og højst 5 nummererede spørgsmål. Du besvarer dem i en kommentar, og issuet går tilbage til Refining.
