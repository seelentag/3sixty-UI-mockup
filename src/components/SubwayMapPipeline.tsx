import React, { useState, useEffect } from 'react';
import { CheckCircle, Clock, Check, AlertCircle } from 'lucide-react';

type StageType = 'macro' | 'object' | 'micro';

interface Action {
  id: string;
  label: string;
  type: 'release-valve' | 'task';
  completed?: boolean;
}

interface Stage {
  id: string;
  label: string;
  type: StageType;
  status: 'completed' | 'current' | 'pending';
  macroParentId?: string;
  objectParentId?: string;
  actions?: Action[];
  metadata?: string;
}

const mockSubwayData: Stage[] = [
  // MACROS
  { id: 'm1', label: 'Acquisition', type: 'macro', status: 'completed', metadata: 'Lead Pipeline' },
  { id: 'm2', label: 'Execution', type: 'macro', status: 'current', metadata: 'Job Pipeline' },
  { id: 'm3', label: 'Billing', type: 'macro', status: 'pending', metadata: 'Timeero & QuickBooks' },
  { id: 'm4', label: 'Retention', type: 'macro', status: 'pending', metadata: 'Customer Lifecycle' },

  // OBJECTS (m1 - Acquisition)
  { id: 'o1', label: 'Lead', type: 'object', status: 'completed', macroParentId: 'm1', metadata: 'New Inquiry' },
  { id: 'o2', label: 'Quote', type: 'object', status: 'completed', macroParentId: 'm1', metadata: 'Sent Estimate' },
  { id: 'o3', label: 'Approved', type: 'object', status: 'completed', macroParentId: 'm1', metadata: 'Won' },

  // OBJECTS (m2 - Execution)
  { id: 'o4', label: 'Scheduled', type: 'object', status: 'completed', macroParentId: 'm2', metadata: 'On Calendar' },
  { id: 'o5', label: 'Serviced', type: 'object', status: 'current', macroParentId: 'm2', metadata: 'In Progress' },
  { id: 'o6', label: 'Call back', type: 'object', status: 'pending', macroParentId: 'm2', metadata: 'Exceptions' },

  // OBJECTS (m3 - Billing)
  { id: 'o7', label: 'Pay Sent', type: 'object', status: 'pending', macroParentId: 'm3', metadata: 'Invoiced' },
  { id: 'o8', label: 'Pay Received', type: 'object', status: 'pending', macroParentId: 'm3', metadata: 'Closed' },

  // OBJECTS (m4 - Retention)
  { id: 'o9', label: 'Active', type: 'object', status: 'pending', macroParentId: 'm4', metadata: 'Recurring' },
  { id: 'o10', label: 'Attrition Stat', type: 'object', status: 'pending', macroParentId: 'm4', metadata: 'Lost Contract' },

  // MICROS (Lead - o1)
  { id: 'mic_l1', label: 'New Lead', type: 'micro', status: 'completed', objectParentId: 'o1' },
  { id: 'mic_l2', label: 'Contacted', type: 'micro', status: 'completed', objectParentId: 'o1' },

  // MICROS (Quote - o2)
  { id: 'mic_q1', label: 'Quoted', type: 'micro', status: 'completed', objectParentId: 'o2' },
  { id: 'mic_q2', label: 'Follow Up', type: 'micro', status: 'completed', objectParentId: 'o2' },

  // MICROS (Approved - o3)
  { id: 'mic_a1', label: 'Contract Signed', type: 'micro', status: 'completed', objectParentId: 'o3' },
  { id: 'mic_a2', label: 'Won', type: 'micro', status: 'completed', objectParentId: 'o3' },

  // MICROS (Scheduled - o4)
  { id: 'mic_s1', label: 'Tech Assigned', type: 'micro', status: 'completed', objectParentId: 'o4' },
  { 
    id: 'mic_s2', label: 'Dispatched', type: 'micro', status: 'completed', objectParentId: 'o4',
    actions: [
      { id: 'a1', label: 'Send ETA text', type: 'task', completed: true },
      { id: 'a2', label: 'Check in', type: 'task', completed: true }
    ]
  },
  { id: 'mic_s3', label: 'Arrived', type: 'micro', status: 'completed', objectParentId: 'o4' },

  // MICROS (Serviced - o5)
  { id: 'mic_srv1', label: 'In Progress', type: 'micro', status: 'completed', objectParentId: 'o5' },
  { 
    id: 'mic_srv2', label: 'End of Job Sheet', type: 'micro', status: 'current', objectParentId: 'o5',
    actions: [
      { id: 'a3', label: 'Sign-off sheet', type: 'task', completed: true },
      { id: 'a4', label: 'Work completed check', type: 'task' },
      { id: 'a5', label: 'Quality check list', type: 'task' },
      { id: 'a6', label: 'Before & After Photos', type: 'task' },
      { id: 'a7', label: 'Notes (private/public)', type: 'task' }
    ]
  },
  { 
    id: 'mic_srv3', label: 'Exceptions', type: 'micro', status: 'pending', objectParentId: 'o5',
    actions: [
      { id: 'a8', label: 'Reschedule/Cancel', type: 'release-valve' },
      { id: 'a9', label: 'Note: Weather/QA Issue', type: 'release-valve' },
      { id: 'a10', label: 'Need Time (Inventory)', type: 'release-valve' }
    ]
  },
  { id: 'mic_srv4', label: 'Completed', type: 'micro', status: 'pending', objectParentId: 'o5' },

  // MICROS (Call back - o6)
  { id: 'mic_cb1', label: 'QC/QA Notified', type: 'micro', status: 'pending', objectParentId: 'o6' },
  { id: 'mic_cb2', label: 'Re-Scheduled', type: 'micro', status: 'pending', objectParentId: 'o6' },
  { id: 'mic_cb3', label: 'Serviced Again', type: 'micro', status: 'pending', objectParentId: 'o6' },

  // MICROS (Pay Sent - o7)
  { 
    id: 'mic_p1', label: 'Invoice Gen', type: 'micro', status: 'pending', objectParentId: 'o7',
    actions: [
      { id: 'a11', label: 'Sync to QuickBooks', type: 'task' },
      { id: 'a12', label: 'Timeero Payroll Sync', type: 'task' }
    ]
  },
  { id: 'mic_p2', label: 'Invoice Sent', type: 'micro', status: 'pending', objectParentId: 'o7' },

  // MICROS (Pay Received - o8)
  { id: 'mic_pr1', label: 'Received', type: 'micro', status: 'pending', objectParentId: 'o8' },
  { id: 'mic_pr2', label: 'Closed', type: 'micro', status: 'pending', objectParentId: 'o8' },

  // MICROS (Active - o9)
  { id: 'mic_act1', label: 'New', type: 'micro', status: 'pending', objectParentId: 'o9' },
  { 
    id: 'mic_act2', label: 'Recurring', type: 'micro', status: 'pending', objectParentId: 'o9',
    actions: [
      { id: 'a13', label: 'Check Grandfathered Pricing', type: 'task' },
      { id: 'a14', label: 'Bulk Messaging / Campaign', type: 'task' }
    ]
  },
  
  // MICROS (Attrition Stat - o10)
  { id: 'mic_att1', label: 'Inactive', type: 'micro', status: 'pending', objectParentId: 'o10' },
  { 
    id: 'mic_att2', label: 'Lost Contract', type: 'micro', status: 'pending', objectParentId: 'o10',
    actions: [
      { id: 'a15', label: 'Log Reason Why', type: 'task' }
    ]
  }
];

export interface SubwayMapPipelineProps {
  headerLeft?: React.ReactNode;
  headerRight?: React.ReactNode;
}

export default function SubwayMapPipeline({ headerLeft, headerRight }: SubwayMapPipelineProps) {
  const [selectedMacroId, setSelectedMacroId] = useState<string | null>('m2');
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>('o5');
  const [expandedMicroId, setExpandedMicroId] = useState<string | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    setIsAnimating(true);
    const timer = setTimeout(() => setIsAnimating(false), 300);
    return () => clearTimeout(timer);
  }, [selectedMacroId, selectedObjectId]);

  const handleNodeClick = (stage: Stage) => {
    if (stage.type === 'macro') {
      setSelectedMacroId(stage.id === selectedMacroId ? null : stage.id);
      setSelectedObjectId(null);
    } else if (stage.type === 'object') {
      setSelectedObjectId(stage.id === selectedObjectId ? null : stage.id);
    } else if (stage.type === 'micro') {
      setExpandedMicroId(expandedMicroId === stage.id ? null : stage.id);
    }
  };

  const macros = mockSubwayData.filter(s => s.type === 'macro');
  const objects = selectedMacroId ? mockSubwayData.filter(s => s.type === 'object' && s.macroParentId === selectedMacroId) : [];
  const micros = selectedObjectId ? mockSubwayData.filter(s => s.type === 'micro' && s.objectParentId === selectedObjectId) : [];

  const getProgressPercentage = (stage: Stage) => {
    if (stage.status !== 'current') return 0;
    
    let children: Stage[] = [];
    if (stage.type === 'macro') {
      children = mockSubwayData.filter(s => s.type === 'object' && s.macroParentId === stage.id);
    } else if (stage.type === 'object') {
      children = mockSubwayData.filter(s => s.type === 'micro' && s.objectParentId === stage.id);
    }
    
    if (children.length === 0) return 0;
    const completed = children.filter(c => c.status === 'completed').length;
    return Math.round((completed / children.length) * 100);
  };

  const getFillStyle = (stage: Stage, isHorizontal: boolean = false) => {
    if (stage.status !== 'current') return {};
    const progress = getProgressPercentage(stage);
    if (progress === 0) return {};
    
    const fillValue = `${progress}%`;
    const color = 'rgba(255, 255, 255, 0.2)'; // Neutral/White highlight
    
    if (isHorizontal) {
       return { backgroundImage: `linear-gradient(to right, ${color} ${fillValue}, transparent ${fillValue})` };
    }

    if (stage.type === 'macro') {
      // For rotated diamond, -45deg gradient goes vertically bottom to top visually
      return { backgroundImage: `linear-gradient(-45deg, ${color} ${fillValue}, transparent ${fillValue})` };
    } else {
      return { backgroundImage: `linear-gradient(to top, ${color} ${fillValue}, transparent ${fillValue})` };
    }
  };

  const renderShapeIcon = (status: string, type: StageType) => {
    const iconSize = 16;
    if (status === 'completed') {
      if (type === 'macro') {
        return <div className="-rotate-45"><Check size={iconSize} strokeWidth={4} /></div>;
      }
      return <Check size={iconSize} strokeWidth={4} />;
    }
    return null;
  };

  const renderShape = (stage: Stage, isSelected: boolean) => {
    const { type, status } = stage;
    let classes = `transition-all duration-300 z-10 flex items-center justify-center shrink-0 cursor-pointer `;
    
    const size = 'w-8 h-8';
    
    if (status === 'completed') {
      classes += `bg-white border-[2px] border-white text-bg-dark shadow-[0_0_15px_rgba(255,255,255,0.3)] `;
    } else if (status === 'current') {
      classes += `bg-bg-dark border-[3px] border-accent-cyan text-accent-cyan shadow-[0_0_20px_rgba(34,211,238,0.6)] `;
    } else {
      classes += "bg-bg-panel border-[2px] border-border-subtle text-transparent ";
    }

    if (isSelected && status !== 'completed') {
      classes += " scale-110";
    }

    if (type === 'macro') {
       classes += `${size} rounded-[4px] rotate-45 `;
    } else if (type === 'object') {
       classes += `${size} rounded-full `;
    } else {
       classes += `${size} rounded-[6px] `;
    }

    return (
      <div className={classes} style={getFillStyle(stage)}>
        {renderShapeIcon(status, type)}
      </div>
    );
  };

  const renderStretchedParentShape = (stage: Stage, isActive: boolean = true) => {
    const { type, status } = stage;
    let containerClasses = `transition-transform duration-300 flex items-center justify-center px-10 py-2.5 relative overflow-hidden z-10 w-full h-full `;
    
    if (isActive) {
        containerClasses += `hover:scale-105 cursor-pointer shadow-[0_0_20px_rgba(34,211,238,0.4)] pointer-events-auto `;
    } else {
        containerClasses += `opacity-40 pointer-events-none `;
    }

    // Status styling
    if (status === 'completed') {
      containerClasses += `bg-white border-[2px] border-white text-bg-dark `;
    } else if (status === 'current') {
      containerClasses += `bg-bg-dark border-[3px] border-accent-cyan text-accent-cyan ring-4 ring-bg-dark `;
    } else {
      containerClasses += "bg-bg-panel border-[2px] border-border-subtle text-text-muted ";
    }

    // Shape styling based on type
    let shapeClass = '';
    if (type === 'macro') {
       shapeClass = `clip-path-hexagon rounded-sm`;
    } else if (type === 'object') {
       shapeClass = `rounded-full`;
    } else {
       shapeClass = `rounded-[8px]`;
    }
    
    containerClasses += shapeClass + ' ';

    let textStyle = '';
    if (status === 'completed') textStyle = 'text-bg-dark';
    else if (status === 'current') textStyle = 'text-accent-cyan';
    else textStyle = 'text-text-muted';

    return (
      <div className="relative">
        {/* Solid background to prevent line from showing through opacity */}
        {!isActive && (
            <div 
               className={`absolute inset-0 bg-bg-card z-0 ${shapeClass}`} 
               style={{ clipPath: type === 'macro' ? 'polygon(15% 0, 85% 0, 100% 50%, 85% 100%, 15% 100%, 0 50%)' : undefined }}
            />
        )}
        <div 
          className={containerClasses}
          style={{
            ...getFillStyle(stage, true),
            clipPath: type === 'macro' ? 'polygon(15% 0, 85% 0, 100% 50%, 85% 100%, 15% 100%, 0 50%)' : undefined
          }}
          onClick={isActive ? handleBack : undefined}
        >
          <span className={`text-sm font-black uppercase tracking-widest whitespace-nowrap drop-shadow-sm ${textStyle} relative z-10`}>
              {stage.label}
          </span>
        </div>
      </div>
    );
  };

  const getLineClass = (status: string, nextStatus: string | undefined, _currentProgress: number = 0) => {
    let base = "transition-all duration-500 w-full h-[6px] rounded-full "; 
    
    if (status === 'completed' && nextStatus !== 'pending') {
      base += "bg-white/50 shadow-[0_0_10px_rgba(255,255,255,0.2)]";
    } else if (status === 'completed' && nextStatus === 'pending') {
      base += "bg-gradient-to-r from-white/50 to-border-subtle"; 
    } else {
      base += "bg-border-subtle/50";
    }

    return base;
  };

  const getLineStyle = (status: string, _nextStatus: string | undefined, progress: number) => {
      if (status === 'current' && progress > 0) {
          const color = 'rgba(255, 255, 255, 0.4)'; // Neutral/White highlight
          return { background: `linear-gradient(to right, ${color} ${progress}%, rgba(255,255,255,0.1) ${progress}%)` };
      }
      return {};
  };

  const handleBack = () => {
    if (selectedObjectId) {
      setSelectedObjectId(null);
    } else if (selectedMacroId) {
      setSelectedMacroId(null);
      setSelectedObjectId(null);
    }
  };

  const renderParentBannerContent = (stages: Stage[], selectedId: string | null) => {
    if (!selectedId) return null;
    const selectedIndex = stages.findIndex(s => s.id === selectedId);
    if (selectedIndex === -1) return null;
    const selectedStage = stages[selectedIndex];
    const nextStage = selectedIndex < stages.length - 1 ? stages[selectedIndex + 1] : null;
    const prevStage = selectedIndex > 0 ? stages[selectedIndex - 1] : null;
    
    const progress = getProgressPercentage(selectedStage);

    return (
        <div className="absolute top-1/2 left-1/2 w-full max-w-3xl -translate-x-1/2 -translate-y-1/2 flex items-center justify-center h-full group z-30 pointer-events-none">
            {/* Horizontal Line background spanning the container */}
            <div className="absolute top-1/2 left-12 right-12 h-[6px] -translate-y-1/2 flex z-0 rounded-full overflow-hidden bg-border-subtle/30 pointer-events-none">
                <div 
                    className="h-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.4)] transition-all duration-500" 
                    style={{ width: `calc(50% + ${progress / 2}%)` }}
                ></div>
            </div>

            {/* Parent Stretched Shape Container */}
            <div className="relative z-10 flex items-center w-full h-full mx-auto justify-center pointer-events-none">
                {/* Faint Previous Node */}
                {prevStage && (
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 flex-shrink-0">
                        {renderStretchedParentShape(prevStage, false)}
                    </div>
                )}

                {/* Active Node (centered in its own wrapper to maintain the line logic) */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex-shrink-0 pointer-events-auto">
                    {renderStretchedParentShape(selectedStage, true)}
                </div>

                {/* Faint Next Node */}
                {nextStage && (
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 flex-shrink-0">
                        {renderStretchedParentShape(nextStage, false)}
                    </div>
                )}
            </div>
        </div>
    );
  };

  const renderPipelineLevel = (stages: Stage[], levelType: StageType) => {
    if (stages.length === 0) return null;

    return (
      <div className={`relative flex flex-col items-center justify-center w-full px-12 transition-all duration-300 ease-in-out py-8 ${
        isAnimating ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
      }`}>
        <div className="flex items-center w-full justify-between relative">
            
            {/* Continuous background line for intersections */}
            <div className="absolute top-1/2 left-8 right-8 h-[6px] -translate-y-1/2 flex z-0">
               {stages.map((stage, idx) => {
                   if (idx === stages.length - 1) return null;
                   const nextStage = stages[idx + 1];
                   const progress = getProgressPercentage(stage);
                   return (
                       <div key={`line-${stage.id}`} className="flex-1 px-4 relative flex items-center">
                           <div className={getLineClass(stage.status, nextStage.status)} style={getLineStyle(stage.status, nextStage.status, progress)}></div>
                       </div>
                   )
               })}
            </div>

            {stages.map((stage) => {
            const isExpanded = expandedMicroId === stage.id;
            const isSelected = stage.id === selectedMacroId || stage.id === selectedObjectId;

            return (
                <React.Fragment key={stage.id}>
                  <div className="relative flex flex-col items-center z-10 shrink-0 group">
                      {/* Horizontal Label Above */}
                      <div className="absolute bottom-[calc(100%+1.5rem)] flex flex-col items-center justify-end h-16 pointer-events-none z-20">
                          <span className={`text-[12px] font-bold tracking-wider uppercase whitespace-nowrap transition-colors text-center ${
                              stage.status === 'current' ? 'text-accent-cyan drop-shadow-[0_0_8px_rgba(34,211,238,0.4)]' :
                              stage.status === 'completed' ? 'text-text-main' : 'text-text-muted/70'
                          }`}>
                              {stage.label}
                          </span>
                      </div>

                      {/* Node Shape */}
                      <div onClick={() => handleNodeClick(stage)} className="relative z-10 hover:scale-110 transition-transform duration-200 bg-bg-dark rounded-full p-1.5 cursor-pointer">
                          {renderShape(stage, isSelected)}
                      </div>

                      {/* Data/Metadata Below Node */}
                      <div className="absolute top-[calc(100%+1.25rem)] w-40 flex flex-col items-center gap-1.5 pointer-events-none z-30">
                          {stage.metadata && (
                              <span className="text-[11px] font-medium text-text-muted transition-opacity flex items-center justify-center gap-1.5 bg-bg-panel/60 border border-border-subtle/30 backdrop-blur-md rounded-md px-2 py-1 shadow-sm">
                                  {stage.status === 'current' ? <Clock size={12} className="text-accent-cyan"/> : null}
                                  {stage.metadata}
                              </span>
                          )}
                          {levelType === 'micro' && stage.actions && (
                              <span className="text-[10px] font-bold text-accent-cyan uppercase tracking-wider opacity-0 group-hover:opacity-100 transition-opacity bg-accent-cyan/10 border border-accent-cyan/30 rounded-full px-2.5 py-0.5 shadow-sm whitespace-nowrap">
                                  {stage.actions.length} Action{stage.actions.length !== 1 ? 's' : ''}
                              </span>
                          )}
                      </div>

                      {/* Actions Dropdown */}
                      {levelType === 'micro' && stage.actions && (
                      <div className={`absolute top-[calc(100%+3.5rem)] left-1/2 -translate-x-1/2 w-64 flex flex-col gap-2 z-40 transition-all duration-300 origin-top ${
                          isExpanded ? 'opacity-100 scale-100 pointer-events-auto' : 'opacity-0 scale-95 pointer-events-none'
                      }`}>
                          <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rotate-45 bg-bg-panel border-l border-t border-border-subtle z-0"></div>
                          <div className="relative bg-bg-panel border border-border-subtle rounded-xl p-2 shadow-2xl flex flex-col gap-1.5 z-10">
                              {stage.actions.map(action => (
                              <div key={action.id} className={`text-[11px] uppercase tracking-widest p-2.5 rounded-lg flex items-center justify-between transition-colors ${
                                  action.type === 'release-valve' 
                                  ? 'bg-accent-orange/10 text-accent-orange hover:bg-accent-orange/20 cursor-pointer' 
                                  : action.completed 
                                      ? 'bg-accent-green/10 text-accent-green'
                                      : 'bg-bg-dark text-text-main cursor-pointer hover:bg-bg-dark/80 border border-border-subtle/50'
                              }`}>
                                  <span className="flex items-center gap-2.5 font-bold text-left">
                                  {action.type === 'release-valve' ? <AlertCircle size={14} className="shrink-0"/> : action.completed ? <CheckCircle size={14} className="shrink-0 text-accent-green" strokeWidth={2.5}/> : <div className="w-3.5 h-3.5 rounded-full border-[1.5px] border-text-muted shrink-0"/>}
                                  {action.label}
                                  </span>
                              </div>
                              ))}
                          </div>
                      </div>
                      )}
                  </div>
                </React.Fragment>
            )
            })}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full bg-bg-dark flex flex-col font-sans overflow-hidden">
      {/* Dynamic Header Area */}
      <div className="p-4 border-b border-border-subtle flex justify-between items-center bg-bg-card shrink-0 gap-8 min-h-[5.5rem] relative z-10">
        <div className="flex-shrink-0 max-w-[40%] z-20 pointer-events-auto">
            {headerLeft}
        </div>
        
        <div className="absolute inset-0 mx-auto pointer-events-none flex items-center justify-center z-30">
            {selectedObjectId ? renderParentBannerContent(objects, selectedObjectId)
             : selectedMacroId ? renderParentBannerContent(macros, selectedMacroId)
             : null}
        </div>

        <div className="flex-shrink-0 z-20 relative pointer-events-auto">
            {headerRight}
        </div>
      </div>

      <div className="flex-1 flex flex-col w-full overflow-y-auto overflow-x-hidden custom-scrollbar bg-bg-dark">
        {selectedObjectId ? (
          <div className="flex-1 w-full flex flex-col justify-center py-4">
            {renderPipelineLevel(micros, 'micro')}
          </div>
        ) : selectedMacroId ? (
          <div className="flex-1 w-full flex flex-col justify-center py-4">
            {renderPipelineLevel(objects, 'object')}
          </div>
        ) : (
          <div className="flex-1 w-full flex flex-col justify-center py-12">
            {renderPipelineLevel(macros, 'macro')}
          </div>
        )}
      </div>
    </div>
  );
}
