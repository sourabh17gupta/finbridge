import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';

export default function EmployeeReviewPage() {
  const { id } = useParams();
  const [application, setApplication] = useState(null);
  const [signedUrls, setSignedUrls] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Correction modal state
  const [editing, setEditing] = useState(null); // { docType, fieldName, currentValue }
  const [newValue, setNewValue] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');

  // Decision state
  const [decisionReason, setDecisionReason] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadReview() {
    setLoading(true);
    try {
      const res = await api.get(`/employee/applications/${id}`);
      setApplication(res.data.application);
      setSignedUrls(res.data.signedUrls || {});
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load review');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReview();
  }, [id]);

  async function handleSaveCorrection(e) {
    e.preventDefault();
    if (!editing) return;
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const res = await api.patch(`/employee/applications/${id}/correct`, {
        docType: editing.docType,
        fieldName: editing.fieldName,
        newValue,
        reason: correctionReason,
      });
      setApplication(res.data.application);
      setEditing(null);
      setCorrectionReason('');
      setMessage(`Corrected ${editing.docType} ${editing.fieldName} and updated audit trail.`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save correction');
    } finally {
      setSaving(false);
    }
  }

  async function handleDecision(status) {
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const res = await api.patch(`/employee/applications/${id}/decision`, {
        status,
        reason: decisionReason,
      });
      setApplication(res.data.application);
      setDecisionReason('');
      setMessage(`Application marked as ${status}.`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to record decision');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="max-w-7xl mx-auto px-4 py-8 text-sm text-slate-500">Loading review...</div>;
  }

  if (!application) {
    return <div className="max-w-7xl mx-auto px-4 py-8 text-sm text-rose-600">{error || 'Not found'}</div>;
  }

  const ai = application.aiReview || {};

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link to="/employee" className="text-xs text-indigo-600 hover:underline">
            &larr; Back to Queue
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Review: {application.applicantDetails.fullName}
          </h1>
        </div>
        <StatusBadge value={application.status} />
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
          {message}
        </div>
      )}

      {/* Claude AI Review Summary */}
      <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-indigo-950 uppercase tracking-wider">
              AI Review Summary
            </h2>
            {ai.isFallback && (
              <span className="text-xs px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                Rule-Based Fallback
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {ai.reviewPriority && <StatusBadge value={ai.reviewPriority} />}
            {ai.recommendedAction && (
              <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-800">
                Recommended: {ai.recommendedAction.replace(/_/g, ' ')}
              </span>
            )}
          </div>
        </div>
        <p className="text-sm text-indigo-950">{ai.summary || 'No AI summary generated yet.'}</p>
        {ai.nextSteps?.length > 0 && (
          <ul className="list-disc list-inside text-xs text-indigo-900 space-y-1">
            {ai.nextSteps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Side-by-side Documents & Field Comparison */}
      <div className="space-y-6">
        {['aadhaar', 'pan'].map((docType) => {
          const doc = application.documents?.[docType];
          const url = signedUrls[docType];
          return (
            <div
              key={docType}
              className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 lg:grid-cols-3 gap-6"
            >
              {/* Document Preview from Cloudinary */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold uppercase text-slate-800">
                  {docType} Document (Cloudinary)
                </h3>
                {doc && url ? (
                  doc.mimeType === 'application/pdf' ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block px-3 py-2 bg-slate-100 rounded-lg text-xs text-indigo-600 underline"
                    >
                      Open PDF ({doc.originalFilename})
                    </a>
                  ) : (
                    <img
                      src={url}
                      alt={`${docType} document`}
                      className="w-full max-h-64 object-contain rounded-lg border border-slate-200 bg-slate-50"
                    />
                  )
                ) : (
                  <div className="h-40 rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400">
                    Not uploaded
                  </div>
                )}
              </div>

              {/* Extracted Fields Table */}
              <div className="lg:col-span-2 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase">
                      <th className="py-2 pr-3">Field</th>
                      <th className="py-2 pr-3">Value</th>
                      <th className="py-2 pr-3">Confidence</th>
                      <th className="py-2 pr-3">Format</th>
                      <th className="py-2 pr-3">Match</th>
                      <th className="py-2 text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {doc &&
                      ['name', 'dob', 'idNumber', 'gender', 'fatherName'].map((fieldName) => {
                        const f = doc.fields?.[fieldName];
                        if (!f) return null;
                        return (
                          <tr key={fieldName}>
                            <td className="py-2.5 pr-3 font-medium text-slate-800 capitalize">
                              {fieldName}
                            </td>
                            <td className="py-2.5 pr-3">
                              <div className="text-slate-900">{f.currentValue || '—'}</div>
                              {f.corrected && (
                                <div className="text-[11px] text-amber-700">
                                  OCR was: {f.ocrValue}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 pr-3">
                              <StatusBadge value={f.confidence?.level || 'NOT_EXTRACTED'} />
                            </td>
                            <td className="py-2.5 pr-3">
                              {f.formatValid === true
                                ? 'Valid'
                                : f.formatValid === false
                                ? 'Invalid'
                                : '—'}
                            </td>
                            <td className="py-2.5 pr-3">
                              <StatusBadge value={f.matchStatus || 'NOT_EXTRACTED'} />
                            </td>
                            <td className="py-2.5 text-right">
                              <button
                                onClick={() => {
                                  setEditing({ docType, fieldName, currentValue: f.currentValue });
                                  setNewValue(f.currentValue || '');
                                }}
                                className="text-indigo-600 hover:underline font-medium cursor-pointer"
                              >
                                Correct
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>

      {/* Inline Correction Modal */}
      {editing && (
        <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleSaveCorrection}
            className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-lg"
          >
            <h3 className="text-lg font-semibold text-slate-900">
              Correct {editing.docType.toUpperCase()} {editing.fieldName}
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">New Value</label>
              <input
                type="text"
                required
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Audit Reason (Required)
              </label>
              <input
                type="text"
                required
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                placeholder="e.g. Fixed OCR character misread"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer"
              >
                Save Correction
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Employee Decision Panel */}
      {!['APPROVED', 'REJECTED'].includes(application.status) && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Final Employee Decision
          </h2>
          <input
            type="text"
            value={decisionReason}
            onChange={(e) => setDecisionReason(e.target.value)}
            placeholder="Decision reason (required for Reject or Re-upload)"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => handleDecision('APPROVED')}
              disabled={saving}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg cursor-pointer"
            >
              Approve Application
            </button>
            <button
              onClick={() => handleDecision('REUPLOAD_REQUIRED')}
              disabled={saving}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium rounded-lg cursor-pointer"
            >
              Request Re-upload
            </button>
            <button
              onClick={() => handleDecision('REJECTED')}
              disabled={saving}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium rounded-lg cursor-pointer"
            >
              Reject Application
            </button>
          </div>
        </div>
      )}

      {/* Audit Trail */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Audit Trail</h2>
        <div className="space-y-2 text-xs text-slate-600">
          {(application.auditTrail || []).map((entry, idx) => (
            <div key={idx} className="flex flex-wrap justify-between gap-2 py-1.5 border-b border-slate-100">
              <div>
                <span className="font-semibold text-slate-800">{entry.action}</span>
                {entry.field ? ` (${entry.docType} ${entry.field})` : ''} — {entry.reason}
                {entry.previousValue ? ` [${entry.previousValue} → ${entry.newValue}]` : ''}
              </div>
              <div className="text-slate-400">
                {new Date(entry.timestamp).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
