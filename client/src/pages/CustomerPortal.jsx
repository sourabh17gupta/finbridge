import { useState, useEffect } from 'react';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';

export default function CustomerPortal() {
  const { user } = useAuth();
  const [applications, setApplications] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [uploading, setUploading] = useState({ aadhaar: false, pan: false });
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    fullName: user?.name || '',
    dob: '1995-08-15',
    email: user?.email || '',
    phone: '9876543210',
    aadhaarNumber: '123456789012',
    panNumber: 'ABCDE1234F',
    address: '42 MG Road, Bengaluru',
  });

  async function fetchApps() {
    setLoading(true);
    try {
      const res = await api.get('/applications/mine');
      const apps = res.data.applications || [];
      setApplications(apps);
      if (apps.length > 0 && !selected) {
        setSelected(apps[0]);
      } else if (selected) {
        const refreshed = apps.find((a) => a._id === selected._id);
        if (refreshed) setSelected(refreshed);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load applications');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchApps();
  }, []);

  async function handleCreateApplication(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const res = await api.post('/applications', form);
      setSuccess('Application created! Now upload your synthetic Aadhaar and PAN documents.');
      setSelected(res.data.application);
      await fetchApps();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create application');
    }
  }

  async function handleUpload(docType, file) {
    if (!file || !selected) return;
    setError('');
    setSuccess('');
    setUploading((prev) => ({ ...prev, [docType]: true }));
    try {
      const data = new FormData();
      data.append('document', file);
      const res = await api.post(`/applications/${selected._id}/documents/${docType}`, data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSelected(res.data.application);
      setSuccess(`${docType.toUpperCase()} uploaded to Cloudinary & processed via OCR.`);
      await fetchApps();
    } catch (err) {
      setError(err.response?.data?.error || `Failed to upload ${docType}`);
    } finally {
      setUploading((prev) => ({ ...prev, [docType]: false }));
    }
  }

  async function handleSubmitApplication() {
    if (!selected) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await api.post(`/applications/${selected._id}/submit`);
      setSelected(res.data.application);
      setSuccess('Application submitted for employee review!');
      await fetchApps();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit application');
    } finally {
      setSubmitting(false);
    }
  }

  const canUpload = selected && !['APPROVED', 'REJECTED'].includes(selected.status);
  const canSubmit =
    selected &&
    ['DRAFT', 'REUPLOAD_REQUIRED'].includes(selected.status) &&
    selected.documents?.aadhaar &&
    selected.documents?.pan;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customer Onboarding Portal</h1>
          <p className="text-sm text-slate-500">
            Submit your details, upload synthetic Aadhaar & PAN, and track review status.
          </p>
        </div>
        {applications.length > 0 && (
          <button
            onClick={() => setSelected(null)}
            className="px-4 py-2 text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg cursor-pointer"
          >
            + New Application
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
          {success}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-slate-500">Loading applications...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Application List */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 h-fit">
            <h2 className="text-sm font-semibold text-slate-800 uppercase tracking-wider">
              Your Applications
            </h2>
            {applications.length === 0 ? (
              <p className="text-sm text-slate-500">No applications yet.</p>
            ) : (
              <div className="space-y-2">
                {applications.map((app) => (
                  <button
                    key={app._id}
                    onClick={() => setSelected(app)}
                    className={`w-full text-left p-3 rounded-lg border transition cursor-pointer ${
                      selected?._id === app._id
                        ? 'border-indigo-500 bg-indigo-50/50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-sm text-slate-900 truncate">
                        {app.applicantDetails.fullName}
                      </span>
                      <StatusBadge value={app.status} />
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      PAN: {app.applicantDetails.panNumber}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Create Form or Active Application */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6">
            {!selected ? (
              <form onSubmit={handleCreateApplication} className="space-y-4">
                <h2 className="text-lg font-semibold text-slate-900">New Onboarding Application</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Date of Birth</label>
                    <input
                      type="date"
                      required
                      value={form.dob}
                      onChange={(e) => setForm({ ...form, dob: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                    <input
                      type="text"
                      required
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Synthetic Aadhaar (12 digits)
                    </label>
                    <input
                      type="text"
                      required
                      value={form.aadhaarNumber}
                      onChange={(e) => setForm({ ...form, aadhaarNumber: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Synthetic PAN (e.g. ABCDE1234F)
                    </label>
                    <input
                      type="text"
                      required
                      value={form.panNumber}
                      onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm uppercase"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg cursor-pointer"
                >
                  Create Application
                </button>
              </form>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {selected.applicantDetails.fullName}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Aadhaar: {selected.applicantDetails.aadhaarNumber} · PAN:{' '}
                      {selected.applicantDetails.panNumber}
                    </p>
                  </div>
                  <StatusBadge value={selected.status} />
                </div>

                {selected.decision?.reason && (
                  <div
                    className={`p-4 rounded-lg border text-sm ${
                      selected.status === 'REJECTED'
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : selected.status === 'REUPLOAD_REQUIRED'
                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    <div className="font-semibold">Reviewer Note:</div>
                    <div>{selected.decision.reason}</div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {['aadhaar', 'pan'].map((docType) => {
                    const doc = selected.documents?.[docType];
                    return (
                      <div
                        key={docType}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-sm uppercase text-slate-800">
                            {docType} Card
                          </span>
                          {doc ? (
                            <StatusBadge value="APPROVED" label="Uploaded" />
                          ) : (
                            <StatusBadge value="DRAFT" label="Missing" />
                          )}
                        </div>

                        {doc && (
                          <div className="text-xs text-slate-600 space-y-1">
                            <div>File: {doc.originalFilename}</div>
                            <div>
                              Name OCR:{' '}
                              <span className="font-medium">
                                {doc.fields?.name?.currentValue || 'Not extracted'}
                              </span>
                            </div>
                            <div>
                              ID OCR:{' '}
                              <span className="font-medium">
                                {doc.fields?.idNumber?.currentValue || 'Not extracted'}
                              </span>
                            </div>
                          </div>
                        )}

                        {canUpload && (
                          <label className="block">
                            <span className="sr-only">Upload {docType}</span>
                            <input
                              type="file"
                              accept=".png,.jpg,.jpeg,.pdf"
                              disabled={uploading[docType]}
                              onChange={(e) => handleUpload(docType, e.target.files?.[0])}
                              className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                            />
                            {uploading[docType] && (
                              <span className="text-xs text-indigo-600 mt-1 block">
                                Uploading to Cloudinary & running OCR...
                              </span>
                            )}
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>

                {canSubmit && (
                  <div className="pt-2 flex justify-end">
                    <button
                      onClick={handleSubmitApplication}
                      disabled={submitting}
                      className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? 'Submitting...' : 'Submit Application for Review'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
