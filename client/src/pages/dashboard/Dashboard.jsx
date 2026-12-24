import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import { Card } from '../../components/ui/Card';
import { Loader } from '../../components/ui/Loader';

const parseTimeToMinutes = (value) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
};

export const Dashboard = () => {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [projects, setProjects] = useState([]);
  const [questionPapers, setQuestionPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const [assignRes, timeRes, projRes, pyqRes] = await Promise.all([
          api.get('/academic/assignments').catch(() => ({ data: { assignments: [] } })),
          api.get('/academic/timetable').catch(() => ({ data: { timetable: [] } })),
          api.get('/academic/projects').catch(() => ({ data: { projects: [] } })),
          api.get('/academic/question-papers').catch(() => ({ data: { papers: [] } })),
        ]);

        if (assignRes.data?.assignments) setAssignments(assignRes.data.assignments);
        if (timeRes.data?.timetable) setTimetable(timeRes.data.timetable);
        if (projRes.data?.projects) setProjects(projRes.data.projects);
        if (pyqRes.data?.papers) setQuestionPapers(pyqRes.data.papers);
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayName = days[now.getDay()];
  const isShowingToday = todayName !== 'Sunday';
  const currentDay = isShowingToday ? todayName : 'Monday';
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const todayClasses = timetable
    .filter((t) => t.day === currentDay)
    .sort((a, b) => a.periodNumber - b.periodNumber);

  const isPeriodRunning = (item) => {
    if (!isShowingToday) return false;
    const start = parseTimeToMinutes(item.startTime);
    const end = parseTimeToMinutes(item.endTime);
    if (start === null || end === null || end <= start) return false;
    return currentMinutes >= start && currentMinutes < end;
  };

  const pendingAssignmentsCount = assignments.filter((a) => !a.isCompleted).length;

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      {/* Greeting */}
      <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#0B0B0F]">
        Welcome back, {user?.name || 'Student'}
      </h1>

      {loading ? (
        <Loader className="min-h-[52vh]" size={40} label="Loading..." />
      ) : (
        <>
          {/* Summary Row */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <Card className="p-6 sm:p-7 flex flex-col justify-between min-h-[148px]">
              <div className="space-y-1.5">
                <span className="text-[13px] font-medium text-[#6E6E73]">Pending Tasks</span>
                <p className="text-[28px] font-semibold tracking-[-0.03em] text-[#0B0B0F] tabular-nums">
                  {pendingAssignmentsCount} Due
                </p>
              </div>
              <Link
                to="/assignments"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:opacity-80 transition-opacity w-fit"
              >
                <span>Assignments</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </Card>

            <Card className="p-6 sm:p-7 flex flex-col justify-between min-h-[148px]">
              <div className="space-y-1.5">
                <span className="text-[13px] font-medium text-[#6E6E73]">Projects</span>
                <p className="text-[28px] font-semibold tracking-[-0.03em] text-[#0B0B0F] tabular-nums">
                  {projects.length} {projects.length === 1 ? 'Active' : 'Active'}
                </p>
              </div>
              <Link
                to="/projects"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:opacity-80 transition-opacity w-fit"
              >
                <span>Projects</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </Card>

            <Card className="p-6 sm:p-7 flex flex-col justify-between min-h-[148px]">
              <div className="space-y-1.5">
                <span className="text-[13px] font-medium text-[#6E6E73]">Question Papers</span>
                <p className="text-[28px] font-semibold tracking-[-0.03em] text-[#0B0B0F] tabular-nums">
                  {questionPapers.length} {questionPapers.length === 1 ? 'Paper' : 'Papers'}
                </p>
              </div>
              <Link
                to="/question-papers"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:opacity-80 transition-opacity w-fit"
              >
                <span>Question Papers</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </Card>
          </section>

          {/* Today's Timetable */}
          <Card className="p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-baseline gap-2.5">
                <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#0B0B0F]">
                  Today&apos;s Timetable
                </h2>
                <span className="text-[13px] text-[#86868B]">{currentDay}</span>
              </div>
              <Link
                to="/timetable"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:opacity-80 transition-opacity"
              >
                <span>Full Timetable</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {todayClasses.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                {todayClasses.map((item, idx) => {
                  const isRunning = isPeriodRunning(item);
                  return (
                    <div
                      key={item._id || idx}
                      aria-current={isRunning ? 'time' : undefined}
                      className={`rounded-[20px] p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
                        isRunning
                          ? 'bg-accent-tint ring-1 ring-accent/25'
                          : 'bg-[#F5F5F7]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs tabular-nums ${
                              isRunning ? 'font-semibold text-accent' : 'font-medium text-[#86868B]'
                            }`}
                          >
                            {item.startTime} – {item.endTime}
                          </span>
                          {isRunning && (
                            <span className="px-2 py-0.5 rounded-full bg-accent text-white text-[10px] font-semibold leading-tight shrink-0">
                              Now
                            </span>
                          )}
                        </div>
                        <h3
                          className={`text-[15px] font-semibold tracking-[-0.015em] line-clamp-1 ${
                            isRunning ? 'text-[#0B0B0F]' : 'text-[#1D1D1F]'
                          }`}
                        >
                          {item.subject}
                        </h3>
                      </div>

                      <div
                        className={`flex items-center justify-between pt-2.5 border-t text-xs ${
                          isRunning ? 'border-accent/15' : 'border-black/[0.06]'
                        }`}
                      >
                        <span className="text-[#6E6E73] font-medium">{item.roomNumber || '—'}</span>
                        <span
                          className={`tabular-nums ${
                            isRunning ? 'text-accent font-medium' : 'text-[#86868B]'
                          }`}
                        >
                          Period {item.periodNumber}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-10 text-center text-[13px] text-[#86868B]">
                No classes scheduled for today.
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
};

export default Dashboard;
