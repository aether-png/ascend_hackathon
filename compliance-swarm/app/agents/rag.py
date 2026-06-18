"""
rag.py  —  Agent 2: Regulatory RAG
Owner: Member B

On first import:
  - Loads app/data/clauses.json
  - Builds a local ChromaDB persistent client (./chroma_store)
  - Creates/loads a collection named "compliance_clauses"
  - If the collection is empty, embeds and inserts all clauses using
    ChromaDB's default embedding function (all-MiniLM-L6-v2, downloaded
    once on first run then cached locally — no API key needed, fully free)

Exposes:
  retrieve_relevant_clauses(component, top_k=4) -> list[dict]
    Pure local vector search, zero LLM API calls.

NOTE: First run downloads ~79MB model to C:/Users/<you>/.cache/chroma/
      This is a one-time download. Every run after that is instant and offline.
"""

from __future__ import annotations
import json
import os
import chromadb
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLAUSES_PATH = os.path.join(BASE_DIR, "data", "clauses.json")
CHROMA_STORE_DIR = os.path.join(os.path.dirname(BASE_DIR), "chroma_store")

# Load clauses from JSON
with open(CLAUSES_PATH, "r", encoding="utf-8") as f:
    _clauses: list[dict] = json.load(f)

# Build ChromaDB collection with default local embedding function
_client = chromadb.PersistentClient(path=CHROMA_STORE_DIR)
_collection = _client.get_or_create_collection(name="compliance_clauses")

# Populate on first run only
if _collection.count() == 0:
    print("First run: inserting clauses into ChromaDB (may download ~79MB model)...")
    _collection.add(
        documents=[c["summary"] for c in _clauses],
        metadatas=[{"source": c["source"], "title": c["title"]} for c in _clauses],
        ids=[c["id"] for c in _clauses],
    )
    print(f"Done. {len(_clauses)} clauses indexed.")


def retrieve_relevant_clauses(
    component: dict,
    top_k: int = 4,
) -> list[dict]:
    """
    Return the top_k most relevant regulation clauses for a given component.
    Pure local vector search using ChromaDB — zero LLM API calls.

    Args:
        component: Dict with keys: name, type, data_handled, region, security_measures
        top_k:     Number of clauses to return.

    Returns:
        List of clause dicts with keys: id, source, title, summary.
    """
    query = " ".join(filter(None, [
        component.get("name", ""),
        component.get("type", ""),
        component.get("data_handled", ""),
        component.get("region", ""),
        component.get("security_measures", ""),
    ]))

    results = _collection.query(query_texts=[query], n_results=top_k)

    return [
        {
            "id":      results["ids"][0][i],
            "source":  results["metadatas"][0][i]["source"],
            "title":   results["metadatas"][0][i]["title"],
            "summary": results["documents"][0][i],
        }
        for i in range(len(results["ids"][0]))
    ]


if __name__ == "__main__":
    sample = {
        "name": "User DB",
        "type": "database",
        "data_handled": "emails, IP addresses",
        "region": "us-east-1",
        "security_measures": "none specified",
    }

    print("Running RAG retrieval test...")
    clauses = retrieve_relevant_clauses(sample, top_k=4)
    print(f"\nTop {len(clauses)} clauses for: {sample['name']}\n")
    for i, c in enumerate(clauses, 1):
        print(f"{i}. [{c['id']}] {c['source']} — {c['title']}")
        print(f"   {c['summary']}\n")
