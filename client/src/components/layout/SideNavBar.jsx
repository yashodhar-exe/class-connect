import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Calendar,
  CheckSquare,
  FolderGit2,
  BookOpen,
  Files,
  FileQuestion,
  StickyNote,
  Clock,
  MessageSquare,
  ShieldAlert,
  Settings,
  Plus,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export const SideNavBar = ({ onQuickNoteClick }) => {
  const { isAdmin } = useAuth();

  const navItems = [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { label: 'Timetable', to: '/timetable', icon: Calendar },
    { label: 'Assignments', to: '/assignments', icon: CheckSquare },
    { label: 'Projects', to: '/projects', icon: FolderGit2 },
    { label: 'Lab Records', to: '/lab-records', icon: BookOpen },
    { label: 'Resources', to: '/resources', icon: Files },
    { label: 'Question Papers', to: '/question-papers', icon: FileQuestion },
    { label: 'Notes', to: '/notes', icon: StickyNote },
    { label: 'Reminders', to: '/reminders', icon: Clock },
    { label: 'Messages', to: '/messages', icon: MessageSquare },
  ];

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2 rounded-[12px] text-[13px] transition-colors ${
      isActive
        ? 'bg-accent-tint text-accent font-semibold'
        : 'text-[#6E6E73] font-medium hover:text-[#1D1D1F] hover:bg-[#F5F5F7]'
    }`;

  return (
    <aside className="frosted-sidebar w-[248px] shrink-0 flex flex-col justify-between p-4 h-full overflow-y-auto select-none">
      <div className="space-y-4">
        {onQuickNoteClick && (
          <button
            onClick={onQuickNoteClick}
            type="button"
            className="w-full flex items-center justify-center gap-1.5 h-10 px-4 bg-[#1D1D1F] text-white rounded-full text-[13px] font-medium hover:bg-[#333336] active:scale-[0.98] transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Quick Note</span>
          </button>
        )}

        <nav aria-label="Main navigation" className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} className={linkClass}>
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}

          {isAdmin && (
            <NavLink to="/admin" className={linkClass}>
              <ShieldAlert className="w-[18px] h-[18px] shrink-0" />
              <span className="truncate">Admin Approval</span>
            </NavLink>
          )}
        </nav>
      </div>

      <div className="pt-3 border-t border-black/[0.06]">
        <NavLink to="/profile" className={linkClass}>
          <Settings className="w-[18px] h-[18px] shrink-0" />
          <span>Settings</span>
        </NavLink>
      </div>
    </aside>
  );
};
