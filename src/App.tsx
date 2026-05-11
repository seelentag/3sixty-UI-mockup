import { useEffect } from 'react';
import {
  LayoutDashboard,
  Map,
  Wrench,
  User,
  Settings,
  Users,
  Calculator,
} from 'lucide-react';
import { Routes, Route, useNavigate, useLocation, useParams, Navigate } from 'react-router-dom';
import AdminHub from './views/AdminHub';
import DispatchView from './views/DispatchView';
import TechnicianInterface from './views/TechnicianInterface';
import CustomerPortal from './views/CustomerPortal';
import CrmView from './views/CrmView';
import JobDetails from './views/JobDetails';
import QuoteBuilder from './views/QuoteBuilder';
import { useApp, type ViewMode } from './store/AppStore';

interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
}

const NAV_BY_MODE: Record<ViewMode, NavItem[]> = {
  admin: [
    { path: '/admin',    label: 'Admin Hub',     icon: <LayoutDashboard size={14}/> },
    { path: '/crm',      label: 'CRM',           icon: <Users size={14}/> },
    { path: '/quoting',  label: 'Quoting',       icon: <Calculator size={14}/> },
    { path: '/dispatch', label: 'Dispatch & Route', icon: <Map size={14}/> },
  ],
  tech: [
    { path: '/tech',     label: 'My Day',        icon: <Wrench size={14}/> },
  ],
  customer: [
    { path: '/customer', label: 'Customer Portal', icon: <User size={14}/> },
  ],
};

const ROLE_LABELS: Record<ViewMode, { initial: string; name: string }> = {
  admin:    { initial: 'A', name: 'Admin' },
  tech:     { initial: 'T', name: 'Technician' },
  customer: { initial: 'C', name: 'Customer' },
};

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;
  const { viewMode, setViewMode } = useApp();

  const navItems = NAV_BY_MODE[viewMode];

  // When switching modes, redirect to the first available route for that mode.
  useEffect(() => {
    const allowed = navItems.map(n => n.path);
    const isJobOrQuoteDetail = path.startsWith('/job') || path.startsWith('/quoting');
    if (isJobOrQuoteDetail && viewMode === 'admin') return;
    if (!allowed.some(p => path === p || path.startsWith(p + '/'))) {
      navigate(allowed[0], { replace: true });
    }
  }, [viewMode, navItems, path, navigate]);

  const handleOpenJob = (jobId: string) => navigate(`/job/${jobId}`);
  const handleCloseJob = () => navigate(-1);

  const role = ROLE_LABELS[viewMode];

  return (
    <div className="min-h-screen bg-bg-dark flex flex-col text-text-main font-sans selection:bg-white/20 selection:text-white">
      {/* Top Navigation */}
      <nav className="bg-bg-panel border-b border-border-subtle p-2 sticky top-0 z-50 flex items-center justify-between">
        <div className="flex items-center space-x-6 px-2">
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 bg-white rounded-sm flex items-center justify-center font-black text-bg-dark text-[10px] tracking-tight">
              3S
            </div>
            <span className="font-bold text-sm tracking-widest text-text-main uppercase">3Sixty</span>
          </div>

          <div className="flex space-x-1 border-l border-border-subtle pl-6">
            {navItems.map(item => (
              <NavButton
                key={item.path}
                active={path === item.path || path.startsWith(item.path + '/')}
                onClick={() => navigate(item.path)}
                icon={item.icon}
                label={item.label}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center px-4 gap-3 border-l border-border-subtle text-text-muted">
          <RoleSwitcher mode={viewMode} onChange={setViewMode} />
          <button className="hover:text-text-main transition-colors" title="Settings"><Settings size={16} /></button>
          <div className="flex items-center gap-2 pl-2 border-l border-border-subtle">
            <div className="w-6 h-6 bg-white/10 border border-white/20 rounded-full flex items-center justify-center text-[10px] font-bold text-white">{role.initial}</div>
            <span className="text-xs font-medium text-text-muted">{role.name}</span>
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 w-full p-4 overflow-hidden flex flex-col">
        <Routes>
          <Route path="/" element={<Navigate to={navItems[0].path} replace />} />
          <Route path="/admin"    element={<AdminHub />} />
          <Route path="/crm"      element={<CrmView onJobSelect={handleOpenJob} />} />
          <Route path="/quoting"  element={<QuoteBuilderWrapper />} />
          <Route path="/quoting/:jobId" element={<QuoteBuilderWrapper />} />
          <Route path="/dispatch" element={<DispatchView />} />
          <Route path="/tech"     element={<TechnicianInterface />} />
          <Route path="/customer" element={<CustomerPortal />} />
          <Route path="/job/:id"  element={<JobDetailsWrapper onClose={handleCloseJob} />} />
        </Routes>
      </main>
    </div>
  );
}

function RoleSwitcher({ mode, onChange }: { mode: ViewMode; onChange: (m: ViewMode) => void }) {
  const modes: { id: ViewMode; label: string }[] = [
    { id: 'admin',    label: 'Admin' },
    { id: 'tech',     label: 'Tech' },
    { id: 'customer', label: 'Customer' },
  ];
  return (
    <div className="flex border border-border-subtle rounded-sm overflow-hidden">
      {modes.map(m => (
        <button
          key={m.id}
          onClick={() => onChange(m.id)}
          className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors ${
            mode === m.id
              ? 'bg-white/10 text-white'
              : 'text-text-muted hover:text-text-main hover:bg-bg-card'
          }`}
          title={`View as ${m.label}`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

function JobDetailsWrapper({ onClose }: { onClose: () => void }) {
  const { id } = useParams();
  return <JobDetails jobId={id || ''} onClose={onClose} />;
}

function QuoteBuilderWrapper() {
  const { jobId } = useParams();
  return <QuoteBuilder initialJobId={jobId} />;
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center space-x-2 px-3 py-1.5 rounded-sm text-xs font-medium transition-all ${
        active
          ? 'bg-white/10 text-white border border-white/20'
          : 'text-text-muted hover:text-text-main hover:bg-bg-card border border-transparent'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export default App;
