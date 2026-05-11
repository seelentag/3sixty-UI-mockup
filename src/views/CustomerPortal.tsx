import { useState, useMemo } from 'react';
import type { ReactNode } from 'react';
import {
  Calendar, Gift, CreditCard, Clock, Sparkles, Link as LinkIcon, CheckCircle,
  Home, Wrench, Receipt, User, Bell, Send, Camera, MessageSquare,
  ChevronRight, ChevronLeft, MapPin, Phone, Mail, Edit3, X, Copy, Plus,
  ArrowRight, AlertCircle, Star, LogOut,
} from 'lucide-react';
import { useApp } from '../store/AppStore';
import { DEMO_TODAY, formatTime } from '../constants';
import { statusLabel, statusClass } from '../statusLabels';
import type { Customer, Job, Invoice, Communication, Contract, Service } from '../types';

type Tab = 'home' | 'service' | 'billing' | 'account';
type Screen = 'login' | 'otp' | 'portal' | 'booking';

const DEMO_CUSTOMER_ID = 'c1';

// ---- helpers ------------------------------------------------

function todayPlus(offsetDays: number): string {
  const d = new Date(DEMO_TODAY + 'T00:00:00');
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function daysBetween(a: string, b: string): number {
  const da = new Date(a + 'T00:00:00').getTime();
  const db = new Date(b + 'T00:00:00').getTime();
  return Math.round((db - da) / 86400000);
}

function fmtDate(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  if (!iso) return '—';
  return new Date(iso + 'T00:00:00').toLocaleDateString(undefined, opts);
}

// ---- main ---------------------------------------------------

export default function CustomerPortal() {
  const app = useApp();
  const customer = app.getCustomer(DEMO_CUSTOMER_ID) ?? app.customers[0];

  const [screen, setScreen] = useState<Screen>('login');
  const [tab, setTab] = useState<Tab>('home');

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');

  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [activeInvoiceId, setActiveInvoiceId] = useState<string | null>(null);
  const [rescheduleJobId, setRescheduleJobId] = useState<string | null>(null);
  const [editingAccount, setEditingAccount] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(curr => (curr === msg ? null : curr)), 2400);
  };

  const customerJobs = app.getJobsForCustomer(customer.id);
  const customerInvoices = app.getInvoicesForCustomer(customer.id);
  const contracts = app.getContractsForCustomer(customer.id);

  const upcoming = useMemo(() =>
    [...customerJobs]
      .filter(j => j.status === 'Scheduled' || j.status === 'Approved')
      .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))[0],
    [customerJobs]
  );

  const past = useMemo(() =>
    [...customerJobs]
      .filter(j => ['Serviced', 'Payment Sent', 'Payment Received'].includes(j.status))
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
    [customerJobs]
  );

  const outstanding = customerInvoices.filter(i => i.status === 'Sent' || i.status === 'Overdue');
  const outstandingTotal = outstanding.reduce((s, i) => s + i.amount, 0);

  // ---- mutations ------------------------------------------------

  const handleNewBooking = (params: NewBookingParams) => {
    const newJob: Job = {
      id: `j${Date.now().toString(36)}`,
      customerId: customer.id,
      status: params.kind === 'quote' ? 'Lead' : 'Scheduled',
      title: params.title,
      date: params.date,
      scheduledTime: params.time ?? null,
      estimatedTime: params.estimatedTime,
      actualTime: null,
      estimatedDriveTime: 30,
      actualDriveTime: null,
      price: params.price,
      assignedTo: null,
      type: params.urgency === 'flexible' ? 'Flexible' : 'Time-Sensitive',
      notes: params.notes,
      communications: params.notes
        ? [{ type: 'sms', direction: 'inbound', timestamp: new Date().toISOString(), content: params.notes }]
        : [],
    };
    app.addJob(newJob);
    showToast(params.kind === 'quote' ? 'Quote request submitted' : `Booked for ${fmtDate(params.date)}`);
    setScreen('portal');
    setTab(params.kind === 'quote' ? 'service' : 'home');
  };

  const handleReschedule = (jobId: string, date: string, time: string | null) => {
    app.scheduleJob(jobId, date, time);
    setRescheduleJobId(null);
    showToast(`Rescheduled to ${fmtDate(date)}`);
  };

  const handleSendMessage = (jobId: string, content: string) => {
    app.addCommunication(jobId, {
      type: 'sms',
      direction: 'inbound',
      timestamp: new Date().toISOString(),
      content,
    });
    setTimeout(() => {
      app.addCommunication(jobId, {
        type: 'sms',
        direction: 'outbound',
        timestamp: new Date().toISOString(),
        content: 'Thanks — we got your message and will follow up shortly.',
      });
    }, 1200);
  };

  const handlePayInvoice = (invoiceId: string) => {
    const inv = customerInvoices.find(i => i.id === invoiceId);
    if (!inv) return;
    app.upsertInvoice({ ...inv, status: 'Paid' });
    showToast(`Payment of $${inv.amount} confirmed`);
  };

  const handleApplyCredit = (invoiceId: string) => {
    const inv = customerInvoices.find(i => i.id === invoiceId);
    if (!inv || customer.creditBalance <= 0) return;
    const applied = Math.min(customer.creditBalance, inv.amount);
    const newAmount = inv.amount - applied;
    app.upsertInvoice({ ...inv, amount: newAmount, status: newAmount === 0 ? 'Paid' : inv.status });
    app.updateCustomer(customer.id, { creditBalance: customer.creditBalance - applied });
    showToast(`Applied $${applied} credit`);
  };

  const handleCopyReferral = async () => {
    try {
      await navigator.clipboard.writeText(customer.referralCode);
      showToast('Referral code copied');
    } catch {
      showToast('Could not copy');
    }
  };

  const handleSignOut = () => {
    setScreen('login');
    setPhone('');
    setOtp('');
    setTab('home');
  };

  // ---- screen routing -------------------------------------------

  if (screen === 'login' || screen === 'otp') {
    return (
      <LoginScreen
        screen={screen}
        phone={phone}
        otp={otp}
        setPhone={setPhone}
        setOtp={setOtp}
        onRequestOtp={() => phone && setScreen('otp')}
        onVerify={() => otp.length === 4 && setScreen('portal')}
        onCancel={() => setScreen('login')}
        onDemoSkip={() => setScreen('portal')}
      />
    );
  }

  if (screen === 'booking') {
    return (
      <BookingFlow
        services={app.services}
        onCancel={() => setScreen('portal')}
        onSubmit={handleNewBooking}
      />
    );
  }

  return (
    <div className="max-w-md mx-auto w-full h-full flex flex-col -mt-4 -mx-4 sm:mt-0 sm:mx-auto bg-bg-dark sm:border sm:border-border-subtle relative overflow-hidden">
      <PortalHeader
        customer={customer}
        outstandingCount={outstanding.length}
        onSignOut={handleSignOut}
      />
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {tab === 'home' && (
          <HomeTab
            customer={customer}
            upcoming={upcoming}
            past={past}
            outstanding={outstanding}
            outstandingTotal={outstandingTotal}
            contracts={contracts}
            onStartBooking={() => setScreen('booking')}
            onOpenJob={(id) => setActiveJobId(id)}
            onReschedule={(id) => setRescheduleJobId(id)}
            onGoTo={(t) => setTab(t)}
            onCopyReferral={handleCopyReferral}
          />
        )}
        {tab === 'service' && (
          <ServiceTab
            jobs={customerJobs}
            onOpenJob={(id) => setActiveJobId(id)}
            onStartBooking={() => setScreen('booking')}
          />
        )}
        {tab === 'billing' && (
          <BillingTab
            invoices={customerInvoices}
            customer={customer}
            jobs={customerJobs}
            onPay={handlePayInvoice}
            onApplyCredit={handleApplyCredit}
            onOpenInvoice={(id) => setActiveInvoiceId(id)}
          />
        )}
        {tab === 'account' && (
          <AccountTab
            customer={customer}
            onEdit={() => setEditingAccount(true)}
            onCopyReferral={handleCopyReferral}
            onSignOut={handleSignOut}
            showToast={showToast}
          />
        )}
      </div>
      <BottomTabs tab={tab} setTab={setTab} outstandingCount={outstanding.length} />

      {activeJobId && customerJobs.find(j => j.id === activeJobId) && (
        <JobDetailModal
          job={customerJobs.find(j => j.id === activeJobId)!}
          onClose={() => setActiveJobId(null)}
          onSendMessage={handleSendMessage}
          onReschedule={() => { setRescheduleJobId(activeJobId); setActiveJobId(null); }}
        />
      )}
      {rescheduleJobId && customerJobs.find(j => j.id === rescheduleJobId) && (
        <RescheduleModal
          job={customerJobs.find(j => j.id === rescheduleJobId)!}
          onCancel={() => setRescheduleJobId(null)}
          onConfirm={(d, t) => handleReschedule(rescheduleJobId, d, t)}
        />
      )}
      {activeInvoiceId && (() => {
        const inv = customerInvoices.find(i => i.id === activeInvoiceId);
        if (!inv) return null;
        const job = customerJobs.find(j => j.id === inv.jobId);
        return (
          <InvoiceModal
            invoice={inv}
            job={job}
            customer={customer}
            onClose={() => setActiveInvoiceId(null)}
            onPay={() => { handlePayInvoice(inv.id); setActiveInvoiceId(null); }}
            onApplyCredit={() => handleApplyCredit(inv.id)}
          />
        );
      })()}
      {editingAccount && (
        <AccountEditModal
          customer={customer}
          onCancel={() => setEditingAccount(false)}
          onSave={(patch) => {
            app.updateCustomer(customer.id, patch);
            setEditingAccount(false);
            showToast('Profile updated');
          }}
        />
      )}

      {toast && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-24 z-30 bg-text-main text-bg-dark px-4 py-2.5 rounded-md shadow-2xl text-xs font-bold flex items-center gap-2 whitespace-nowrap">
          <CheckCircle size={14} className="text-accent-green" />
          {toast}
        </div>
      )}
    </div>
  );
}

// ============================================================
// Login screen
// ============================================================

function LoginScreen(props: {
  screen: 'login' | 'otp';
  phone: string;
  otp: string;
  setPhone: (s: string) => void;
  setOtp: (s: string) => void;
  onRequestOtp: () => void;
  onVerify: () => void;
  onCancel: () => void;
  onDemoSkip: () => void;
}) {
  const { screen, phone, otp, setPhone, setOtp, onRequestOtp, onVerify, onCancel, onDemoSkip } = props;
  return (
    <div className="max-w-sm mx-auto mt-16 p-8 bg-bg-panel border border-border-subtle rounded-md shadow-2xl relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-1 bg-white" />
      <div className="w-14 h-14 bg-white rounded-md flex items-center justify-center font-black text-bg-dark text-xl mb-6 mx-auto tracking-tight">3S</div>
      <h2 className="text-2xl font-black text-center text-text-main mb-1 tracking-tight">
        {screen === 'login' ? 'Sign in' : 'Enter code'}
      </h2>
      <p className="text-center text-text-muted mb-8 text-xs">
        {screen === 'login'
          ? 'Use your mobile number to access your account.'
          : `We sent a 4-digit code to ${phone || 'your phone'}.`}
      </p>

      {screen === 'login' ? (
        <form onSubmit={(e) => { e.preventDefault(); onRequestOtp(); }} className="space-y-4">
          <input
            type="tel"
            placeholder="(555) 000-0000"
            className="w-full p-4 border border-border-subtle rounded-md bg-bg-dark text-center text-lg focus:border-text-main outline-none text-text-main transition-colors placeholder:text-border-focus"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            autoFocus
          />
          <button
            type="submit"
            disabled={!phone}
            className="w-full bg-white text-bg-dark font-bold py-3.5 rounded-md hover:bg-white/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Send code
          </button>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); onVerify(); }} className="space-y-4">
          <input
            type="text"
            inputMode="numeric"
            placeholder="0000"
            maxLength={4}
            className="w-full p-4 border border-border-subtle rounded-md bg-bg-dark text-center text-2xl tracking-[0.6em] pl-[0.6em] font-mono focus:border-text-main outline-none text-text-main transition-colors"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
            autoFocus
          />
          <button
            type="submit"
            disabled={otp.length !== 4}
            className="w-full bg-white text-bg-dark font-bold py-3.5 rounded-md hover:bg-white/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Verify
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="w-full text-text-muted text-xs font-medium py-2 hover:text-text-main transition-colors"
          >
            Use a different number
          </button>
        </form>
      )}

      <div className="mt-6 pt-4 border-t border-border-subtle">
        <button
          onClick={onDemoSkip}
          className="w-full text-[10px] uppercase tracking-widest font-bold text-text-muted hover:text-text-main transition-colors flex items-center justify-center gap-2"
        >
          <Sparkles size={12} /> Demo · skip sign-in
        </button>
      </div>
    </div>
  );
}

// ============================================================
// Header + Tabs
// ============================================================

function PortalHeader({ customer, outstandingCount, onSignOut }: {
  customer: Customer;
  outstandingCount: number;
  onSignOut: () => void;
}) {
  return (
    <div className="bg-bg-panel border-b border-border-subtle p-4 flex items-center justify-between sticky top-0 z-10">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 bg-bg-dark border border-border-subtle rounded-md flex items-center justify-center font-black text-text-main shrink-0">
          {customer.name.charAt(0)}
        </div>
        <div className="min-w-0">
          <div className="font-bold text-text-main leading-tight text-sm truncate">{customer.name}</div>
          <div className="text-[10px] text-text-muted truncate">{customer.contactName}</div>
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button className="p-2 text-text-muted hover:text-text-main transition-colors relative" title="Notifications">
          <Bell size={16} />
          {outstandingCount > 0 && (
            <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-accent-amber" />
          )}
        </button>
        <button onClick={onSignOut} className="p-2 text-text-muted hover:text-text-main transition-colors" title="Sign out">
          <LogOut size={16} />
        </button>
      </div>
    </div>
  );
}

function BottomTabs({ tab, setTab, outstandingCount }: {
  tab: Tab; setTab: (t: Tab) => void; outstandingCount: number;
}) {
  const tabs: { id: Tab; label: string; icon: ReactNode; badge?: number }[] = [
    { id: 'home',    label: 'Home',    icon: <Home size={18} /> },
    { id: 'service', label: 'Service', icon: <Wrench size={18} /> },
    { id: 'billing', label: 'Billing', icon: <Receipt size={18} />, badge: outstandingCount },
    { id: 'account', label: 'Account', icon: <User size={18} /> },
  ];
  return (
    <div className="bg-bg-panel border-t border-border-subtle grid grid-cols-4 sticky bottom-0 z-10">
      {tabs.map(t => (
        <button
          key={t.id}
          onClick={() => setTab(t.id)}
          className={`flex flex-col items-center gap-1 py-3 transition-colors relative ${
            tab === t.id ? 'text-text-main' : 'text-text-muted hover:text-text-main'
          }`}
        >
          {tab === t.id && <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-white rounded-full" />}
          <div className="relative">
            {t.icon}
            {!!t.badge && t.badge > 0 && (
              <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] bg-accent-amber text-bg-dark text-[9px] font-black rounded-full px-1 flex items-center justify-center">{t.badge}</span>
            )}
          </div>
          <span className="text-[10px] font-bold tracking-wider uppercase">{t.label}</span>
        </button>
      ))}
    </div>
  );
}

// ============================================================
// Home tab
// ============================================================

function HomeTab(props: {
  customer: Customer;
  upcoming: Job | undefined;
  past: Job[];
  outstanding: Invoice[];
  outstandingTotal: number;
  contracts: Contract[];
  onStartBooking: () => void;
  onOpenJob: (id: string) => void;
  onReschedule: (id: string) => void;
  onGoTo: (t: Tab) => void;
  onCopyReferral: () => void;
}) {
  const { customer, upcoming, past, outstanding, outstandingTotal, contracts, onStartBooking, onOpenJob, onReschedule, onGoTo, onCopyReferral } = props;

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  const daysAway = upcoming?.date ? daysBetween(DEMO_TODAY, upcoming.date) : null;
  const firstName = customer.contactName.split(' ')[0];

  return (
    <div className="p-4 space-y-4">
      <div>
        <p className="text-xs text-text-muted">{greeting},</p>
        <h1 className="text-xl font-black text-text-main">{firstName}</h1>
      </div>

      {outstandingTotal > 0 && (
        <button
          onClick={() => onGoTo('billing')}
          className="w-full bg-accent-amber/10 border border-accent-amber/30 rounded-md p-3 flex items-center justify-between hover:bg-accent-amber/20 transition-colors"
        >
          <div className="flex items-center gap-3">
            <AlertCircle className="text-accent-amber" size={18} />
            <div className="text-left">
              <p className="text-xs font-bold text-text-main">Balance due</p>
              <p className="text-[10px] text-text-muted">{outstanding.length} open invoice{outstanding.length !== 1 ? 's' : ''}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-base font-black text-accent-amber">${outstandingTotal}</span>
            <ChevronRight size={14} className="text-text-muted" />
          </div>
        </button>
      )}

      {upcoming ? (
        <div
          onClick={() => onOpenJob(upcoming.id)}
          className="cursor-pointer bg-gradient-to-br from-bg-panel to-bg-card border border-border-subtle rounded-md p-5 relative overflow-hidden hover:border-border-focus transition-colors"
        >
          <div className="absolute -right-6 -top-6 text-bg-dark/40 pointer-events-none">
            <Calendar size={140} />
          </div>
          <div className="relative">
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-sm border ${statusClass(upcoming.status)}`}>
                {statusLabel(upcoming.status)}
              </span>
              {daysAway !== null && daysAway >= 0 && (
                <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider">
                  {daysAway === 0 ? 'Today' : daysAway === 1 ? 'Tomorrow' : `In ${daysAway} days`}
                </span>
              )}
            </div>
            <h2 className="text-2xl font-black text-text-main leading-tight mb-1">{upcoming.title}</h2>
            <p className="text-text-muted text-sm mb-1">
              {fmtDate(upcoming.date, { weekday: 'long', month: 'short', day: 'numeric' })}
            </p>
            <p className="text-text-muted text-xs font-mono mb-5">
              {formatTime(upcoming.scheduledTime ?? null)} · ~{Math.round(upcoming.estimatedTime / 60 * 10) / 10}h
            </p>
            <div className="flex gap-2">
              <button
                onClick={(e) => { e.stopPropagation(); onReschedule(upcoming.id); }}
                className="flex-1 bg-bg-dark border border-border-subtle text-text-main py-2.5 rounded-md text-xs font-bold uppercase tracking-wider hover:border-white/30 transition-colors"
              >
                Reschedule
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onOpenJob(upcoming.id); }}
                className="flex-1 bg-white text-bg-dark py-2.5 rounded-md text-xs font-bold uppercase tracking-wider hover:bg-white/90 transition-colors flex items-center justify-center gap-1"
              >
                Details <ArrowRight size={12} />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          onClick={onStartBooking}
          className="w-full bg-bg-panel border border-dashed border-border-focus rounded-md p-8 text-center hover:border-white/30 transition-colors group"
        >
          <Calendar size={28} className="text-text-muted mx-auto mb-3 group-hover:text-text-main transition-colors" />
          <p className="text-sm font-bold text-text-main mb-1">No upcoming visits</p>
          <p className="text-xs text-text-muted">Tap to book your next service</p>
        </button>
      )}

      <div className="grid grid-cols-3 gap-2">
        <QuickAction icon={<Plus size={16} />} label="Book" onClick={onStartBooking} />
        <QuickAction icon={<CreditCard size={16} />} label="Pay" onClick={() => onGoTo('billing')} />
        <QuickAction icon={<Gift size={16} />} label="Refer" onClick={onCopyReferral} />
      </div>

      {contracts.length > 0 && (
        <div className="bg-bg-panel border border-border-subtle rounded-md p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Star className="text-text-main" size={14} />
              <h3 className="font-bold text-text-main text-xs uppercase tracking-wider">Active Plan</h3>
            </div>
            <span className="text-[10px] text-accent-green font-bold uppercase tracking-wider">{contracts[0].status}</span>
          </div>
          <div className="text-text-main font-bold text-sm mb-1">{contracts[0].title}</div>
          <div className="text-xs text-text-muted mb-3">{contracts[0].frequency} · ${contracts[0].value}/yr</div>
          {contracts[0].nextRunDate && (
            <div className="bg-bg-dark border border-border-subtle rounded-md p-2.5 flex items-center justify-between">
              <span className="text-[10px] text-text-muted uppercase tracking-wider font-bold">Next visit</span>
              <span className="text-xs font-bold text-text-main">
                {fmtDate(contracts[0].nextRunDate, { weekday: 'short', month: 'short', day: 'numeric' })}
              </span>
            </div>
          )}
        </div>
      )}

      {past.length > 0 && (
        <div className="bg-bg-panel border border-border-subtle rounded-md p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-text-main text-xs uppercase tracking-wider">Recent visits</h3>
            <button onClick={() => onGoTo('service')} className="text-[10px] text-text-main font-bold uppercase tracking-wider hover:underline">See all</button>
          </div>
          <div className="space-y-2">
            {past.slice(0, 3).map(j => (
              <button
                key={j.id}
                onClick={() => onOpenJob(j.id)}
                className="w-full bg-bg-dark border border-border-subtle rounded-md p-3 flex items-center justify-between hover:border-border-focus transition-colors text-left"
              >
                <div>
                  <div className="font-bold text-text-main text-sm">{j.title}</div>
                  <div className="text-[10px] text-text-muted">{fmtDate(j.date)}</div>
                </div>
                <ChevronRight size={14} className="text-text-muted" />
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        onClick={() => onGoTo('account')}
        className="w-full bg-bg-panel border border-border-subtle rounded-md p-4 flex items-center gap-4 hover:border-border-focus transition-colors text-left"
      >
        <div className="w-10 h-10 bg-bg-dark border border-border-subtle rounded-md flex items-center justify-center shrink-0">
          <Gift className="text-text-main" size={18} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-text-main">Give $25, Get $25</p>
          <p className="text-[10px] text-text-muted">Share your code with friends</p>
        </div>
        <span className="text-[10px] uppercase tracking-wider font-bold text-text-main flex items-center gap-1">
          Share <ArrowRight size={11} />
        </span>
      </button>
    </div>
  );
}

function QuickAction({ icon, label, onClick }: {
  icon: ReactNode; label: string; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group bg-bg-panel border border-border-subtle rounded-md p-3 flex flex-col items-center gap-1.5 hover:border-border-focus transition-colors"
    >
      <div className="w-9 h-9 bg-bg-dark border border-border-subtle rounded-md flex items-center justify-center text-text-main group-hover:border-white/30 transition-colors">
        {icon}
      </div>
      <span className="text-[10px] font-bold uppercase tracking-wider text-text-main">{label}</span>
    </button>
  );
}

// ============================================================
// Service tab
// ============================================================

function ServiceTab({ jobs, onOpenJob, onStartBooking }: {
  jobs: Job[];
  onOpenJob: (id: string) => void;
  onStartBooking: () => void;
}) {
  const [filter, setFilter] = useState<'upcoming' | 'past' | 'all'>('upcoming');

  const filtered = useMemo(() => {
    const sorted = [...jobs].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
    if (filter === 'upcoming') return sorted.filter(j => ['Lead', 'Quote', 'Approved', 'Scheduled'].includes(j.status));
    if (filter === 'past') return sorted.filter(j => ['Serviced', 'Payment Sent', 'Payment Received'].includes(j.status));
    return sorted;
  }, [jobs, filter]);

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-text-main">Service</h1>
        <button
          onClick={onStartBooking}
          className="bg-white text-bg-dark px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1 hover:bg-white/90 transition-colors uppercase tracking-wider"
        >
          <Plus size={12} /> New
        </button>
      </div>

      <div className="flex gap-1 p-1 bg-bg-panel border border-border-subtle rounded-md">
        {(['upcoming', 'past', 'all'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`flex-1 py-1.5 rounded-sm text-[11px] font-bold uppercase tracking-wider transition-colors ${
              filter === f ? 'bg-bg-dark text-text-main border border-border-focus' : 'text-text-muted hover:text-text-main'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12 bg-bg-panel border border-dashed border-border-subtle rounded-md">
          <Wrench className="text-text-muted mx-auto mb-3" size={28} />
          <p className="text-sm font-bold text-text-main mb-1">Nothing here yet</p>
          <p className="text-xs text-text-muted mb-4">
            {filter === 'upcoming' ? 'No scheduled or pending visits' : filter === 'past' ? 'No completed services yet' : 'No service requests'}
          </p>
          <button onClick={onStartBooking} className="text-xs text-text-main font-bold hover:underline">
            Book your first service
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(j => <ServiceCard key={j.id} job={j} onClick={() => onOpenJob(j.id)} />)}
        </div>
      )}
    </div>
  );
}

function ServiceCard({ job, onClick }: { job: Job; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full bg-bg-panel border border-border-subtle rounded-md p-4 hover:border-border-focus transition-colors text-left">
      <div className="flex items-center justify-between mb-2">
        <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-sm border ${statusClass(job.status)}`}>
          {statusLabel(job.status)}
        </span>
        <span className="text-xs font-bold text-text-main">${job.price}</span>
      </div>
      <div className="font-bold text-text-main mb-1">{job.title}</div>
      <div className="flex items-center gap-3 text-[11px] text-text-muted">
        <span className="flex items-center gap-1">
          <Calendar size={11} />
          {fmtDate(job.date)}
        </span>
        {job.scheduledTime && (
          <span className="flex items-center gap-1">
            <Clock size={11} />
            {formatTime(job.scheduledTime)}
          </span>
        )}
      </div>
    </button>
  );
}

// ============================================================
// Billing tab
// ============================================================

function BillingTab({ invoices, customer, jobs, onPay, onApplyCredit, onOpenInvoice }: {
  invoices: Invoice[];
  customer: Customer;
  jobs: Job[];
  onPay: (id: string) => void;
  onApplyCredit: (id: string) => void;
  onOpenInvoice: (id: string) => void;
}) {
  const outstanding = invoices.filter(i => i.status === 'Sent' || i.status === 'Overdue');
  const paid = invoices.filter(i => i.status === 'Paid').sort((a, b) => b.issueDate.localeCompare(a.issueDate));
  const total = outstanding.reduce((s, i) => s + i.amount, 0);

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-black text-text-main">Billing</h1>

      <div className="bg-bg-panel border border-border-subtle rounded-md p-5">
        <p className="text-[10px] text-text-muted font-bold uppercase tracking-widest mb-2">Outstanding balance</p>
        <p className="text-4xl font-black text-text-main mb-4">${total}</p>
        {total > 0 ? (
          <div className="flex gap-2">
            <button
              onClick={() => outstanding.forEach(i => onPay(i.id))}
              className="flex-1 bg-accent-green text-bg-dark font-bold py-2.5 rounded-md hover:bg-green-500 transition-colors text-xs uppercase tracking-wider"
            >
              Pay all
            </button>
            {customer.creditBalance > 0 && (
              <button
                onClick={() => outstanding[0] && onApplyCredit(outstanding[0].id)}
                className="flex-1 bg-bg-dark border border-border-subtle text-text-main font-bold py-2.5 rounded-md hover:border-border-focus transition-colors text-xs uppercase tracking-wider"
              >
                Apply credit
              </button>
            )}
          </div>
        ) : (
          <div className="text-xs text-accent-green flex items-center gap-2"><CheckCircle size={14} /> All caught up</div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="bg-bg-panel border border-border-subtle rounded-md p-4">
          <div className="flex items-center gap-2 mb-2">
            <Gift size={12} className="text-text-main" />
            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider">Credit</span>
          </div>
          <p className="text-2xl font-black text-text-main">${customer.creditBalance}</p>
        </div>
        <div className="bg-bg-panel border border-border-subtle rounded-md p-4">
          <div className="flex items-center gap-2 mb-2">
            <CreditCard size={12} className="text-text-muted" />
            <span className="text-[10px] text-text-muted font-bold uppercase tracking-wider">Card</span>
          </div>
          <p className="text-sm font-bold text-text-main font-mono">•••• 4242</p>
        </div>
      </div>

      {outstanding.length > 0 && (
        <div className="bg-bg-panel border border-border-subtle rounded-md p-4">
          <h3 className="font-bold text-text-main text-xs uppercase tracking-wider mb-3">Open invoices</h3>
          <div className="space-y-2">
            {outstanding.map(inv => {
              const job = jobs.find(j => j.id === inv.jobId);
              return (
                <div key={inv.id} className="bg-bg-dark border border-border-subtle rounded-md p-3 flex items-center justify-between gap-2">
                  <button onClick={() => onOpenInvoice(inv.id)} className="text-left flex-1 min-w-0">
                    <div className="font-bold text-text-main text-sm truncate">{job?.title ?? inv.id}</div>
                    <div className="text-[10px] text-text-muted">Due {fmtDate(inv.dueDate)}</div>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-text-main text-sm">${inv.amount}</span>
                    <button
                      onClick={() => onPay(inv.id)}
                      className="bg-accent-green text-bg-dark px-3 py-1.5 rounded-md text-[10px] font-black uppercase tracking-wider hover:bg-green-500 transition-colors"
                    >
                      Pay
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {paid.length > 0 && (
        <div className="bg-bg-panel border border-border-subtle rounded-md p-4">
          <h3 className="font-bold text-text-main text-xs uppercase tracking-wider mb-3">History</h3>
          <div className="space-y-2">
            {paid.map(inv => {
              const job = jobs.find(j => j.id === inv.jobId);
              return (
                <button
                  key={inv.id}
                  onClick={() => onOpenInvoice(inv.id)}
                  className="w-full bg-bg-dark border border-border-subtle rounded-md p-3 flex items-center justify-between hover:border-border-focus transition-colors text-left"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-bold text-text-main text-sm truncate">{job?.title ?? inv.id}</div>
                    <div className="text-[10px] text-text-muted">Paid {fmtDate(inv.issueDate)}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-text-muted text-sm">${inv.amount}</span>
                    <CheckCircle size={14} className="text-accent-green" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// Account tab
// ============================================================

function AccountTab({ customer, onEdit, onCopyReferral, onSignOut, showToast }: {
  customer: Customer;
  onEdit: () => void;
  onCopyReferral: () => void;
  onSignOut: () => void;
  showToast: (m: string) => void;
}) {
  const [marketingOk, setMarketingOk] = useState(true);
  const [smsOk, setSmsOk] = useState(true);

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-black text-text-main">Account</h1>

      <div className="bg-bg-panel border border-border-subtle rounded-md p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-text-main text-xs uppercase tracking-wider">Profile</h3>
          <button onClick={onEdit} className="text-[10px] text-text-main font-bold uppercase tracking-wider flex items-center gap-1 hover:underline">
            <Edit3 size={11} /> Edit
          </button>
        </div>
        <div className="space-y-1">
          <Field icon={<User size={12} />} label="Name" value={customer.contactName} />
          <Field icon={<Phone size={12} />} label="Phone" value={customer.phone} />
          {customer.email && <Field icon={<Mail size={12} />} label="Email" value={customer.email} />}
          <Field icon={<MapPin size={12} />} label="Address" value={customer.address} />
        </div>
      </div>

      {customer.sites && customer.sites.length > 0 && (
        <div className="bg-bg-panel border border-border-subtle rounded-md p-4">
          <h3 className="font-bold text-text-main text-xs uppercase tracking-wider mb-3">Service locations</h3>
          <div className="space-y-2">
            {customer.sites.map(s => (
              <div key={s.id} className="bg-bg-dark border border-border-subtle rounded-md p-3">
                <div className="font-bold text-text-main text-sm">{s.label}</div>
                <div className="text-[11px] text-text-muted">{s.address}</div>
                {s.gateCode && <div className="text-[10px] text-text-muted mt-1 font-mono">Gate · {s.gateCode}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-bg-panel border border-border-subtle rounded-md p-4">
        <div className="flex items-center gap-2 mb-3">
          <Gift className="text-text-main" size={14} />
          <h3 className="font-bold text-text-main text-xs uppercase tracking-wider">Referrals</h3>
        </div>
        <p className="text-xs text-text-muted mb-3">Give friends $25 off and earn $25 credit when they book.</p>
        <div className="flex gap-2 mb-3">
          <div className="flex-1 bg-bg-dark border border-border-subtle rounded-md px-3 py-2 font-mono text-sm font-bold text-text-main flex items-center justify-between">
            <span>{customer.referralCode}</span>
            <LinkIcon size={12} className="text-text-muted" />
          </div>
          <button onClick={onCopyReferral} className="bg-white text-bg-dark px-4 rounded-md font-bold text-xs uppercase tracking-wider hover:bg-white/90 transition-colors flex items-center gap-1">
            <Copy size={12} /> Copy
          </button>
        </div>
        <div className="flex justify-between text-[11px] pt-3 border-t border-border-subtle">
          <span className="text-text-muted">Balance earned</span>
          <span className="font-bold text-text-main">${customer.creditBalance}</span>
        </div>
      </div>

      <div className="bg-bg-panel border border-border-subtle rounded-md p-4 space-y-3">
        <h3 className="font-bold text-text-main text-xs uppercase tracking-wider">Notifications</h3>
        <Toggle label="Service reminders (SMS)" checked={smsOk} onChange={setSmsOk} />
        <Toggle label="Promotions & news" checked={marketingOk} onChange={setMarketingOk} />
      </div>

      <div className="bg-bg-panel border border-border-subtle rounded-md p-4 space-y-2">
        <h3 className="font-bold text-text-main text-xs uppercase tracking-wider mb-2">Support</h3>
        <button
          onClick={() => showToast('Opening chat…')}
          className="w-full text-left bg-bg-dark border border-border-subtle rounded-md p-3 flex items-center justify-between hover:border-border-focus transition-colors"
        >
          <div className="flex items-center gap-3">
            <MessageSquare size={14} className="text-text-main" />
            <span className="text-sm font-bold text-text-main">Chat with us</span>
          </div>
          <ChevronRight size={14} className="text-text-muted" />
        </button>
        <button
          onClick={() => showToast('Calling support…')}
          className="w-full text-left bg-bg-dark border border-border-subtle rounded-md p-3 flex items-center justify-between hover:border-border-focus transition-colors"
        >
          <div className="flex items-center gap-3">
            <Phone size={14} className="text-text-main" />
            <span className="text-sm font-bold text-text-main">Call us</span>
          </div>
          <ChevronRight size={14} className="text-text-muted" />
        </button>
      </div>

      <button
        onClick={onSignOut}
        className="w-full bg-bg-panel border border-border-subtle text-accent-red font-bold py-3 rounded-md text-xs uppercase tracking-wider hover:border-accent-red/50 transition-colors flex items-center justify-center gap-2"
      >
        <LogOut size={14} /> Sign out
      </button>

      <p className="text-center text-[10px] text-text-muted pt-2">3Sixty Window Washing · v1.0</p>
    </div>
  );
}

function Field({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 py-1.5">
      <div className="w-6 h-6 bg-bg-dark border border-border-subtle rounded-md flex items-center justify-center text-text-muted shrink-0 mt-0.5">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[10px] text-text-muted uppercase tracking-wider font-bold">{label}</div>
        <div className="text-sm text-text-main break-words">{value}</div>
      </div>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!checked)} className="w-full flex items-center justify-between">
      <span className="text-sm text-text-main">{label}</span>
      <span className={`relative inline-flex w-9 h-5 rounded-full transition-colors ${checked ? 'bg-white' : 'bg-bg-dark border border-border-subtle'}`}>
        <span className={`absolute top-0.5 w-4 h-4 rounded-full transition-all ${checked ? 'left-[18px] bg-bg-dark' : 'left-0.5 bg-text-muted'}`} />
      </span>
    </button>
  );
}

// ============================================================
// Booking flow
// ============================================================

type NewBookingParams = {
  kind: 'quote' | 'job';
  title: string;
  date: string;
  time: string | null;
  estimatedTime: number;
  price: number;
  urgency: 'flexible' | 'time-sensitive';
  notes: string;
};

function BookingFlow({ services, onCancel, onSubmit }: {
  services: Service[];
  onCancel: () => void;
  onSubmit: (p: NewBookingParams) => void;
}) {
  const [step, setStep] = useState(1);
  const [kind, setKind] = useState<'quote' | 'job' | null>(null);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [urgency, setUrgency] = useState<'flexible' | 'time-sensitive' | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [notes, setNotes] = useState('');

  const service = services.find(s => s.id === serviceId);

  const days = useMemo(() => {
    const out: { date: string; full: boolean }[] = [];
    for (let i = 2; i < 14; i++) {
      out.push({ date: todayPlus(i), full: i === 5 || i === 9 });
    }
    return out;
  }, []);

  const times = ['08:00', '10:00', '12:00', '14:00', '16:00'];

  const back = () => {
    if (step > 1) setStep(step - 1);
    else onCancel();
  };

  const canContinue = (() => {
    if (step === 1) return !!kind;
    if (step === 2) return !!serviceId;
    if (step === 3) return !!urgency && !!date && (urgency === 'flexible' || !!time);
    return true;
  })();

  const submit = () => {
    if (!kind || !service || !urgency || !date) return;
    onSubmit({
      kind,
      title: service.name,
      date,
      time: urgency === 'time-sensitive' ? time : null,
      estimatedTime: service.estimatedDuration,
      price: service.basePrice,
      urgency,
      notes,
    });
  };

  return (
    <div className="max-w-md mx-auto w-full h-full flex flex-col -mt-4 -mx-4 sm:mt-0 sm:mx-auto bg-bg-dark sm:border sm:border-border-subtle">
      <div className="bg-bg-panel p-4 border-b border-border-subtle flex items-center justify-between sticky top-0 z-10">
        <button onClick={back} className="text-text-muted hover:text-text-main transition-colors flex items-center gap-1 text-xs font-bold uppercase tracking-wider">
          <ChevronLeft size={14} /> Back
        </button>
        <div className="font-bold text-text-main text-sm">New Service Request</div>
        <div className="w-12" />
      </div>

      <div className="px-4 pt-4">
        <div className="flex gap-1.5">
          {[1, 2, 3, 4].map(s => (
            <div key={s} className={`h-1 flex-1 rounded-full transition-colors ${step >= s ? 'bg-white' : 'bg-border-subtle'}`} />
          ))}
        </div>
        <p className="text-[10px] text-text-muted mt-2 uppercase tracking-widest font-bold">Step {step} of 4</p>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-xl font-black text-text-main">What do you need?</h2>
            <div className="space-y-2">
              <BigChoice
                selected={kind === 'job'}
                onClick={() => { setKind('job'); setStep(2); }}
                icon={<Calendar className="text-text-main" size={20} />}
                title="Book a service"
                desc="I know what I need. Schedule it."
              />
              <BigChoice
                selected={kind === 'quote'}
                onClick={() => { setKind('quote'); setStep(2); }}
                icon={<MessageSquare className="text-text-main" size={20} />}
                title="Request a quote"
                desc="Tell me the price first."
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-xl font-black text-text-main">Which service?</h2>
            <div className="space-y-2">
              {services.map(s => (
                <button
                  key={s.id}
                  onClick={() => { setServiceId(s.id); setStep(3); }}
                  className={`w-full text-left p-4 rounded-md border transition-colors flex items-center justify-between ${
                    serviceId === s.id ? 'bg-bg-card border-white/40' : 'bg-bg-panel border-border-subtle hover:border-border-focus'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-text-main text-sm">{s.name}</div>
                    <div className="text-[10px] text-text-muted uppercase tracking-wider">{s.category} · {s.estimatedDuration} min</div>
                  </div>
                  <div className="text-right shrink-0 ml-3">
                    <div className="text-[10px] text-text-muted">from</div>
                    <div className="font-black text-text-main">${s.basePrice}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-xl font-black text-text-main">When works best?</h2>
            <div className="space-y-2">
              <BigChoice
                selected={urgency === 'flexible'}
                onClick={() => setUrgency('flexible')}
                icon={<Sparkles className="text-text-main" size={18} />}
                title="Flexible"
                desc="Optimize my visit into your route — saves money."
                badge="Recommended"
              />
              <BigChoice
                selected={urgency === 'time-sensitive'}
                onClick={() => setUrgency('time-sensitive')}
                icon={<Clock className="text-text-muted" size={18} />}
                title="Specific window"
                desc="I need it at a particular time."
              />
            </div>

            <div>
              <p className="text-[10px] uppercase tracking-widest font-bold text-text-muted mb-2">Pick a day</p>
              <div className="grid grid-cols-4 gap-1.5">
                {days.map(d => (
                  <button
                    key={d.date}
                    disabled={d.full}
                    onClick={() => setDate(d.date)}
                    className={`py-3 rounded-md border text-xs font-bold flex flex-col items-center transition-colors ${
                      d.full
                        ? 'bg-bg-dark border-accent-red/20 text-text-muted opacity-40 cursor-not-allowed'
                        : date === d.date
                          ? 'bg-white border-white text-bg-dark'
                          : 'bg-bg-panel border-border-subtle text-text-main hover:border-white/30'
                    }`}
                  >
                    <span className="text-[9px] uppercase opacity-70">{fmtDate(d.date, { weekday: 'short' })}</span>
                    <span>{fmtDate(d.date, { day: 'numeric' })}</span>
                    {d.full && <span className="text-[8px] text-accent-red mt-0.5">Full</span>}
                  </button>
                ))}
              </div>
            </div>

            {urgency === 'time-sensitive' && date && (
              <div>
                <p className="text-[10px] uppercase tracking-widest font-bold text-text-muted mb-2">Pick a time</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {times.map(t => (
                    <button
                      key={t}
                      onClick={() => setTime(t)}
                      className={`py-2.5 rounded-md border text-xs font-bold transition-colors ${
                        time === t
                          ? 'bg-white border-white text-bg-dark'
                          : 'bg-bg-panel border-border-subtle text-text-main hover:border-white/30'
                      }`}
                    >
                      {formatTime(t)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              disabled={!canContinue}
              onClick={() => setStep(4)}
              className="w-full bg-white text-bg-dark font-bold py-3 rounded-md hover:bg-white/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-xs uppercase tracking-wider"
            >
              Continue
            </button>
          </div>
        )}

        {step === 4 && service && (
          <div className="space-y-4">
            <h2 className="text-xl font-black text-text-main">Review</h2>

            <div className="bg-bg-panel border border-border-subtle rounded-md p-4 space-y-1">
              <Row label="Type" value={kind === 'quote' ? 'Quote request' : 'Booking'} />
              <Row label="Service" value={service.name} />
              <Row label="Day" value={fmtDate(date, { weekday: 'long', month: 'short', day: 'numeric' })} />
              <Row label="Time" value={urgency === 'flexible' ? 'Flexible' : (time ? formatTime(time) : '—')} />
              <Row label="Estimate" value={`~${service.estimatedDuration} min`} />
              <Row label={kind === 'quote' ? 'Est. cost' : 'Total'} value={`$${service.basePrice}`} highlight />
            </div>

            <div>
              <label className="text-[10px] uppercase tracking-widest font-bold text-text-muted">Notes for our team</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
                placeholder="Anything we should know? Gate codes, pets, problem spots…"
                className="w-full mt-2 p-3 bg-bg-panel border border-border-subtle rounded-md text-sm text-text-main outline-none focus:border-text-main placeholder:text-border-focus resize-none"
              />
            </div>

            <button
              onClick={submit}
              className="w-full bg-white text-bg-dark font-black py-3.5 rounded-md hover:bg-white/90 transition-colors text-sm uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <CheckCircle size={16} className="text-accent-green" />
              {kind === 'quote' ? 'Request quote' : 'Confirm booking'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function BigChoice({ selected, onClick, icon, title, desc, badge }: {
  selected: boolean;
  onClick: () => void;
  icon: ReactNode;
  title: string;
  desc: string;
  badge?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-4 rounded-md border transition-colors flex items-start gap-3 relative overflow-hidden ${
        selected ? 'bg-bg-card border-white/40' : 'bg-bg-panel border-border-subtle hover:border-border-focus'
      }`}
    >
      {badge && (
        <span className="absolute top-0 right-0 bg-white text-bg-dark text-[9px] font-bold px-2 py-0.5 uppercase tracking-widest rounded-bl-md">{badge}</span>
      )}
      <div className="w-10 h-10 bg-bg-dark border border-border-subtle rounded-md flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0 pt-0.5">
        <div className="font-bold text-text-main mb-0.5">{title}</div>
        <div className="text-[11px] text-text-muted leading-relaxed">{desc}</div>
      </div>
    </button>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex justify-between items-center py-1.5 border-b border-border-subtle last:border-b-0">
      <span className="text-[11px] text-text-muted uppercase tracking-wider font-bold">{label}</span>
      <span className={`text-sm font-bold ${highlight ? 'text-accent-green' : 'text-text-main'}`}>{value}</span>
    </div>
  );
}

// ============================================================
// Modals
// ============================================================

function Modal({ children, onClose, title }: { children: ReactNode; onClose: () => void; title: string }) {
  return (
    <div className="absolute inset-0 z-20 bg-bg-dark/80 backdrop-blur-sm flex flex-col">
      <div className="bg-bg-panel border-b border-border-subtle p-4 flex items-center justify-between shrink-0">
        <div className="font-bold text-text-main text-sm">{title}</div>
        <button onClick={onClose} className="p-1 text-text-muted hover:text-text-main transition-colors">
          <X size={16} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {children}
      </div>
    </div>
  );
}

function JobDetailModal({ job, onClose, onSendMessage, onReschedule }: {
  job: Job;
  onClose: () => void;
  onSendMessage: (jobId: string, content: string) => void;
  onReschedule: () => void;
}) {
  const [draft, setDraft] = useState('');

  const send = () => {
    const content = draft.trim();
    if (!content) return;
    onSendMessage(job.id, content);
    setDraft('');
  };

  const canReschedule = job.status === 'Scheduled' || job.status === 'Approved';

  const timeline = useMemo<{ label: string; date: string | null; done: boolean }[]>(() => {
    const completed = (s: string) => ['Quote', 'Approved', 'Scheduled', 'Serviced', 'Payment Sent', 'Payment Received'].includes(s);
    const approved = (s: string) => ['Approved', 'Scheduled', 'Serviced', 'Payment Sent', 'Payment Received'].includes(s);
    const scheduled = (s: string) => ['Scheduled', 'Serviced', 'Payment Sent', 'Payment Received'].includes(s);
    const serviced = (s: string) => ['Serviced', 'Payment Sent', 'Payment Received'].includes(s);
    return [
      { label: 'Request received', date: null, done: true },
      { label: 'Quote provided',   date: null, done: completed(job.status) },
      { label: 'Approved',         date: null, done: approved(job.status) },
      { label: 'Scheduled',        date: job.date, done: scheduled(job.status) },
      { label: 'Serviced',         date: null, done: serviced(job.status) },
      { label: 'Paid',             date: null, done: job.status === 'Payment Received' },
    ];
  }, [job]);

  return (
    <Modal onClose={onClose} title="Visit detail">
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-sm border ${statusClass(job.status)}`}>
            {statusLabel(job.status)}
          </span>
          <span className="font-bold text-text-main">${job.price}</span>
        </div>

        <div>
          <h2 className="text-xl font-black text-text-main mb-1">{job.title}</h2>
          <p className="text-text-muted text-sm">
            {fmtDate(job.date, { weekday: 'long', month: 'short', day: 'numeric' })}
            {job.scheduledTime ? ` · ${formatTime(job.scheduledTime)}` : ''}
          </p>
        </div>

        {canReschedule && (
          <div className="flex gap-2">
            <button
              onClick={onReschedule}
              className="flex-1 bg-bg-panel border border-border-subtle text-text-main py-2.5 rounded-md text-xs font-bold uppercase tracking-wider hover:border-white/30 transition-colors"
            >
              Reschedule
            </button>
            <button
              onClick={onClose}
              className="flex-1 bg-white text-bg-dark py-2.5 rounded-md text-xs font-bold uppercase tracking-wider hover:bg-white/90 transition-colors"
            >
              Close
            </button>
          </div>
        )}

        <div className="bg-bg-panel border border-border-subtle rounded-md p-4">
          <h3 className="font-bold text-text-main text-xs uppercase tracking-wider mb-3">Progress</h3>
          <div className="space-y-2">
            {timeline.map((t, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 border ${
                  t.done ? 'bg-accent-green text-bg-dark border-accent-green' : 'bg-bg-dark text-text-muted border-border-subtle'
                }`}>
                  {t.done ? '✓' : i + 1}
                </div>
                <div className="flex-1 flex items-center justify-between">
                  <span className={`text-xs ${t.done ? 'text-text-main font-bold' : 'text-text-muted'}`}>{t.label}</span>
                  {t.date && <span className="text-[10px] text-text-muted">{fmtDate(t.date)}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {job.notes && (
          <div className="bg-bg-panel border border-border-subtle rounded-md p-4">
            <h3 className="font-bold text-text-main text-xs uppercase tracking-wider mb-2">Notes</h3>
            <p className="text-xs text-text-muted leading-relaxed whitespace-pre-wrap">{job.notes}</p>
          </div>
        )}

        {job.photos && job.photos.length > 0 && (
          <div className="bg-bg-panel border border-border-subtle rounded-md p-4">
            <h3 className="font-bold text-text-main text-xs uppercase tracking-wider mb-3">Photos</h3>
            <div className="grid grid-cols-3 gap-2">
              {job.photos.map(p => (
                <div key={p.id} className="aspect-square bg-bg-dark border border-border-subtle rounded-md flex items-center justify-center">
                  <Camera size={18} className="text-text-muted" />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-bg-panel border border-border-subtle rounded-md p-4">
          <h3 className="font-bold text-text-main text-xs uppercase tracking-wider mb-3">Messages</h3>
          <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar mb-3 pr-1">
            {(job.communications ?? []).length === 0 ? (
              <p className="text-xs text-text-muted italic text-center py-2">No messages yet — say hi!</p>
            ) : (
              job.communications.map((c: Communication, i: number) => (
                <div
                  key={i}
                  className={`p-2.5 rounded-md max-w-[85%] text-xs ${
                    c.direction === 'outbound'
                      ? 'bg-bg-dark border border-border-subtle text-text-main mr-auto'
                      : 'bg-white/10 border border-white/20 text-text-main ml-auto'
                  }`}
                >
                  <p className="leading-relaxed">{c.content}</p>
                  <p className="text-[9px] text-text-muted mt-1">
                    {new Date(c.timestamp).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </p>
                </div>
              ))
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
              placeholder="Send a message…"
              className="flex-1 bg-bg-dark border border-border-subtle rounded-md px-3 py-2 text-sm text-text-main outline-none focus:border-text-main placeholder:text-border-focus"
            />
            <button
              onClick={send}
              disabled={!draft.trim()}
              className="bg-white text-bg-dark px-3 rounded-md hover:bg-white/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
            >
              <Send size={14} />
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function RescheduleModal({ job, onCancel, onConfirm }: {
  job: Job;
  onCancel: () => void;
  onConfirm: (date: string, time: string | null) => void;
}) {
  const [date, setDate] = useState<string | null>(job.date);
  const [time, setTime] = useState<string | null>(job.scheduledTime ?? null);

  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ date: todayPlus(i + 1) })), []);
  const times = ['08:00', '10:00', '12:00', '14:00', '16:00'];

  return (
    <Modal onClose={onCancel} title="Reschedule">
      <div className="p-4 space-y-4">
        <div className="bg-bg-panel border border-border-subtle rounded-md p-3">
          <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold">Currently</div>
          <div className="text-sm font-bold text-text-main">
            {fmtDate(job.date, { weekday: 'long', month: 'short', day: 'numeric' })}
            {job.scheduledTime ? ` · ${formatTime(job.scheduledTime)}` : ''}
          </div>
        </div>

        <div>
          <p className="text-[10px] uppercase tracking-widest font-bold text-text-muted mb-2">New day</p>
          <div className="grid grid-cols-4 gap-1.5">
            {days.map(d => (
              <button
                key={d.date}
                onClick={() => setDate(d.date)}
                className={`py-3 rounded-md border text-xs font-bold flex flex-col items-center transition-colors ${
                  date === d.date
                    ? 'bg-white border-white text-bg-dark'
                    : 'bg-bg-panel border-border-subtle text-text-main hover:border-white/30'
                }`}
              >
                <span className="text-[9px] uppercase opacity-70">{fmtDate(d.date, { weekday: 'short' })}</span>
                <span>{fmtDate(d.date, { day: 'numeric' })}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[10px] uppercase tracking-widest font-bold text-text-muted mb-2">New time</p>
          <div className="grid grid-cols-3 gap-1.5">
            {times.map(t => (
              <button
                key={t}
                onClick={() => setTime(t)}
                className={`py-2.5 rounded-md border text-xs font-bold transition-colors ${
                  time === t ? 'bg-white border-white text-bg-dark' : 'bg-bg-panel border-border-subtle text-text-main hover:border-white/30'
                }`}
              >
                {formatTime(t)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2 pt-2">
          <button onClick={onCancel} className="flex-1 bg-bg-panel border border-border-subtle text-text-main py-3 rounded-md text-xs font-bold uppercase tracking-wider hover:border-border-focus transition-colors">
            Cancel
          </button>
          <button
            disabled={!date}
            onClick={() => date && onConfirm(date, time)}
            className="flex-1 bg-white text-bg-dark font-bold py-3 rounded-md hover:bg-white/90 transition-colors text-xs uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Confirm
          </button>
        </div>
      </div>
    </Modal>
  );
}

function InvoiceModal({ invoice, job, customer, onClose, onPay, onApplyCredit }: {
  invoice: Invoice;
  job: Job | undefined;
  customer: Customer;
  onClose: () => void;
  onPay: () => void;
  onApplyCredit: () => void;
}) {
  return (
    <Modal onClose={onClose} title="Invoice">
      <div className="p-4 space-y-4">
        <div className="text-center bg-bg-panel border border-border-subtle rounded-md p-5">
          <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold mb-1">Invoice {invoice.id}</div>
          <div className="text-4xl font-black text-text-main mb-2">${invoice.amount}</div>
          <div className={`inline-block text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-sm border ${
            invoice.status === 'Paid'
              ? 'text-accent-green bg-accent-green/10 border-accent-green/30'
              : 'text-accent-amber bg-accent-amber/10 border-accent-amber/30'
          }`}>
            {invoice.status}
          </div>
        </div>

        <div className="bg-bg-panel border border-border-subtle rounded-md p-4 space-y-1">
          <Row label="Service" value={job?.title ?? invoice.jobId} />
          <Row label="Issued" value={fmtDate(invoice.issueDate)} />
          <Row label="Due" value={fmtDate(invoice.dueDate)} />
        </div>

        {invoice.status !== 'Paid' && (
          <div className="space-y-2">
            <button
              onClick={onPay}
              className="w-full bg-accent-green text-bg-dark font-black py-3 rounded-md hover:bg-green-500 transition-colors text-sm uppercase tracking-wider"
            >
              Pay ${invoice.amount}
            </button>
            {customer.creditBalance > 0 && (
              <button
                onClick={onApplyCredit}
                className="w-full bg-bg-panel border border-border-subtle text-text-main font-bold py-3 rounded-md hover:border-border-focus transition-colors text-xs uppercase tracking-wider"
              >
                Apply ${Math.min(customer.creditBalance, invoice.amount)} credit
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

function AccountEditModal({ customer, onCancel, onSave }: {
  customer: Customer;
  onCancel: () => void;
  onSave: (patch: Partial<Customer>) => void;
}) {
  const [contactName, setContactName] = useState(customer.contactName);
  const [phone, setPhone] = useState(customer.phone);
  const [email, setEmail] = useState(customer.email ?? '');
  const [address, setAddress] = useState(customer.address);

  return (
    <Modal onClose={onCancel} title="Edit profile">
      <div className="p-4 space-y-3">
        <Input label="Name" value={contactName} onChange={setContactName} />
        <Input label="Phone" value={phone} onChange={setPhone} />
        <Input label="Email" value={email} onChange={setEmail} type="email" />
        <Input label="Address" value={address} onChange={setAddress} />
        <div className="flex gap-2 pt-2">
          <button
            onClick={onCancel}
            className="flex-1 bg-bg-panel border border-border-subtle text-text-main py-3 rounded-md text-xs font-bold uppercase tracking-wider hover:border-border-focus transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave({ contactName, phone, email: email || undefined, address })}
            className="flex-1 bg-white text-bg-dark font-bold py-3 rounded-md hover:bg-white/90 transition-colors text-xs uppercase tracking-wider"
          >
            Save
          </button>
        </div>
      </div>
    </Modal>
  );
}

function Input({ label, value, onChange, type = 'text' }: {
  label: string; value: string; onChange: (v: string) => void; type?: string;
}) {
  return (
    <div>
      <label className="text-[10px] uppercase tracking-widest font-bold text-text-muted">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full mt-1 p-3 bg-bg-panel border border-border-subtle rounded-md text-sm text-text-main outline-none focus:border-text-main"
      />
    </div>
  );
}
