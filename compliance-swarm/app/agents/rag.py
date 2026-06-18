"""
rag.py  —  Agent 2: Regulatory RAG
Owner: Member B

This module loads the clauses dataset into a local ChromaDB collection on first import
and provides a retrieval function to find the most relevant compliance clauses for an
architecture component using semantic search.
"""

from __future__ import annotations
import json
import os
import chromadb

# Determine base paths relative to this file
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLAUSES_PATH = os.path.join(BASE_DIR, "data", "clauses.json")
CHROMA_STORE_DIR = os.path.join(os.path.dirname(BASE_DIR), "chroma_store")

# Load clauses from JSON
with open(CLAUSES_PATH, "r", encoding="utf-8") as f:
    clauses = json.load(f)

# Initialize persistent ChromaDB client and collection
client = chromadb.PersistentClient(path=CHROMA_STORE_DIR)
collection = client.get_or_create_collection(name="compliance_clauses")

# Populate database if empty
if collection.count() == 0:
    documents = []
    metadatas = []
    ids = []
    for clause in clauses:
        documents.append(clause["summary"])
        metadatas.append({
            "source": clause["source"],
            "title": clause["title"]
        })
        ids.append(clause["id"])
    
    collection.add(
        documents=documents,
        metadatas=metadatas,
        ids=ids
    )


def retrieve_relevant_clauses(
    component: dict,
    top_k: int = 4,
) -> list[dict]:
    """
    Return the top_k most relevant regulation clauses for a given component.
    Uses ChromaDB default embedding model to run local semantic search.

    Args:
        component: A component dict with keys (name, type, data_handled, region, security_measures).
        top_k:     Number of clauses to retrieve.

    Returns:
        List of clause dicts with keys: id, source, title, summary.
    """
    # Build query query string from component fields
    query_parts = []
    if component.get("name"):
        query_parts.append(f"Component: {component['name']}")
    if component.get("type"):
        query_parts.append(f"Type: {component['type']}")
    if component.get("data_handled"):
        query_parts.append(f"Data handled: {component['data_handled']}")
    if component.get("region"):
        query_parts.append(f"Region: {component['region']}")
    if component.get("security_measures"):
        query_parts.append(f"Security: {component['security_measures']}")
        
    query_string = " ".join(query_parts)
    
    results = collection.query(
        query_texts=[query_string],
        n_results=top_k
    )
    
    retrieved = []
    if results and results["ids"] and len(results["ids"][0]) > 0:
        for idx in range(len(results["ids"][0])):
            retrieved.append({
                "id": results["ids"][0][idx],
                "source": results["metadatas"][0][idx]["source"],
                "title": results["metadatas"][0][idx]["title"],
                "summary": results["documents"][0][idx]
            })
            
    return retrieved


if __name__ == "__main__":
    sample_component = {
        "name": "User DB",
        "type": "database",
        "data_handled": "emails, IP addresses",
        "region": "us-east-1",
        "security_measures": "none specified"
    }
    
    print("Running Regulatory RAG test retrieval...")
    matched = retrieve_relevant_clauses(sample_component, top_k=4)
    print(f"Retrieved {len(matched)} clauses for component: {sample_component['name']}")
    for i, clause in enumerate(matched, 1):
        print(f"\n{i}. [{clause['id']}] {clause['source']} - {clause['title']}")
        print(f"   Summary: {clause['summary']}")
