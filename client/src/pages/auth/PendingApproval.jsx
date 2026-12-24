import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, ShieldAlert, RotateCw, LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

export const PendingApproval = () => {
  const { user, refreshUser, logout } = useAuth();
  const [checking, setChecking] = useState(false);
  const [checkMessage, setCheckMessage] = useState('');
  const navigate = useNavigate();

  const handleCheckStatus = async () => {
    setChecking(true);
    setCheckMessage('');
    try {
      await refreshUser();
      const saved = localStorage.getItem('classconnect_user');
      const currentUser = saved ? JSON.parse(saved) : null;
      if (currentUser?.status === 'approved') {
        navigate('/dashboard');
      } else if (currentUser?.status === 'rejected') {
        setCheckMessage('Your account was declined.');
      } else if (currentUser?.status === 'suspended') {
        setCheckMessage('Your account is paused.');
      } else {
        setCheckMessage('Still waiting for approval.');
      }
    } catch {
      setCheckMessage('Could not check status right now.');
    } finally {
      setChecking(false);
    }
  };

  const isRejected = user?.status === 'rejected';
  const isSuspended = user?.status === 'suspended';

  return (
    <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center p-4 font-sans">
      <div className="apple-card rounded-[32px] max-w-[420px] w-full p-8 space-y-6 text-center">
        <div
          className={`mx-auto w-14 h-14 rounded-full flex items-center justify-center ${
            isRejected || isSuspended ? 'bg-[#FEECEB] text-[#FF3B30]' : 'bg-[#FFF4E5] text-[#FF9500]'
          }`}
        >
          {isRejected || isSuspended ? (
            <ShieldAlert className="w-7 h-7" />
          ) : (
            <Clock className="w-7 h-7" />
          )}
        </div>

        <div className="space-y-1.5">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[#0B0B0F]">
            {isRejected ? 'Account Declined' : isSuspended ? 'Account Paused' : 'Waiting for Approval'}
          </h1>
          <p className="text-[13px] text-[#6E6E73]">
            {isRejected
              ? user?.approvalNotes || 'Your request was declined by an admin.'
              : isSuspended
              ? 'Please contact an admin to restore access.'
              : 'An admin needs to approve your account before you can continue.'}
          </p>
        </div>

        <div className="bg-[#F5F5F7] rounded-[18px] px-4 py-3 flex items-center justify-between gap-3 text-left">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#1D1D1F] truncate">{user?.name}</p>
            <p className="text-xs text-[#86868B] truncate">
              {user?.rollNumber} · {user?.email}
            </p>
          </div>
          <Badge variant={isRejected || isSuspended ? 'error' : 'warning'}>
            {isRejected ? 'Declined' : isSuspended ? 'Paused' : 'Pending'}
          </Badge>
        </div>

        {checkMessage && <p className="text-xs font-medium text-accent">{checkMessage}</p>}

        <div className="flex items-center gap-2.5 pt-1">
          {!isRejected && !isSuspended && (
            <Button
              type="button"
              variant="primary"
              className="flex-1"
              onClick={handleCheckStatus}
              isLoading={checking}
            >
              <RotateCw className="w-3.5 h-3.5 mr-1.5" />
              <span>Refresh</span>
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            className={isRejected || isSuspended ? 'w-full' : 'flex-1'}
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            <LogOut className="w-3.5 h-3.5 mr-1.5" />
            <span>Sign Out</span>
          </Button>
        </div>
      </div>
    </div>
  );
};
