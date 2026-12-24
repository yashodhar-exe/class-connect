import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { TopNavBar } from './TopNavBar';
import { SideNavBar } from './SideNavBar';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

export const AppLayout = ({ children }) => {
  const toast = useToast();
  const [quickNoteOpen, setQuickNoteOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteTag, setNoteTag] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const handleSaveQuickNote = async (e) => {
    e.preventDefault();
    if (!noteTitle || !noteContent) return;
    try {
      setSavingNote(true);
      await api.post('/user/notes', {
        title: noteTitle,
        content: noteContent,
        tags: noteTag ? [noteTag] : ['Note'],
      });
      setNoteTitle('');
      setNoteContent('');
      setNoteTag('');
      setQuickNoteOpen(false);
      toast.success('Note saved');
    } catch (err) {
      toast.error('Failed to save note', err.response?.data?.message || err.message);
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F7] flex flex-col font-sans">
      <TopNavBar />

      <div className="flex-1 flex w-full max-w-[1600px] mx-auto">
        <div className="hidden md:block shrink-0 sticky top-16 self-start h-[calc(100vh-4rem)]">
          <SideNavBar onQuickNoteClick={() => setQuickNoteOpen(true)} />
        </div>

        <main className="flex-1 min-w-0 p-5 sm:p-7 lg:p-9">
          {children || <Outlet />}
        </main>
      </div>

      <Modal
        isOpen={quickNoteOpen}
        onClose={() => setQuickNoteOpen(false)}
        title="New Note"
        description="Saved to your private notes."
      >
        <form onSubmit={handleSaveQuickNote} className="space-y-4">
          <Input
            label="Title"
            placeholder="e.g. CNS key notes"
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            required
          />
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Note</label>
            <textarea
              className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-3 text-sm placeholder:text-[#86868B] border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20 min-h-[120px] transition-all"
              placeholder="Write anything..."
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              required
            />
          </div>
          <Input
            label="Tag"
            placeholder="e.g. CNS, Exam"
            value={noteTag}
            onChange={(e) => setNoteTag(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setQuickNoteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={savingNote}>
              Save
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
