import React, { useState, useEffect } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Cloud, CloudOff, CheckCircle2, AlertCircle, HardDrive, RefreshCw, Key, Palette, Check, Bell, BellOff, Send } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { useTheme } from '../../contexts/ThemeContext';
import { api } from '../../services/api';
import {
  getPushState,
  subscribeToPush,
  unsubscribeFromPush,
  sendTestPushNotification,
} from '../../services/pushService';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Loader } from '../../components/ui/Loader';

export const ProfileSettings = () => {
  const { user, updateUser, isAdmin } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const { themeId, theme, presets, setTheme } = useTheme();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const driveStatusParam = searchParams.get('drive_status');
  const driveEmailParam = searchParams.get('email');
  const driveErrorParam = searchParams.get('message');

  const [driveStatus, setDriveStatus] = useState(null);
  const [loadingDrive, setLoadingDrive] = useState(true);
  const [connectingDrive, setConnectingDrive] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [oauthSetupInfo, setOauthSetupInfo] = useState({ clientId: '', redirectUri: '' });
  const [clientSecretInput, setClientSecretInput] = useState('');
  const [savingSecret, setSavingSecret] = useState(false);
  const [driveActionError, setDriveActionError] = useState('');

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [rollNumber, setRollNumber] = useState(user?.rollNumber || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [contactNumber, setContactNumber] = useState(user?.contactNumber || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [pushState, setPushState] = useState({
    supported: true,
    configured: false,
    permission: 'default',
    subscribed: false,
  });
  const [loadingPush, setLoadingPush] = useState(true);
  const [updatingPush, setUpdatingPush] = useState(false);
  const [testingPush, setTestingPush] = useState(false);

  const refreshPushState = async () => {
    try {
      setLoadingPush(true);
      const next = await getPushState();
      setPushState(next);
    } finally {
      setLoadingPush(false);
    }
  };

  const fetchDriveStatus = async () => {
    try {
      setLoadingDrive(true);
      const res = await api.get('/google-drive/status');
      if (res.data.success) {
        setDriveStatus(res.data.status);
        updateUser({ googleDriveConnected: Boolean(res.data.status?.isConnected) });
      }
    } catch (err) {
      console.warn('Could not fetch drive status:', err.message);
    } finally {
      setLoadingDrive(false);
    }
  };

  useEffect(() => {
    fetchDriveStatus();
    refreshPushState();
    if (user) {
      if (user.name) setName(user.name);
      if (user.email) setEmail(user.email);
      if (user.rollNumber) setRollNumber(user.rollNumber);
      if (user.bio) setBio(user.bio);
      if (user.contactNumber) setContactNumber(user.contactNumber);
    }
  }, []);

  useEffect(() => {
    if (location.hash === '#notifications') {
      const timer = setTimeout(() => {
        document.getElementById('notifications')?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 150);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [location.hash]);

  const handleConnectDrive = async () => {
    setDriveActionError('');
    try {
      setConnectingDrive(true);
      const res = await api.get('/google-drive/auth-url');
      if (res.data.authUrl) {
        window.location.href = res.data.authUrl;
        return;
      }
      if (res.data.requiresSecretSetup) {
        setOauthSetupInfo({
          clientId: res.data.clientId || '',
          redirectUri: res.data.redirectUri || '',
        });
        if (isAdmin) {
          setSetupModalOpen(true);
        } else {
          setDriveActionError('Google Drive is not set up by the admin yet.');
        }
      }
    } catch (err) {
      setDriveActionError(err.message || 'Could not connect Google Drive.');
    } finally {
      setConnectingDrive(false);
    }
  };

  const handleSaveSecretAndOAuth = async (e) => {
    e.preventDefault();
    if (!clientSecretInput.trim()) return;
    try {
      setSavingSecret(true);
      const res = await api.post('/google-drive/configure-secret', {
        clientSecret: clientSecretInput.trim(),
      });
      if (res.data.authUrl) {
        window.location.href = res.data.authUrl;
      } else {
        setSetupModalOpen(false);
        handleConnectDrive();
      }
    } catch (err) {
      toast.error('Failed to save secret', err.response?.data?.message || err.message);
    } finally {
      setSavingSecret(false);
    }
  };

  const handleDisconnectDrive = async () => {
    const ok = await confirm({
      title: 'Disconnect Google Drive',
      message: 'Disconnect Google Drive? Existing files stay in your Drive.',
      confirmLabel: 'Disconnect',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      setDisconnecting(true);
      setDriveActionError('');
      await api.post('/google-drive/disconnect');
      updateUser({ googleDriveConnected: false });
      await fetchDriveStatus();
    } catch (err) {
      setDriveActionError(err.message || 'Failed to disconnect Google Drive.');
    } finally {
      setDisconnecting(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    try {
      setSavingProfile(true);
      const res = await api.put('/auth/profile', {
        name,
        email,
        rollNumber,
        bio,
        contactNumber,
      });
      if (res.data.success) {
        updateUser(res.data.user);
        setProfileSuccess(true);
        toast.success('Profile updated');
        setTimeout(() => setProfileSuccess(false), 3000);
      }
    } catch (err) {
      setProfileError(err.response?.data?.message || err.message || 'Failed to save changes.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleTogglePush = async () => {
    try {
      setUpdatingPush(true);
      if (pushState.subscribed) {
        await unsubscribeFromPush();
        toast.success('Notifications disabled');
      } else {
        await subscribeToPush();
        toast.success('Notifications enabled');
      }
      await refreshPushState();
      window.dispatchEvent(new Event('cc-push-state-changed'));
    } catch (err) {
      toast.error('Notification update failed', err.response?.data?.message || err.message);
      await refreshPushState();
      window.dispatchEvent(new Event('cc-push-state-changed'));
    } finally {
      setUpdatingPush(false);
    }
  };

  const handleTestPush = async () => {
    try {
      setTestingPush(true);
      await sendTestPushNotification();
      toast.success('Test notification sent');
    } catch (err) {
      toast.error('Test failed', err.response?.data?.message || err.message);
    } finally {
      setTestingPush(false);
    }
  };

  const isConnected = driveStatus ? Boolean(driveStatus.isConnected) : false;
  const usageBytes = Number(driveStatus?.storageQuota?.usage || 0);
  const limitBytes = Number(driveStatus?.storageQuota?.limit || 0);
  const hasQuota = limitBytes > 0;
  const usageGB = Math.round((usageBytes / (1024 * 1024 * 1024)) * 100) / 100;
  const limitGB = Math.round((limitBytes / (1024 * 1024 * 1024)) * 10) / 10;
  const usagePercent = hasQuota
    ? Math.min(100, Math.max(1, Math.round((usageBytes / limitBytes) * 100)))
    : 0;

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#0B0B0F]">
        Settings
      </h1>

      <div className="space-y-6">

        {/* 1. Profile Card */}
        <Card className="p-6 sm:p-7 space-y-5">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#0B0B0F]">Profile</h2>

          {profileSuccess && (
            <div className="p-3 bg-[#E7F8EC] rounded-[14px] text-xs font-medium text-[#1D7F3C] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Saved.</span>
            </div>
          )}

          {profileError && (
            <div className="p-3 bg-[#FEECEB] rounded-[14px] text-xs text-[#D92D20] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{profileError}</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
              <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Roll Number"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value.toUpperCase())}
                required
                className="uppercase"
              />
              <Input
                label="Phone Number"
                placeholder="+91 98765 43210"
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#6E6E73] px-0.5">Bio</label>
              <textarea
                className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20 min-h-[72px]"
                placeholder="A short line about you..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>

            <div className="flex justify-end pt-1">
              <Button type="submit" variant="primary" size="sm" isLoading={savingProfile}>
                Save Changes
              </Button>
            </div>
          </form>
        </Card>

        {/* OAuth callback notices */}
        {driveStatusParam === 'success' && (
          <div className="p-4 bg-[#E7F8EC] rounded-[20px] flex items-center gap-3 text-[13px] text-[#1D7F3C]">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>Connected to {driveEmailParam}.</span>
          </div>
        )}

        {(driveStatusParam === 'error' || driveActionError) && (
          <div className="p-4 bg-[#FEECEB] rounded-[20px] flex items-center gap-3 text-[13px] text-[#D92D20]">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{driveActionError || driveErrorParam || 'Google Drive sign-in failed.'}</span>
          </div>
        )}

        {!isConnected && driveStatus?.needsReconnect && driveStatus?.message && (
          <div className="p-4 bg-[#FFF4E5] rounded-[20px] flex items-center gap-3 text-[13px] text-[#9C5700]">
            <AlertCircle className="w-5 h-5 shrink-0 text-[#FF9500]" />
            <span>{driveStatus.message}</span>
          </div>
        )}

        {/* 2. Google Drive Card */}
        <Card className="p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-accent-tint text-accent flex items-center justify-center shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
              <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#0B0B0F]">
                Google Drive
              </h2>
            </div>

            <Badge variant={isConnected ? 'live' : 'neutral'}>
              {loadingDrive ? 'Checking...' : isConnected ? 'Connected' : 'Not Connected'}
            </Badge>
          </div>

          {loadingDrive && !driveStatus ? (
            <Loader size={28} className="py-6" label="Checking Drive..." />
          ) : isConnected ? (
            <div className="space-y-4">
              <div className="bg-[#F5F5F7] rounded-[18px] p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]">
                  <span className="font-medium text-[#1D1D1F]">{driveStatus?.connectedEmail}</span>
                  <span className="text-xs text-[#86868B]">{driveStatus?.folderName || 'Class Connect'}</span>
                </div>

                <div className="space-y-2 pt-2 border-t border-black/[0.06]">
                  <div className="flex items-center justify-between text-xs text-[#6E6E73]">
                    <span className="inline-flex items-center gap-1.5">
                      <HardDrive className="w-3.5 h-3.5 text-accent" />
                      <span>Storage</span>
                    </span>
                    <span className="font-medium text-[#1D1D1F] tabular-nums">
                      {hasQuota ? `${usageGB} GB of ${limitGB} GB (${usagePercent}%)` : `${usageGB} GB used`}
                    </span>
                  </div>

                  {hasQuota && (
                    <div className="w-full h-1.5 bg-[#E5E5EA] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-accent rounded-full transition-all duration-300"
                        style={{ width: `${usagePercent}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={fetchDriveStatus}
                  className="text-[13px] font-medium text-accent hover:opacity-80 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingDrive ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>

                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleDisconnectDrive}
                  isLoading={disconnecting}
                  className="text-[#FF3B30]"
                >
                  <CloudOff className="w-3.5 h-3.5 mr-1.5" />
                  <span>Disconnect</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="py-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#F5F5F7] text-[#86868B] flex items-center justify-center mx-auto">
                <CloudOff className="w-6 h-6" />
              </div>
              <p className="text-[13px] text-[#6E6E73]">
                {driveStatus?.oauthConfigured === false
                  ? isAdmin
                    ? 'Add GOOGLE_CLIENT_SECRET in server/.env to enable Drive.'
                    : 'Google Drive is not configured yet.'
                  : 'No Google Drive account connected.'}
              </p>
              <Button size="md" variant="accent" onClick={handleConnectDrive} isLoading={connectingDrive}>
                <Cloud className="w-4 h-4 mr-1.5" />
                <span>Connect Google Drive</span>
              </Button>
            </div>
          )}
        </Card>

        {/* 3. Theme Card */}
        <Card className="p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-accent-tint text-accent flex items-center justify-center shrink-0">
                <Palette className="w-5 h-5" />
              </div>
              <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#0B0B0F]">
                Theme
              </h2>
            </div>

            <span className="text-xs font-medium text-[#6E6E73] tabular-nums">
              {theme.name}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Theme color"
            className="flex flex-wrap items-center gap-3"
          >
            {presets.map((preset) => {
              const isSelected = preset.id === themeId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={`${preset.name} (${preset.hex})`}
                  title={`${preset.name} (${preset.hex})`}
                  onClick={() => setTheme(preset.id)}
                  style={{
                    backgroundColor: preset.hex,
                    boxShadow: isSelected
                      ? `0 0 0 2px #FFFFFF, 0 0 0 4px ${preset.hex}`
                      : 'inset 0 0 0 1px rgba(0, 0, 0, 0.08)',
                  }}
                  className="w-10 h-10 rounded-full flex items-center justify-center transition-transform duration-150 hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-accent"
                >
                  {isSelected && <Check className="w-4 h-4 text-white" strokeWidth={2.75} />}
                </button>
              );
            })}
          </div>
        </Card>

        {/* 4. Notifications Card */}
        <Card id="notifications" className="scroll-mt-24 p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-accent-tint text-accent flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#0B0B0F]">
                Notifications
              </h2>
            </div>

            <Badge
              variant={
                !pushState.supported || !pushState.configured
                  ? 'neutral'
                  : pushState.permission === 'denied'
                    ? 'error'
                    : pushState.subscribed
                      ? 'live'
                      : 'neutral'
              }
            >
              {loadingPush
                ? 'Checking...'
                : !pushState.supported
                  ? 'Unsupported'
                  : !pushState.configured
                    ? 'Not Set Up'
                    : pushState.permission === 'denied'
                      ? 'Blocked'
                      : pushState.subscribed
                        ? 'Enabled'
                        : 'Off'}
            </Badge>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-[13px] text-[#6E6E73]">
              {!pushState.supported
                ? 'This browser does not support push notifications.'
                : !pushState.configured
                  ? 'Server push keys are not configured yet.'
                  : pushState.permission === 'denied'
                    ? 'Notifications are blocked in your browser site settings.'
                    : pushState.subscribed
                      ? 'Receiving Chrome alerts for new messages, assignments, and reminders.'
                      : 'Get Chrome alerts for new messages, assignments, and reminders even when the tab is closed.'}
            </p>

            {pushState.supported && pushState.configured && pushState.permission !== 'denied' && (
              <div className="flex items-center gap-2 shrink-0">
                {pushState.subscribed && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={handleTestPush}
                    isLoading={testingPush}
                  >
                    <Send className="w-3.5 h-3.5 mr-1.5" />
                    <span>Test</span>
                  </Button>
                )}
                <Button
                  size="sm"
                  variant={pushState.subscribed ? 'secondary' : 'accent'}
                  onClick={handleTogglePush}
                  isLoading={updatingPush}
                >
                  {pushState.subscribed ? (
                    <>
                      <BellOff className="w-3.5 h-3.5 mr-1.5" />
                      <span>Disable</span>
                    </>
                  ) : (
                    <>
                      <Bell className="w-3.5 h-3.5 mr-1.5" />
                      <span>Enable</span>
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        </Card>
      </div>

      {isAdmin && (
        <Modal
          isOpen={setupModalOpen}
          onClose={() => setSetupModalOpen(false)}
          title="Google Drive Setup"
          description="Add your OAuth Client Secret to enable Drive uploads."
          maxWidth="lg"
        >
          <form onSubmit={handleSaveSecretAndOAuth} className="space-y-4 text-xs">
            <div className="p-3.5 bg-[#F5F5F7] rounded-[16px] space-y-2.5">
              <div>
                <label className="block font-medium text-[#1D1D1F]">Client ID</label>
                <p className="font-mono text-[11px] text-[#6E6E73] break-all select-all mt-0.5">
                  {oauthSetupInfo.clientId || driveStatus?.clientId || 'Set in server/.env'}
                </p>
              </div>
              <div>
                <label className="block font-medium text-[#1D1D1F]">Redirect URI</label>
                <p className="font-mono text-[11px] text-[#6E6E73] break-all select-all mt-0.5">
                  {oauthSetupInfo.redirectUri || driveStatus?.redirectUri || 'http://localhost:5000/api/google-drive/callback'}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#6E6E73] px-0.5">
                <Key className="w-3.5 h-3.5 text-accent" />
                <span>Client Secret</span>
              </label>
              <input
                type="password"
                placeholder="GOCSPX-..."
                value={clientSecretInput}
                onChange={(e) => setClientSecretInput(e.target.value)}
                className="w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-xs font-mono border border-transparent focus:outline-none focus:bg-white focus:border-accent/40 focus:ring-2 focus:ring-accent/20"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setSetupModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={savingSecret}>
                Save & Connect
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
