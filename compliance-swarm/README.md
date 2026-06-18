# ComplianceSwarm — Local Setup

ComplianceSwarm is an AI-powered multi-agent compliance auditor.  
It analyses architecture descriptions (text or diagram images) against GDPR and ISO 27001 and returns a structured, clause-cited audit report.

## Quick start

```bash
# 1. Clone and enter the project
git clone https://github.com/aether-png/ascend_hackathon.git
cd ascend_hackathon/compliance-swarm

# 2. Create a virtual environment and install dependencies
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt

# 3. Set your Gemini API key
cp .env.example .env
# Open .env and paste your GEMINI_API_KEY

# 4. Run the dev server
uvicorn app.main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`.  
Interactive docs: `http://localhost:8000/docs`

## Project structure

```
compliance-swarm/
  app/
    main.py              # FastAPI app — POST /audit endpoint
    agents/
      extractor.py       # Agent 1 (Member A) — Blueprint Extractor
      rag.py             # Agent 2 (Member B) — Regulatory RAG
      auditor.py         # Agent 3 (Member C) — Vulnerability Auditor
      advisor.py         # Agent 4 (Member D) — Mitigation Advisor
    data/
      clauses.json       # GDPR + ISO 27001 clause dataset (Member B)
    utils/
      llm_client.py      # Gemini API wrapper with retry/backoff
  requirements.txt
  .env.example
```

## Team ownership

| Member | File | Role |
|--------|------|------|
| A | `agents/extractor.py` | Blueprint Extractor |
| B | `agents/rag.py`, `data/clauses.json` | Regulatory RAG |
| C | `agents/auditor.py` | Vulnerability Auditor |
| D | `agents/advisor.py` | Mitigation Advisor |
| E | `main.py` + frontend | Integration & UI |

## Testing your agent independently

Each agent file has a `__main__` block with a hardcoded sample input.  
Run it directly without starting the server:

```bash
python -m app.agents.rag       # Member B
python -m app.agents.extractor # Member A
python -m app.agents.auditor   # Member C
python -m app.agents.advisor   # Member D
```

## Notes

- Keep your `GEMINI_API_KEY` in `.env` only — never commit it.
- The `/audit` endpoint currently returns a hardcoded stub. Member E will wire in the real agents.
- `chroma_store/` (created at runtime by Member B's RAG agent) is git-ignored.
