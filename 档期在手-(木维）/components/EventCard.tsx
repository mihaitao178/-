
import React, { useRef, useEffect } from 'react';
import { ScheduleEvent, ProgressStatus } from '../types';
import { MapPin, User, Video, Star, Scissors, FileText } from 'lucide-react';

interface EventCardProps {
  event: ScheduleEvent;
  onClick: (e: React.MouseEvent) => void;
  onPreview?: (event: ScheduleEvent, rect: DOMRect) => void;
  onHidePreview?: () => void;
}

const EventCard: React.FC<EventCardProps> = ({ event, onClick, onPreview, onHidePreview }) => {
  const { details } = event;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  // Check if balance due date is passed
  const isBalanceDuePassed = React.useMemo(() => {
    const targetDate = event.endDate ? new Date(event.endDate) : new Date(event.date);
    // Set target date to end of day
    targetDate.setHours(23, 59, 59, 999);
    return new Date() > targetDate;
  }, [event.date, event.endDate]);

  // Hover Logic for Preview
  const handleMouseEnter = () => {
    // Clear any existing timer just in case
    if (timerRef.current) clearTimeout(timerRef.current);
    
    // Start 2s timer
    timerRef.current = setTimeout(() => {
      if (cardRef.current && onPreview) {
        const rect = cardRef.current.getBoundingClientRect();
        onPreview(event, rect);
      }
    }, 2000);
  };

  const handleMouseLeave = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (onHidePreview) {
      onHidePreview();
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Helper to calculate progress percentage
  const getProgressPercent = (status: ProgressStatus) => {
    switch (status) {
      case ProgressStatus.NOT_STARTED: return 5;
      case ProgressStatus.GROUP_CREATED: return 25;
      case ProgressStatus.VOICE_CHAT: return 50;
      case ProgressStatus.MEETING: return 75;
      case ProgressStatus.DONE: return 100;
      default: return 0;
    }
  };

  // Helper to format date as YYYY.MM.DD
  const formattedDate = event.date.replace(/-/g, '.');

  // Generate background color with opacity based on hex
  // If passed, use gray scale style
  const bgStyle = {
    backgroundColor: isBalanceDuePassed ? '#374151' : `${event.color}26`, // Gray-700 or ~15% opacity color
    borderColor: isBalanceDuePassed ? '#4b5563' : `${event.color}66`, // Gray-600 or ~40% opacity border
  };

  return (
    <div 
      ref={cardRef}
      onClick={onClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={bgStyle}
      className={`mb-2 rounded-md overflow-hidden border shadow-sm cursor-pointer active:scale-95 transition-all group relative flex flex-col hover:brightness-110
        ${isBalanceDuePassed ? 'grayscale opacity-75 hover:grayscale-0 hover:opacity-100' : ''}
      `}
    >
      {/* 1. Header: Date & Client Name */}
      <div 
        className="px-2 py-1.5 text-xs font-bold text-white flex flex-col leading-tight border-b border-white/10"
        style={{ backgroundColor: isBalanceDuePassed ? '#4b5563' : event.color }}
      >
        <span className="opacity-90 font-mono tracking-tighter text-[10px] mb-0.5">{formattedDate}</span>
        <span className="break-words whitespace-normal">{event.clientName}</span>
      </div>

      {/* Body Content - List Order */}
      <div className="p-2 space-y-1.5 text-xs text-gray-200 leading-snug">
        
        {/* 2. Package (套系) */}
        {details.package && (
          <div className="flex items-start gap-1.5">
             <span className="text-white/60 scale-90 origin-left whitespace-nowrap shrink-0">套系:</span>
             <span className="truncate font-medium">{details.package}</span>
          </div>
        )}

        {/* 3. Location (地点) */}
        {event.location && (
          <div className="flex items-start gap-1.5 text-blue-100">
            <MapPin size={12} className="shrink-0 mt-0.5" />
            <span className="break-words whitespace-normal">{event.location}</span>
          </div>
        )}

        {/* 4. Customer Service (客服) */}
        {details.customerService && (
          <div className="flex items-start gap-1.5">
             <span className="text-white/60 scale-90 origin-left whitespace-nowrap shrink-0">客服:</span>
             <span className="truncate">{details.customerService}</span>
          </div>
        )}

        {/* 5. Planner (婚庆) */}
        {details.weddingPlanner && (
          <div className="flex items-start gap-1.5">
             <span className="text-white/60 scale-90 origin-left whitespace-nowrap shrink-0">婚庆:</span>
             <span className="truncate">{details.weddingPlanner}</span>
          </div>
        )}

        {/* 6. Extra (附加) */}
        {details.extra && (
          <div className="flex items-start gap-1.5">
             <span className="text-white/60 scale-90 origin-left whitespace-nowrap shrink-0">附加:</span>
             <span className="text-yellow-200/90 break-words whitespace-normal">{details.extra}</span>
          </div>
        )}

        {/* 7. Manager (负责人) */}
        {event.staff && (
          <div className="flex items-center gap-1.5 text-emerald-200">
            <User size={12} className="shrink-0" />
            <span className="font-medium">{event.staff}</span>
          </div>
        )}

        {/* 8. All Photographers (Combined) */}
        {(details.femalePhotographer || details.malePhotographer || details.videographerA || details.videographerB) && (
          <div className="bg-black/20 rounded p-1.5 space-y-1 border border-white/10">
            {/* Female */}
            {details.femalePhotographer && (
              <div className={`flex items-center gap-1 ${details.isFemalePhotographerStar ? 'text-yellow-300 font-bold' : 'text-gray-300'}`}>
                 {details.isFemalePhotographerStar && <Star size={10} fill="currentColor" />}
                 <span className="scale-95 origin-left">女摄: {details.femalePhotographer}</span>
              </div>
            )}
            {/* Male */}
            {details.malePhotographer && (
              <div className={`flex items-center gap-1 ${details.isMalePhotographerStar ? 'text-yellow-300 font-bold' : 'text-gray-300'}`}>
                 {details.isMalePhotographerStar && <Star size={10} fill="currentColor" />}
                 <span className="scale-95 origin-left">男摄: {details.malePhotographer}</span>
              </div>
            )}
            {/* Video A */}
            {details.videographerA && (
              <div className="text-gray-400 flex items-center gap-1">
                <Video size={10} /> <span className="scale-95 origin-left">A: {details.videographerA}</span>
              </div>
            )}
            {/* Video B */}
            {details.videographerB && (
              <div className="text-gray-400 flex items-center gap-1">
                <Video size={10} /> <span className="scale-95 origin-left">B: {details.videographerB}</span>
              </div>
            )}
          </div>
        )}

        {/* 9. Editor (剪辑师) */}
        {details.editor && (
          <div className="flex items-center gap-1.5 text-purple-200">
            <Scissors size={12} className="shrink-0" />
            <span className="truncate">剪辑: {details.editor}</span>
          </div>
        )}

        {/* 10. Remarks (备注) */}
        {details.remarks && (
          <div className="flex items-start gap-1.5 pt-1 border-t border-white/10 mt-1">
             <FileText size={12} className="shrink-0 mt-0.5 text-gray-400" />
             <span className="text-gray-400 italic text-[11px] line-clamp-3">{details.remarks}</span>
          </div>
        )}
      </div>

      {/* 11. Event Progress Bar (Bottom) */}
      <div className="h-1.5 bg-black/30 w-full mt-auto">
        <div 
          className="h-full transition-all duration-500"
          style={{ 
            width: `${getProgressPercent(event.status)}%`,
            backgroundColor: isBalanceDuePassed ? '#6b7280' : event.color 
          }}
        />
      </div>
    </div>
  );
};

export default EventCard;
