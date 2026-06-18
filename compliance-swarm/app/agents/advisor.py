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
    mitigated_findings = []

    for finding in findings:

        violation = finding.get("violation", "").lower()

        if "encryption" in violation:
            fix = "Enable encryption for data at rest and in transit."

        elif "authentication" in violation:
            fix = "Implement strong authentication and role-based access control."

        elif "logging" in violation:
            fix = "Enable audit logging and retain logs securely."

        elif "backup" in violation:
            fix = "Configure automated backups and disaster recovery procedures."

        else:
            fix = "Review the violated compliance clause and apply recommended controls."

        finding["mitigation"] = fix
        mitigated_findings.append(finding)

    total = len(mitigated_findings)

    if total == 0:
        score = 100
    else:
        score = max(0, 100 - total * 10)

    summary = (
        f"Detected {total} compliance findings. "
        f"Overall compliance score: {score}/100."
    )

    return {
        "overall_score": score,
        "summary": summary,
        "findings": mitigated_findings
    }