"""
auditor.py  —  Agent 3: Vulnerability Auditor
Owner: Member C (Implemented)

Goal: Cross-reference architecture components against regulation clauses
and return a structured list of compliance violations using Gemini.
"""

from __future__ import annotations
import json
import os
import sys

# Load shared utility client
sys.path.append(os.path.join(os.path.dirname(__file__), "..", "utils"))
from llm_client import call_llm, clean_json_text

AUDIT_PROMPT = """You are a professional compliance vulnerability auditor.
Your task is to cross-reference system architecture components against the regulation clauses retrieved for them.
Identify if there are any compliance violations, security gaps, or missing safeguards.

Input Data (Components with their matching Clauses):
---
{input_data}
---

For each compliance violation identified, you must return a JSON object containing:
- component_name: The exact name of the component
- violation: A brief, clear description of the violation
- clause_id: The ID of the matching clause (e.g. GDPR-Art-32)
- clause_source: The source of the clause (e.g. GDPR, HIPAA, SOC2)
- severity: "High" | "Medium" | "Low"
- reasoning: A detailed explanation of why this component violates the clause and what the security gap is.

Return ONLY a valid JSON array of objects matching the structure above.
Do not include any markdown fences (like ```json), no preamble, and no explanations outside the JSON.
If there are no violations, return an empty array `[]`.

Response JSON:"""


def audit_components(components_with_clauses: list[dict]) -> list[dict]:
    """
    Cross-reference architecture components against regulation clauses and
    return a list of compliance violations using Gemini.

    Args:
        components_with_clauses: List of dicts shaped as:
            {
                "component": { ...component fields... },
                "clauses":   [ ...clause dicts from Agent 2... ]
            }

    Returns:
        List of finding dicts with keys:
            component_name, violation, clause_id, clause_source, severity, reasoning
    """
    if not components_with_clauses:
        return []

    # Serialize components and clauses to pass to the Gemini Prompt
    input_data_str = json.dumps(components_with_clauses, indent=2)
    prompt = AUDIT_PROMPT.format(input_data=input_data_str)

    # Call LLM and parse response
    raw_response = call_llm(prompt, label="Agent 3: Vulnerability Auditor")
    cleaned_response = clean_json_text(raw_response)

    try:
        return json.loads(cleaned_response)
    except json.JSONDecodeError:
        # Retry with extra cleaning in case of edge cases
        retry_cleaned = clean_json_text(cleaned_response)
        try:
            return json.loads(retry_cleaned)
        except json.JSONDecodeError as e:
            print("  !! Auditor failed to parse JSON response. Raw was:")
            print(raw_response)
            return []