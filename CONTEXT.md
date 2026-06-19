# ComplianceSwarm — Team Context & Collaboration Guide

> **Read this first before touching any code.**

---

## ⚠️ Critical: Read before installing anything

**The `google-generativeai` package (old SDK) is fully deprecated and broken.**  
`llm_client.py` has already been updated to use the new `google-genai` package.  
`requirements.txt` already lists `google-genai`. Just run `pip install -r requirements.txt` and you're fine.

**API key setup:**  
Every member needs a free Gemini API key from [aistudio.google.com](https://aistudio.google.com).  
Put it in a `.env` file (copy from `.env.example`). Never commit it to git.

---

## What we're building

An AI compliance auditor. User uploads an architecture description (text or image).  
Four agents run in sequence and produce a structured audit report with severity-tagged,
clause-cited findings and concrete fixes.

**Live pipeline:**
```
Input (text / image)
  → Agent 1: Blueprint Extractor   (Member A)  — raw input → structured components JSON
  → Agent 2: Regulatory RAG        (Member B)  — components → relevant regulation clauses
  → Agent 3: Vulnerability Auditor (Member C)  — components + clauses → violations list
  → Agent 4: Mitigation Advisor    (Member D)  — violations → fixes + compliance score
  → Frontend                       (Member E)  — renders the report
```

---

## Branch strategy

| Branch | Purpose |
|--------|---------|
| `main` | **Protected integration branch. This is now the default branch on GitHub.** Created from `member_b`'s tip (it had the most progress: scaffold + Agent 1 + Agent 2 at the time). All PRs target this branch. |
| `member-a-extractor` | Member A's work — Agent 1 |
| `member_b` | Member B's work — Agent 2 |
| `member_c` | Member C's work — Agent 3 |
| `mitigation-advisor` | Member D's work — Agent 4 |
| `frontEnd_Integ` | Member E's work — Frontend + wiring |

**Workflow:**  
1. Work only on your own branch.  
2. Before opening a PR, rebase onto the latest `main`:  
   `git checkout <your_branch> && git pull origin main:main && git rebase main`  
3. When your agent is done and tested, open a PR into `main` — on GitHub's PR creation screen, double check the base branch dropdown says `main` before submitting.  
4. Member E merges everything into `main` for final integration.


---

## Project layout

```
ascend_hackathon/
  compliance-swarm/
    app/
      main.py              ← FastAPI app (Member E owns final version)
      agents/
        extractor.py       ← Agent 1  (Member A)
        rag.py             ← Agent 2  (Member B)  ★ your file
        auditor.py         ← Agent 3  (Member C)
        advisor.py         ← Agent 4  (Member D)
      data/
        clauses.json       ← GDPR + ISO 27001 clause dataset  (Member B)  ★ your file
      utils/
        llm_client.py      ← Gemini API wrapper (shared, do not break)
    requirements.txt
    .env.example
    README.md
  CONTEXT.md               ← this file
```

---

## Shared utilities

### `app/utils/llm_client.py`

The only file everyone calls. Exposes one function:

```python
from app.utils.llm_client import call_llm

response_text: str = call_llm("Your prompt here")
```

- Calls `gemini-2.5-flash`.
- Retries up to 3× with exponential back-off on rate-limit errors.
- Reads `GEMINI_API_KEY` from `.env` — **copy `.env.example` → `.env` and fill it in**.

---

## Data contracts between agents

These are the exact shapes each agent must produce/consume.  
**Do not change field names** — Member E's wiring depends on them.

### Agent 1 → Agent 2 (component)
```json
{
  "name": "User Database",
  "type": "database",
  "data_handled": "emails, IP addresses",
  "region": "us-east-1",
  "security_measures": "none specified"
}
```

### Agent 2 → Agent 3 (clause)
```json
{
  "id": "gdpr_art32_1",
  "source": "GDPR Article 32",
  "title": "Security of processing",
  "summary": "Plain-language paraphrase of what this clause requires."
}
```

### Agent 3 input shape
```json
[
  {
    "component": { "...component fields..." },
    "clauses":   [ { "...clause fields..." } ]
  }
]
```

### Agent 3 → Agent 4 (finding)
```json
{
  "component_name": "User Database",
  "violation": "No encryption at rest configured",
  "clause_id": "gdpr_art32_1",
  "clause_source": "GDPR Article 32",
  "severity": "Critical",
  "reasoning": "Personal data stored without encryption..."
}
```

### Agent 4 output (final report)
```json
{
  "overall_score": 42,
  "summary": "Two critical issues found...",
  "findings": [
    {
      "...all finding fields...",
      "fix": "Enable AES-256 encryption at rest..."
    }
  ]
}
```

---

## How to test your agent independently (without the server)

Each agent file has a `__main__` block with hardcoded sample input.  
Run from the `compliance-swarm/` directory:

```bash
# activate your venv first
python -m app.agents.rag        # Member B
python -m app.agents.extractor  # Member A
python -m app.agents.auditor    # Member C
python -m app.agents.advisor    # Member D
```

Test your agent in isolation **before** Member E wires everything together.

---

## Local setup (each member does this once)

```bash
git clone https://github.com/aether-png/ascend_hackathon.git
cd ascend_hackathon/compliance-swarm

python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt

cp .env.example .env
# → open .env, paste your GEMINI_API_KEY

uvicorn app.main:app --reload --port 8000
```

---

## Rules

1. **Never commit `.env`** — it's in `.gitignore` for a reason.
2. **Never edit another member's agent file** — open a discussion instead.
3. **`chroma_store/`** is generated at runtime by Agent 2 — it's git-ignored, don't commit it.
4. **Batch LLM calls** — one call per agent, not one per component. We're on free tier.
5. **`llm_client.py` is shared** — if you need to change it, tell everyone first.

---

## Agent 2 implementation notes (Member B)

`rag.py` builds a local persistent ChromaDB store on first import (`./chroma_store`),
using ChromaDB's default embedding model (`all-MiniLM-L6-v2`, downloaded once, ~79MB,
cached locally — no API key, zero LLM calls). Clauses are loaded from
`app/data/clauses.json` and indexed once; the collection is reused on every
subsequent run. `retrieve_relevant_clauses(component, top_k=4)` returns the
top-k most relevant clauses for a single component via pure local vector search.
Tested standalone via `python -m app.agents.rag`.

## Agent 3 implementation notes (Member C)

`auditor.py` makes a single batched call to `call_llm` (gemini-2.5-flash) — all
components and their retrieved clauses are sent together in one prompt, not
one call per component. The prompt explicitly instructs the model to omit
components with no violations rather than returning empty/null entries for them.
Response is defensively stripped of markdown code fences before `json.loads`,
since Gemini occasionally wraps JSON output in ```` ```json ```` blocks despite
being told not to. Tested standalone via `python -m app.agents.auditor`.
