import { useState, useRef, useEffect } from 'react';
import {
  Send, Save, CheckCircle, Image, Plus, Trash2, Package,
  Layers, Settings, ArrowLeft, X, Smartphone, Monitor,
  ChevronRight, RotateCcw, CreditCard, Lock, Check
} from 'lucide-react';
import { useApp } from '../store/AppStore';

const WINDOW_PRICES = {
  large:  { exterior: 5.00, interior: 3.50 },
  medium: { exterior: 4.00, interior: 2.75 },
  small:  { exterior: 3.00, interior: 2.00 },
};

const PRESET_ADDONS = [
  { id: 'screens',   label: 'Screen Cleaning',   unitPrice: 2.00 },
  { id: 'solar',     label: 'Solar Panel Wash',   unitPrice: 8.00 },
  { id: 'tracks',    label: 'Track Cleaning',     unitPrice: 2.00 },
  { id: 'skylights', label: 'Skylight Cleaning',  unitPrice: 12.00 },
];

const DEFAULT_TIERS = [
  { id: 'exterior', name: 'Exterior Only',   description: 'Full exterior window cleaning',      includes: ['exterior'],             addons: [] as string[] },
  { id: 'full',     name: 'Full Service',    description: 'Interior + exterior windows',         includes: ['exterior', 'interior'], addons: [] as string[] },
  { id: 'premium',  name: 'Premium Detail',  description: 'Full service + screens + tracks',    includes: ['exterior', 'interior'], addons: ['screens', 'tracks'] },
];

const MOCK_PHOTOS = [
  'https://images.unsplash.com/photo-1486325212027-8081e485255e?w=400&q=80',
  'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=400&q=80',
  'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=400&q=80',
];

type WindowCounts = { large: number; medium: number; small: number };
type Addon = { id: number; label: string; qty: number; unitPrice: number };
type Tier = typeof DEFAULT_TIERS[0];
type PosStep = 'survey' | 'packages' | 'handoff' | 'choose' | 'sign' | 'payment' | 'done';

interface QuoteBuilderProps {
  initialJobId?: string;
  onClose?: () => void;
}

export default function QuoteBuilder({ initialJobId, onClose }: QuoteBuilderProps) {
  const { jobs, customers, updateJob, setJobStatus } = useApp();
  const quoteJobs = jobs.filter(j => j.status === 'Quote' || j.status === 'Lead');
  const firstJob = initialJobId ? jobs.find(j => j.id === initialJobId) : quoteJobs[0];

  const [selectedJobId, setSelectedJobId] = useState(firstJob?.id || '');
  const [windows, setWindows] = useState<WindowCounts>({ large: 8, medium: 6, small: 4 });
  const [tiers, setTiers] = useState<Tier[]>(DEFAULT_TIERS);
  const [addons, setAddons] = useState<Addon[]>([]);
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<'draft' | 'sent' | 'approved'>('draft');
  const [activeSection, setActiveSection] = useState<'windows' | 'tiers' | 'addons'>('windows');
  const [showPricingConfig, setShowPricingConfig] = useState(false);
  const [windowPrices, setWindowPrices] = useState(WINDOW_PRICES);
  const [mobileView, setMobileView] = useState(false);

  // POS flow state
  const [posStep, setPosStep] = useState<PosStep>('survey');
  const [selectedTierId, setSelectedTierId] = useState<string | null>(null);
  const [hasSigned, setHasSigned] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardName, setCardName] = useState('');

  const job = jobs.find(j => j.id === selectedJobId);
  const customer = customers.find(c => c.id === job?.customerId);

  const extTotal = (
    windows.large * windowPrices.large.exterior +
    windows.medium * windowPrices.medium.exterior +
    windows.small * windowPrices.small.exterior
  );
  const intTotal = (
    windows.large * windowPrices.large.interior +
    windows.medium * windowPrices.medium.interior +
    windows.small * windowPrices.small.interior
  );
  const addonsTotal = addons.reduce((s, a) => s + a.qty * a.unitPrice, 0);

  const tierTotal = (tier: Tier) => {
    let t = 0;
    if (tier.includes.includes('exterior')) t += extTotal;
    if (tier.includes.includes('interior')) t += intTotal;
    tier.addons.forEach(addonId => {
      const preset = PRESET_ADDONS.find(a => a.id === addonId);
      if (preset) {
        const totalWindows = windows.large + windows.medium + windows.small;
        t += preset.unitPrice * (addonId === 'screens' || addonId === 'tracks' ? totalWindows : 1);
      }
    });
    t += addonsTotal;
    return t;
  };

  const chosenTier = tiers.find(t => t.id === selectedTierId);
  const chosenTotal = chosenTier ? tierTotal(chosenTier) : 0;

  const addCustomAddon = () => setAddons([...addons, { id: Date.now(), label: '', qty: 1, unitPrice: 0 }]);
  const updateAddon = (id: number, field: string, val: any) =>
    setAddons(addons.map(a => a.id === id ? { ...a, [field]: val } : a));
  const toggleTierAddon = (tierId: string, addonId: string) =>
    setTiers(tiers.map(t => {
      if (t.id !== tierId) return t;
      const has = t.addons.includes(addonId);
      return { ...t, addons: has ? t.addons.filter(a => a !== addonId) : [...t.addons, addonId] };
    }));

  const sections = [
    { id: 'windows', label: 'Window Count',   icon: <Layers size={13}/> },
    { id: 'tiers',   label: 'Quote Packages', icon: <Package size={13}/> },
    { id: 'addons',  label: 'Add-ons',        icon: <Plus size={13}/> },
  ] as const;

  const resetPos = () => {
    setPosStep('survey');
    setSelectedTierId(null);
    setHasSigned(false);
    setCardNumber(''); setCardExpiry(''); setCardCvc(''); setCardName('');
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] gap-0 bg-bg-dark">

      {/* Left sidebar: job selector */}
      <div className="w-56 bg-bg-panel border-r border-border-subtle flex flex-col shrink-0">
        <div className="px-4 py-3 border-b border-border-subtle">
          <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold mb-1">Quote Requests</div>
          <div className="text-[10px] text-text-muted">{quoteJobs.length} pending</div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {quoteJobs.map(j => {
            const c = customers.find(cu => cu.id === j.customerId);
            const isSelected = j.id === selectedJobId;
            return (
              <button
                key={j.id}
                onClick={() => { setSelectedJobId(j.id); resetPos(); }}
                className={`w-full text-left px-4 py-3 border-b border-border-subtle transition-colors ${
                  isSelected ? 'bg-white/8 border-l-2 border-l-white/40' : 'hover:bg-bg-card border-l-2 border-l-transparent'
                }`}
              >
                <div className="text-[11px] font-bold text-text-main truncate">{c?.name}</div>
                <div className="text-[10px] text-text-muted truncate mt-0.5">{j.title}</div>
                <div className="text-[10px] text-text-muted font-mono mt-1">${j.price}</div>
              </button>
            );
          })}
        </div>
        {onClose && (
          <button onClick={onClose} className="flex items-center gap-2 px-4 py-3 border-t border-border-subtle text-[11px] text-text-muted hover:text-text-main transition-colors">
            <ArrowLeft size={12}/> Back
          </button>
        )}
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="px-5 py-3 border-b border-border-subtle bg-bg-panel flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-base font-black text-text-main uppercase tracking-tight">{customer?.name || '—'}</h1>
              <span className={`text-[10px] px-2 py-0.5 rounded-sm uppercase tracking-wider font-bold border ${
                status === 'draft' ? 'border-border-subtle text-text-muted' :
                status === 'sent'  ? 'border-accent-blue/40 text-accent-blue bg-accent-blue/10' :
                'border-accent-green/40 text-accent-green bg-accent-green/10'
              }`}>{status}</span>
            </div>
            <div className="text-[11px] text-text-muted mt-0.5">{job?.title} · {customer?.address}</div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex border border-border-subtle rounded-sm overflow-hidden">
              <button
                onClick={() => setMobileView(false)}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] transition-colors ${!mobileView ? 'bg-white/10 text-white' : 'text-text-muted hover:text-text-main'}`}
              >
                <Monitor size={12}/> Desktop
              </button>
              <button
                onClick={() => setMobileView(true)}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] border-l border-border-subtle transition-colors ${mobileView ? 'bg-white/10 text-white' : 'text-text-muted hover:text-text-main'}`}
              >
                <Smartphone size={12}/> Mobile POS
              </button>
            </div>
            <button
              onClick={() => setShowPricingConfig(!showPricingConfig)}
              className="flex items-center gap-1.5 text-[11px] text-text-muted hover:text-text-main border border-border-subtle px-3 py-1.5 rounded-sm transition-colors"
            >
              <Settings size={12}/> Pricing Config
            </button>
            <button className="flex items-center gap-1.5 text-[11px] border border-border-subtle px-3 py-1.5 rounded-sm text-text-muted hover:text-text-main transition-colors">
              <Save size={12}/> Save Draft
            </button>
            <button
              onClick={() => {
                setStatus('sent');
                if (job) setJobStatus(job.id, 'Quote');
              }}
              disabled={status !== 'draft'}
              className="flex items-center gap-1.5 text-[11px] bg-white text-bg-dark px-4 py-1.5 rounded-sm font-bold hover:bg-white/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Send size={12}/> Send Packages
            </button>
          </div>
        </div>

        {/* Pricing config flyout */}
        {showPricingConfig && (
          <div className="px-5 py-3 border-b border-border-subtle bg-bg-card flex items-end gap-6 shrink-0">
            <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold self-center">Per-Window Pricing</div>
            {(Object.keys(windowPrices) as Array<keyof typeof windowPrices>).map(size => (
              <div key={size} className="flex items-end gap-3">
                <div className="text-[11px] font-bold text-text-main capitalize w-14">{size}</div>
                <div>
                  <label className="text-[9px] text-text-muted uppercase tracking-wider block mb-1">Ext $</label>
                  <input type="number" step="0.25" min="0" value={windowPrices[size].exterior}
                    onChange={e => setWindowPrices(p => ({...p, [size]: {...p[size], exterior: parseFloat(e.target.value)||0}}))}
                    className="w-16 bg-bg-dark border border-border-subtle rounded-sm px-2 py-1 text-xs text-text-main focus:border-white/30 focus:outline-none" />
                </div>
                <div>
                  <label className="text-[9px] text-text-muted uppercase tracking-wider block mb-1">Int $</label>
                  <input type="number" step="0.25" min="0" value={windowPrices[size].interior}
                    onChange={e => setWindowPrices(p => ({...p, [size]: {...p[size], interior: parseFloat(e.target.value)||0}}))}
                    className="w-16 bg-bg-dark border border-border-subtle rounded-sm px-2 py-1 text-xs text-text-main focus:border-white/30 focus:outline-none" />
                </div>
              </div>
            ))}
            <button onClick={() => setShowPricingConfig(false)} className="ml-auto text-text-muted hover:text-text-main"><X size={14}/></button>
          </div>
        )}

        {mobileView ? (
          /* ── MOBILE POS ─────────────────────────────────────────────── */
          <MobilePOS
            customer={customer}
            job={job}
            windows={windows} setWindows={setWindows}
            windowPrices={windowPrices}
            tiers={tiers} setTiers={setTiers}
            addons={addons} setAddons={setAddons}
            notes={notes} setNotes={setNotes}
            extTotal={extTotal} intTotal={intTotal} addonsTotal={addonsTotal}
            tierTotal={tierTotal}
            posStep={posStep} setPosStep={setPosStep}
            selectedTierId={selectedTierId} setSelectedTierId={setSelectedTierId}
            hasSigned={hasSigned} setHasSigned={setHasSigned}
            cardNumber={cardNumber} setCardNumber={setCardNumber}
            cardExpiry={cardExpiry} setCardExpiry={setCardExpiry}
            cardCvc={cardCvc} setCardCvc={setCardCvc}
            cardName={cardName} setCardName={setCardName}
            chosenTier={chosenTier} chosenTotal={chosenTotal}
            toggleTierAddon={toggleTierAddon}
            onComplete={() => {
              setStatus('approved');
              if (job) {
                setJobStatus(job.id, 'Approved');
                updateJob(job.id, { price: chosenTotal });
              }
            }}
            onReset={resetPos}
          />
        ) : (
          /* ── DESKTOP LAYOUT ─────────────────────────────────────────── */
          <div className="flex-1 flex min-h-0">
            <div className="w-36 border-r border-border-subtle flex flex-col py-2 shrink-0">
              {sections.map(s => (
                <button key={s.id} onClick={() => setActiveSection(s.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 text-[11px] font-bold transition-all text-left ${
                    activeSection === s.id ? 'bg-white/8 text-white border-r-2 border-r-white/40' : 'text-text-muted hover:text-text-main border-r-2 border-r-transparent'
                  }`}
                >
                  {s.icon}{s.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {activeSection === 'windows' && (
                <div className="max-w-lg space-y-5">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] text-text-muted uppercase tracking-widest font-bold">Site Photos</span>
                      <button className="flex items-center gap-1 text-[10px] text-text-muted hover:text-text-main transition-colors"><Image size={10}/> Add Photo</button>
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {MOCK_PHOTOS.map((src, i) => (
                        <div key={i} className="relative group shrink-0 w-36 h-24 rounded-sm overflow-hidden border border-border-subtle bg-bg-card cursor-pointer">
                          <img src={src} alt="" className="w-full h-full object-cover opacity-75 group-hover:opacity-100 transition-opacity" />
                          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <span className="text-[9px] font-bold text-white uppercase tracking-wider">View</span>
                          </div>
                          <div className="absolute bottom-1 left-1.5 text-[8px] text-white/50 font-mono">#{i + 1}</div>
                        </div>
                      ))}
                      <div className="shrink-0 w-36 h-24 rounded-sm border border-dashed border-border-subtle flex flex-col items-center justify-center gap-1 text-text-muted hover:border-white/20 hover:text-text-main cursor-pointer transition-colors">
                        <Image size={16}/><span className="text-[9px] font-bold uppercase tracking-wider">Upload</span>
                      </div>
                    </div>
                  </div>
                  <div>
                    <h2 className="text-xs font-bold text-text-main uppercase tracking-widest mb-1">Window Count</h2>
                    <p className="text-[11px] text-text-muted">Enter the number of windows by size.</p>
                  </div>
                  <div className="space-y-2">
                    {(Object.keys(WINDOW_PRICES) as Array<keyof typeof WINDOW_PRICES>).map(size => (
                      <div key={size} className="flex items-center gap-4 bg-bg-panel border border-border-subtle rounded-sm p-3">
                        <div className="w-20">
                          <div className="text-xs font-bold text-text-main capitalize">{size}</div>
                          <div className="text-[10px] text-text-muted">Ext ${windowPrices[size].exterior} / Int ${windowPrices[size].interior}</div>
                        </div>
                        <div className="flex items-center gap-2 flex-1">
                          <button onClick={() => setWindows(w => ({...w, [size]: Math.max(0, w[size]-1)}))} className="w-7 h-7 bg-bg-dark border border-border-subtle rounded-sm text-text-muted hover:text-text-main hover:border-white/20 flex items-center justify-center font-bold text-sm transition-colors">−</button>
                          <input type="number" min="0" value={windows[size]} onChange={e => setWindows(w => ({...w, [size]: parseInt(e.target.value)||0}))} className="w-14 text-center bg-bg-dark border border-border-subtle rounded-sm py-1 text-sm font-bold text-text-main focus:border-white/30 focus:outline-none" />
                          <button onClick={() => setWindows(w => ({...w, [size]: w[size]+1}))} className="w-7 h-7 bg-bg-dark border border-border-subtle rounded-sm text-text-muted hover:text-text-main hover:border-white/20 flex items-center justify-center font-bold text-sm transition-colors">+</button>
                        </div>
                        <div className="text-right w-28">
                          <div className="text-[10px] text-text-muted">Ext: <span className="text-text-main font-bold">${(windows[size] * windowPrices[size].exterior).toFixed(2)}</span></div>
                          <div className="text-[10px] text-text-muted">Int: <span className="text-text-main font-bold">${(windows[size] * windowPrices[size].interior).toFixed(2)}</span></div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="bg-bg-panel border border-border-subtle rounded-sm p-3 space-y-2">
                    <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold mb-2">Calculated Totals</div>
                    <div className="flex justify-between text-sm"><span className="text-text-muted">Exterior</span><span className="font-bold text-text-main">${extTotal.toFixed(2)}</span></div>
                    <div className="flex justify-between text-sm"><span className="text-text-muted">Interior</span><span className="font-bold text-text-main">${intTotal.toFixed(2)}</span></div>
                    <div className="flex justify-between text-sm border-t border-border-subtle pt-2"><span className="text-text-muted">Combined</span><span className="font-black text-text-main">${(extTotal + intTotal).toFixed(2)}</span></div>
                    <div className="text-[10px] text-text-muted pt-1">{windows.large + windows.medium + windows.small} total windows</div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-text-muted uppercase tracking-widest font-bold mb-2">Notes to Customer</label>
                    <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any special instructions..." className="w-full h-20 bg-bg-panel border border-border-subtle rounded-sm p-3 text-xs text-text-main focus:border-white/30 focus:outline-none resize-none" />
                  </div>
                </div>
              )}

              {activeSection === 'tiers' && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xs font-bold text-text-main uppercase tracking-widest mb-1">Quote Packages</h2>
                    <p className="text-[11px] text-text-muted">Customer will receive all three packages and choose one.</p>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {tiers.map(tier => (
                      <div key={tier.id} className="bg-bg-panel border border-border-subtle rounded-sm overflow-hidden">
                        <div className="p-3 border-b border-border-subtle">
                          <input className="w-full bg-transparent text-sm font-black text-text-main focus:outline-none mb-1" value={tier.name} onChange={e => setTiers(tiers.map(t => t.id === tier.id ? {...t, name: e.target.value} : t))} />
                          <input className="w-full bg-transparent text-[11px] text-text-muted focus:outline-none" value={tier.description} onChange={e => setTiers(tiers.map(t => t.id === tier.id ? {...t, description: e.target.value} : t))} />
                        </div>
                        <div className="p-3 space-y-2">
                          <div className="text-[10px] text-text-muted uppercase tracking-wider font-bold">Includes</div>
                          {['exterior', 'interior'].map(inc => (
                            <label key={inc} className="flex items-center gap-2 cursor-pointer">
                              <input type="checkbox" checked={tier.includes.includes(inc)} onChange={() => setTiers(tiers.map(t => { if (t.id !== tier.id) return t; const has = t.includes.includes(inc); return {...t, includes: has ? t.includes.filter(i => i !== inc) : [...t.includes, inc]}; }))} className="accent-white" />
                              <span className="text-[11px] text-text-main capitalize">{inc} Windows</span>
                              <span className="ml-auto text-[10px] text-text-muted font-mono">${inc === 'exterior' ? extTotal.toFixed(0) : intTotal.toFixed(0)}</span>
                            </label>
                          ))}
                          <div className="text-[10px] text-text-muted uppercase tracking-wider font-bold mt-3">Add-ons</div>
                          {PRESET_ADDONS.map(addon => (
                            <label key={addon.id} className="flex items-center gap-2 cursor-pointer">
                              <input type="checkbox" checked={tier.addons.includes(addon.id)} onChange={() => toggleTierAddon(tier.id, addon.id)} className="accent-white" />
                              <span className="text-[11px] text-text-main">{addon.label}</span>
                              <span className="ml-auto text-[10px] text-text-muted font-mono">${addon.unitPrice}/ea</span>
                            </label>
                          ))}
                        </div>
                        <div className="px-3 py-2 bg-bg-dark border-t border-border-subtle flex justify-between items-center">
                          <span className="text-[10px] text-text-muted uppercase tracking-wider">Package Total</span>
                          <span className="text-base font-black text-text-main">${tierTotal(tier).toFixed(2)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeSection === 'addons' && (
                <div className="max-w-lg space-y-5">
                  <div>
                    <h2 className="text-xs font-bold text-text-main uppercase tracking-widest mb-1">Custom Add-ons</h2>
                    <p className="text-[11px] text-text-muted">One-off line items appended to all packages.</p>
                  </div>
                  <div className="space-y-2">
                    {addons.map(addon => (
                      <div key={addon.id} className="flex items-center gap-2 bg-bg-panel border border-border-subtle rounded-sm p-2">
                        <input type="text" placeholder="Service name" value={addon.label} onChange={e => updateAddon(addon.id, 'label', e.target.value)} className="flex-1 bg-bg-dark border border-border-subtle rounded-sm px-2 py-1.5 text-xs text-text-main focus:border-white/30 focus:outline-none" />
                        <div><label className="text-[9px] text-text-muted block mb-0.5">Qty</label><input type="number" min="1" value={addon.qty} onChange={e => updateAddon(addon.id, 'qty', parseInt(e.target.value)||1)} className="w-14 bg-bg-dark border border-border-subtle rounded-sm px-2 py-1.5 text-xs text-text-main focus:border-white/30 focus:outline-none" /></div>
                        <div><label className="text-[9px] text-text-muted block mb-0.5">$/ea</label><input type="number" min="0" step="0.25" value={addon.unitPrice} onChange={e => updateAddon(addon.id, 'unitPrice', parseFloat(e.target.value)||0)} className="w-20 bg-bg-dark border border-border-subtle rounded-sm px-2 py-1.5 text-xs text-text-main focus:border-white/30 focus:outline-none" /></div>
                        <div className="text-xs font-bold text-text-main w-16 text-right">${(addon.qty * addon.unitPrice).toFixed(2)}</div>
                        <button onClick={() => setAddons(addons.filter(a => a.id !== addon.id))} className="text-text-muted hover:text-accent-red transition-colors"><Trash2 size={14}/></button>
                      </div>
                    ))}
                    {addons.length === 0 && <div className="text-[11px] text-text-muted italic text-center py-6 border border-dashed border-border-subtle rounded-sm">No custom add-ons yet</div>}
                  </div>
                  <button onClick={addCustomAddon} className="flex items-center gap-2 text-[11px] font-bold text-text-muted hover:text-text-main border border-dashed border-border-subtle px-4 py-2 rounded-sm w-full justify-center transition-colors hover:border-white/20"><Plus size={13}/> Add Line Item</button>
                  {addons.length > 0 && <div className="flex justify-between text-sm bg-bg-panel border border-border-subtle rounded-sm p-3"><span className="text-text-muted">Add-ons subtotal</span><span className="font-bold text-text-main">${addonsTotal.toFixed(2)}</span></div>}
                </div>
              )}
            </div>

            {/* Right summary panel */}
            <div className="w-52 border-l border-border-subtle flex flex-col shrink-0">
              <div className="px-4 py-3 border-b border-border-subtle">
                <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold mb-3">Package Summary</div>
                {tiers.map(tier => (
                  <div key={tier.id} className="mb-3">
                    <div className="text-[11px] font-bold text-text-main">{tier.name}</div>
                    <div className="text-base font-black text-text-main">${tierTotal(tier).toFixed(2)}</div>
                    <div className="text-[9px] text-text-muted mt-0.5">{tier.includes.join(' + ')}{tier.addons.length > 0 ? ` + ${tier.addons.length} add-ons` : ''}</div>
                    <div className="h-px bg-border-subtle mt-2" />
                  </div>
                ))}
              </div>
              <div className="px-4 py-3 border-b border-border-subtle">
                <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold mb-2">Job Info</div>
                <div className="text-[11px] text-text-muted space-y-1">
                  <div><span className="text-text-main">{windows.large + windows.medium + windows.small}</span> total windows</div>
                  <div><span className="text-text-main">{windows.large}</span>L · <span className="text-text-main">{windows.medium}</span>M · <span className="text-text-main">{windows.small}</span>S</div>
                  {job?.date && <div>Date: <span className="text-text-main">{job.date}</span></div>}
                </div>
              </div>
              <div className="flex-1" />
              <div className="px-4 py-3 border-t border-border-subtle space-y-2">
                <button
                  onClick={() => { setStatus('sent'); if (job) setJobStatus(job.id, 'Quote'); }}
                  disabled={status !== 'draft'}
                  className="w-full py-2 bg-white text-bg-dark text-[11px] font-black uppercase tracking-wider rounded-sm hover:bg-white/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >Send to Customer</button>
                <button className="w-full py-2 border border-border-subtle text-[11px] font-bold text-text-muted hover:text-text-main uppercase tracking-wider rounded-sm transition-colors hover:border-white/20">Save Draft</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── MOBILE POS COMPONENT ───────────────────────────────────────────────── */

interface MobilePOSProps {
  customer: any; job: any;
  windows: WindowCounts; setWindows: (fn: (w: WindowCounts) => WindowCounts) => void;
  windowPrices: typeof WINDOW_PRICES;
  tiers: Tier[]; setTiers: (t: Tier[]) => void;
  addons: Addon[]; setAddons: (a: Addon[]) => void;
  notes: string; setNotes: (n: string) => void;
  extTotal: number; intTotal: number; addonsTotal: number;
  tierTotal: (t: Tier) => number;
  posStep: PosStep; setPosStep: (s: PosStep) => void;
  selectedTierId: string | null; setSelectedTierId: (id: string | null) => void;
  hasSigned: boolean; setHasSigned: (v: boolean) => void;
  cardNumber: string; setCardNumber: (v: string) => void;
  cardExpiry: string; setCardExpiry: (v: string) => void;
  cardCvc: string; setCardCvc: (v: string) => void;
  cardName: string; setCardName: (v: string) => void;
  chosenTier: Tier | undefined; chosenTotal: number;
  toggleTierAddon: (tierId: string, addonId: string) => void;
  onComplete: () => void; onReset: () => void;
}

function MobilePOS(p: MobilePOSProps) {
  const isCustomerStep = p.posStep === 'choose' || p.posStep === 'sign' || p.posStep === 'payment' || p.posStep === 'done';

  const STEPS: PosStep[] = ['survey', 'packages', 'handoff', 'choose', 'sign', 'payment', 'done'];
  const stepIdx = STEPS.indexOf(p.posStep);

  return (
    <div className="flex-1 flex items-start justify-center overflow-auto bg-bg-dark py-6">
      <div className="w-full max-w-sm flex flex-col min-h-full" style={{minHeight: 640}}>

        {/* POS step breadcrumb (tech only) */}
        {!isCustomerStep && p.posStep !== 'handoff' && (
          <div className="flex items-center gap-2 mb-4 px-1">
            {(['survey', 'packages'] as PosStep[]).map((s, i) => (
              <div key={s} className="flex items-center gap-2">
                <div className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest ${p.posStep === s ? 'text-white' : stepIdx > i ? 'text-text-muted line-through' : 'text-border-focus'}`}>
                  <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] ${p.posStep === s ? 'bg-white text-bg-dark' : stepIdx > i ? 'bg-border-focus text-bg-dark' : 'border border-border-focus text-border-focus'}`}>{stepIdx > i ? '✓' : i + 1}</span>
                  {s === 'survey' ? 'Site Survey' : 'Packages'}
                </div>
                {i < 1 && <ChevronRight size={10} className="text-border-focus" />}
              </div>
            ))}
          </div>
        )}

        {/* ── STEP: SURVEY ──────────────────────────────────────────── */}
        {p.posStep === 'survey' && (
          <div className="flex flex-col gap-4">
            <SectionLabel>Site Photos</SectionLabel>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {MOCK_PHOTOS.map((src, i) => (
                <div key={i} className="shrink-0 w-32 h-20 rounded-xl overflow-hidden border border-border-subtle bg-bg-card">
                  <img src={src} alt="" className="w-full h-full object-cover" />
                </div>
              ))}
              <div className="shrink-0 w-32 h-20 rounded-xl border border-dashed border-border-subtle flex flex-col items-center justify-center gap-1 text-text-muted cursor-pointer hover:border-white/20">
                <Image size={18}/><span className="text-[9px] font-bold uppercase">Add Photo</span>
              </div>
            </div>

            <SectionLabel>Window Count</SectionLabel>
            {(Object.keys(WINDOW_PRICES) as Array<keyof typeof WINDOW_PRICES>).map(size => (
              <div key={size} className="bg-bg-panel border border-border-subtle rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="text-sm font-black text-text-main capitalize">{size} Windows</div>
                    <div className="text-[11px] text-text-muted">Ext ${p.windowPrices[size].exterior} · Int ${p.windowPrices[size].interior}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[9px] text-text-muted uppercase tracking-wider">Subtotal</div>
                    <div className="text-sm font-black text-text-main">${(p.windows[size] * (p.windowPrices[size].exterior + p.windowPrices[size].interior)).toFixed(0)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => p.setWindows(w => ({...w, [size]: Math.max(0, w[size]-1)}))} className="w-12 h-12 rounded-xl bg-bg-dark border border-border-subtle flex items-center justify-center text-xl font-black text-text-main hover:border-white/20 transition-colors">−</button>
                  <div className="flex-1 text-center text-4xl font-black text-text-main tabular-nums">{p.windows[size]}</div>
                  <button onClick={() => p.setWindows(w => ({...w, [size]: w[size]+1}))} className="w-12 h-12 rounded-xl bg-white text-bg-dark flex items-center justify-center text-xl font-black hover:bg-white/90 transition-colors">+</button>
                </div>
              </div>
            ))}

            <SectionLabel>Add-ons</SectionLabel>
            {PRESET_ADDONS.map(addon => {
              const isOn = p.addons.some(a => a.label === addon.label);
              const toggle = () => {
                if (isOn) p.setAddons(p.addons.filter(a => a.label !== addon.label));
                else p.setAddons([...p.addons, { id: Date.now(), label: addon.label, qty: p.windows.large + p.windows.medium + p.windows.small || 1, unitPrice: addon.unitPrice }]);
              };
              return (
                <div key={addon.id} onClick={toggle} className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all ${isOn ? 'bg-white/8 border-white/20' : 'bg-bg-panel border-border-subtle'}`}>
                  <div>
                    <div className="text-sm font-bold text-text-main">{addon.label}</div>
                    <div className="text-[11px] text-text-muted">${addon.unitPrice}/window</div>
                  </div>
                  <div className={`w-11 h-6 rounded-full flex items-center px-0.5 transition-colors ${isOn ? 'bg-white justify-end' : 'bg-border-subtle justify-start'}`}>
                    <div className={`w-5 h-5 rounded-full ${isOn ? 'bg-bg-dark' : 'bg-bg-card'}`} />
                  </div>
                </div>
              );
            })}

            <SectionLabel>Notes</SectionLabel>
            <textarea value={p.notes} onChange={e => p.setNotes(e.target.value)} placeholder="Special instructions…" rows={3} className="w-full bg-bg-panel border border-border-subtle rounded-xl p-4 text-sm text-text-main focus:border-white/30 focus:outline-none resize-none" />

            <button onClick={() => p.setPosStep('packages')} className="w-full py-4 bg-white text-bg-dark text-sm font-black uppercase tracking-wider rounded-xl hover:bg-white/90 transition-colors flex items-center justify-center gap-2 mt-2">
              Configure Packages <ChevronRight size={16}/>
            </button>
          </div>
        )}

        {/* ── STEP: PACKAGES ────────────────────────────────────────── */}
        {p.posStep === 'packages' && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 mb-1">
              <button onClick={() => p.setPosStep('survey')} className="text-text-muted hover:text-text-main"><ArrowLeft size={16}/></button>
              <h2 className="text-base font-black text-text-main">Quote Packages</h2>
            </div>
            <p className="text-xs text-text-muted -mt-2">Configure what each package includes. The customer will pick one.</p>

            {p.tiers.map(tier => (
              <div key={tier.id} className="bg-bg-panel border border-border-subtle rounded-xl overflow-hidden">
                <div className="p-4 border-b border-border-subtle">
                  <input className="w-full bg-transparent text-base font-black text-text-main focus:outline-none mb-0.5" value={tier.name} onChange={e => p.setTiers(p.tiers.map(t => t.id === tier.id ? {...t, name: e.target.value} : t))} />
                  <input className="w-full bg-transparent text-xs text-text-muted focus:outline-none" value={tier.description} onChange={e => p.setTiers(p.tiers.map(t => t.id === tier.id ? {...t, description: e.target.value} : t))} />
                </div>
                <div className="p-4 space-y-3">
                  <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold">Includes</div>
                  {['exterior', 'interior'].map(inc => (
                    <label key={inc} className="flex items-center gap-3 cursor-pointer">
                      <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${tier.includes.includes(inc) ? 'bg-white border-white' : 'border-border-focus'}`} onClick={() => p.setTiers(p.tiers.map(t => { if (t.id !== tier.id) return t; const has = t.includes.includes(inc); return {...t, includes: has ? t.includes.filter(i => i !== inc) : [...t.includes, inc]}; }))}>
                        {tier.includes.includes(inc) && <Check size={12} className="text-bg-dark" />}
                      </div>
                      <span className="text-sm text-text-main capitalize flex-1">{inc} Windows</span>
                      <span className="text-xs text-text-muted font-mono">${inc === 'exterior' ? p.extTotal.toFixed(0) : p.intTotal.toFixed(0)}</span>
                    </label>
                  ))}
                  <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold pt-1">Add-ons</div>
                  {PRESET_ADDONS.map(addon => (
                    <label key={addon.id} className="flex items-center gap-3 cursor-pointer" onClick={() => p.toggleTierAddon(tier.id, addon.id)}>
                      <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${tier.addons.includes(addon.id) ? 'bg-white border-white' : 'border-border-focus'}`}>
                        {tier.addons.includes(addon.id) && <Check size={12} className="text-bg-dark" />}
                      </div>
                      <span className="text-sm text-text-main flex-1">{addon.label}</span>
                      <span className="text-xs text-text-muted font-mono">${addon.unitPrice}/ea</span>
                    </label>
                  ))}
                </div>
                <div className="px-4 py-3 bg-bg-dark border-t border-border-subtle flex justify-between items-center">
                  <span className="text-xs text-text-muted uppercase tracking-wider font-bold">Package Total</span>
                  <span className="text-xl font-black text-text-main">${p.tierTotal(tier).toFixed(2)}</span>
                </div>
              </div>
            ))}

            <button onClick={() => p.setPosStep('handoff')} className="w-full py-4 bg-white text-bg-dark text-sm font-black uppercase tracking-wider rounded-xl hover:bg-white/90 transition-colors flex items-center justify-center gap-2 mt-2">
              Hand to Customer <ChevronRight size={16}/>
            </button>
          </div>
        )}

        {/* ── STEP: HANDOFF ─────────────────────────────────────────── */}
        {p.posStep === 'handoff' && (
          <div className="flex flex-col items-center justify-center flex-1 gap-6 py-8 text-center">
            <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
              <Smartphone size={36} className="text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-black text-text-main mb-2">Hand to Customer</h2>
              <p className="text-sm text-text-muted max-w-xs">Pass the device to your customer so they can review the quote packages and complete checkout.</p>
            </div>
            <div className="w-full space-y-3 pt-2">
              <button onClick={() => p.setPosStep('choose')} className="w-full py-4 bg-white text-bg-dark text-sm font-black uppercase tracking-wider rounded-xl hover:bg-white/90 transition-colors">
                Customer is Ready
              </button>
              <button onClick={() => p.setPosStep('packages')} className="w-full py-3 border border-border-subtle text-sm font-bold text-text-muted hover:text-text-main rounded-xl transition-colors hover:border-white/20">
                ← Go Back
              </button>
            </div>
          </div>
        )}

        {/* ── STEP: CHOOSE PACKAGE ──────────────────────────────────── */}
        {p.posStep === 'choose' && (
          <div className="flex flex-col gap-4">
            <div className="text-center mb-2">
              <div className="text-xs text-text-muted uppercase tracking-widest mb-1">Hi, {p.customer?.name || 'there'}!</div>
              <h2 className="text-xl font-black text-text-main">Choose Your Package</h2>
              <p className="text-xs text-text-muted mt-1">{p.windows.large + p.windows.medium + p.windows.small} windows · {p.customer?.address}</p>
            </div>

            {p.tiers.map(tier => {
              const total = p.tierTotal(tier);
              const isSelected = p.selectedTierId === tier.id;
              return (
                <div key={tier.id} onClick={() => p.setSelectedTierId(tier.id)} className={`rounded-xl border-2 overflow-hidden cursor-pointer transition-all ${isSelected ? 'border-white' : 'border-border-subtle hover:border-border-focus'}`}>
                  <div className="p-4 flex items-start justify-between">
                    <div>
                      <div className="text-base font-black text-text-main mb-0.5">{tier.name}</div>
                      <div className="text-xs text-text-muted">{tier.description}</div>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {tier.includes.map(inc => <span key={inc} className="text-[10px] bg-white/5 border border-white/10 px-2 py-0.5 rounded-full capitalize text-text-muted">{inc}</span>)}
                        {tier.addons.map(id => { const a = PRESET_ADDONS.find(x => x.id === id); return a ? <span key={id} className="text-[10px] bg-white/5 border border-white/10 px-2 py-0.5 rounded-full text-text-muted">{a.label}</span> : null; })}
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-4">
                      <div className="text-2xl font-black text-text-main">${total.toFixed(0)}</div>
                      <div className="text-[10px] text-text-muted">total</div>
                    </div>
                  </div>
                  {isSelected && <div className="bg-white px-4 py-2 flex items-center gap-2"><Check size={14} className="text-bg-dark"/><span className="text-xs font-black text-bg-dark uppercase tracking-wider">Selected</span></div>}
                </div>
              );
            })}

            <button disabled={!p.selectedTierId} onClick={() => p.setPosStep('sign')} className="w-full py-4 bg-white text-bg-dark text-sm font-black uppercase tracking-wider rounded-xl hover:bg-white/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors mt-2 flex items-center justify-center gap-2">
              Continue <ChevronRight size={16}/>
            </button>
          </div>
        )}

        {/* ── STEP: SIGN ────────────────────────────────────────────── */}
        {p.posStep === 'sign' && (
          <div className="flex flex-col gap-5">
            <div className="text-center">
              <h2 className="text-xl font-black text-text-main mb-1">Sign to Approve</h2>
              <p className="text-xs text-text-muted">Please sign below to authorize the {p.chosenTier?.name} package for ${p.chosenTotal.toFixed(2)}.</p>
            </div>

            <div className="bg-bg-panel border border-border-subtle rounded-xl p-4 space-y-1">
              <div className="flex justify-between text-sm"><span className="text-text-muted">Package</span><span className="font-bold text-text-main">{p.chosenTier?.name}</span></div>
              <div className="flex justify-between text-sm"><span className="text-text-muted">Total</span><span className="font-black text-text-main text-lg">${p.chosenTotal.toFixed(2)}</span></div>
            </div>

            <SignaturePad hasSigned={p.hasSigned} setHasSigned={p.setHasSigned} />

            <button disabled={!p.hasSigned} onClick={() => p.setPosStep('payment')} className="w-full py-4 bg-white text-bg-dark text-sm font-black uppercase tracking-wider rounded-xl hover:bg-white/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2">
              Proceed to Payment <ChevronRight size={16}/>
            </button>
            <button onClick={() => p.setPosStep('choose')} className="w-full py-2 text-xs text-text-muted hover:text-text-main transition-colors">← Back</button>
          </div>
        )}

        {/* ── STEP: PAYMENT ─────────────────────────────────────────── */}
        {p.posStep === 'payment' && (
          <div className="flex flex-col gap-5">
            <div className="text-center">
              <h2 className="text-xl font-black text-text-main mb-1">Payment</h2>
              <p className="text-xs text-text-muted">${p.chosenTotal.toFixed(2)} · {p.chosenTier?.name}</p>
            </div>

            <div className="bg-bg-panel border border-border-subtle rounded-xl p-4 space-y-4">
              <div>
                <label className="block text-[10px] text-text-muted uppercase tracking-widest font-bold mb-2">Name on Card</label>
                <input type="text" value={p.cardName} onChange={e => p.setCardName(e.target.value)} placeholder="Jane Smith" className="w-full bg-bg-dark border border-border-subtle rounded-xl px-4 py-3 text-sm text-text-main focus:border-white/30 focus:outline-none" />
              </div>
              <div>
                <label className="block text-[10px] text-text-muted uppercase tracking-widest font-bold mb-2">Card Number</label>
                <div className="relative">
                  <input type="text" value={p.cardNumber} maxLength={19} onChange={e => p.setCardNumber(e.target.value.replace(/\D/g,'').replace(/(.{4})/g,'$1 ').trim())} placeholder="0000 0000 0000 0000" className="w-full bg-bg-dark border border-border-subtle rounded-xl px-4 py-3 text-sm text-text-main focus:border-white/30 focus:outline-none pr-12 font-mono tracking-wider" />
                  <CreditCard size={16} className="absolute right-4 top-3.5 text-text-muted" />
                </div>
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-[10px] text-text-muted uppercase tracking-widest font-bold mb-2">Expiry</label>
                  <input type="text" value={p.cardExpiry} maxLength={5} onChange={e => { const v = e.target.value.replace(/\D/g,''); p.setCardExpiry(v.length > 2 ? `${v.slice(0,2)}/${v.slice(2)}` : v); }} placeholder="MM/YY" className="w-full bg-bg-dark border border-border-subtle rounded-xl px-4 py-3 text-sm text-text-main focus:border-white/30 focus:outline-none font-mono" />
                </div>
                <div className="w-28">
                  <label className="block text-[10px] text-text-muted uppercase tracking-widest font-bold mb-2">CVC</label>
                  <input type="text" value={p.cardCvc} maxLength={4} onChange={e => p.setCardCvc(e.target.value.replace(/\D/g,''))} placeholder="123" className="w-full bg-bg-dark border border-border-subtle rounded-xl px-4 py-3 text-sm text-text-main focus:border-white/30 focus:outline-none font-mono" />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[10px] text-text-muted justify-center">
              <Lock size={10}/> Payment info is encrypted and stored on file
            </div>

            <button
              disabled={p.cardNumber.replace(/\s/g,'').length < 16 || p.cardExpiry.length < 5 || p.cardCvc.length < 3 || !p.cardName.trim()}
              onClick={() => { p.onComplete(); p.setPosStep('done'); }}
              className="w-full py-4 bg-white text-bg-dark text-sm font-black uppercase tracking-wider rounded-xl hover:bg-white/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              Authorize ${p.chosenTotal.toFixed(2)}
            </button>
            <button onClick={() => p.setPosStep('sign')} className="w-full py-2 text-xs text-text-muted hover:text-text-main transition-colors">← Back</button>
          </div>
        )}

        {/* ── STEP: DONE ────────────────────────────────────────────── */}
        {p.posStep === 'done' && (
          <div className="flex flex-col items-center justify-center flex-1 gap-6 py-8 text-center">
            <div className="w-20 h-20 rounded-full bg-accent-green/10 border border-accent-green/30 flex items-center justify-center">
              <CheckCircle size={40} className="text-accent-green" />
            </div>
            <div>
              <h2 className="text-2xl font-black text-text-main mb-2">All Done!</h2>
              <p className="text-sm text-text-muted">Quote approved and payment captured.</p>
              <div className="mt-4 bg-bg-panel border border-border-subtle rounded-xl p-4 text-left space-y-2">
                <div className="flex justify-between text-sm"><span className="text-text-muted">Package</span><span className="font-bold text-text-main">{p.chosenTier?.name}</span></div>
                <div className="flex justify-between text-sm"><span className="text-text-muted">Amount</span><span className="font-black text-accent-green">${p.chosenTotal.toFixed(2)}</span></div>
                <div className="flex justify-between text-sm"><span className="text-text-muted">Card</span><span className="font-mono text-text-main">•••• {p.cardNumber.slice(-4)}</span></div>
              </div>
            </div>
            <button onClick={p.onReset} className="w-full py-4 bg-white text-bg-dark text-sm font-black uppercase tracking-wider rounded-xl hover:bg-white/90 transition-colors flex items-center justify-center gap-2">
              <RotateCcw size={16}/> New Quote
            </button>
          </div>
        )}

      </div>
    </div>
  );
}

/* ── SIGNATURE PAD ──────────────────────────────────────────────────────── */

function SignaturePad({ hasSigned, setHasSigned }: { hasSigned: boolean; setHasSigned: (v: boolean) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const lastPos = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#1c1c21';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  const getPos = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ('touches' in e) {
      return { x: (e.touches[0].clientX - rect.left) * scaleX, y: (e.touches[0].clientY - rect.top) * scaleY };
    }
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current; if (!canvas) return;
    drawing.current = true;
    lastPos.current = getPos(e, canvas);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!drawing.current) return;
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const pos = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(lastPos.current!.x, lastPos.current!.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = '#f0f0f2';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    lastPos.current = pos;
    setHasSigned(true);
  };

  const endDraw = () => { drawing.current = false; lastPos.current = null; };

  const clear = () => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    ctx.fillStyle = '#1c1c21';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasSigned(false);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="text-[10px] text-text-muted uppercase tracking-widest font-bold">Signature</label>
        <button onClick={clear} className="flex items-center gap-1 text-[10px] text-text-muted hover:text-text-main transition-colors"><RotateCcw size={10}/> Clear</button>
      </div>
      <div className="rounded-xl overflow-hidden border border-border-subtle">
        <canvas
          ref={canvasRef}
          width={600} height={180}
          className="w-full touch-none cursor-crosshair block"
          style={{ background: '#1c1c21' }}
          onMouseDown={startDraw} onMouseMove={draw} onMouseUp={endDraw} onMouseLeave={endDraw}
          onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={endDraw}
        />
      </div>
      {!hasSigned && <p className="text-[10px] text-text-muted text-center mt-2">Sign above with your finger or mouse</p>}
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="text-[10px] text-text-muted uppercase tracking-widest font-bold">{children}</div>;
}
