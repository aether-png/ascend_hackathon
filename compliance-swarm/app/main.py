"""
main.py
FastAPI router that wires all 5 agents together in a single pipeline.
"""

import os
import shutil
import tempfile
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Import the agent modules from your directory structure
from app.agents.extractor import extract_components
from app.agents.rag import retrieve_relevant_clauses
from app.agents.auditor import audit_components
from app.agents.advisor import generate_mitigations

app = FastAPI(title="ComplianceSwarm Backend", version="1.0.0")

# Allow requests from your React Frontend (Vite uses 5173 by default)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class TextPayload(BaseModel):
    type: str = "text"
    content: str

# Helper function to run the full multi-agent pipeline
async def run_audit_pipeline(text_input: str = None, file: UploadFile = None):
    temp_file_path = None
    try:
        # --- STEP 1: Blueprint Extractor (Agent 1) ---
        if file:
            # Save the uploaded file temporarily so the Gemini Client can upload it
            suffix = os.path.splitext(file.filename)[1]
            with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp_file:
                shutil.copyfileobj(file.file, temp_file)
                temp_file_path = temp_file.name
            
            # Extract components from the image/document path
            components = extract_components(image_path=temp_file_path)
        else:
            if not text_input:
                raise HTTPException(status_code=400, detail="No input provided.")
            # Extract components from raw text description
            components = extract_components(text_input=text_input)

        # --- STEP 2: Regulatory RAG (Agent 2) ---
        # Query ChromaDB for relevant clauses for each component
        components_with_clauses = []
        for comp in components:
            clauses = retrieve_relevant_clauses(comp, top_k=4)
            components_with_clauses.append({
                "component": comp,
                "clauses": clauses
            })

        # --- STEP 3: Vulnerability Auditor (Agent 3) ---
        # Cross-reference components with matching clauses to detect violations
        findings = audit_components(components_with_clauses)

        # --- STEP 4: Mitigation Advisor (Agent 4) ---
        # Generate fixes and compliance score
        report = generate_mitigations(findings)

        # Cleanup temporary file if it was created
        if temp_file_path and os.path.exists(temp_file_path):
            os.remove(temp_file_path)

        # --- STEP 5: Format and return payload to Frontend ---
        # Match keys expected by Member E's React UI ("fix" and "mitigation")
        for finding in report.get("findings", []):
            if "mitigation" in finding and "fix" not in finding:
                finding["fix"] = finding["mitigation"]

        return {
            "components": components,
            "report": {
                "overall_score": report.get("overall_score", 100),
                "summary": report.get("summary", "Analysis completed."),
                "findings": report.get("findings", [])
            }
        }

    except Exception as e:
        # Ensure temp file cleanup in case of pipeline crash
        if temp_file_path and os.path.exists(temp_file_path):
            os.remove(temp_file_path)
        raise HTTPException(status_code=500, detail=f"Pipeline error: {str(e)}")


# Endpoint 1: Supports Multipart Form Data (primarily used for File Uploads)
@app.post("/audit")
async def audit_file_or_form(
    type: str = Form("text"),
    content: str = Form(None),
    file: UploadFile = File(None)
):
    if type == "file" and file:
        return await run_audit_pipeline(file=file)
    else:
        return await run_audit_pipeline(text_input=content)


# Endpoint 2: Supports JSON payload (used by the Paste Text tab)
@app.post("/api/submit")
async def audit_json_text(payload: TextPayload):
    return await run_audit_pipeline(text_input=payload.content)