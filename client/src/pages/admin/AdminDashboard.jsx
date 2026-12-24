import React, { useState, useEffect } from 'react';
import { Users, UserCheck, Search, CheckCircle, RefreshCw, FolderSync } from 'lucide-react';
import { adminApi } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Loader } from '../../components/ui/Loader';
import JellyRadio from '../../components/ui/JellyRadio';

export const AdminDashboard = () => {
  const toast = useToast();
  const [pendingUsers, setPendingUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userSearch, setUserSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [activeTab, setActiveTab] = useState('pending');

  const [actionModal, setActionModal] = useState({
    isOpen: false,
    type: 'approve',
    user: null,
    notes: '',
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [pendingRes, usersRes] = await Promise.all([
        adminApi.getPendingUsers(),
        adminApi.getUsers({ status: statusFilter !== 'all' ? statusFilter : undefined }),
      ]);
      setPendingUsers(pendingRes.data.users);
      setAllUsers(usersRes.data.users);
    } catch (err) {
      console.error('Failed to load admin data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [statusFilter]);

  const handleApprove = async () => {
    const id = actionModal.user?._id || actionModal.user?.id;
    if (!id) return;
    try {
      await adminApi.approveUser(id, actionModal.notes);
      setActionModal({ isOpen: false, type: 'approve', user: null, notes: '' });
      toast.success('Account approved');
      fetchData();
    } catch (err) {
      toast.error('Approval failed', err.response?.data?.message || err.message);
    }
  };

  const handleReject = async () => {
    const id = actionModal.user?._id || actionModal.user?.id;
    if (!id) return;
    try {
      await adminApi.rejectUser(id, actionModal.notes);
      setActionModal({ isOpen: false, type: 'reject', user: null, notes: '' });
      toast.success('Account declined');
      fetchData();
    } catch (err) {
      toast.error('Decline failed', err.response?.data?.message || err.message);
    }
  };

  const handleStatusChange = async () => {
    const id = actionModal.user?._id || actionModal.user?.id;
    if (!id || !actionModal.newStatus) return;
    try {
      await adminApi.updateUserStatus(id, actionModal.newStatus, actionModal.notes);
      setActionModal({ isOpen: false, type: 'status', user: null, notes: '' });
      toast.success('Status updated');
      fetchData();
    } catch (err) {
      toast.error('Update failed', err.response?.data?.message || err.message);
    }
  };

  const filteredUsers = allUsers.filter((u) => {
    const query = userSearch.toLowerCase();
    return (
      u.name.toLowerCase().includes(query) ||
      u.rollNumber.toLowerCase().includes(query) ||
      u.email.toLowerCase().includes(query)
    );
  });

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#0B0B0F]">
          Admin Approval
        </h1>
        <Button variant="secondary" size="sm" onClick={fetchData}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Tabs */}
      <div className="overflow-x-auto max-w-full -mx-2 px-2">
        <JellyRadio
          ariaLabel="Admin sections"
          items={[
            {
              value: 'pending',
              icon: <UserCheck className="w-4 h-4" />,
              label: (
                <span className="inline-flex items-center gap-2">
                  <span>Pending</span>
                  {pendingUsers.length > 0 && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-semibold rounded-full tabular-nums leading-none ${activeTab === 'pending'
                        ? 'bg-[#FF9500] text-white'
                        : 'bg-[#FFF4E5] text-[#B86300]'
                        }`}
                    >
                      {pendingUsers.length}
                    </span>
                  )}
                </span>
              ),
            },
            {
              value: 'directory',
              icon: <Users className="w-4 h-4" />,
              label: `Students (${allUsers.length})`,
            },
          ]}
          value={activeTab}
          onChange={setActiveTab}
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

      {/* TAB 1: PENDING */}
      {activeTab === 'pending' && (
        <div className="space-y-4">
          {loading ? (
            <Loader className="min-h-[45vh]" label="Loading..." />
          ) : pendingUsers.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <CheckCircle className="w-9 h-9 text-[#34C759] mx-auto" />
              <p className="text-[15px] font-medium text-[#1D1D1F]">No pending requests</p>
              <p className="text-[13px] text-[#86868B]">All caught up.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingUsers.map((u) => (
                <Card key={u._id || u.id} className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[16px] text-[#0B0B0F]">{u.name}</span>
                        <Badge variant="warning">Pending</Badge>
                      </div>
                      <p className="text-xs text-accent tabular-nums mt-0.5">{u.rollNumber}</p>
                      <p className="text-xs text-[#6E6E73] mt-0.5">{u.email}</p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-black/[0.06] flex items-center justify-between text-xs text-[#86868B]">
                    <span>{new Date(u.createdAt || Date.now()).toLocaleDateString()}</span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          setActionModal({
                            isOpen: true,
                            type: 'reject',
                            user: u,
                            notes: 'Roll number not verified.',
                          })
                        }
                      >
                        Decline
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          setActionModal({
                            isOpen: true,
                            type: 'approve',
                            user: u,
                            notes: '',
                          })
                        }
                      >
                        Approve
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: STUDENTS */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#86868B] pointer-events-none" />
              <input
                type="text"
                placeholder="Search name, roll number, email"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full h-9 pl-10 pr-4 bg-white rounded-full text-[13px] text-[#1D1D1F] placeholder:text-[#86868B] shadow-apple-xs focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="h-9 px-4 bg-white rounded-full text-[13px] text-[#1D1D1F] shadow-apple-xs focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              <option value="all">All Statuses</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="suspended">Paused</option>
              <option value="rejected">Declined</option>
            </select>
          </div>

          <Card className="p-0 overflow-hidden">
            <div tabIndex={0} role="region" aria-label="Students table" className="ios-table-wrapper">
              <table className="w-full text-left text-[13px] border-collapse">
                <thead className="sticky top-0 z-10 bg-[#F5F5F7]/90 backdrop-blur-sm border-b border-black/[0.06] text-[11px] font-semibold text-[#6E6E73] uppercase tracking-wider">
                  <tr>
                    <th scope="col" className="px-5 py-3.5">Student</th>
                    <th scope="col" className="px-5 py-3.5">Roll Number</th>
                    <th scope="col" className="px-5 py-3.5 text-center">Status</th>
                    <th scope="col" className="px-5 py-3.5">Drive</th>
                    <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-12 text-center text-[#86868B]">
                        No students found.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => (
                      <tr key={u._id || u.id} className="hover:bg-[#F5F5F7]/60 transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-[#1D1D1F]">{u.name}</div>
                          <div className="text-xs text-[#86868B]">{u.email}</div>
                        </td>
                        <td className="px-5 py-3.5 text-[13px] text-[#6E6E73] whitespace-nowrap tabular-nums">
                          {u.rollNumber}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <Badge
                            variant={
                              u.status === 'approved'
                                ? 'success'
                                : u.status === 'pending'
                                  ? 'warning'
                                  : 'error'
                            }
                            className="capitalize"
                          >
                            {u.status}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          {u.googleDriveConnected ? (
                            <span className="inline-flex items-center gap-1.5 text-xs text-[#1D7F3C] font-medium">
                              <FolderSync className="w-3.5 h-3.5" />
                              Connected
                            </span>
                          ) : (
                            <span className="text-xs text-[#86868B]">Not linked</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          {u.role !== 'admin' && (
                            <div className="inline-flex items-center gap-1.5">
                              {u.status === 'approved' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActionModal({
                                      isOpen: true,
                                      type: 'status',
                                      user: u,
                                      newStatus: 'suspended',
                                      notes: '',
                                    })
                                  }
                                  className="text-xs font-medium px-3 py-1 text-[#B86300] bg-[#FFF4E5] hover:bg-[#FFE9C7] rounded-full transition-colors"
                                >
                                  Pause
                                </button>
                              )}
                              {u.status === 'suspended' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActionModal({
                                      isOpen: true,
                                      type: 'status',
                                      user: u,
                                      newStatus: 'approved',
                                      notes: '',
                                    })
                                  }
                                  className="text-xs font-medium px-3 py-1 text-[#1D7F3C] bg-[#E7F8EC] hover:bg-[#D5F2DF] rounded-full transition-colors"
                                >
                                  Restore
                                </button>
                              )}
                              {u.status === 'pending' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActionModal({
                                      isOpen: true,
                                      type: 'approve',
                                      user: u,
                                      notes: '',
                                    })
                                  }
                                  className="text-xs font-medium px-3 py-1 text-accent bg-accent-tint hover:bg-accent-tint-hover rounded-full transition-colors"
                                >
                                  Approve
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      <Modal
        isOpen={actionModal.isOpen}
        onClose={() => setActionModal({ isOpen: false, type: 'approve', user: null, notes: '' })}
        title={
          actionModal.type === 'approve'
            ? 'Approve Account'
            : actionModal.type === 'reject'
              ? 'Decline Account'
              : 'Update Status'
        }
      >
        <div className="space-y-4">
          <p className="text-[13px] text-[#6E6E73]">
            Student:{' '}
            <strong className="text-[#1D1D1F]">
              {actionModal.user?.name} ({actionModal.user?.rollNumber})
            </strong>
          </p>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#6E6E73] px-0.5">
              {actionModal.type === 'reject' ? 'Reason *' : 'Note'}
            </label>
            <textarea
              rows={3}
              value={actionModal.notes}
              onChange={(e) => setActionModal({ ...actionModal, notes: e.target.value })}
              className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20"
              placeholder="Add a short note..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setActionModal({ isOpen: false, type: 'approve', user: null, notes: '' })}
            >
              Cancel
            </Button>
            {actionModal.type === 'approve' && (
              <Button variant="primary" size="sm" onClick={handleApprove}>
                Approve
              </Button>
            )}
            {actionModal.type === 'reject' && (
              <Button variant="danger" size="sm" onClick={handleReject}>
                Decline
              </Button>
            )}
            {actionModal.type === 'status' && (
              <Button variant="primary" size="sm" onClick={handleStatusChange}>
                Save
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AdminDashboard;
