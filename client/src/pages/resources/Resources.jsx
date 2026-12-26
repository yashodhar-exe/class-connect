import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, ExternalLink, Download, Trash2, Search } from 'lucide-react';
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

export const Resources = () => {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const canDelete = (owner) => {
    if (isAdmin) return true;
    const ownerId = typeof owner === 'object' && owner !== null ? owner._id || owner.id : owner;
    const currentId = user?.id || user?._id;
    return Boolean(ownerId && currentId && String(ownerId) === String(currentId));
  };

  const [searchParams] = useSearchParams();
  const initialSubject = searchParams.get('subject') || 'All';
  const initialSearch = searchParams.get('search') || '';
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState(initialSubject);
  const [searchQuery, setSearchQuery] = useState(initialSearch);

  const [modalOpen, setModalOpen] = useState(false);
  const [fileObjs, setFileObjs] = useState([]);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(OFFICIAL_SUBJECTS[0]);
  const [category, setCategory] = useState('lecture');
  const [unit, setUnit] = useState('Unit 1');
  const [fileName, setFileName] = useState('');
  const [tags, setTags] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchResources = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedSubject !== 'All') params.append('subject', selectedSubject);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      const res = await api.get(`/academic/resources?${params.toString()}`);
      if (res.data.success) {
        setResources(res.data.resources || []);
      }
    } catch (err) {
      console.error('Error fetching resources:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResources();
  }, [selectedSubject]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchResources();
  };

  const subjects = SUBJECT_FILTER_OPTIONS;

  const handleShareResource = async (e) => {
    e.preventDefault();
    if (fileObjs.length === 0) return;
    let uploadedCount = 0;
    try {
      setSaving(true);
      const isSingle = fileObjs.length === 1;
      const parsedTags = tags.split(',').map((t) => t.trim()).filter(Boolean);
      for (const file of fileObjs) {
        const uploaded = await uploadFileToDrive(file);
        const derivedTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
        await api.post('/academic/resources', {
          title: isSingle ? title.trim() || derivedTitle : derivedTitle,
          subject,
          category,
          unit,
          fileName: isSingle
            ? fileName.trim() || uploaded.fileName || file.name
            : uploaded.fileName || file.name,
          fileUrl: uploaded.fileUrl,
          downloadUrl: uploaded.downloadUrl,
          driveFileId: uploaded.driveFileId,
          fileSize: uploaded.fileSize,
          mimeType: uploaded.mimeType,
          tags: parsedTags,
        });
        uploadedCount += 1;
      }
      setTitle('');
      setFileName('');
      setFileObjs([]);
      setTags('');
      setModalOpen(false);
      await fetchResources();
      toast.success(
        uploadedCount === 1 ? 'Resource uploaded' : `${uploadedCount} resources uploaded`
      );
    } catch (err) {
      if (uploadedCount > 0) await fetchResources();
      toast.error(
        uploadedCount > 0
          ? `Uploaded ${uploadedCount} of ${fileObjs.length} resources`
          : 'Failed to upload resource',
        err.response?.data?.message || err.message
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteResource = async (item) => {
    const ok = await confirm({
      title: 'Delete Resource',
      message: `Delete "${item.title}"?`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/academic/resources/${item._id}`);
      await fetchResources();
      toast.success('Resource deleted');
    } catch (err) {
      toast.error('Failed to delete resource', err.response?.data?.message || err.message);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#0B0B0F]">
          Resources
        </h1>
        <Button onClick={() => setModalOpen(true)} size="sm" variant="primary">
          <Plus className="w-4 h-4 mr-1.5" />
          <span>Upload Resource</span>
        </Button>
      </div>

      {/* Subject Filter & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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

        <form onSubmit={handleSearchSubmit} className="relative max-w-xs w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#86868B] pointer-events-none" />
          <input
            type="text"
            placeholder="Search resources"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-10 pr-4 bg-white rounded-full text-[13px] text-[#1D1D1F] placeholder:text-[#86868B] shadow-apple-xs focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </form>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <Loader className="col-span-full min-h-[50vh]" label="Loading resources..." />
        ) : resources.length === 0 ? (
          <div className="col-span-full py-14 text-center text-[13px] text-[#86868B]">
            No resources found.
          </div>
        ) : (
          resources.map((item) => (
            <Card key={item._id} elevated className="flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Badge variant={item.category === 'lecture' ? 'purple' : 'live'}>
                      {item.category === 'lecture' ? 'Notes' : 'Lab Manual'}
                    </Badge>
                    {item.unit && <Badge variant="neutral">{item.unit}</Badge>}
                  </div>
                  {canDelete(item.uploadedBy) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteResource(item)}
                      aria-label="Delete resource"
                      className="w-7 h-7 rounded-full text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FEECEB] flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div>
                  <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[#0B0B0F] line-clamp-2 leading-snug">
                    {item.title}
                  </h3>
                  <span className="text-xs font-medium text-accent block mt-1">{item.subject}</span>
                </div>

                {item.tags?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {item.tags.map((t, i) => (
                      <span key={i} className="text-[11px] text-[#6E6E73] bg-[#F5F5F7] px-2 py-0.5 rounded-full">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3.5 border-t border-black/[0.06] flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#86868B] truncate max-w-[130px]">{item.fileName}</span>

                {item.fileUrl || item.driveFileId ? (
                  <div className="flex items-center gap-2.5 shrink-0 text-xs font-medium">
                    <a
                      href={item.fileUrl || `https://drive.google.com/file/d/${item.driveFileId}/view`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#1D1D1F] hover:text-accent inline-flex items-center gap-1"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={
                        item.downloadUrl ||
                        (item.driveFileId
                          ? `https://drive.google.com/uc?export=download&id=${item.driveFileId}`
                          : item.fileUrl)
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-accent hover:opacity-80 inline-flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download</span>
                    </a>
                  </div>
                ) : (
                  <span className="text-[11px] text-[#86868B]">No file</span>
                )}
              </div>
            </Card>
          ))
        )}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Upload Resource">
        <form onSubmit={handleShareResource} className="space-y-4">
          <FileUploadInput
            label="Select files"
            multiple
            selectedFiles={fileObjs}
            onFilesSelect={(files) => {
              setFileObjs(files);
              if (files.length === 1) {
                if (!fileName) setFileName(files[0].name);
                if (!title) setTitle(files[0].name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '));
              } else {
                setFileName('');
              }
            }}
            required
          />

          {fileObjs.length <= 1 && (
            <Input
              label="Title"
              placeholder="e.g. Unit 2 Slides"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          )}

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

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Type</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20"
              >
                <option value="lecture">Lecture Notes</option>
                <option value="lab">Lab Manual</option>
              </select>
            </div>
          </div>

          <div className={fileObjs.length <= 1 ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1 gap-3'}>
            <Input label="Unit" placeholder="e.g. Unit 2" value={unit} onChange={(e) => setUnit(e.target.value)} />
            {fileObjs.length <= 1 && (
              <Input label="File name" placeholder="e.g. Notes.pdf" value={fileName} onChange={(e) => setFileName(e.target.value)} />
            )}
          </div>

          <Input label="Tags (comma separated)" placeholder="e.g. Slides, Exam" value={tags} onChange={(e) => setTags(e.target.value)} />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={saving}
              disabled={fileObjs.length === 0 || !user?.googleDriveConnected}
            >
              {fileObjs.length > 1 ? `Upload ${fileObjs.length} Files` : 'Upload'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
