import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Calendar } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Loader } from '../../components/ui/Loader';
import StatusMark from '../../components/ui/StatusMark';

export const Reminders = () => {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [togglingIds, setTogglingIds] = useState(() => new Set());
  const [modalOpen, setModalOpen] = useState(false);

  const canDelete = (owner) => {
    if (isAdmin) return true;
    const ownerId = typeof owner === 'object' && owner !== null ? owner._id || owner.id : owner;
    const currentId = user?.id || user?._id;
    return Boolean(ownerId && currentId && String(ownerId) === String(currentId));
  };

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState('medium');
  const [module, setModule] = useState('assignment');
  const [saving, setSaving] = useState(false);

  const fetchReminders = async () => {
    try {
      setLoading(true);
      const res = await api.get('/user/reminders');
      if (res.data.success) {
        setReminders(res.data.reminders || []);
      }
    } catch (err) {
      console.error('Failed to fetch reminders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReminders();
  }, []);

  const handleToggle = async (id) => {
    if (togglingIds.has(id)) return;
    setTogglingIds((prev) => new Set(prev).add(id));
    try {
      await api.patch(`/user/reminders/${id}/toggle`);
      setReminders((prev) => prev.map((r) => (r._id === id ? { ...r, isCompleted: !r.isCompleted } : r)));
    } catch (err) {
      toast.error('Failed to update reminder', err.response?.data?.message || err.message);
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/user/reminders/${id}`);
      setReminders((prev) => prev.filter((r) => r._id !== id));
      toast.success('Reminder deleted');
    } catch (err) {
      toast.error('Failed to delete reminder', err.response?.data?.message || err.message);
    }
  };

  const handleCreateReminder = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await api.post('/user/reminders', {
        title,
        description,
        dueDate,
        priority,
        relatedModule: module,
      });
      setTitle('');
      setDescription('');
      setDueDate('');
      setModalOpen(false);
      await fetchReminders();
      toast.success('Reminder added');
    } catch (err) {
      toast.error('Failed to add reminder', err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#0B0B0F]">
          Reminders
        </h1>
        <Button onClick={() => setModalOpen(true)} size="sm" variant="primary">
          <Plus className="w-4 h-4 mr-1.5" />
          <span>Add Reminder</span>
        </Button>
      </div>

      {loading ? (
        <Loader className="min-h-[50vh]" label="Loading reminders..." />
      ) : reminders.length === 0 ? (
        <div className="py-14 text-center text-[13px] text-[#86868B]">
          No reminders yet.
        </div>
      ) : (
        <Card className="p-0 overflow-hidden divide-y divide-black/[0.06]">
          {reminders.map((r) => {
            const isDueSoon = !r.isCompleted && new Date(r.dueDate).getTime() - Date.now() < 24 * 60 * 60 * 1000;
            const markStatus = togglingIds.has(r._id)
              ? 'running'
              : r.isCompleted
              ? 'done'
              : 'pending';
            return (
              <div
                key={r._id}
                className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6 transition-colors hover:bg-[#F5F5F7]/60"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggle(r._id)}
                      aria-label={r.isCompleted ? `Mark "${r.title}" incomplete` : `Mark "${r.title}" complete`}
                      className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 rounded-full"
                    >
                      <StatusMark
                        status={markStatus}
                        label={r.title}
                        color="#1D1D1F"
                        doneColor="#34C759"
                        errorColor="#FF3B30"
                        size={22}
                        strokeWidth={2}
                        dashes={8}
                        fontSize={15}
                        fillOpacity={0.08}
                        strike
                        strikeDelay={60}
                        style={markStatus === 'pending' ? { '--sm-label-o': 1 } : undefined}
                      />
                    </button>
                    {r.priority === 'high' && (
                      <Badge variant="error" className={r.isCompleted ? 'opacity-60' : ''}>
                        High
                      </Badge>
                    )}
                    {isDueSoon && <Badge variant="warning">Soon</Badge>}
                  </div>

                  {r.description && (
                    <p
                      className={`text-[13px] text-[#6E6E73] pl-[31px] transition-opacity ${
                        r.isCompleted ? 'opacity-60' : ''
                      }`}
                    >
                      {r.description}
                    </p>
                  )}

                  <div
                    className={`inline-flex items-center gap-1.5 text-xs text-[#86868B] tabular-nums pl-[31px] transition-opacity ${
                      r.isCompleted ? 'opacity-60' : ''
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>
                      {new Date(r.dueDate).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {r.user?.name && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{r.user.name}</span>
                      </>
                    )}
                  </div>
                </div>

                {canDelete(r.user) && (
                  <button
                    type="button"
                    onClick={() => handleDelete(r._id)}
                    aria-label="Delete reminder"
                    className="w-8 h-8 rounded-full text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FEECEB] flex items-center justify-center shrink-0 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </Card>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Reminder" maxWidth="2xl">
        <form onSubmit={handleCreateReminder} className="space-y-4">
          <Input
            label="Title"
            placeholder="e.g. Submit AI Assignment"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Note</label>
            <textarea
              className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20 min-h-[70px]"
              placeholder="Extra details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <Input
            label="Due date & time"
            type="datetime-local"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Type</label>
              <select
                value={module}
                onChange={(e) => setModule(e.target.value)}
                className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20"
              >
                <option value="assignment">Assignment</option>
                <option value="exam">Exam</option>
                <option value="project">Project</option>
                <option value="personal">Personal</option>
              </select>
            </div>
          </div>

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
    </div>
  );
};
