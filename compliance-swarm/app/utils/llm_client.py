"""
llm_client.py
Thin wrapper around the Gemini API with retry/backoff on rate-limit errors.
Uses tenacity for automatic retries so a transient 429 never crashes a live demo.
"""

import os
import google.generativeai as genai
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
        "GEMINI_API_KEY is not set. Add it to your .env file."
    )

genai.configure(api_key=_api_key)
_model = genai.GenerativeModel("gemini-2.5-flash")


class RateLimitError(Exception):
    """Raised when Gemini returns a 429 / resource-exhausted response."""


def _is_rate_limit(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "429" in msg or "resource_exhausted" in msg or "rate" in msg


@retry(
    retry=retry_if_exception_type(RateLimitError),
    wait=wait_exponential(multiplier=1, min=2, max=30),
    stop=stop_after_attempt(3),
    reraise=True,
)
def call_llm(prompt: str) -> str:
    """
    Send *prompt* to Gemini 2.5 Flash and return the text response.

    Retries up to 3 times with exponential back-off when a rate-limit error
    is detected.  All other exceptions propagate immediately.

    Args:
        prompt: The full text prompt to send to the model.

    Returns:
        The model's text response as a plain string.

    Raises:
        RateLimitError: After 3 failed retries due to rate limiting.
        Exception: Any non-rate-limit error from the Gemini SDK.
    """
    try:
        response = _model.generate_content(prompt)
        return response.text
    except Exception as exc:
        if _is_rate_limit(exc):
            raise RateLimitError(str(exc)) from exc
        raise
