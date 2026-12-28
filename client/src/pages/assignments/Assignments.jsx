import React, { useState, useEffect } from 'react';
import {
  Upload,
  Calendar,
  Plus,
  User,
  Trash2,
} from 'lucide-react';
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
import PulseHeart from '../../components/ui/PulseHeart';
import StatusMark from '../../components/ui/StatusMark';
import { OFFICIAL_SUBJECTS, SUBJECT_FILTER_OPTIONS } from '../../constants/subjects';

const ASSIGNMENT_FILE_ACCEPT = '.pdf,.ppt,.pptx,.doc,.docx,.zip,.txt,.c,.cpp,.java,.py,.jpg,.jpeg,.png,.webp,.gif';
const ASSIGNMENT_FORMATS_TEXT = 'PDF, PPT, DOC, JPG, PNG, WEBP, GIF, ZIP, or code';

const normalizeLinkUrl = (raw) => {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const parsed = new URL(candidate);
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Only http:// and https:// links are allowed.');
  }
  return parsed.href;
};

export const Assignments = () => {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const canDelete = (owner) => {
    if (isAdmin) return true;
    const ownerId = typeof owner === 'object' && owner !== null ? owner._id || owner.id : owner;
    const currentId = user?.id || user?._id;
    return Boolean(ownerId && currentId && String(ownerId) === String(currentId));
  };

  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState('All');
  const [togglingIds, setTogglingIds] = useState(() => new Set());

  const [activeAssignment, setActiveAssignment] = useState(null);
  const [uploadFiles, setUploadFiles] = useState([]);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadLinkUrl, setUploadLinkUrl] = useState('');
  const [uploadLinkTitle, setUploadLinkTitle] = useState('');
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploading, setUploading] = useState(false);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newSubject, setNewSubject] = useState(OFFICIAL_SUBJECTS[0]);
  const [newDueDate, setNewDueDate] = useState('');
  const [newMaxMarks, setNewMaxMarks] = useState('');
  const [initialFiles, setInitialFiles] = useState([]);
  const [initialFileName, setInitialFileName] = useState('');
  const [initialLinkUrl, setInitialLinkUrl] = useState('');
  const [initialLinkTitle, setInitialLinkTitle] = useState('');
  const [initialFileNotes, setInitialFileNotes] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchAssignments = async () => {
    try {
      setLoading(true);
      const res = await api.get('/academic/assignments');
      if (res.data.success) {
        setAssignments(res.data.assignments || []);
      }
    } catch (err) {
      console.error('Error fetching assignments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignments();
  }, []);

  const subjects = SUBJECT_FILTER_OPTIONS;
  const filtered =
    selectedSubject === 'All'
      ? assignments
      : assignments.filter((a) => a.subject === selectedSubject);

  const handleUploadSourceFile = async (e) => {
    e.preventDefault();
    if (!activeAssignment) return;

    const hasFiles = uploadFiles.length > 0;
    const hasLink = Boolean(uploadLinkUrl.trim());
    if (!hasFiles && !hasLink) return;

    if (hasFiles && !user?.googleDriveConnected) {
      toast.error(
        'Google Drive not connected',
        'Connect Google Drive in Settings to upload files, or add a link instead.'
      );
      return;
    }

    let cleanUrl = '';
    if (hasLink) {
      try {
        cleanUrl = normalizeLinkUrl(uploadLinkUrl);
        if (!cleanUrl) throw new Error('Please enter a valid link.');
      } catch (err) {
        toast.error('Invalid link', err.message || 'Enter a valid URL (e.g. https://...).');
        return;
      }
    }

    let uploadedCount = 0;
    let linkAdded = false;
    try {
      setUploading(true);
      const isSingleFile = uploadFiles.length === 1;
      for (const file of uploadFiles) {
        const uploaded = await uploadFileToDrive(file);
        const cleanName = isSingleFile
          ? uploadFileName.trim() || uploaded.fileName || file.name
          : uploaded.fileName || file.name;

        await api.post(`/academic/assignments/${activeAssignment._id}/files`, {
          fileName: cleanName,
          fileUrl: uploaded.fileUrl,
          downloadUrl: uploaded.downloadUrl,
          fileType: uploaded.fileType,
          driveFileId: uploaded.driveFileId,
          fileSize: uploaded.fileSize,
          mimeType: uploaded.mimeType,
          notes: uploadNotes.trim(),
        });
        uploadedCount += 1;
      }

      if (cleanUrl) {
        const title = uploadLinkTitle.trim() || new URL(cleanUrl).hostname;
        await api.post(`/academic/assignments/${activeAssignment._id}/files`, {
          fileName: title,
          fileUrl: cleanUrl,
          downloadUrl: '',
          fileType: 'link',
          notes: uploadNotes.trim(),
        });
        linkAdded = true;
      }

      await fetchAssignments();
      setActiveAssignment(null);
      setUploadFiles([]);
      setUploadFileName('');
      setUploadLinkUrl('');
      setUploadLinkTitle('');
      setUploadNotes('');
      const totalAdded = uploadedCount + (linkAdded ? 1 : 0);
      toast.success(
        linkAdded && uploadedCount === 0
          ? 'Link added'
          : !linkAdded && uploadedCount === 1
            ? 'File uploaded'
            : !linkAdded
              ? `${uploadedCount} files uploaded`
              : `${totalAdded} attachments added`
      );
    } catch (err) {
      if (uploadedCount > 0 || linkAdded) await fetchAssignments();
      const totalRequested = uploadFiles.length + (cleanUrl ? 1 : 0);
      toast.error(
        uploadedCount > 0
          ? `Added ${uploadedCount} of ${totalRequested} attachments`
          : hasFiles
            ? 'Failed to upload file'
            : 'Failed to add link',
        err.response?.data?.message || err.message
      );
    } finally {
      setUploading(false);
    }
  };

  const handleCreateAssignment = async (e) => {
    e.preventDefault();
    const hasFiles = initialFiles.length > 0;
    const hasLink = Boolean(initialLinkUrl.trim());

    if (hasFiles && !user?.googleDriveConnected) {
      toast.error(
        'Google Drive not connected',
        'Connect Google Drive in Settings to upload files, or add a link instead.'
      );
      return;
    }

    let cleanUrl = '';
    if (hasLink) {
      try {
        cleanUrl = normalizeLinkUrl(initialLinkUrl);
        if (!cleanUrl) throw new Error('Please enter a valid link.');
      } catch (err) {
        toast.error('Invalid link', err.message || 'Enter a valid URL (e.g. https://...).');
        return;
      }
    }

    try {
      setCreating(true);
      const attachmentsPayload = [];

      const isSingleFile = initialFiles.length === 1;
      for (const file of initialFiles) {
        const uploaded = await uploadFileToDrive(file);
        attachmentsPayload.push({
          fileName: isSingleFile
            ? initialFileName.trim() || uploaded.fileName || file.name
            : uploaded.fileName || file.name,
          fileUrl: uploaded.fileUrl,
          downloadUrl: uploaded.downloadUrl,
          fileType: uploaded.fileType,
          driveFileId: uploaded.driveFileId,
          fileSize: uploaded.fileSize,
          mimeType: uploaded.mimeType,
          notes: initialFileNotes.trim(),
        });
      }

      if (cleanUrl) {
        attachmentsPayload.push({
          fileName: initialLinkTitle.trim() || new URL(cleanUrl).hostname,
          fileUrl: cleanUrl,
          downloadUrl: '',
          fileType: 'link',
          notes: initialFileNotes.trim(),
        });
      }

      const payload = {
        title: newTitle.trim(),
        description: newDesc.trim(),
        subject: newSubject,
        dueDate: newDueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      };
      if (newMaxMarks !== '' && Number.isFinite(Number(newMaxMarks))) {
        payload.maxMarks = Number(newMaxMarks);
      }
      if (attachmentsPayload.length > 0) payload.attachments = attachmentsPayload;

      await api.post('/academic/assignments', payload);
      setNewTitle('');
      setNewDesc('');
      setNewDueDate('');
      setNewMaxMarks('');
      setInitialFiles([]);
      setInitialFileName('');
      setInitialLinkUrl('');
      setInitialLinkTitle('');
      setInitialFileNotes('');
      setCreateModalOpen(false);
      await fetchAssignments();
      toast.success('Assignment added');
    } catch (err) {
      toast.error('Failed to add assignment', err.response?.data?.message || err.message);
    } finally {
      setCreating(false);
    }
  };

  const getAllFiles = (item) => {
    const list = [];
    const seenUrls = new Set();

    const currentUserId = user?.id || user?._id;
    const toLikesMeta = (rawLikes) => {
      const ids = Array.isArray(rawLikes) ? rawLikes.map((l) => String(typeof l === 'object' && l !== null ? l._id || l.id : l)) : [];
      return {
        likeCount: ids.length,
        isLikedByMe: Boolean(currentUserId && ids.includes(String(currentUserId))),
      };
    };

    if (Array.isArray(item.attachments)) {
      item.attachments.forEach((att) => {
        if (att.fileUrl && !seenUrls.has(att.fileUrl)) {
          seenUrls.add(att.fileUrl);
          const fName = att.fileName || 'File';
          const { likeCount, isLikedByMe } = toLikesMeta(att.likes);
          list.push({
            id: att._id || att.fileUrl,
            deletableId: att._id || null,
            uploadedBy: att.uploadedBy || item.createdBy?._id || item.createdBy,
            fileName: fName,
            fileUrl: att.fileUrl,
            isLink: att.fileType === 'link',
            downloadUrl:
              att.fileType === 'link'
                ? ''
                : att.downloadUrl ||
                (att.driveFileId
                  ? `https://drive.google.com/uc?export=download&id=${att.driveFileId}`
                  : att.fileUrl),
            notes: att.notes || '',
            uploaderName: att.uploaderName || item.creatorName || item.createdBy?.name || 'Member',
            uploadedAt: att.uploadedAt || item.createdAt,
            likeCount,
            isLikedByMe,
          });
        }
      });
    }

    if (Array.isArray(item.submissions)) {
      item.submissions.forEach((sub) => {
        const url = sub.fileUrl || sub.externalLink;
        if (url && !seenUrls.has(url)) {
          seenUrls.add(url);
          const fName = sub.fileName || `${sub.student?.name || 'Student'}.pdf`;
          const { likeCount, isLikedByMe } = toLikesMeta(sub.likes);
          list.push({
            id: sub._id || url,
            deletableId: sub._id || null,
            uploadedBy: sub.student?._id || sub.student,
            fileName: fName,
            fileUrl: url,
            isLink: !sub.driveFileId && !sub.downloadUrl && Boolean(sub.externalLink),
            downloadUrl:
              sub.downloadUrl ||
              (sub.driveFileId ? `https://drive.google.com/uc?export=download&id=${sub.driveFileId}` : ''),
            notes: sub.notes || '',
            uploaderName: sub.student?.name || 'Student',
            uploadedAt: sub.submissionDate || sub.createdAt,
            likeCount,
            isLikedByMe,
          });
        }
      });
    }

    return list;
  };

  const handleToggleComplete = async (item) => {
    const id = item._id;
    if (togglingIds.has(id)) return;
    const prevValue = Boolean(item.isCompleted);
    const nextValue = !prevValue;
    setTogglingIds((prev) => new Set(prev).add(id));
    setAssignments((prev) =>
      prev.map((a) => (String(a._id) === String(id) ? { ...a, isCompleted: nextValue } : a))
    );
    try {
      const res = await api.patch(`/academic/assignments/${id}/toggle-complete`);
      if (typeof res.data?.isCompleted === 'boolean') {
        setAssignments((prev) =>
          prev.map((a) =>
            String(a._id) === String(id) ? { ...a, isCompleted: res.data.isCompleted } : a
          )
        );
      }
    } catch (err) {
      setAssignments((prev) =>
        prev.map((a) => (String(a._id) === String(id) ? { ...a, isCompleted: prevValue } : a))
      );
      toast.error('Failed to update assignment', err.response?.data?.message || err.message);
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleDeleteAssignment = async (item) => {
    const ok = await confirm({
      title: 'Delete Assignment',
      message: `Delete "${item.title}" and all its files?`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/academic/assignments/${item._id}`);
      await fetchAssignments();
      toast.success('Assignment deleted');
    } catch (err) {
      toast.error('Failed to delete assignment', err.response?.data?.message || err.message);
    }
  };

  const applyLikesUpdate = (assignmentId, fileId, nextLikes) => {
    setAssignments((prev) =>
      prev.map((a) => {
        if (String(a._id) !== String(assignmentId)) return a;
        return {
          ...a,
          attachments: Array.isArray(a.attachments)
            ? a.attachments.map((att) =>
              String(att._id) === String(fileId) ? { ...att, likes: nextLikes } : att
            )
            : a.attachments,
          submissions: Array.isArray(a.submissions)
            ? a.submissions.map((sub) =>
              String(sub._id) === String(fileId) ? { ...sub, likes: nextLikes } : sub
            )
            : a.submissions,
        };
      })
    );
  };

  const handleToggleFileLike = async (assignment, file, nextLiked) => {
    if (!file.deletableId) return;
    const currentUserId = String(user?.id || user?._id || '');
    if (!currentUserId) return;

    const getExistingLikes = () => {
      const att = assignment.attachments?.find((x) => String(x._id) === String(file.deletableId));
      if (att) return Array.isArray(att.likes) ? att.likes.map(String) : [];
      const sub = assignment.submissions?.find((x) => String(x._id) === String(file.deletableId));
      if (sub) return Array.isArray(sub.likes) ? sub.likes.map(String) : [];
      return [];
    };

    const previousLikes = getExistingLikes();
    const optimisticLikes = nextLiked
      ? previousLikes.includes(currentUserId)
        ? previousLikes
        : [...previousLikes, currentUserId]
      : previousLikes.filter((id) => id !== currentUserId);
    applyLikesUpdate(assignment._id, file.deletableId, optimisticLikes);

    try {
      const res = await api.post(
        `/academic/assignments/${assignment._id}/files/${file.deletableId}/like`
      );
      if (res.data?.success && Array.isArray(res.data.likes)) {
        applyLikesUpdate(assignment._id, file.deletableId, res.data.likes);
      }
    } catch (err) {
      applyLikesUpdate(assignment._id, file.deletableId, previousLikes);
      toast.error('Failed to update like', err.response?.data?.message || err.message);
    }
  };

  const handleDeleteFile = async (assignment, file) => {
    if (!file.deletableId) return;
    const ok = await confirm({
      title: 'Delete File',
      message: `Delete "${file.fileName}"?`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/academic/assignments/${assignment._id}/files/${file.deletableId}`);
      await fetchAssignments();
      toast.success('File deleted');
    } catch (err) {
      toast.error('Failed to delete file', err.response?.data?.message || err.message);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#0B0B0F]">
          Assignments
        </h1>
        <Button onClick={() => setCreateModalOpen(true)} size="sm" variant="primary">
          <Plus className="w-4 h-4 mr-1.5" />
          <span>Add Assignment</span>
        </Button>
      </div>

      {/* Subject Filter */}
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

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {loading ? (
          <Loader className="col-span-full min-h-[50vh]" label="Loading assignments..." />
        ) : filtered.length === 0 ? (
          <div className="col-span-full py-14 text-center text-[13px] text-[#86868B]">
            No assignments yet.
          </div>
        ) : (
          filtered.map((item) => {
            const files = getAllFiles(item);
            const isLate = new Date() > new Date(item.dueDate);
            const isDone = Boolean(item.isCompleted);
            const markStatus = togglingIds.has(item._id)
              ? 'running'
              : isDone
                ? 'done'
                : 'pending';

            return (
              <Card key={item._id} elevated className="flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="purple">{item.subject}</Badge>
                      {isDone ? (
                        <Badge variant="success">Done</Badge>
                      ) : (
                        <Badge variant={isLate ? 'error' : 'live'}>
                          {isLate ? 'Overdue' : 'Active'}
                        </Badge>
                      )}
                    </div>

                    {canDelete(item.createdBy) && (
                      <button
                        type="button"
                        onClick={() => handleDeleteAssignment(item)}
                        aria-label="Delete assignment"
                        className="w-8 h-8 rounded-full text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FEECEB] flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(item)}
                      aria-label={isDone ? `Mark "${item.title}" not done` : `Mark "${item.title}" done`}
                      className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 rounded-lg"
                    >
                      <StatusMark
                        status={markStatus}
                        label={item.title}
                        color="#0B0B0F"
                        doneColor="#34C759"
                        errorColor="#FF3B30"
                        size={22}
                        strokeWidth={2}
                        dashes={8}
                        fontSize={17}
                        fillOpacity={0.08}
                        strike
                        strikeDelay={60}
                        className="font-semibold tracking-[-0.02em]"
                        style={markStatus === 'pending' ? { '--sm-label-o': 1 } : undefined}
                      />
                    </button>
                    <p
                      className={`text-[13px] text-[#6E6E73] leading-relaxed pl-[31px] transition-opacity ${isDone ? 'opacity-60' : ''
                        }`}
                    >
                      {item.description}
                    </p>
                  </div>

                  <div
                    className={`flex flex-wrap items-center gap-4 text-xs text-[#86868B] pl-[31px] transition-opacity ${isDone ? 'opacity-60' : ''
                      }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5" />
                      <span>{item.creatorName || item.createdBy?.name || 'Member'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Due {new Date(item.dueDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                    </span>
                  </div>
                </div>

                {/* Files */}
                <div className="pt-4 border-t border-black/[0.06] space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1D1D1F]">Files</span>
                    <span className="font-medium text-[#86868B]">{files.length}</span>
                  </div>

                  {files.length === 0 ? (
                    <p className="text-xs text-[#86868B] py-2">No files uploaded yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {files.map((file, idx) => (
                        <div
                          key={file.id || idx}
                          className="p-3 bg-[#F5F5F7] rounded-[16px] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <p className="text-[13px] font-medium text-[#1D1D1F] truncate">
                              {file.fileName}
                            </p>
                            <p className="text-[11px] text-[#86868B]">
                              {file.uploaderName} · {new Date(file.uploadedAt).toLocaleDateString()}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {file.deletableId && (
                              <PulseHeart
                                liked={file.isLikedByMe}
                                count={file.likeCount}
                                onChange={(nextLiked) => handleToggleFileLike(item, file, nextLiked)}
                                size={14}
                                corner={9999}
                                likedColor="#FF3B5C"
                                idleColor="#86868B"
                                pillColor="#FFFFFF"
                                textColor="#1D1D1F"
                                label={`Like ${file.fileName}`}
                              />
                            )}
                            <a
                              href={file.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-[#1D1D1F] bg-white hover:bg-[#EFEFF4] rounded-full shadow-apple-xs transition-colors"
                            >
                              Open
                            </a>
                            {!file.isLink && (
                              <a
                                href={file.downloadUrl || file.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-accent bg-accent-tint hover:bg-accent-tint-hover rounded-full transition-colors"
                              >
                                Download
                              </a>
                            )}
                            {file.deletableId && canDelete(file.uploadedBy) && (
                              <button
                                type="button"
                                onClick={() => handleDeleteFile(item, file)}
                                aria-label="Delete file"
                                className="w-7 h-7 rounded-full text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FEECEB] flex items-center justify-center transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-1.5">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setActiveAssignment(item);
                        setUploadFiles([]);
                        setUploadFileName('');
                        setUploadLinkUrl('');
                        setUploadLinkTitle('');
                        setUploadNotes('');
                      }}
                      className="w-full"
                    >
                      <Upload className="w-3.5 h-3.5 mr-1.5" />
                      <span>Add Files or Link</span>
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Upload File or Link Modal */}
      <Modal
        isOpen={!!activeAssignment}
        onClose={() => setActiveAssignment(null)}
        title={activeAssignment ? `Add Attachment · ${activeAssignment.title}` : 'Add Attachment'}
        maxWidth="2xl"
      >
        <form onSubmit={handleUploadSourceFile} className="space-y-4">
          <FileUploadInput
            label="Files"
            multiple
            accept={ASSIGNMENT_FILE_ACCEPT}
            formatsText={ASSIGNMENT_FORMATS_TEXT}
            selectedFiles={uploadFiles}
            onFilesSelect={(files) => {
              setUploadFiles(files);
              if (files.length === 1 && !uploadFileName) setUploadFileName(files[0].name);
              if (files.length !== 1) setUploadFileName('');
            }}
          />

          {uploadFiles.length === 1 && (
            <Input
              label="File name"
              placeholder="e.g. Unit_2_Notes.pdf"
              value={uploadFileName}
              onChange={(e) => setUploadFileName(e.target.value)}
              required
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Link URL"
              type="text"
              inputMode="url"
              placeholder="https://docs.google.com/..."
              value={uploadLinkUrl}
              onChange={(e) => setUploadLinkUrl(e.target.value)}
            />
            <Input
              label="Link title"
              placeholder="Optional"
              value={uploadLinkTitle}
              onChange={(e) => setUploadLinkTitle(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Note</label>
            <textarea
              className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm placeholder:text-[#86868B] border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20 min-h-[75px]"
              placeholder="Short note"
              value={uploadNotes}
              onChange={(e) => setUploadNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setActiveAssignment(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={uploading}
              disabled={
                (uploadFiles.length === 0 && !uploadLinkUrl.trim()) ||
                (uploadFiles.length > 0 && !user?.googleDriveConnected)
              }
            >
              {uploadFiles.length > 0 && uploadLinkUrl.trim()
                ? 'Add All'
                : uploadLinkUrl.trim()
                  ? 'Add Link'
                  : uploadFiles.length > 1
                    ? `Upload ${uploadFiles.length} Files`
                    : 'Upload'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Assignment Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="New Assignment"
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateAssignment} className="space-y-4">
          <Input
            label="Title"
            placeholder="e.g. CNS Assignment 2"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            required
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Subject</label>
            <select
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20"
            >
              {OFFICIAL_SUBJECTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Details</label>
            <textarea
              className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20 min-h-[90px]"
              placeholder="Write questions or instructions..."
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Due date"
              type="datetime-local"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
            />
            <Input
              label="Marks"
              type="number"
              min="0"
              placeholder="Optional"
              value={newMaxMarks}
              onChange={(e) => setNewMaxMarks(e.target.value)}
            />
          </div>

          <div className="space-y-3 pt-2 border-t border-black/[0.06]">
            <FileUploadInput
              label="Attach files"
              multiple
              accept={ASSIGNMENT_FILE_ACCEPT}
              formatsText={ASSIGNMENT_FORMATS_TEXT}
              selectedFiles={initialFiles}
              onFilesSelect={(files) => {
                setInitialFiles(files);
                if (files.length === 1 && !initialFileName) setInitialFileName(files[0].name);
                if (files.length !== 1) setInitialFileName('');
              }}
            />

            {initialFiles.length === 1 && (
              <Input
                label="File name"
                placeholder="e.g. Questions.pdf"
                value={initialFileName}
                onChange={(e) => setInitialFileName(e.target.value)}
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Link URL (optional)"
                type="text"
                inputMode="url"
                placeholder="https://docs.google.com/..."
                value={initialLinkUrl}
                onChange={(e) => setInitialLinkUrl(e.target.value)}
              />
              <Input
                label="Link title"
                placeholder="Optional"
                value={initialLinkTitle}
                onChange={(e) => setInitialLinkTitle(e.target.value)}
              />
            </div>

            <Input
              label="Note"
              placeholder="Short note"
              value={initialFileNotes}
              onChange={(e) => setInitialFileNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={creating}
              disabled={initialFiles.length > 0 && !user?.googleDriveConnected}
            >
              Add Assignment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
