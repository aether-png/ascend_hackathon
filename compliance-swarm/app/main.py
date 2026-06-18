"""
main.py
FastAPI entry point for ComplianceSwarm.

Currently returns a hardcoded sample response so the team can verify the
API shape immediately.  Member E will replace the stub with real agent calls.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="ComplianceSwarm", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],   # demo only — tighten before production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Hardcoded stub — replace with real pipeline (Member E)
# ---------------------------------------------------------------------------
SAMPLE_RESPONSE = {
    "components": [
        {
            "name": "User Database",
            "type": "database",
            "data_handled": "emails, IP addresses",
            "region": "us-east-1",
            "security_measures": "none specified",
        }
    ],
    "report": {
        "overall_score": 42,
        "summary": (
            "The architecture has several critical compliance gaps, "
            "primarily around encryption and data residency."
        ),
        "findings": [
            {
                "component_name": "User Database",
                "violation": "No encryption at rest configured",
                "clause_id": "gdpr_art32_1",
                "clause_source": "GDPR Article 32",
                "severity": "Critical",
                "reasoning": (
                    "Personal data (emails, IPs) stored without encryption "
                    "violates the requirement for appropriate technical measures."
                ),
                "fix": (
                    "Enable AES-256 encryption at rest on the PostgreSQL instance "
                    "using your cloud provider's managed key service (e.g. AWS KMS)."
                ),
            }
        ],
    },
}


@app.post("/audit")
async def audit():
    """
    Stub endpoint — returns a fixed sample response.
    Member E: replace with the real pipeline wiring.
    """
    return SAMPLE_RESPONSE
