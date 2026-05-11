import { useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  type DragStartEvent,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Phone, Calendar, ArrowRight, Eye, Calculator } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../store/AppStore';
import type { Customer, Job, JobStatus } from '../types';

const COLUMNS = [
  { id: 'Lead', title: 'Quote Request', color: 'border-accent-green' },
  { id: 'Quote', title: 'Outstanding Quote', color: 'border-white' },
  { id: 'Approved', title: 'Job Order Request', color: 'border-accent-orange' },
  { id: 'Scheduled', title: 'Scheduled', color: 'border-accent-purple' },
  { id: 'Serviced', title: 'Job Complete', color: 'border-accent-cyan' },
  { id: 'Payment Sent', title: 'Invoice Sent', color: 'border-accent-red' },
  { id: 'Payment Received', title: 'Paid', color: 'border-accent-green' },
  { id: 'Exceptions', title: 'On Hold', color: 'border-text-muted' },
];

function SortableItem({ job, customers, onClick }: { job: Job; customers: Customer[]; onClick: (j: Job) => void }) {
  const navigate = useNavigate();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: job.id, data: job });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const isQuoteStage = job.status === 'Lead' || job.status === 'Quote';
  const customer = customers.find(c => c.id === job.customerId);

  const handleBuildQuote = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(`/quoting/${job.id}`);
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => {
        onClick(job);
      }}
      className="bg-bg-panel p-3 mb-2 rounded-sm border border-border-subtle cursor-pointer hover:border-white/30 transition-colors shadow-sm group"
    >
      <div className="flex justify-between items-start mb-2">
        <h4 className="font-bold text-text-main text-[11px] leading-tight line-clamp-2 group-hover:text-white transition-colors">{job.title}</h4>
      </div>
      <div className="text-[10px] text-text-muted space-y-1">
        <div className="font-bold text-text-main truncate">{customer?.name || 'Unknown'}</div>
        <div className="flex items-center gap-1">
           <Phone size={10} /> <span>{customer?.phone}</span>
        </div>
        {job.date && (
          <div className="flex items-center gap-1">
            <Calendar size={10} /> <span>{job.date}</span>
          </div>
        )}
      </div>

      {isQuoteStage && (
        <button
          onClick={handleBuildQuote}
          className="mt-3 w-full bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 text-white text-[9px] font-black uppercase tracking-widest py-1.5 rounded-sm flex items-center justify-center gap-2 transition-all"
        >
          <Calculator size={10} /> Build Quote
        </button>
      )}

      <div className="mt-2 pt-2 border-t border-border-subtle flex justify-between items-center text-[10px] text-text-muted">
        <span className="font-bold text-text-main">${job.price}</span>
        <ArrowRight size={10} className="opacity-0 group-hover:opacity-100 transition-opacity text-white" />
      </div>
    </div>
  );
}

export default function KanbanBoard() {
  const { jobs, customers, setJobStatus, reorderJobs } = useApp();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedPreviewJob, setSelectedPreviewJob] = useState<Job | null>(null);
  const navigate = useNavigate();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) { setActiveId(null); return; }

    const activeJobId = String(active.id);
    const overId = String(over.id);
    const isOverColumn = COLUMNS.some(col => col.id === overId);

    if (isOverColumn) {
      setJobStatus(activeJobId, overId as JobStatus);
    } else {
      const overJob = jobs.find(j => j.id === overId);
      if (overJob) {
        if (overJob.status !== jobs.find(j => j.id === activeJobId)?.status) {
          setJobStatus(activeJobId, overJob.status);
        }
        const ids = jobs.map(j => j.id);
        const fromIdx = ids.indexOf(activeJobId);
        const toIdx = ids.indexOf(overId);
        if (fromIdx !== -1 && toIdx !== -1) {
          reorderJobs(arrayMove(ids, fromIdx, toIdx));
        }
      }
    }
    setActiveId(null);
  };

  const getActiveJob = () => jobs.find(j => j.id === activeId);

  const handleCardClick = (job: Job) => {
    if (!activeId) setSelectedPreviewJob(job);
  };

  const handleOpenFullJob = () => {
    if (selectedPreviewJob) {
      navigate(`/job/${selectedPreviewJob.id}`);
    }
  };

  return (
    <div className="h-full flex gap-4 relative">
      <div className="flex-1 overflow-x-auto custom-scrollbar flex">
        <DndContext 
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-2 min-w-max h-full pb-2">
            {COLUMNS.map(column => {
              const columnJobs = jobs.filter(j => j.status === column.id || (column.id === 'Exceptions' && !COLUMNS.slice(0,-1).find(c=>c.id===j.status)));
              
              return (
                <div key={column.id} className="w-[280px] flex-shrink-0 flex flex-col h-full bg-bg-dark border border-border-subtle rounded-sm p-2">
                  {/* Column Header */}
                  <div className={`text-xs font-bold text-text-main uppercase tracking-wider mb-3 pb-2 border-b-2 ${column.color} flex justify-between items-center`}>
                    {column.title}
                    <span className="bg-bg-panel border border-border-subtle text-text-muted text-[10px] px-1.5 py-0.5 rounded-sm">
                      {columnJobs.length}
                    </span>
                  </div>
                  
                  {/* Droppable Area */}
                  <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
                    <SortableContext 
                      items={columnJobs.map(j => j.id)} 
                      strategy={verticalListSortingStrategy}
                    >
                      {columnJobs.length === 0 && (
                        <div className="h-full flex items-center justify-center text-text-muted text-[10px] italic mt-4">
                          Empty
                        </div>
                      )}
                      {columnJobs.map(job => (
                        <SortableItem key={job.id} job={job} customers={customers} onClick={handleCardClick} />
                      ))}
                    </SortableContext>
                  </div>
                </div>
              );
            })}
          </div>
          
          <DragOverlay>
            {activeId ? (() => {
              const job = getActiveJob();
              const customer = customers.find(c => c.id === job?.customerId);
              return (
                <div className="bg-bg-panel p-3 rounded-sm border border-border-subtle shadow-xl cursor-grabbing opacity-90 scale-105">
                  <h4 className="font-bold text-text-main text-[11px] leading-tight line-clamp-2">{job?.title}</h4>
                  <div className="text-[10px] text-text-muted mt-1">{customer?.name}</div>
                </div>
              );
            })() : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Preview Pane */}
      {selectedPreviewJob && (
        <div className="w-80 bg-bg-panel border border-border-subtle rounded-sm flex flex-col shrink-0 overflow-hidden shadow-xl animate-in slide-in-from-right-4 h-full">
          <div className="p-4 border-b border-border-subtle bg-bg-card flex justify-between items-start">
            <h3 className="font-bold text-text-main text-sm uppercase tracking-wide">Job Preview</h3>
            <button onClick={() => setSelectedPreviewJob(null)} className="text-text-muted hover:text-text-main text-xs uppercase font-bold tracking-wider">Close</button>
          </div>
          <div className="p-4 flex-1 overflow-y-auto custom-scrollbar space-y-4">
             <div>
               <div className="text-[10px] text-text-muted uppercase tracking-wider font-bold mb-1">Job Title</div>
               <div className="text-sm text-text-main font-bold">{selectedPreviewJob.title}</div>
             </div>
             <div>
               <div className="text-[10px] text-text-muted uppercase tracking-wider font-bold mb-1">Customer</div>
               <div className="text-xs text-text-main">{customers.find(c => c.id === selectedPreviewJob.customerId)?.name || 'Unknown'}</div>
             </div>
             <div>
               <div className="text-[10px] text-text-muted uppercase tracking-wider font-bold mb-1">Date</div>
               <div className="text-xs text-text-main flex items-center gap-2"><Calendar size={12} /> {selectedPreviewJob.date}</div>
             </div>
             <div>
               <div className="text-[10px] text-text-muted uppercase tracking-wider font-bold mb-1">Price</div>
               <div className="text-sm font-black text-accent-green">${selectedPreviewJob.price}</div>
             </div>
             <div>
               <div className="text-[10px] text-text-muted uppercase tracking-wider font-bold mb-1">Notes</div>
               <div className="text-xs text-text-main">{selectedPreviewJob.notes || 'No notes.'}</div>
             </div>
          </div>
          <div className="p-4 border-t border-border-subtle bg-bg-dark space-y-2">
            {(selectedPreviewJob.status === 'Lead' || selectedPreviewJob.status === 'Quote') && (
              <button
                onClick={() => navigate(`/quoting/${selectedPreviewJob.id}`)}
                className="w-full bg-white text-bg-dark py-2 rounded-sm text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-white/90 transition-colors"
              >
                <Calculator size={14} /> Build Quote
              </button>
            )}
            <button 
              onClick={handleOpenFullJob} 
              className="w-full bg-bg-panel border border-border-subtle text-text-main py-2 rounded-sm text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:border-white/30 transition-colors"
            >
              <Eye size={14} /> Open Full Job Details
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
