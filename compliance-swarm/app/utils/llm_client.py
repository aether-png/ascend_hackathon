"""
llm_client.py

Wrapper around the Gemini free-tier API, shared by all agents.
Exposes:
  - call_llm(prompt: str, label: str = "") -> str          (text-only call)
  - call_llm_with_image(prompt: str, image_path: str) -> str (multimodal call)
  - clean_json_text(raw: str) -> str

Uses the current 'google-genai' SDK. The older 'google-generativeai' package
is deprecated by Google as of 2026 — don't switch back to it.
"""

import os
import time
from google import genai
from google.genai import errors
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

API_KEY = os.environ.get("GEMINI_API_KEY")
if not API_KEY:
    raise RuntimeError(
        "GEMINI_API_KEY not found. Create a .env file in the project root "
        "(copy .env.example) and paste your free API key from "
        "aistudio.google.com into it."
    )

client = genai.Client(api_key=API_KEY)

MODEL_NAME = "gemini-2.5-flash"

# Just for visibility while testing - how many calls has this run made so far.
call_count = 0


class RateLimitError(Exception):
    pass


@retry(
    stop=stop_after_attempt(4),
    wait=wait_exponential(multiplier=2, min=2, max=30),
    retry=retry_if_exception_type(RateLimitError),
)
def call_llm(prompt: str, label: str = "") -> str:
    """Text-only call to Gemini. Retries with backoff on rate limits (429)."""
    global call_count
    call_count += 1
    start = time.time()
    print(f"  -> [LLM CALL #{call_count}] {label} ... sending request to {MODEL_NAME}")

    try:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=prompt,
        )
    except errors.APIError as e:
        if getattr(e, "code", None) == 429:
            print("     rate limit hit (429), retrying with backoff...")
            raise RateLimitError(str(e))
        raise

    elapsed = time.time() - start
    print(f"     done in {elapsed:.1f}s")
    return response.text


@retry(
    stop=stop_after_attempt(4),
    wait=wait_exponential(multiplier=2, min=2, max=30),
    retry=retry_if_exception_type(RateLimitError),
)
def call_llm_with_image(prompt: str, image_path: str, label: str = "") -> str:
    """
    Multimodal call to Gemini: sends an image file alongside a text prompt.
    Used by Agent 1 when the input is a diagram image instead of text.
    """
    global call_count
    call_count += 1
    start = time.time()
    print(f"  -> [LLM CALL #{call_count}] {label} (image input) ... sending request to {MODEL_NAME}")

    try:
        uploaded_file = client.files.upload(file=image_path)
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=[uploaded_file, prompt],
        )
    except errors.APIError as e:
        if getattr(e, "code", None) == 429:
            print("     rate limit hit (429), retrying with backoff...")
            raise RateLimitError(str(e))
        raise

    elapsed = time.time() - start
    print(f"     done in {elapsed:.1f}s")
    return response.text


def clean_json_text(raw: str) -> str:
    """Strips ```json fences if the model wraps its output in markdown."""
    text = raw.strip()
    if text.startswith("```"):
        text = text.split("```")[1]
        if text.startswith("json"):
            text = text[4:]
    return text.strip()