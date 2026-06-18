"""
llm_client.py
Wrapper around the Gemini API using the new google-genai SDK.
Exposes one function: call_llm(prompt) -> str
Uses tenacity for retry/back-off on rate-limit errors.
"""

import os
from google import genai
from tenacity import (
    retry,
    stop_after_attempt,
    wait_exponential,
    retry_if_exception_type,
)
from dotenv import load_dotenv

load_dotenv()

_api_key = os.getenv("GEMINI_API_KEY")
if not _api_key:
    raise EnvironmentError(
        "GEMINI_API_KEY is not set. Copy .env.example to .env and fill it in."
    )

_client = genai.Client(api_key=_api_key)


class RateLimitError(Exception):
    """Raised when Gemini returns a rate-limit / quota-exceeded response."""


def _is_rate_limit(exc: Exception) -> bool:
    msg = str(exc).lower()
    return any(k in msg for k in ("429", "resource_exhausted", "rate", "quota"))


@retry(
    retry=retry_if_exception_type(RateLimitError),
    wait=wait_exponential(multiplier=1, min=2, max=30),
    stop=stop_after_attempt(3),
    reraise=True,
)
def call_llm(prompt: str) -> str:
    """
    Send prompt to gemini-2.5-flash and return the text response.

    Retries up to 3 times with exponential back-off on rate-limit errors.
    All other exceptions propagate immediately.

    Args:
        prompt: Full text prompt to send to the model.

    Returns:
        The model's text response as a plain string.
    """
    try:
        response = _client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
        )
        return response.text
    except Exception as exc:
        if _is_rate_limit(exc):
            raise RateLimitError(str(exc)) from exc
        raise
