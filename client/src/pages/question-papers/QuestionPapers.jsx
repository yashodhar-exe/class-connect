import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, ExternalLink, CheckCircle2, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { useTheme } from '../../contexts/ThemeContext';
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
import { OFFICIAL_SUBJECTS } from '../../constants/subjects';

const PAPER_SUBJECTS = OFFICIAL_SUBJECTS.filter((s) => s !== 'MAD' && s !== 'CODING');
const PAPER_FILTER_SUBJECTS = ['All', ...PAPER_SUBJECTS];

export const QuestionPapers = () => {
  const toast = useToast();
  const confirm = useConfirm();
  const { accentColor } = useTheme();
  const [searchParams] = useSearchParams();
  const initialExamType = searchParams.get('examType') || 'all';
  const { user, isAdmin } = useAuth();
  const canDelete = (owner) => {
    if (isAdmin) return true;
    const ownerId = typeof owner === 'object' && owner !== null ? owner._id || owner.id : owner;
    const currentId = user?.id || user?._id;
    return Boolean(ownerId && currentId && String(ownerId) === String(currentId));
  };

  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedExamType, setSelectedExamType] = useState(initialExamType);
  const [selectedSubject, setSelectedSubject] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [subject, setSubject] = useState(PAPER_SUBJECTS[0]);
  const [examType, setExamType] = useState('FA-1');
  const [academicYear, setAcademicYear] = useState('2025-2026');
  const [paperFileObj, setPaperFileObj] = useState(null);
  const [fileName, setFileName] = useState('');
  const [hasSolution, setHasSolution] = useState(false);
  const [solutionFileObj, setSolutionFileObj] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchPapers = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedSubject !== 'All') params.append('subject', selectedSubject);
      if (selectedExamType !== 'all') params.append('examType', selectedExamType);
      const res = await api.get(`/academic/question-papers?${params.toString()}`);
      if (res.data.success) {
        setPapers(res.data.papers || []);
      }
    } catch (err) {
      console.error('Error fetching question papers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPapers();
  }, [selectedSubject, selectedExamType]);

  const examTypes = ['all', 'FA-1', 'FA-2', 'FA-3', 'FA-4', 'Semester-End'];
  const subjects = PAPER_FILTER_SUBJECTS;

  const handleUploadPaper = async (e) => {
    e.preventDefault();
    if (!paperFileObj) return;
    try {
      setSaving(true);
      const uploadedPaper = await uploadFileToDrive(paperFileObj);
      let finalSolutionUrl = '';
      let finalSolutionDownloadUrl = '';
      let finalSolutionDriveFileId = '';
      if (hasSolution && solutionFileObj) {
        const uploadedSolution = await uploadFileToDrive(solutionFileObj);
        finalSolutionUrl = uploadedSolution.fileUrl;
        finalSolutionDownloadUrl = uploadedSolution.downloadUrl;
        finalSolutionDriveFileId = uploadedSolution.driveFileId;
      }

      await api.post('/academic/question-papers', {
        subject,
        examType,
        academicYear,
        fileName: fileName.trim() || uploadedPaper.fileName || paperFileObj.name,
        fileUrl: uploadedPaper.fileUrl,
        downloadUrl: uploadedPaper.downloadUrl,
        driveFileId: uploadedPaper.driveFileId,
        fileSize: uploadedPaper.fileSize,
        mimeType: uploadedPaper.mimeType,
        solutionAvailable: hasSolution,
        solutionUrl: finalSolutionUrl,
        solutionDownloadUrl: finalSolutionDownloadUrl,
        solutionDriveFileId: finalSolutionDriveFileId,
      });
      setPaperFileObj(null);
      setFileName('');
      setHasSolution(false);
      setSolutionFileObj(null);
      setModalOpen(false);
      await fetchPapers();
      toast.success('Question paper added');
    } catch (err) {
      toast.error('Failed to upload paper', err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePaper = async (paper) => {
    const ok = await confirm({
      title: 'Delete Question Paper',
      message: `Delete "${paper.fileName || paper.subject}"?`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/academic/question-papers/${paper._id}`);
      await fetchPapers();
      toast.success('Paper deleted');
    } catch (err) {
      toast.error('Failed to delete paper', err.response?.data?.message || err.message);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#0B0B0F]">
          Question Papers
        </h1>
        <Button onClick={() => setModalOpen(true)} size="sm" variant="primary">
          <Plus className="w-4 h-4 mr-1.5" />
          <span>Add Paper</span>
        </Button>
      </div>

      {/* Exam Type */}
      <div className="overflow-x-auto max-w-full -mx-2 px-2">
        <JellyRadio
          ariaLabel="Filter by exam type"
          items={examTypes.map((type) => ({
            value: type,
            label: type === 'all' ? 'All' : type,
          }))}
          value={selectedExamType}
          onChange={setSelectedExamType}
          chipColor="#FFFFFF"
          activeColor="#1D1D1F"
          textColor="#6E6E73"
          activeTextColor="#FFFFFF"
          size="md"
          gap={8}
          radius={18}
          swell={0.14}
          barge={5}
          shrink={0.04}
        />
      </div>

      {/* Subject Filter */}
      <div className="overflow-x-auto max-w-full -mx-2 pl-[13px] pr-2">
        <JellyRadio
          ariaLabel="Filter by subject"
          items={subjects}
          value={selectedSubject}
          onChange={setSelectedSubject}
          chipColor="#FFFFFF"
          activeColor={accentColor}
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

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <Loader className="col-span-full min-h-[50vh]" label="Loading papers..." />
        ) : papers.length === 0 ? (
          <div className="col-span-full py-14 text-center text-[13px] text-[#86868B]">
            No papers found.
          </div>
        ) : (
          papers.map((paper) => (
            <Card key={paper._id} elevated className="flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={paper.examType.startsWith('FA') ? 'purple' : 'neutral'}>
                    {paper.examType}
                  </Badge>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-[#86868B] bg-[#F5F5F7] px-2.5 py-0.5 rounded-full tabular-nums">
                      {paper.academicYear}
                    </span>
                    {canDelete(paper.uploadedBy) && (
                      <button
                        type="button"
                        onClick={() => handleDeletePaper(paper)}
                        aria-label="Delete paper"
                        className="w-7 h-7 rounded-full text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FEECEB] flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-[17px] font-semibold tracking-[-0.02em] text-[#0B0B0F]">
                    {paper.subject}
                  </h3>
                  <p className="text-xs text-[#86868B] mt-0.5">{paper.semester}</p>
                </div>

                {paper.solutionAvailable && (
                  <div className="inline-flex items-center gap-1.5 text-xs text-[#1D7F3C] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Includes answers</span>
                  </div>
                )}
              </div>

              <div className="pt-3.5 border-t border-black/[0.06] flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#86868B] truncate max-w-[130px]">{paper.fileName}</span>

                <div className="flex items-center gap-3 text-xs font-medium shrink-0">
                  {paper.fileUrl && (
                    <a
                      href={paper.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-accent hover:opacity-80 inline-flex items-center gap-1"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {paper.solutionUrl && (
                    <a
                      href={paper.solutionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#1D7F3C] hover:opacity-80 inline-flex items-center gap-1"
                    >
                      <span>Answers</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Question Paper">
        <form onSubmit={handleUploadPaper} className="space-y-4">
          <FileUploadInput
            label="Select paper"
            selectedFile={paperFileObj}
            onFileSelect={(f) => {
              setPaperFileObj(f);
              if (f && !fileName) setFileName(f.name);
            }}
            accept=".pdf,.png,.jpg,.jpeg"
            required
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Subject</label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20"
            >
              {PAPER_SUBJECTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Exam</label>
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value)}
                className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20"
              >
                <option value="FA-1">FA-1</option>
                <option value="FA-2">FA-2</option>
                <option value="FA-3">FA-3</option>
                <option value="FA-4">FA-4</option>
                <option value="Semester-End">Semester-End</option>
              </select>
            </div>

            <Input
              label="Year"
              placeholder="e.g. 2025-2026"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              required
            />
          </div>

          <Input
            label="File name"
            placeholder="e.g. CNS_FA1.pdf"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
          />

          <label className="flex items-center gap-2.5 text-[13px] text-[#1D1D1F] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={hasSolution}
              onChange={(e) => setHasSolution(e.target.checked)}
              className="rounded border-[#D1D1D6] text-accent focus:ring-accent"
            />
            <span>Includes answer key</span>
          </label>

          {hasSolution && (
            <FileUploadInput
              label="Answer file"
              selectedFile={solutionFileObj}
              onFileSelect={(f) => setSolutionFileObj(f)}
            />
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={saving}
              disabled={!paperFileObj || !user?.googleDriveConnected}
            >
              Upload
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
