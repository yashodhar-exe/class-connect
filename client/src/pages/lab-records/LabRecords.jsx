import React, { useState, useEffect } from 'react';
import { FileText, ExternalLink, Plus, Copy, Check, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { api } from '../../services/api';
import { uploadFileToDrive } from '../../services/fileUploadService';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { FileUploadInput } from '../../components/ui/FileUploadInput';
import { Loader } from '../../components/ui/Loader';
import JellyRadio from '../../components/ui/JellyRadio';
import { OFFICIAL_SUBJECTS, SUBJECT_FILTER_OPTIONS } from '../../constants/subjects';

export const LabRecords = () => {
  const { isAdmin, user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const canDelete = (owner) => {
    if (isAdmin) return true;
    const ownerId = typeof owner === 'object' && owner !== null ? owner._id || owner.id : owner;
    const currentId = user?.id || user?._id;
    return Boolean(ownerId && currentId && String(ownerId) === String(currentId));
  };

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState('All');
  const [copiedCodeId, setCopiedCodeId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [subject, setSubject] = useState(OFFICIAL_SUBJECTS[0]);
  const [expNumber, setExpNumber] = useState(1);
  const [expName, setExpName] = useState('');
  const [aim, setAim] = useState('');
  const [sampleCode, setSampleCode] = useState('');
  const [manualFileObj, setManualFileObj] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchRecords = async () => {
    try {
      setLoading(true);
      const res = await api.get('/academic/lab-records');
      if (res.data.success) {
        setRecords(res.data.records || []);
      }
    } catch (err) {
      console.error('Error fetching lab records:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const subjects = SUBJECT_FILTER_OPTIONS;
  const filtered =
    selectedSubject === 'All' ? records : records.filter((r) => r.subject === selectedSubject);

  const handleCopyCode = (id, code) => {
    navigator.clipboard.writeText(code);
    setCopiedCodeId(id);
    toast.success('Code copied');
    setTimeout(() => setCopiedCodeId(null), 2000);
  };

  const handleCreateRecord = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      let finalManualUrl = '';
      let finalManualDownloadUrl = '';
      let finalManualDriveId = '';
      if (manualFileObj) {
        const uploaded = await uploadFileToDrive(manualFileObj);
        finalManualUrl = uploaded.fileUrl;
        finalManualDownloadUrl = uploaded.downloadUrl;
        finalManualDriveId = uploaded.driveFileId;
      }

      await api.post('/academic/lab-records', {
        subject,
        experimentNumber: Number(expNumber),
        experimentName: expName,
        aim,
        sampleCode,
        labManualUrl: finalManualUrl,
        labManualDownloadUrl: finalManualDownloadUrl,
        labManualDriveId: finalManualDriveId,
      });
      setExpName('');
      setAim('');
      setSampleCode('');
      setManualFileObj(null);
      setModalOpen(false);
      await fetchRecords();
      toast.success('Experiment added');
    } catch (err) {
      toast.error('Failed to add experiment', err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRecord = async (item) => {
    const ok = await confirm({
      title: 'Delete Lab Record',
      message: `Delete Experiment #${item.experimentNumber}: "${item.experimentName}"?`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/academic/lab-records/${item._id}`);
      await fetchRecords();
      toast.success('Lab record deleted');
    } catch (err) {
      toast.error('Failed to delete lab record', err.response?.data?.message || err.message);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#0B0B0F]">
          Lab Records
        </h1>

        {isAdmin && (
          <Button onClick={() => setModalOpen(true)} size="sm" variant="primary">
            <Plus className="w-4 h-4 mr-1.5" />
            <span>Add Experiment</span>
          </Button>
        )}
      </div>

      <div className="overflow-x-auto max-w-full -mx-2 px-2">
        <JellyRadio
          ariaLabel="Filter by subject"
          items={subjects}
          value={selectedSubject}
          onChange={setSelectedSubject}
          chipColor="#FFFFFF"
          activeColor="#1D1D1F"
          textColor="#6E6E73"
          activeTextColor="#FFFFFF"
          size="sm"
          gap={8}
          radius={14}
          swell={0.14}
          barge={5}
          shrink={0.04}
        />
      </div>

      <div className="space-y-4">
        {loading ? (
          <Loader className="min-h-[50vh]" label="Loading lab records..." />
        ) : filtered.length === 0 ? (
          <div className="py-14 text-center text-[13px] text-[#86868B]">
            No lab records yet.
          </div>
        ) : (
          filtered.map((item) => (
            <Card key={item._id} elevated className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="purple">Experiment #{item.experimentNumber}</Badge>
                  <span className="text-xs font-semibold text-accent">{item.subject}</span>
                </div>

                <div className="flex items-center gap-2">
                  {item.labManualUrl && (
                    <a
                      href={item.labManualUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D1D1F] bg-[#F5F5F7] hover:bg-[#E5E5EA] rounded-full transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5 text-accent" />
                      <span>Manual PDF</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {canDelete(item.createdBy) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteRecord(item)}
                      aria-label="Delete lab record"
                      className="w-8 h-8 rounded-full text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FEECEB] flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <h3 className="text-[17px] font-semibold tracking-[-0.02em] text-[#0B0B0F]">
                  {item.experimentName}
                </h3>
                {item.aim && (
                  <p className="text-[13px] text-[#6E6E73]">
                    <span className="font-medium text-[#1D1D1F]">Aim:</span> {item.aim}
                  </p>
                )}
              </div>

              {item.sampleCode && (
                <div className="rounded-[18px] bg-[#1D1D1F] overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10">
                    <span className="text-[11px] font-medium text-white/60">Sample Code</span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(item._id, item.sampleCode)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-medium text-white transition-colors"
                    >
                      {copiedCodeId === item._id ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-4 text-[#F5F5F7] font-mono text-xs overflow-x-auto leading-relaxed">
                    <code>{item.sampleCode}</code>
                  </pre>
                </div>
              )}
            </Card>
          ))
        )}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Experiment" maxWidth="2xl">
        <form onSubmit={handleCreateRecord} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Subject</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20"
              >
                {OFFICIAL_SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <Input
              label="Number"
              type="number"
              min="1"
              value={expNumber}
              onChange={(e) => setExpNumber(Number(e.target.value))}
              required
            />
          </div>

          <Input
            label="Title"
            placeholder="e.g. RSA Key Generation"
            value={expName}
            onChange={(e) => setExpName(e.target.value)}
            required
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Aim</label>
            <textarea
              className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20 min-h-[70px]"
              placeholder="Short goal..."
              value={aim}
              onChange={(e) => setAim(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Sample Code</label>
            <textarea
              className="w-full bg-[#1D1D1F] text-[#F5F5F7] font-mono text-xs rounded-[14px] p-4 focus:outline-none min-h-[120px]"
              placeholder="Paste code..."
              value={sampleCode}
              onChange={(e) => setSampleCode(e.target.value)}
            />
          </div>

          <FileUploadInput
            label="Manual PDF"
            selectedFile={manualFileObj}
            onFileSelect={(f) => setManualFileObj(f)}
            accept=".pdf,.doc,.docx"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={saving}
              disabled={Boolean(manualFileObj && !user?.googleDriveConnected)}
            >
              Save
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
