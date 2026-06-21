import React, { useState, useRef, useEffect } from 'react';
import './App.css';

export default function DiagramUploader() {
  /* =========================================================================
     1. STATE DECLARATIONS
     ========================================================================= */
  // Tracks which tab is currently selected: 'text' (Paste Text) or 'file' (Upload Diagram/Docs)
  const [activeTab, setActiveTab] = useState('text');

  // Holds the text content inside the textarea
  const [textValue, setTextValue] = useState('');

  // Holds the actual JS File object when a diagram or document is dropped or browsed
  const [selectedFile, setSelectedFile] = useState(null);

  // Holds the temporary browser URL (blob) representing the uploaded image for previewing
  const [previewUrl, setPreviewUrl] = useState(null);

  // Toggles true when the user drags a file directly over the dropzone (used to trigger CSS highlights)
  const [isDragActive, setIsDragActive] = useState(false);

  // Tracks if the submit operation is running (disables inputs and shows spinner)
  const [isLoading, setIsLoading] = useState(false);

  // Stores progress percentage (0 to 100) used by the animated progress bar
  const [uploadProgress, setUploadProgress] = useState(0);

  // Holds response alerts: { type: 'success' | 'error', message: string }
  const [feedback, setFeedback] = useState(null);

  // Theme switch state: 'dark' (default premium theme) or 'light' (high contrast readability)
  const [theme, setTheme] = useState('dark');

  // Stores the parsed compliance audit results from the backend or mock simulator
  const [analysisResult, setAnalysisResult] = useState(null);

  // Active view in the dashboard: 'findings' (compliance findings) or 'components' (blueprint components)
  const [activeDashboardTab, setActiveDashboardTab] = useState('findings');

  // Filter findings list by severity level: 'All' | 'High' | 'Medium' | 'Low'
  const [severityFilter, setSeverityFilter] = useState('All');

  /* =========================================================================
     2. REFS
     ========================================================================= */
  // Reference to the hidden <input type="file" /> so we can trigger it via clicking the dropzone wrapper
  const fileInputRef = useRef(null);

  /* =========================================================================
     3. CONSTANTS & CONFIGURATION
     ========================================================================= */
  // Supported MIME types (Images, PDF, and MS Word DOC/DOCX formats)
  const ALLOWED_TYPES = [
    'image/png', 
    'image/jpeg', 
    'image/jpg', 
    'application/pdf',
    'application/msword', // for old .doc files
    'application/vnd.msword',
    'application/x-msword',
    'application/doc',
    'application/ms-doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // for modern .docx files
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
    'application/x-vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/octet-stream' // fallback for OSes with unresolved document associations
  ];
  
  // File extensions checked to verify OS compatibility
  const ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.pdf', '.doc', '.docx'];

  /* =========================================================================
     4. EFFECTS & LIFECYCLE CLEANUP
     ========================================================================= */
  // Synchronizes the theme state with the document body to color the entire browser page
  useEffect(() => {
    if (theme === 'light') {
      document.body.classList.add('light-theme');
    } else {
      document.body.classList.remove('light-theme');
    }

    // Clean up class if the component unmounts
    return () => {
      document.body.classList.remove('light-theme');
    };
  }, [theme]);

  // Monitors when selectedFile changes to create a temporary preview URL (images only)
  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }

    // Only create previews for image files (PDFs and Word files will use a file icon instead)
    if (selectedFile.type.startsWith('image/')) {
      const objectUrl = URL.createObjectURL(selectedFile);
      setPreviewUrl(objectUrl);

      // CLEANUP: Revoke URL to prevent memory leaks
      return () => URL.revokeObjectURL(objectUrl);
    } else {
      setPreviewUrl(null);
    }
  }, [selectedFile]);

  /* =========================================================================
     5. EVENT HANDLERS (DRAG & DROP)
     ========================================================================= */
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true);
    } else if (e.type === 'dragleave') {
      setIsDragActive(false);
    }
  };

  const processFile = (file) => {
    if (!file) return;

    const fileType = file.type;
    const fileName = file.name.trim().toLowerCase();
    
    // Safely extract extension (e.g. ".docx")
    const dotIndex = fileName.lastIndexOf('.');
    const fileExtension = dotIndex !== -1 ? fileName.slice(dotIndex) : '';
    
    const hasValidExtension = ALLOWED_EXTENSIONS.includes(fileExtension);
    const hasValidType = ALLOWED_TYPES.includes(fileType);

    if (hasValidType || hasValidExtension) {
      setSelectedFile(file);
      setFeedback(null);
    } else {
      setFeedback({
        type: 'error',
        message: 'Invalid file type. Please upload a PNG, JPG, JPEG, PDF, DOC, or DOCX file.'
      });
      setSelectedFile(null);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const removeFile = (e) => {
    e.stopPropagation();
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  /* =========================================================================
     6. UTILITY / HELPERS
     ========================================================================= */
  const formatBytes = (bytes, decimals = 2) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  const runSimulatedProgress = () => {
    return new Promise((resolve) => {
      let progress = 0;
      setUploadProgress(0);
      const interval = setInterval(() => {
        progress += 10;
        setUploadProgress(progress);
        if (progress >= 100) {
          clearInterval(interval);
          resolve();
        }
      }, 100);
    });
  };

  /* =========================================================================
     7. FORM SUBMISSION & API MOCK FALLBACK
     ========================================================================= */
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    // Initial validation check to prevent empty submissions and TypeError bugs in simulated fallback
    if (activeTab === 'text') {
      if (!textValue.trim()) {
        setFeedback({
          type: 'error',
          message: 'Please paste or write some text before submitting.'
        });
        return;
      }
    } else {
      if (!selectedFile) {
        setFeedback({
          type: 'error',
          message: 'Please select or drag a diagram/document file before submitting.'
        });
        return;
      }
    }

    setIsLoading(true);
    setUploadProgress(0);

    let useSimulation = false;
    let progressTimer = null;
    let responseData = null;

    try {
      if (activeTab === 'text') {
        progressTimer = setInterval(() => {
          setUploadProgress((prev) => Math.min(prev + 5, 80));
        }, 150);

        const response = await fetch('http://localhost:5000/api/submit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            type: 'text',
            content: textValue,
          }),
        });

        clearInterval(progressTimer);

        if (!response.ok) {
          throw new Error('Server returned an error status.');
        }

        responseData = await response.json();
        setUploadProgress(100);
        setFeedback({
          type: 'success',
          message: 'Compliance scan completed successfully!'
        });
        setAnalysisResult(responseData);
        setTextValue('');
      } else {
        progressTimer = setInterval(() => {
          setUploadProgress((prev) => Math.min(prev + 8, 85));
        }, 120);

        const formData = new FormData();
        formData.append('type', 'file');
        formData.append('file', selectedFile);

        const response = await fetch('http://localhost:5000/audit', {
          method: 'POST',
          body: formData,
        });

        clearInterval(progressTimer);

        if (!response.ok) {
          throw new Error('Server returned an error status.');
        }

        responseData = await response.json();
        setUploadProgress(100);
        setFeedback({
          type: 'success',
          message: 'Compliance scan completed successfully!'
        });
        setAnalysisResult(responseData);
        setSelectedFile(null);
      }
    } catch (err) {
      if (progressTimer) {
        clearInterval(progressTimer);
      }
      useSimulation = true;
    }

    if (useSimulation) {
      try {
        await runSimulatedProgress();
        
        // Realistic analysis mock result mapping to the expected backend payload shape
        const mockData = {
          components: [
            {
              name: "React Frontend",
              type: "other",
              data_handled: "User interaction metrics, session cookies",
              region: "AWS S3 (us-east-1)",
              security_measures: "None specified"
            },
            {
              name: "Python API Gateway",
              type: "api",
              data_handled: "Authentication payloads, client keys",
              region: "AWS EC2 (us-east-1)",
              security_measures: "None specified"
            },
            {
              name: "PostgreSQL Database",
              type: "database",
              data_handled: "User passwords, email addresses",
              region: "AWS EC2 (us-east-1)",
              security_measures: "No database encryption configured"
            },
            {
              name: "Third-party Marketing Service",
              type: "third_party_service",
              data_handled: "User records",
              region: "EU",
              security_measures: "None specified"
            }
          ],
          report: {
            overall_score: 40,
            summary: "Compliance scan completed (Simulated Mode). Identified 5 findings across 4 architecture components. Critical issues found: database passwords stored without encryption, access keys stored in plaintext configuration file, and personal data transferred to EU service without documented Standard Contractual Clauses.",
            findings: [
              {
                component_name: "PostgreSQL Database",
                violation: "Unencrypted storage of highly sensitive data (passwords, emails)",
                clause_id: "gdpr_art32_security",
                clause_source: "GDPR",
                severity: "High",
                reasoning: "The PostgreSQL database stores sensitive user credentials. Storing passwords and email addresses without encryption violates GDPR Article 32, which mandates cryptographic controls and pseudonymisation.",
                fix: "Enable encryption at rest for the PostgreSQL volume and use bcrypt to hash passwords."
              },
              {
                component_name: "Plaintext Configuration File",
                violation: "Storing sensitive API access keys in plaintext configuration file",
                clause_id: "iso_27001_a10_1_1",
                clause_source: "ISO 27001",
                severity: "High",
                reasoning: "Access keys are stored in a plaintext configuration file, violating ISO 27001 Control A.10.1.1 which requires cryptographic key management and secure storage of system secrets.",
                fix: "Move access keys to AWS Secrets Manager and load them at runtime, or use IAM Roles to authorize access."
              },
              {
                component_name: "Third-party Marketing Service",
                violation: "Transfer of user personal records to EU without verified safeguards",
                clause_id: "gdpr_art44_transfer",
                clause_source: "GDPR",
                severity: "Medium",
                reasoning: "Syncing user records with a third-party marketing service in the EU without documenting Standard Contractual Clauses (SCCs) violates international transfer restrictions.",
                fix: "Verify and sign a Data Processing Addendum (DPA) with the provider incorporating EU Standard Contractual Clauses."
              },
              {
                component_name: "Python API",
                violation: "Absence of transport layer encryption for user passwords",
                clause_id: "iso_27001_a14_1_2",
                clause_source: "ISO 27001",
                severity: "High",
                reasoning: "The Python API processes user passwords. If HTTP is used instead of HTTPS, passwords are sent in plaintext, violating secure transmission controls.",
                fix: "Enforce TLS 1.3 across all endpoints and redirect all HTTP traffic to HTTPS."
              },
              {
                component_name: "React Frontend",
                violation: "No data retention or disposal policies configured for user metrics",
                clause_id: "gdpr_art5_retention",
                clause_source: "GDPR",
                severity: "Medium",
                reasoning: "The React frontend handles user interaction metrics. Failing to enforce a strict data retention and cleanup schedule violates GDPR Article 5 data retention limits.",
                fix: "Implement automatic cache purging and cookie expiration policies."
              }
            ]
          }
        };

        // Align keys for UI compatibility
        mockData.report.findings.forEach(f => {
          f.mitigation = f.fix;
        });

        setFeedback({
          type: 'success',
          message: activeTab === 'text' 
            ? 'Demo Submission Successful! (Simulated Mode)' 
            : `Demo File Upload Successful! "${selectedFile.name}" (Simulated Mode)`
        });
        
        setAnalysisResult(mockData);

        if (activeTab === 'text') {
          setTextValue('');
        } else {
          setSelectedFile(null);
        }
      } catch (simError) {
        setFeedback({
          type: 'error',
          message: 'Simulated upload failed. Please try again.'
        });
      } finally {
        setIsLoading(false);
      }
    } else {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setAnalysisResult(null);
    setFeedback(null);
    setSeverityFilter('All');
    setActiveDashboardTab('findings');
  };

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };


  /* =========================================================================
     8. COMPONENT RENDER
     ========================================================================= */
  return (
    <div className="uploader-root">
      {/* Persistent Sticky Navbar */}
      <nav className="sticky-navbar">
        <div className="navbar-logo">ComplianceSwarm</div>
      </nav>

      <div className="uploader-container">
        {analysisResult ? (
          <div className="dashboard-root animate-fade-in">
            {/* Dashboard Header */}
            <div className="dashboard-header-panel">
              <div className="dashboard-title-group">
                <button className="back-btn" onClick={handleReset} title="Go Back">
                  <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                  </svg>
                  <span>New Audit</span>
                </button>
                <h1 className="dashboard-title">Compliance Audit Report</h1>
              </div>
              <p className="dashboard-desc">
                Multi-agent architectural analysis results for the submitted blueprint.
              </p>
            </div>

            {/* Score & Stats Overview Card */}
            <div className="overview-grid">
              <div className="score-card">
                <div className="score-ring-wrapper">
                  <div className={`score-ring-value ${
                    analysisResult.report.overall_score >= 85 ? 'score-green' :
                    analysisResult.report.overall_score >= 50 ? 'score-yellow' : 'score-red'
                  }`}>
                    {analysisResult.report.overall_score}
                  </div>
                  <span className="score-label">Compliance Score</span>
                </div>
              </div>

              <div className="stats-card">
                <div className="stat-item">
                  <span className="stat-val">{analysisResult.components?.length || 0}</span>
                  <span className="stat-label">Components Scanned</span>
                </div>
                <div className="stat-divider" />
                <div className="stat-item">
                  <span className="stat-val alert-count">{analysisResult.report.findings?.length || 0}</span>
                  <span className="stat-label">Violations Detected</span>
                </div>
              </div>
            </div>

            {/* Executive Summary */}
            <div className="summary-block card-style">
              <h3 className="block-title">Executive Summary</h3>
              <p className="summary-text">{analysisResult.report.summary}</p>
            </div>

            {/* Navigation Tabs for Results */}
            <div className="dashboard-tabs">
              <button
                type="button"
                className={`dashboard-tab-btn ${activeDashboardTab === 'findings' ? 'active' : ''}`}
                onClick={() => setActiveDashboardTab('findings')}
              >
                Compliance Findings ({analysisResult.report.findings?.length || 0})
              </button>
              <button
                type="button"
                className={`dashboard-tab-btn ${activeDashboardTab === 'components' ? 'active' : ''}`}
                onClick={() => setActiveDashboardTab('components')}
              >
                Architecture Blueprint ({analysisResult.components?.length || 0})
              </button>
            </div>

            {/* Tab Contents */}
            {activeDashboardTab === 'findings' ? (
              <div className="findings-section animate-slide-left">
                {/* Findings Filters */}
                <div className="filter-bar">
                  <span className="filter-label">Filter Severity:</span>
                  <div className="filter-options">
                    {['All', 'High', 'Medium', 'Low'].map((sev) => (
                      <button
                        key={sev}
                        type="button"
                        className={`filter-btn ${severityFilter === sev ? 'active' : ''}`}
                        onClick={() => setSeverityFilter(sev)}
                      >
                        {sev}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Findings List */}
                <div className="findings-list">
                  {analysisResult.report.findings && analysisResult.report.findings.filter(f => severityFilter === 'All' || f.severity === severityFilter).length > 0 ? (
                    analysisResult.report.findings
                      .filter(f => severityFilter === 'All' || f.severity === severityFilter)
                      .map((finding, idx) => (
                        <div key={idx} className="finding-card card-style">
                          <div className="finding-header">
                            <span className={`severity-badge badge-${finding.severity?.toLowerCase()}`}>
                              {finding.severity} Risk
                            </span>
                            <span className="clause-tag">
                              {finding.clause_source}: {finding.clause_id}
                            </span>
                          </div>
                          <h4 className="finding-title">{finding.violation}</h4>
                          <div className="finding-meta">
                            <span className="meta-label">Affected Component:</span>
                            <span className="meta-value">{finding.component_name}</span>
                          </div>
                          
                          <div className="finding-body">
                            <div className="body-block">
                              <span className="block-label">Audit Reasoning</span>
                              <p className="block-content">{finding.reasoning}</p>
                            </div>
                            <div className="body-block mitigation-block">
                              <span className="block-label">Mitigation / Recommendation</span>
                              <p className="block-content">{finding.fix || finding.mitigation}</p>
                            </div>
                          </div>
                        </div>
                      ))
                  ) : (
                    <div className="empty-state card-style">
                      <p>No violations found for the selected severity.</p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="components-section animate-slide-right">
                <div className="components-grid">
                  {analysisResult.components && analysisResult.components.length > 0 ? (
                    analysisResult.components.map((comp, idx) => (
                      <div key={idx} className="comp-card card-style">
                        <div className="comp-header">
                          <h4 className="comp-title">{comp.name}</h4>
                          <span className={`comp-type-badge ${comp.type || 'other'}`}>
                            {comp.type || 'other'}
                          </span>
                        </div>
                        <div className="comp-details">
                          <div className="detail-row">
                            <span className="detail-label">Region:</span>
                            <span className="detail-val">{comp.region || 'not specified'}</span>
                          </div>
                          <div className="detail-row">
                            <span className="detail-label">Data Handled:</span>
                            <span className="detail-val">{comp.data_handled || 'not specified'}</span>
                          </div>
                          <div className="detail-row">
                            <span className="detail-label">Security Measures:</span>
                            <span className="detail-val">{comp.security_measures || 'none specified'}</span>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="empty-state card-style">
                      <p>No components identified in this architecture.</p>
                    </div>
                  )}
                </div>
              </div>
            )}
            
            <div className="dashboard-actions">
              <button type="button" className="reset-btn" onClick={handleReset}>
                Analyze Another Architecture
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Title & Subtitle Header */}
            <header className="uploader-header">
              <h1 className="uploader-title">Input Portal</h1>
              <p className="uploader-subtitle">Provide raw text, diagram images, or documents to submit to the backend analysis service.</p>
            </header>

            {/* Main Container Card */}
            <div className="uploader-card">
              
              {/* Toggle tabs group */}
              <div className="uploader-tabs">
                <button
                  type="button"
                  className={`uploader-tab-btn ${activeTab === 'text' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('text');
                    setFeedback(null);
                  }}
                >
                  Paste Text
                </button>
                <button
                  type="button"
                  className={`uploader-tab-btn ${activeTab === 'file' ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab('file');
                    setFeedback(null);
                  }}
                >
                  Upload Diagram / Document
                </button>
              </div>

              {/* Input Form Wrapper */}
              <form onSubmit={handleSubmit} className="uploader-form">
                
                {/* TAB 1: PASTE TEXT AREA */}
                {activeTab === 'text' ? (
                  <div className="form-group animate-slide-left">
                    <div className="textarea-header">
                      <label htmlFor="raw-text-input" className="form-label">Raw Text Content</label>
                      <div className="textarea-meta">
                        <span className="char-count">{textValue.length} characters</span>
                        {textValue && (
                          <button
                            type="button"
                            className="clear-text-btn"
                            onClick={() => setTextValue('')}
                            disabled={isLoading}
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                    <textarea
                      id="raw-text-input"
                      className="text-input-field"
                      placeholder="Paste or write your structured text description, schema, or specifications here..."
                      value={textValue}
                      onChange={(e) => setTextValue(e.target.value)}
                      rows={8}
                      disabled={isLoading}
                    />
                  </div>
                ) : (
                  <div className="form-group animate-slide-right">
                    <span className="form-label">Diagram / Document File</span>
                    <div
                      className={`dropzone ${isDragActive ? 'drag-active' : ''} ${selectedFile ? 'has-file' : ''}`}
                      onDragEnter={handleDrag}
                      onDragOver={handleDrag}
                      onDragLeave={handleDrag}
                      onDrop={handleDrop}
                      onClick={triggerFileInput}
                    >
                      <input
                        type="file"
                        ref={fileInputRef}
                        className="hidden-file-input"
                        accept=".png,.jpg,.jpeg,.pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={handleFileChange}
                        disabled={isLoading}
                      />
                      
                      {!selectedFile ? (
                        <div className="dropzone-prompt">
                          <div className="upload-icon-wrapper">
                            <svg className="upload-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                            </svg>
                          </div>
                          <p className="dropzone-text">
                            Drag & drop your file here, or <span className="browse-link">browse files</span>
                          </p>
                          <p className="dropzone-subtext">Supported formats: PNG, JPG, JPEG, PDF, DOC, DOCX (Max size: 10MB)</p>
                        </div>
                      ) : (
                        
                        <div className="selected-file-display">
                          {previewUrl ? (
                            <div className="image-preview-wrapper">
                              <img src={previewUrl} alt="Thumbnail preview" className="image-preview" />
                            </div>
                          ) : (
                            <div className="file-icon-wrapper">
                              {selectedFile.name.toLowerCase().endsWith('.pdf') || selectedFile.type === 'application/pdf' ? (
                                <svg className="file-icon pdf" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                </svg>
                              ) : (
                                <svg className="file-icon doc" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                </svg>
                              )}
                            </div>
                          )}
                          <div className="file-info-text">
                            <span className="file-name">{selectedFile.name}</span>
                            <span className="file-size">{formatBytes(selectedFile.size)}</span>
                          </div>
                          <button
                            type="button"
                            className="remove-file-btn"
                            onClick={removeFile}
                            aria-label="Remove file"
                            title="Remove file"
                            disabled={isLoading}
                          >
                            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {isLoading && (
                  <div className="progress-container animate-fade-in">
                    <div className="progress-bar-wrapper">
                      <div 
                        className="progress-bar-fill" 
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                    <span className="progress-percentage">{uploadProgress}%</span>
                  </div>
                )}

                {feedback && (
                  <div className={`feedback-alert ${feedback.type} animate-fade-in`}>
                    <div className="feedback-icon">
                      {feedback.type === 'success' ? (
                        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      ) : (
                        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      )}
                    </div>
                    <p className="feedback-message">{feedback.message}</p>
                  </div>
                )}

                <button
                  type="submit"
                  className={`submit-btn ${isLoading ? 'submitting' : ''}`}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <span className="spinner-wrapper">
                      <svg className="spinner-icon" fill="none" viewBox="0 0 24 24">
                        <circle className="spinner-path" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="spinner-arc" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Submitting...
                    </span>
                  ) : (
                    'Submit to Analyzer'
                  )}
                </button>
              </form>
            </div>
          </>
        )}

      {/* BOTTOM LEFT FOOTER: SWITCH LIGHT/DARK THEME CONTROL */}
      <div className="card-footer">
        <button
          type="button"
          className="theme-toggle-btn"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          title="Toggle theme"
        >
          {theme === 'dark' ? (
            <>
              <svg className="theme-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m0-12.728l.707.707m12.728 12.728l.707-.707M12 8a4 4 0 100 8 4 4 0 000-8z" />
              </svg>
              <span>Light Theme</span>
            </>
          ) : (
            <>
              <svg className="theme-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
              <span>Dark Theme</span>
            </>
          )}
        </button>
      </div>
    </div>
  </div>
);
}