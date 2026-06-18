"""
extractor.py  (Agent 1: Blueprint Extractor)
Owner: Member A

Goal: take either (a) raw text describing a system architecture, or (b) an
image of an architecture diagram, and return a structured list of
architecture components.
"""
from dotenv import load_dotenv
load_dotenv()
import json
import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), "..", "utils"))
from llm_client import call_llm, call_llm_with_image, clean_json_text


IMAGE_DESCRIPTION_PROMPT = """You are looking at a system architecture diagram.
Describe it in plain text, covering: data stores, data flows, third-party
integrations, hosting regions, and any security measures shown or labelled.
Be specific about names and labels visible in the diagram. Write this as a
clear paragraph, not JSON."""


EXTRACTION_PROMPT = """You are analysing a system architecture description to extract its components.

Architecture description:
---
{text}
---

Return ONLY valid JSON (no markdown fences, no preamble, no explanation) as a list of components in this exact shape:
[
  {{
    "name": "short component name",
    "type": "database | api | third_party_service | storage | other",
    "data_handled": "what kind of data this component touches",
    "region": "hosting region if mentioned, else 'not specified'",
    "security_measures": "mentioned safeguards, else 'none specified'"
  }}
]

Extract every distinct component you can identify. Return the JSON array now."""


def extract_components(text_input: str = None, image_path: str = None) -> list[dict]:
    """
    Returns a structured list of architecture components.

    Pass exactly one of:
      text_input  - raw text describing the architecture
      image_path  - path to a diagram image (PNG/JPG)
    """
    if image_path:
        # Step 1: describe the diagram in plain text using Gemini Vision
        description = call_llm_with_image(
            IMAGE_DESCRIPTION_PROMPT,
            image_path,
            label="Agent 1: describing diagram image",
        )
        working_text = description
    elif text_input:
        working_text = text_input
    else:
        raise ValueError("extract_components requires either text_input or image_path.")

    # Step 2: one LLM call to turn the description into structured JSON
    prompt = EXTRACTION_PROMPT.format(text=working_text)
    raw = call_llm(prompt, label="Agent 1: Blueprint Extractor")
    cleaned = clean_json_text(raw)

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        # Retry once: strip fences again in case of nested/odd formatting, then parse.
        retry_cleaned = clean_json_text(cleaned)
        try:
            return json.loads(retry_cleaned)
        except json.JSONDecodeError as e:
            print("  !! Failed to parse JSON from Agent 1 after retry. Raw response was:")
            print(raw)
            raise ValueError(f"Agent 1 could not parse a valid JSON component list: {e}")


if __name__ == "__main__":
    sample_text = (
        "We store user emails and IP addresses in a PostgreSQL database hosted in "
        "us-east-1. No encryption at rest is configured. A third-party analytics tool "
        "receives full user records for tracking purposes."
    )
    result = extract_components(text_input=sample_text)
    print(json.dumps(result, indent=2))