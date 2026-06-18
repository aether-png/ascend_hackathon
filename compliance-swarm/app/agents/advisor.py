"""
advisor.py  —  Agent 4: Mitigation Advisor
Owner: Member D

Stub file. Member D: replace the body of generate_mitigations() with real logic
as described in Prompt 4 of the project guide.
"""

from __future__ import annotations


def generate_mitigations(findings: list[dict]) -> dict:
    """
    Generate concrete fixes for every finding and produce an overall
    compliance score + summary.

    Args:
        findings: List of finding dicts from Agent 3, each with:
            component_name, violation, clause_id, clause_source, severity, reasoning

    Returns:
        Dict shaped as:
            {
                "overall_score": int,       # 0-100
                "summary":       str,
                "findings": [
                    { ...original finding fields..., "fix": str }
                ]
            }
    """
    raise NotImplementedError(
        "Member D: implement generate_mitigations() per Prompt 4."
    )
