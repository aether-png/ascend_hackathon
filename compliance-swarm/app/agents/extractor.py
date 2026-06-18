"""
extractor.py  —  Agent 1: Blueprint Extractor
Owner: Member A

Stub file. Member A: replace the body of extract_components() with real logic
as described in Prompt 1 of the project guide.
"""

from __future__ import annotations


def extract_components(
    text_input: str | None = None,
    image_path: str | None = None,
) -> list[dict]:
    """
    Convert raw architecture input into a structured list of components.

    Args:
        text_input: Plain-text architecture description.
        image_path: Path to an architecture diagram image (.png / .jpg).

    Returns:
        List of component dicts with keys:
            name, type, data_handled, region, security_measures
    """
    raise NotImplementedError(
        "Member A: implement extract_components() per Prompt 1."
    )
