import React, { useState, useEffect } from 'react';
import { Plus, Users, Github, ExternalLink, Calendar } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { api } from '../../services/api';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Loader } from '../../components/ui/Loader';
import { OFFICIAL_SUBJECTS } from '../../constants/subjects';

export const Projects = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState(OFFICIAL_SUBJECTS[0]);
  const [githubUrl, setGithubUrl] = useState('');
  const [deadline, setDeadline] = useState('');
  const [teamRolls, setTeamRolls] = useState('');
  const [progress, setProgress] = useState(25);
  const [saving, setSaving] = useState(false);

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const res = await api.get('/academic/projects');
      if (res.data.success) {
        setProjects(res.data.projects || []);
      }
    } catch (err) {
      console.error('Error fetching projects:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const members = teamRolls
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean)
        .map((roll) => ({ name: 'Team Member', rollNumber: roll }));
      if (!members.some((m) => m.rollNumber === user?.rollNumber)) {
        members.unshift({ name: user?.name || 'Leader', rollNumber: user?.rollNumber || 'Leader' });
      }
      await api.post('/academic/projects', {
        title,
        description,
        subject,
        githubUrl,
        deadline: deadline || undefined,
        teamMembers: members,
        progressPercentage: Number(progress),
      });
      setTitle('');
      setDescription('');
      setGithubUrl('');
      setTeamRolls('');
      setModalOpen(false);
      await fetchProjects();
      toast.success('Project added');
    } catch (err) {
      toast.error('Failed to add project', err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#0B0B0F]">
          Projects
        </h1>
        <Button onClick={() => setModalOpen(true)} size="sm" variant="primary">
          <Plus className="w-4 h-4 mr-1.5" />
          <span>Add Project</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {loading ? (
          <Loader className="col-span-full min-h-[50vh]" label="Loading projects..." />
        ) : projects.length === 0 ? (
          <div className="col-span-full py-14 text-center text-[13px] text-[#86868B]">
            No projects yet.
          </div>
        ) : (
          projects.map((proj) => (
            <Card key={proj._id} elevated className="flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={proj.status === 'completed' ? 'live' : 'purple'}>
                    {proj.status.replace('_', ' ')}
                  </Badge>
                  <span className="text-xs font-semibold text-accent tabular-nums">
                    {proj.progressPercentage}%
                  </span>
                </div>

                <div className="space-y-1">
                  <h3 className="text-[17px] font-semibold tracking-[-0.02em] text-[#0B0B0F]">
                    {proj.title}
                  </h3>
                  <span className="text-xs font-medium text-accent block">{proj.subject}</span>
                  <p className="text-[13px] text-[#6E6E73] leading-relaxed pt-0.5">{proj.description}</p>
                </div>

                <div className="w-full bg-[#EFEFF4] rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-accent h-1.5 rounded-full transition-all duration-300"
                    style={{ width: `${proj.progressPercentage}%` }}
                  />
                </div>

                <div className="space-y-2 pt-1">
                  <span className="text-[11px] font-medium text-[#86868B] inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    <span>Team</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {proj.teamMembers?.map((m, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 bg-[#F5F5F7] rounded-full text-[11px] font-medium text-[#1D1D1F]"
                      >
                        {m.rollNumber}
                        {m.name !== 'Team Member' ? ` · ${m.name}` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-black/[0.06] flex items-center justify-between text-xs">
                {proj.deadline && (
                  <span className="text-[#86868B] inline-flex items-center gap-1.5 tabular-nums">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Due {new Date(proj.deadline).toLocaleDateString()}</span>
                  </span>
                )}

                {proj.githubUrl ? (
                  <a
                    href={proj.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[13px] font-medium text-accent hover:opacity-80 inline-flex items-center gap-1.5 ml-auto"
                  >
                    <Github className="w-3.5 h-3.5" />
                    <span>GitHub</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="text-[#86868B] ml-auto">No link</span>
                )}
              </div>
            </Card>
          ))
        )}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Project" maxWidth="2xl">
        <form onSubmit={handleCreateProject} className="space-y-4">
          <Input
            label="Title"
            placeholder="e.g. Chat App"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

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
            <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Description</label>
            <textarea
              className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20 min-h-[90px]"
              placeholder="What is this project about?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <Input
            label="Team roll numbers (comma separated)"
            placeholder="e.g. 241FA04021, 241FA04022"
            value={teamRolls}
            onChange={(e) => setTeamRolls(e.target.value)}
          />

          <Input
            label="GitHub link"
            placeholder="https://github.com/..."
            value={githubUrl}
            onChange={(e) => setGithubUrl(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input label="Due date" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            <Input
              label="Progress (%)"
              type="number"
              min="0"
              max="100"
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
            />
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
