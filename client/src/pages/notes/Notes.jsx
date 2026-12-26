import React, { useState, useEffect } from 'react';
import { Plus, Tag, Trash2, Pin, Edit3, Search } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Loader } from '../../components/ui/Loader';
import { OFFICIAL_SUBJECTS } from '../../constants/subjects';

export const Notes = () => {
  const toast = useToast();
  const confirm = useConfirm();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState(null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tag, setTag] = useState('');
  const [subject, setSubject] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchNotes = async () => {
    try {
      setLoading(true);
      const url = search ? `/user/notes?search=${encodeURIComponent(search)}` : '/user/notes';
      const res = await api.get(url);
      if (res.data.success) {
        setNotes(res.data.notes || []);
      }
    } catch (err) {
      console.error('Failed to fetch notes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotes();
  }, [search]);

  const handleOpenCreate = () => {
    setEditingNote(null);
    setTitle('');
    setContent('');
    setTag('');
    setSubject('');
    setIsPinned(false);
    setModalOpen(true);
  };

  const handleOpenEdit = (note) => {
    setEditingNote(note);
    setTitle(note.title);
    setContent(note.content);
    setTag(note.tags?.[0] || '');
    setSubject(note.subject || '');
    setIsPinned(note.isPinned);
    setModalOpen(true);
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        title,
        content,
        tags: tag ? [tag.trim()] : [],
        subject,
        isPinned,
      };
      if (editingNote) {
        await api.put(`/user/notes/${editingNote._id}`, payload);
      } else {
        await api.post('/user/notes', payload);
      }
      setModalOpen(false);
      await fetchNotes();
      toast.success(editingNote ? 'Note updated' : 'Note saved');
    } catch (err) {
      toast.error('Failed to save note', err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNote = async (id) => {
    const ok = await confirm({
      title: 'Delete Note',
      message: 'Delete this note?',
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/user/notes/${id}`);
      setNotes((prev) => prev.filter((n) => n._id !== id));
      toast.success('Note deleted');
    } catch (err) {
      toast.error('Failed to delete note', err.response?.data?.message || err.message);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#0B0B0F]">
          Notes
        </h1>
        <Button onClick={handleOpenCreate} size="sm" variant="primary">
          <Plus className="w-4 h-4 mr-1.5" />
          <span>New Note</span>
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#86868B] pointer-events-none" />
        <input
          type="text"
          placeholder="Search notes..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-9 pl-10 pr-4 bg-white rounded-full text-[13px] text-[#1D1D1F] placeholder:text-[#86868B] shadow-apple-xs focus:outline-none focus:ring-2 focus:ring-accent/20"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <Loader className="col-span-full min-h-[50vh]" label="Loading notes..." />
        ) : notes.length === 0 ? (
          <div className="col-span-full py-14 text-center text-[13px] text-[#86868B]">
            No notes yet.
          </div>
        ) : (
          notes.map((note) => (
            <div
              key={note._id}
              className={`rounded-[26px] p-5 sm:p-6 flex flex-col justify-between gap-4 transition-all ${
                note.isPinned
                  ? 'bg-[#FFFBF0] shadow-[0_0_0_0.5px_rgba(255,149,0,0.28),0_2px_10px_rgba(255,149,0,0.08)]'
                  : 'apple-card-hover'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-[#0B0B0F] leading-snug">
                    {note.title}
                  </h3>
                  {note.isPinned && <Pin className="w-3.5 h-3.5 text-[#FF9500] fill-[#FF9500] shrink-0 mt-1" />}
                </div>

                {note.subject && <Badge variant="purple">{note.subject}</Badge>}

                <p className="text-[13px] text-[#6E6E73] whitespace-pre-wrap leading-relaxed line-clamp-5">
                  {note.content}
                </p>
              </div>

              <div className="pt-3 border-t border-black/[0.06] flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 text-[#86868B]">
                  <Tag className="w-3 h-3" />
                  <span>{note.tags?.[0] || 'Note'}</span>
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(note)}
                    aria-label="Edit note"
                    className="w-7 h-7 rounded-full text-[#6E6E73] hover:text-accent hover:bg-accent-tint flex items-center justify-center transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteNote(note._id)}
                    aria-label="Delete note"
                    className="w-7 h-7 rounded-full text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FEECEB] flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingNote ? 'Edit Note' : 'New Note'}
        description="Only visible to you."
      >
        <form onSubmit={handleSaveNote} className="space-y-4">
          <Input
            label="Title"
            placeholder="e.g. CNS Encryption Notes"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Note</label>
            <textarea
              className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-3 text-sm placeholder:text-[#86868B] border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20 min-h-[140px]"
              placeholder="Write anything..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Subject</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20"
              >
                <option value="">None</option>
                {OFFICIAL_SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <Input label="Tag" placeholder="e.g. Exam" value={tag} onChange={(e) => setTag(e.target.value)} />
          </div>

          <label className="flex items-center gap-2.5 text-[13px] text-[#1D1D1F] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
              className="rounded border-[#D1D1D6] text-accent focus:ring-accent"
            />
            <span>Pin to top</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              {editingNote ? 'Update' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
