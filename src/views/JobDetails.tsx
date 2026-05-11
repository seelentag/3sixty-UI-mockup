import { useState } from 'react';
import {
  ChevronLeft, Clock, MapPin, MessageSquare, FileText,
  AlertTriangle, Phone, Mail, Plus, Send, X, User, Calendar, Calculator, DollarSign, Check, Image
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../store/AppStore';
import SubwayMapPipeline from '../components/SubwayMapPipeline';
import { statusLabel, statusClass } from '../statusLabels';

export default function JobDetails({ jobId, onClose }: { jobId: string, onClose: () => void }) {
  const navigate = useNavigate();
  const { jobs, getCustomer, getEmployee, getInvoiceForJob, availableTags, addCommunication, updateJob } = useApp();
  const job = jobs.find(j => j.id === jobId);
  const customer = getCustomer(job?.customerId);
  const employee = getEmployee(job?.assignedTo);
  const invoice = getInvoiceForJob(jobId);

  const [showTagMenu, setShowTagMenu] = useState(false);
  const [isMessageDialogOpen, setIsMessageDialogOpen] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [messageType, setMessageType] = useState<'sms' | 'email'>('sms');

  if (!job || !customer) return null;

  const isQuoteStage = job.status === 'Lead' || job.status === 'Quote';

  const handleSendMessage = () => {
    if (!messageText.trim()) return;
    addCommunication(job.id, {
      type: messageType,
      direction: 'outbound',
      timestamp: new Date().toISOString(),
      content: messageText.trim(),
    });
    setIsMessageDialogOpen(false);
    setMessageText('');
  };

  const toggleTag = (tagId: string) => {
    const current = job.tags ?? [];
    const next = current.includes(tagId) ? current.filter(t => t !== tagId) : [...current, tagId];
    updateJob(job.id, { tags: next });
    setShowTagMenu(false);
  };

  const headerLeftContent = (
    <div>
      <div className="flex items-center gap-3 mb-2">
        <h2 className="text-xl font-black text-text-main tracking-tight uppercase">
          {job.title}
        </h2>
        <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm border ${statusClass(job.status)}`}>
          {statusLabel(job.status)}
        </span>
        <div className="flex items-center gap-1">
          {(job.tags || []).map((tagId: string) => {
            const tag = availableTags.find(t => t.id === tagId || t.name === tagId);
            if (!tag) return null;
            return (
              <span key={tag.name} className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-sm border" style={{ borderColor: tag.color, color: tag.color, backgroundColor: `${tag.color}10` }}>
                {tag.name}
              </span>
            );
          })}
          <div className="relative">
            <button onClick={() => setShowTagMenu(!showTagMenu)} className="p-1 text-text-muted hover:text-text-main border border-transparent hover:border-border-subtle rounded-sm transition-colors">
              <Plus size={12} />
            </button>
            {showTagMenu && (
              <div className="absolute top-full left-0 mt-1 w-48 bg-bg-panel border border-border-subtle shadow-xl rounded-sm p-1 z-10">
                <div className="text-[9px] text-text-muted uppercase tracking-widest px-2 py-1">Add Tag</div>
                {availableTags.map(tag => {
                  const active = (job.tags ?? []).includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      onClick={() => toggleTag(tag.id)}
                      className={`w-full text-left text-xs px-2 py-1.5 rounded-sm flex items-center gap-2 transition-colors ${active ? 'bg-bg-dark text-white' : 'hover:bg-bg-dark text-text-main'}`}
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: tag.color }}></span>
                      {tag.name}
                      {active && <Check size={10} className="ml-auto text-text-muted" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
      <p className="text-xs text-text-muted font-mono tracking-widest flex items-center gap-4">
        <span>JOB ID: {job.id}</span>
        <span className="flex items-center gap-1"><MapPin size={10} /> {customer.address}</span>
      </p>
    </div>
  );

  const headerRightContent = (
    <div className="flex items-center gap-2">
      {isQuoteStage && (
        <button
          onClick={() => navigate(`/quoting/${job.id}`)}
          className="bg-white text-bg-dark px-3 py-2 rounded-sm text-xs font-black uppercase tracking-wider hover:bg-white/90 transition-colors flex items-center gap-2"
        >
          <Calculator size={14} /> Build Quote
        </button>
      )}
      <button onClick={onClose} className="bg-bg-dark border border-border-subtle px-3 py-2 rounded-sm hover:border-white/30 hover:text-white transition-colors flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted">
        <ChevronLeft size={16} /> Back
      </button>
    </div>
  );

  return (
    <div className="w-full h-full flex flex-col bg-bg-panel border border-border-subtle rounded-sm overflow-hidden relative">

      {/* Pipeline Header */}
      <div className="border-b border-border-subtle bg-bg-dark shrink-0">
        <SubwayMapPipeline
          headerLeft={headerLeftContent}
          headerRight={headerRightContent}
        />
      </div>

      {/* Quote Action Banner */}
      {isQuoteStage && (
        <div className="bg-white/5 border-b border-white/10 px-5 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-sm bg-white/10 border border-white/20 flex items-center justify-center">
              <Calculator size={15} className="text-white" />
            </div>
            <div>
              <div className="text-xs font-bold text-white uppercase tracking-wider">Quote Required</div>
              <div className="text-[11px] text-text-muted mt-0.5">
                This job is awaiting a quote. Use the Quote Builder to configure packages and send pricing.
              </div>
            </div>
          </div>
          <button
            onClick={() => navigate(`/quoting/${job.id}`)}
            className="bg-white text-bg-dark px-5 py-2.5 rounded-sm text-xs font-black uppercase tracking-wider hover:bg-white/90 transition-colors flex items-center gap-2 shrink-0 ml-6"
          >
            <Calculator size={14} /> Open Quote Builder
          </button>
        </div>
      )}

      {/* Problem Banner */}
      {job.hasProblem && (
        <div className="bg-accent-red/10 border-b border-accent-red/30 p-3 flex items-center gap-3 shrink-0">
          <AlertTriangle size={16} className="text-accent-red" />
          <div>
            <div className="text-xs font-bold text-accent-red uppercase tracking-wider">Job Issue Detected</div>
            <div className="text-xs text-text-main mt-0.5">{job.problemDescription}</div>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 flex overflow-hidden">

        {/* Left Column */}
        <div className="w-1/2 flex flex-col border-r border-border-subtle overflow-y-auto custom-scrollbar">

          {/* Assignment & Schedule */}
          <div className="p-5 border-b border-border-subtle">
            <div className="text-[10px] font-bold text-text-muted uppercase tracking-widest mb-3">Assignment & Schedule</div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div className="flex items-center gap-3 bg-bg-dark p-3 rounded-sm border border-border-subtle">
                <div className="w-10 h-10 bg-white/10 border border-white/20 text-white rounded-sm flex items-center justify-center font-black text-sm shrink-0">
                  {employee ? employee.name.charAt(0) : '?'}
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] text-text-muted uppercase tracking-wider mb-0.5 flex items-center gap-1"><User size={9}/> Technician</div>
                  <div className="font-bold text-sm text-text-main truncate">{employee ? employee.name : 'Unassigned'}</div>
                </div>
              </div>
              <div className="bg-bg-dark p-3 rounded-sm border border-border-subtle flex flex-col justify-center">
                <div className="text-[10px] text-text-muted uppercase tracking-wider mb-0.5 flex items-center gap-1"><Calendar size={9}/> Schedule Date</div>
                <div className="font-bold text-sm text-text-main">{job.date || <span className="text-text-muted italic font-normal">Not scheduled</span>}</div>
              </div>
            </div>
            <div className="bg-bg-dark border border-border-subtle p-3 rounded-sm flex items-center justify-between">
              <div>
                <div className="text-[10px] text-text-muted uppercase tracking-wider mb-0.5">Job Type</div>
                <div className="text-sm font-semibold text-text-main">{job.type || 'Standard Window Wash'}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-text-muted uppercase tracking-wider mb-0.5">Est. Duration</div>
                <div className="text-sm font-semibold text-text-main">{job.estimatedTime ? `${job.estimatedTime}m` : '--'}</div>
              </div>
            </div>
          </div>

          {/* Linked Customer */}
          <div className="p-5 border-b border-border-subtle">
            <div className="text-[10px] font-bold text-text-muted uppercase tracking-widest mb-3">Customer</div>
            <div className="bg-bg-dark border border-border-subtle rounded-sm overflow-hidden">
              <div className="p-3 border-b border-border-subtle flex items-center gap-3">
                <div className="w-9 h-9 rounded-sm bg-white/10 border border-white/20 flex items-center justify-center font-black text-sm text-white shrink-0">
                  {customer.name.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-white truncate hover:underline cursor-pointer">{customer.name}</div>
                  <div className="text-[10px] text-text-muted uppercase tracking-wider">{customer.contactName}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 divide-x divide-border-subtle">
                <div className="p-3 flex items-center gap-2 text-xs text-text-muted hover:text-text-main cursor-pointer transition-colors">
                  <Phone size={11} className="shrink-0" /> <span className="truncate">{customer.phone}</span>
                </div>
                <div className="p-3 flex items-center gap-2 text-xs text-text-muted hover:text-text-main cursor-pointer transition-colors">
                  <MapPin size={11} className="shrink-0" /> <span className="truncate">{customer.address}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Financials */}
          <div className="p-5 border-b border-border-subtle">
            <div className="text-[10px] font-bold text-text-muted uppercase tracking-widest mb-3">Financials</div>
            <div className="grid grid-cols-3 gap-3 mb-3">
              <div className="bg-bg-dark border border-border-subtle p-3 rounded-sm">
                <div className="text-[10px] text-text-muted uppercase tracking-wider mb-1">Job Value</div>
                <div className="text-xl font-black text-text-main">${job.price}</div>
              </div>
              <div className="bg-bg-dark border border-border-subtle p-3 rounded-sm">
                <div className="text-[10px] text-text-muted uppercase tracking-wider mb-1">Svc Time</div>
                <div className="text-xl font-black text-text-main">{job.actualTime || '--'}<span className="text-xs font-normal text-text-muted">m</span></div>
                {job.actualTime && (
                  <div className={`text-[9px] mt-0.5 font-bold uppercase tracking-wider ${job.actualTime <= job.estimatedTime ? 'text-accent-green' : 'text-accent-red'}`}>
                    {job.actualTime <= job.estimatedTime ? 'Under est.' : 'Over est.'}
                  </div>
                )}
              </div>
              <div className="bg-bg-dark border border-border-subtle p-3 rounded-sm">
                <div className="text-[10px] text-text-muted uppercase tracking-wider mb-1">Drive Time</div>
                <div className="text-xl font-black text-text-main">{job.actualDriveTime || '--'}<span className="text-xs font-normal text-text-muted">m</span></div>
              </div>
            </div>

            {/* Invoice row */}
            {invoice ? (
              <div className="bg-bg-dark border border-border-subtle p-3 rounded-sm flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <FileText size={14} className="text-text-muted shrink-0" />
                  <div>
                    <div className="text-[10px] text-text-muted uppercase tracking-wider">Linked Invoice</div>
                    <div className="text-sm font-bold text-white hover:underline cursor-pointer">INV #{invoice.id.toUpperCase()}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-black text-text-main">${invoice.amount}</div>
                  <div className={`text-[10px] font-bold uppercase tracking-widest ${invoice.status === 'Paid' ? 'text-accent-green' : 'text-accent-orange'}`}>{invoice.status}</div>
                </div>
              </div>
            ) : (
              <div className="bg-bg-dark border border-border-subtle border-dashed p-3 rounded-sm flex justify-between items-center">
                <div className="flex items-center gap-2 text-text-muted">
                  <DollarSign size={13} />
                  <span className="text-xs italic">No linked invoice</span>
                </div>
                <button className="text-[10px] bg-bg-panel border border-border-subtle px-2.5 py-1.5 rounded-sm uppercase tracking-wider font-bold hover:border-white/30 hover:text-white transition-colors">
                  Generate
                </button>
              </div>
            )}
          </div>

          {/* Notes */}
          <div className="p-5 border-b border-border-subtle">
            <div className="text-[10px] font-bold text-text-muted uppercase tracking-widest mb-3 flex items-center gap-2">
              <Clock size={11} /> Internal Notes
            </div>
            <div className="bg-bg-dark border border-border-subtle p-3 rounded-sm min-h-[80px] text-xs text-text-main leading-relaxed">
              {job.notes || <span className="text-text-muted italic">No notes recorded.</span>}
            </div>
          </div>

          {/* Photos */}
          <div className="p-5 flex-1">
            <div className="text-[10px] font-bold text-text-muted uppercase tracking-widest mb-3 flex items-center justify-between">
              <span className="flex items-center gap-2"><Image size={11}/> Photos {job.photos && job.photos.length > 0 ? `(${job.photos.length})` : ''}</span>
              <button className="text-text-muted hover:text-text-main flex items-center gap-1 text-[10px]"><Plus size={10}/> Upload</button>
            </div>
            {job.photos && job.photos.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {job.photos.map(p => (
                  <div key={p.id} className="relative group rounded-sm overflow-hidden border border-border-subtle bg-bg-dark aspect-square">
                    <img src={p.url} alt={p.caption ?? p.kind} className="w-full h-full object-cover" />
                    <div className="absolute top-1 left-1 text-[8px] uppercase tracking-wider font-black px-1.5 py-0.5 rounded-sm bg-bg-dark/80 border border-border-subtle backdrop-blur-sm">
                      {p.kind}
                    </div>
                    {p.caption && (
                      <div className="absolute bottom-0 left-0 right-0 bg-bg-dark/90 px-1.5 py-1 text-[9px] text-text-main truncate opacity-0 group-hover:opacity-100 transition-opacity">
                        {p.caption}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-bg-dark border border-dashed border-border-subtle p-6 rounded-sm flex flex-col items-center justify-center gap-2 text-text-muted">
                <Image size={20} />
                <span className="text-[10px] italic">No photos uploaded</span>
              </div>
            )}
          </div>

        </div>

        {/* Right Column: Comms Thread */}
        <div className="w-1/2 flex flex-col bg-bg-dark relative">
          <div className="p-3 border-b border-border-subtle bg-bg-panel shrink-0 flex justify-between items-center">
            <h3 className="text-[10px] font-bold text-text-main uppercase tracking-widest flex items-center gap-2">
              <MessageSquare size={12} className="text-text-muted" /> Communications Log
            </h3>
            <button
              onClick={() => setIsMessageDialogOpen(true)}
              className="bg-white text-bg-dark text-[10px] px-3 py-1.5 rounded-sm uppercase font-black tracking-wider hover:bg-white/90 transition-colors flex items-center gap-1.5"
            >
              <Send size={10} /> New Message
            </button>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
            {job.communications ? job.communications.map((msg: any, idx: number) => (
              <div key={idx} className={`flex flex-col ${msg.direction === 'outbound' ? 'items-end' : 'items-start'}`}>
                <div className="text-[10px] text-text-muted uppercase tracking-wider font-mono mb-1 px-1">
                  {msg.direction === 'outbound' ? 'System / Team' : customer.name} • {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
                <div className={`p-3 rounded-sm max-w-[85%] text-xs leading-relaxed border ${
                  msg.direction === 'outbound'
                    ? 'bg-white/8 border-white/15 text-text-main rounded-tr-none'
                    : 'bg-bg-panel border-border-subtle text-text-main rounded-tl-none'
                }`}>
                  {msg.content}
                </div>
                <div className="text-[9px] text-text-muted uppercase tracking-wider font-bold mt-1 px-1 flex items-center gap-1">
                  {msg.type === 'sms' ? <Phone size={8} /> : <Mail size={8} />} {msg.type}
                </div>
              </div>
            )) : (
              <div className="text-xs text-text-muted italic text-center mt-10">No communications logged for this job.</div>
            )}
          </div>

          {/* New Message Dialog */}
          {isMessageDialogOpen && (
            <div className="absolute inset-0 bg-bg-dark/80 backdrop-blur-sm z-20 flex items-end justify-center p-4">
              <div className="bg-bg-panel border border-border-subtle shadow-2xl rounded-sm w-full max-w-md flex flex-col">
                <div className="p-3 border-b border-border-subtle flex justify-between items-center bg-bg-card">
                  <h4 className="text-xs font-bold text-text-main uppercase tracking-widest">New Message</h4>
                  <button onClick={() => setIsMessageDialogOpen(false)} className="text-text-muted hover:text-text-main"><X size={14} /></button>
                </div>
                <div className="p-4 flex flex-col gap-4">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setMessageType('sms')}
                      className={`flex-1 py-1.5 rounded-sm text-xs font-bold uppercase tracking-wider border flex justify-center items-center gap-2 transition-colors ${messageType === 'sms' ? 'bg-white/10 border-white/30 text-white' : 'bg-bg-dark border-border-subtle text-text-muted hover:text-text-main'}`}
                    >
                      <Phone size={12} /> SMS
                    </button>
                    <button
                      onClick={() => setMessageType('email')}
                      className={`flex-1 py-1.5 rounded-sm text-xs font-bold uppercase tracking-wider border flex justify-center items-center gap-2 transition-colors ${messageType === 'email' ? 'bg-white/10 border-white/30 text-white' : 'bg-bg-dark border-border-subtle text-text-muted hover:text-text-main'}`}
                    >
                      <Mail size={12} /> Email
                    </button>
                  </div>
                  <textarea
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder={`Type your ${messageType.toUpperCase()} message here...`}
                    className="w-full h-32 bg-bg-dark border border-border-subtle rounded-sm p-3 text-sm text-text-main focus:border-white/30 focus:outline-none resize-none custom-scrollbar"
                  />
                  <button
                    onClick={handleSendMessage}
                    disabled={!messageText.trim()}
                    className="w-full bg-white text-bg-dark py-2 flex items-center justify-center gap-2 font-black text-xs uppercase tracking-wider rounded-sm disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white/90 transition-colors"
                  >
                    <Send size={14} /> Send
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
