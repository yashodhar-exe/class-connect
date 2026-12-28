import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  MapPin,
  Edit2,
  Trash2,
  Upload,
  Image as ImageIcon,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { api } from '../../services/api';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Loader } from '../../components/ui/Loader';
import JellyRadio from '../../components/ui/JellyRadio';
import { OFFICIAL_SUBJECTS } from '../../constants/subjects';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const Timetable = () => {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [timetable, setTimetable] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState('Monday');

  const [modalOpen, setModalOpen] = useState(false);
  const [day, setDay] = useState('Monday');
  const [periodNumber, setPeriodNumber] = useState(1);
  const [startTime, setStartTime] = useState('08:15');
  const [endTime, setEndTime] = useState('09:45');
  const [subject, setSubject] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [saving, setSaving] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState('');
  const [previewEntries, setPreviewEntries] = useState([]);
  const [applyingImport, setApplyingImport] = useState(false);
  const [importSuccess, setImportSuccess] = useState('');
  const fileInputRef = useRef(null);

  const fetchTimetable = async () => {
    try {
      setLoading(true);
      const res = await api.get('/academic/timetable');
      if (res.data.success) {
        setTimetable(res.data.timetable || []);
      }
    } catch (err) {
      console.error('Error fetching timetable:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTimetable();
  }, []);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    };
  }, [imagePreviewUrl]);

  const setImageFile = (file) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      setExtractError('Please choose a PNG, JPG, or WEBP image.');
      return;
    }
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setSelectedImage(file);
    setImagePreviewUrl(URL.createObjectURL(file));
    setExtractError('');
  };

  const resetImportModal = () => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setSelectedImage(null);
    setImagePreviewUrl('');
    setExtractError('');
    setPreviewEntries([]);
    setIsDragging(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openImportModal = () => {
    resetImportModal();
    setImportOpen(true);
  };

  const periodsForDay = timetable
    .filter((t) => t.day === selectedDay)
    .sort((a, b) => a.periodNumber - b.periodNumber);

  const openAddModal = () => {
    setDay(selectedDay);
    setPeriodNumber(periodsForDay.length + 1 <= 12 ? periodsForDay.length + 1 : 1);
    setStartTime('08:15');
    setEndTime('09:45');
    setSubject('');
    setRoomNumber('');
    setModalOpen(true);
  };

  const handleSaveEntry = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await api.post('/academic/timetable', {
        day,
        periodNumber: Number(periodNumber),
        startTime,
        endTime,
        subject: subject.trim(),
        roomNumber: roomNumber.trim(),
      });
      setModalOpen(false);
      await fetchTimetable();
      toast.success('Period saved');
    } catch (err) {
      toast.error('Failed to save period', err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (entryId) => {
    const ok = await confirm({
      title: 'Remove Period',
      message: 'Remove this period?',
      confirmLabel: 'Remove',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/academic/timetable/${entryId}`);
      await fetchTimetable();
      toast.success('Period removed');
    } catch (err) {
      toast.error('Failed to delete period', err.response?.data?.message || err.message);
    }
  };

  const handleExtractFromImage = async () => {
    if (!selectedImage) return;
    setExtractError('');
    try {
      setExtracting(true);
      const formData = new FormData();
      formData.append('image', selectedImage);
      const res = await api.post('/academic/timetable/extract', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data.success && Array.isArray(res.data.entries)) {
        setPreviewEntries(
          res.data.entries.map((entry, idx) => ({
            ...entry,
            _tempId: `${entry.day}-${entry.periodNumber}-${idx}`,
          }))
        );
      } else {
        setExtractError(res.data.message || 'Could not read timetable periods.');
      }
    } catch (err) {
      setExtractError(err.response?.data?.message || err.message || 'Could not read image.');
    } finally {
      setExtracting(false);
    }
  };

  const updatePreviewField = (tempId, field, value) => {
    setPreviewEntries((prev) =>
      prev.map((row) => (row._tempId === tempId ? { ...row, [field]: value } : row))
    );
  };

  const removePreviewRow = (tempId) => {
    setPreviewEntries((prev) => prev.filter((row) => row._tempId !== tempId));
  };

  const handleApplyImportedTimetable = async () => {
    if (previewEntries.length === 0) return;
    setExtractError('');
    try {
      setApplyingImport(true);
      const payload = previewEntries.map(({ _tempId, ...rest }) => rest);
      const res = await api.put('/academic/timetable/bulk', { entries: payload });
      if (res.data.success) {
        setTimetable(res.data.timetable || []);
        setImportOpen(false);
        resetImportModal();
        setImportSuccess(`Saved ${res.data.count} periods.`);
        setTimeout(() => setImportSuccess(''), 5000);
      }
    } catch (err) {
      setExtractError(err.response?.data?.message || err.message || 'Failed to save timetable.');
    } finally {
      setApplyingImport(false);
    }
  };

  const previewGrouped = DAYS.map((d) => ({
    day: d,
    items: previewEntries.filter((e) => e.day === d),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#0B0B0F]">
          Timetable
        </h1>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2.5">
            <Button onClick={openImportModal} size="sm" variant="secondary">
              <ImageIcon className="w-4 h-4 mr-1.5" />
              <span>Import from Image</span>
            </Button>
            <Button onClick={openAddModal} size="sm" variant="primary">
              <Plus className="w-4 h-4 mr-1.5" />
              <span>Add Period</span>
            </Button>
          </div>
        )}
      </div>

      {importSuccess && (
        <div className="px-4 py-3 bg-[#E7F8EC] rounded-[16px] text-[13px] font-medium text-[#1D7F3C] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{importSuccess}</span>
        </div>
      )}

      {/* Day Selector */}
      <div className="overflow-x-auto max-w-full -mx-2 px-2">
        <JellyRadio
          ariaLabel="Days of the week"
          items={DAYS.map((d) => {
            const count = timetable.filter((t) => t.day === d).length;
            const active = selectedDay === d;
            return {
              value: d,
              label: (
                <span className="inline-flex items-center gap-1.5">
                  <span>{d}</span>
                  {count > 0 && (
                    <span
                      className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded-full leading-none ${active ? 'bg-white/20 text-white' : 'bg-[#F5F5F7] text-[#6E6E73]'
                        }`}
                    >
                      {count}
                    </span>
                  )}
                </span>
              ),
            };
          })}
          value={selectedDay}
          onChange={setSelectedDay}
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

      {/* Periods List */}
      <div className="space-y-3">
        {loading ? (
          <Loader className="min-h-[50vh]" label="Loading timetable..." />
        ) : periodsForDay.length === 0 ? (
          <div className="py-14 text-center text-[13px] text-[#86868B]">
            No classes scheduled for {selectedDay}.
          </div>
        ) : (
          periodsForDay.map((entry) => (
            <Card
              key={entry._id}
              elevated
              className="rounded-[24px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-[16px] bg-accent-tint text-accent flex flex-col items-center justify-center shrink-0 tabular-nums">
                  <span className="text-[10px] font-semibold uppercase tracking-wide">P{entry.periodNumber}</span>
                </div>

                <div className="space-y-0.5">
                  <span className="text-xs font-medium tabular-nums text-[#86868B]">
                    {entry.startTime} – {entry.endTime}
                  </span>
                  <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
                    {entry.subject}
                  </h3>
                  {entry.roomNumber && (
                    <div className="inline-flex items-center gap-1 text-xs text-[#6E6E73]">
                      <MapPin className="w-3.5 h-3.5 text-accent" />
                      <span>{entry.roomNumber}</span>
                    </div>
                  )}
                </div>
              </div>

              {isAdmin && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setDay(entry.day);
                      setPeriodNumber(entry.periodNumber);
                      setStartTime(entry.startTime);
                      setEndTime(entry.endTime);
                      setSubject(entry.subject);
                      setRoomNumber(entry.roomNumber || '');
                      setModalOpen(true);
                    }}
                  >
                    <Edit2 className="w-3.5 h-3.5 mr-1.5" />
                    <span>Edit</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleDeleteEntry(entry._id)}
                    aria-label="Delete period"
                    className="w-9 h-9 rounded-full bg-[#F5F5F7] text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FEECEB] flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </Card>
          ))
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add or Edit Period"
        maxWidth="2xl"
      >
        <form onSubmit={handleSaveEntry} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Day</label>
              <select
                value={day}
                onChange={(e) => setDay(e.target.value)}
                className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <Input
              label="Period (1–12)"
              type="number"
              min="1"
              max="12"
              value={periodNumber}
              onChange={(e) => setPeriodNumber(Number(e.target.value))}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Start Time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              placeholder="08:15"
              required
            />
            <Input
              label="End Time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              placeholder="09:45"
              required
            />
          </div>

          <div>
            <Input
              label="Subject"
              list="timetable-subject-options"
              placeholder="e.g. AI, CNS, NOSQL"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
            />
            <datalist id="timetable-subject-options">
              {OFFICIAL_SUBJECTS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          <Input
            label="Room"
            placeholder="e.g. N408"
            value={roomNumber}
            onChange={(e) => setRoomNumber(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Save
            </Button>
          </div>
        </form>
      </Modal>

      {/* Import from Image Modal */}
      <Modal
        isOpen={importOpen}
        onClose={() => {
          setImportOpen(false);
          resetImportModal();
        }}
        title="Import from Image"
        description="Upload a timetable image to fill in periods."
        maxWidth="2xl"
      >
        <div className="space-y-4">
          {extractError && (
            <div className="p-3 bg-[#FEECEB] rounded-[14px] flex items-center gap-2 text-xs text-[#D92D20]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{extractError}</span>
            </div>
          )}

          {previewEntries.length === 0 ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setImageFile(e.target.files?.[0])}
                className="hidden"
              />

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  setImageFile(e.dataTransfer.files?.[0]);
                }}
                className={`border border-dashed rounded-[20px] p-6 text-center cursor-pointer transition-colors ${isDragging ? 'border-accent bg-accent-tint/60' : 'border-[#D1D1D6] bg-[#F5F5F7] hover:border-accent/60'
                  }`}
              >
                {selectedImage ? (
                  <div className="space-y-3">
                    <img
                      src={imagePreviewUrl}
                      alt="Timetable preview"
                      className="max-h-64 mx-auto rounded-[14px] object-contain bg-white"
                    />
                    <div className="flex items-center justify-center gap-2 text-xs text-[#6E6E73]">
                      <ImageIcon className="w-4 h-4 text-accent" />
                      <span className="font-medium truncate max-w-xs">{selectedImage.name}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          resetImportModal();
                        }}
                        className="w-6 h-6 rounded-full hover:bg-[#E5E5EA] flex items-center justify-center text-[#86868B] hover:text-[#1D1D1F]"
                        aria-label="Remove image"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="py-6 space-y-2">
                    <div className="w-10 h-10 rounded-full bg-white shadow-apple-xs text-accent mx-auto flex items-center justify-center">
                      <Upload className="w-5 h-5" />
                    </div>
                    <p className="text-[13px] font-semibold text-[#1D1D1F]">
                      Choose an image or drag and drop
                    </p>
                    <p className="text-[11px] text-[#86868B]">PNG, JPG, or WEBP (up to 10 MB)</p>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setImportOpen(false);
                    resetImportModal();
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  isLoading={extracting}
                  disabled={!selectedImage}
                  onClick={handleExtractFromImage}
                >
                  {extracting ? 'Reading image...' : 'Update Timetable'}
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs bg-[#F5F5F7] rounded-[14px] px-4 py-2.5">
                <span className="text-[#6E6E73]">
                  Found <strong className="text-[#1D1D1F]">{previewEntries.length}</strong> periods.
                  Review before saving (replaces current timetable).
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewEntries([])}
                  className="text-accent hover:underline font-medium shrink-0 ml-3"
                >
                  Change image
                </button>
              </div>

              <div className="max-h-[55vh] overflow-y-auto space-y-4 pr-1">
                {previewGrouped.map((group) => (
                  <div key={group.day} className="space-y-2">
                    <h4 className="text-xs font-semibold text-[#1D1D1F] flex items-center justify-between pb-1 border-b border-black/[0.06]">
                      <span>{group.day}</span>
                      <span className="text-[11px] tabular-nums font-normal text-[#86868B]">
                        {group.items.length} periods
                      </span>
                    </h4>
                    <div className="space-y-1.5">
                      {group.items.map((row) => (
                        <div
                          key={row._tempId}
                          className="grid grid-cols-12 gap-1.5 items-center bg-[#F5F5F7] rounded-[12px] p-1.5"
                        >
                          <input
                            type="text"
                            value={row.startTime}
                            onChange={(e) => updatePreviewField(row._tempId, 'startTime', e.target.value)}
                            className="col-span-2 px-2 py-1.5 text-xs tabular-nums bg-white rounded-[8px] focus:outline-none focus:ring-2 focus:ring-accent/20"
                            placeholder="08:15"
                          />
                          <input
                            type="text"
                            value={row.endTime}
                            onChange={(e) => updatePreviewField(row._tempId, 'endTime', e.target.value)}
                            className="col-span-2 px-2 py-1.5 text-xs tabular-nums bg-white rounded-[8px] focus:outline-none focus:ring-2 focus:ring-accent/20"
                            placeholder="09:45"
                          />
                          <input
                            type="text"
                            value={row.subject}
                            onChange={(e) => updatePreviewField(row._tempId, 'subject', e.target.value)}
                            className="col-span-5 px-2 py-1.5 text-xs bg-white rounded-[8px] focus:outline-none focus:ring-2 focus:ring-accent/20"
                            placeholder="Subject"
                          />
                          <input
                            type="text"
                            value={row.roomNumber}
                            onChange={(e) => updatePreviewField(row._tempId, 'roomNumber', e.target.value)}
                            className="col-span-2 px-2 py-1.5 text-xs bg-white rounded-[8px] focus:outline-none focus:ring-2 focus:ring-accent/20"
                            placeholder="Room"
                          />
                          <button
                            type="button"
                            onClick={() => removePreviewRow(row._tempId)}
                            className="col-span-1 flex items-center justify-center p-1.5 text-[#86868B] hover:text-[#FF3B30] rounded-full hover:bg-[#FEECEB]"
                            aria-label="Remove period"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setImportOpen(false);
                    resetImportModal();
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  isLoading={applyingImport}
                  onClick={handleApplyImportedTimetable}
                >
                  Save {previewEntries.length} Periods
                </Button>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
};
