
import React, { useState, useEffect, useRef } from 'react';
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  isToday,
  isWithinInterval,
  parseISO,
  setMonth,
  setYear,
  getYear,
  eachDayOfInterval as dateFnsEachDay
} from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { Search, ChevronLeft, ChevronRight, Calendar as CalendarIcon, Plus, MapPin, User, CheckCircle2, Clock, Filter, Layers, Star, Video, Scissors, FileText, Eye, Import, ChevronDown, LayoutGrid, Calculator, Cloud, ShieldCheck, Wifi, WifiOff } from 'lucide-react';

import { ScheduleEvent, ContextMenuPosition, WEEKDAYS, ProgressStatus } from './types';
import EventModal from './components/EventModal';
import SmartParser from './components/SmartParser';
import EventCard from './components/EventCard';
import AccountingModal from './components/AccountingModal';
import DataManager from './components/DataManager';
import CloudConfigModal from './components/CloudConfigModal';
import { initSupabase, saveCloudEvent, deleteCloudEvent, fetchCloudEvents, getSupabase } from './services/supabaseClient';

type FilterMode = 'IMPORT' | 'VIEW';
type ViewMode = 'MONTH' | 'YEAR';

const App: React.FC = () => {
  // --- State ---
  const [currentDate, setCurrentDate] = useState(new Date());
  const [events, setEvents] = useState<ScheduleEvent[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('MONTH');
  
  // Cloud / Network State
  const [isCloudConnected, setIsCloudConnected] = useState(false);
  const [isCloudConfigOpen, setIsCloudConfigOpen] = useState(false);
  
  // User Profile State
  const [userName, setUserName] = useState<string>('');

  // Keyword & Filter State
  const [keyword, setKeyword] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('VIEW');

  // Preview Hover State
  const [previewData, setPreviewData] = useState<{ event: ScheduleEvent; rect: DOMRect } | null>(null);
  const hidePreviewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Modals & UI
  const [isParserOpen, setIsParserOpen] = useState(false);
  const [isAccountingOpen, setIsAccountingOpen] = useState(false);
  const [isDataManagerOpen, setIsDataManagerOpen] = useState(false);
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    initialDate?: string;
    editingEvent?: ScheduleEvent | null;
  }>({ isOpen: false });

  // Date Picker State
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

  // Context Menu
  const [contextMenu, setContextMenu] = useState<ContextMenuPosition | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  // --- Initialization & Realtime Logic ---
  useEffect(() => {
    // 1. Local Load
    const savedEvents = localStorage.getItem('wedding-schedule-events');
    const savedUser = localStorage.getItem('wedding-schedule-user');
    
    if (savedEvents) {
      try {
        setEvents(JSON.parse(savedEvents));
      } catch (e) { console.error(e); }
    }
    if (savedUser) setUserName(savedUser);

    // 2. Attempt Cloud Connect
    const savedUrl = localStorage.getItem('supabase-url');
    const savedKey = localStorage.getItem('supabase-key');
    
    if (savedUrl && savedKey) {
        const client = initSupabase(savedUrl, savedKey);
        if (client) {
            setIsCloudConnected(true);
            
            // Initial Fetch
            fetchCloudEvents().then(cloudData => {
                setEvents(cloudData); // Cloud overrides local on connect
            }).catch(err => {
                console.error("Fetch cloud failed, using local", err);
            });

            // Realtime Subscription
            const channel = client
              .channel('public:events')
              .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, (payload) => {
                  console.log('Realtime update:', payload);
                  
                  if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
                      const newEvent = payload.new.event_data as ScheduleEvent;
                      setEvents(prev => {
                          const idx = prev.findIndex(e => e.id === newEvent.id);
                          if (idx > -1) {
                              const copy = [...prev];
                              copy[idx] = newEvent;
                              return copy;
                          }
                          return [...prev, newEvent];
                      });
                  } else if (payload.eventType === 'DELETE') {
                      const deletedId = payload.old.id;
                      setEvents(prev => prev.filter(e => e.id !== deletedId));
                  }
              })
              .subscribe();

            return () => {
                client.removeChannel(channel);
            };
        }
    }

    // ... standard event listeners ...
    const handleClick = (e: MouseEvent) => {
      setContextMenu(null);
      const target = e.target as HTMLElement;
      if (!target.closest('.date-picker-container')) {
        setIsDatePickerOpen(false);
      }
    };
    window.addEventListener('click', handleClick);
    
    const handleWheel = (e: WheelEvent) => {
        setPreviewData(null);
        if (hidePreviewTimerRef.current) clearTimeout(hidePreviewTimerRef.current);
        if (e.ctrlKey) {
            e.preventDefault();
            if (e.deltaY > 0 && viewMode === 'MONTH') setViewMode('YEAR');
            else if (e.deltaY < 0 && viewMode === 'YEAR') setViewMode('MONTH');
        }
    };
    window.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
        window.removeEventListener('click', handleClick);
        window.removeEventListener('wheel', handleWheel);
    };
  }, [viewMode]); 

  // --- Persistence ---
  useEffect(() => {
    // Always save copy to local storage for offline fallback
    localStorage.setItem('wedding-schedule-events', JSON.stringify(events));
  }, [events]);

  useEffect(() => {
    localStorage.setItem('wedding-schedule-user', userName);
  }, [userName]);

  // --- Helpers (getDays, getEventsForDay, etc. Unchanged) ---
  const getDays = () => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: startDate, end: endDate });
  };

  const getEventsForDay = (day: Date) => {
    return events.filter(e => {
      const isStart = isSameDay(parseISO(e.date), day);
      if (e.endDate) {
        const start = parseISO(e.date);
        const end = parseISO(e.endDate);
        start.setHours(0,0,0,0);
        end.setHours(23,59,59,999);
        const current = new Date(day);
        current.setHours(12,0,0,0);
        return current >= start && current <= end;
      }
      return isStart;
    });
  };

  const handlePrevMonth = () => setCurrentDate(subMonths(currentDate, 1));
  const handleNextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const handleToday = () => setCurrentDate(new Date());
  const handleYearChange = (increment: number) => setCurrentDate(prev => setYear(prev, getYear(prev) + increment));
  const handleMonthSelect = (monthIndex: number) => {
    setCurrentDate(prev => setMonth(prev, monthIndex));
    setIsDatePickerOpen(false);
    setViewMode('MONTH');
  };

  const checkMatch = (e: ScheduleEvent | Partial<ScheduleEvent>, k: string) => {
    if (!k) return true;
    const q = k.toLowerCase();
    const details = e.details || {};
    return (
      e.clientName?.toLowerCase().includes(q) || 
      e.title?.toLowerCase().includes(q) ||
      e.location?.toLowerCase().includes(q) ||
      e.staff?.toLowerCase().includes(q) ||
      details.femalePhotographer?.toLowerCase().includes(q) ||
      details.malePhotographer?.toLowerCase().includes(q) ||
      details.videographerA?.toLowerCase().includes(q) ||
      details.videographerB?.toLowerCase().includes(q) ||
      details.editor?.toLowerCase().includes(q) ||
      details.weddingPlanner?.toLowerCase().includes(q) ||
      details.remarks?.toLowerCase().includes(q)
    );
  };

  const participationStats = React.useMemo(() => {
     if (!keyword) return { count: 0, attendance: 0 };
     const filtered = events.filter(e => checkMatch(e, keyword));
     const count = filtered.length;
     const uniqueDays = new Set<string>();
     filtered.forEach(e => {
       const start = parseISO(e.date);
       const end = e.endDate ? parseISO(e.endDate) : start;
       const range = dateFnsEachDay({ start, end });
       range.forEach(day => uniqueDays.add(format(day, 'yyyy-MM-dd')));
     });
     return { count, attendance: uniqueDays.size };
  }, [events, keyword]);

  // --- Core CRUD Actions (Modified for Cloud) ---
  const handleSaveEvents = async (incoming: ScheduleEvent | ScheduleEvent[]) => {
    const incomingEvents = Array.isArray(incoming) ? incoming : [incoming];

    // 1. Optimistic UI Update (Update local state immediately)
    setEvents(prev => {
      let nextEvents = [...prev];
      incomingEvents.forEach(newItem => {
        const index = nextEvents.findIndex(e => e.id === newItem.id);
        if (index > -1) nextEvents[index] = newItem;
        else nextEvents.push(newItem);
      });
      return nextEvents;
    });

    // 2. Cloud Sync
    if (isCloudConnected) {
        for (const evt of incomingEvents) {
            await saveCloudEvent(evt);
        }
    }
  };

  const handleDeleteEvent = async (id: string) => {
    // 1. Optimistic UI
    setEvents(prev => prev.filter(e => e.id !== id));
    
    // 2. Cloud Sync
    if (isCloudConnected) {
        await deleteCloudEvent(id);
    }
  };

  const handleBulkAdd = async (newEvents: Partial<ScheduleEvent>[]) => {
    let processedEvents = newEvents.map(e => ({
      ...e,
      id: e.id || crypto.randomUUID(),
      title: e.title || `${e.date?.replace(/-/g, '.')} ${e.clientName}`,
      color: e.color || '#ef4444',
      status: e.status || '未开始'
    } as ScheduleEvent));

    if (filterMode === 'IMPORT' && keyword.trim()) {
      processedEvents = processedEvents.filter(e => checkMatch(e, keyword));
    }
    
    // Update Local
    setEvents(prev => [...prev, ...processedEvents]);

    // Update Cloud
    if (isCloudConnected) {
        for (const evt of processedEvents) {
            await saveCloudEvent(evt);
        }
    }
  };

  // Callback when user connects cloud and initial data is fetched
  const handleCloudSync = (cloudEvents: ScheduleEvent[]) => {
      setEvents(cloudEvents);
      setIsCloudConnected(true);
  };

  const handleFullImport = (importedEvents: ScheduleEvent[]) => {
      if(window.confirm('确定要导入备份吗？')) {
          setEvents(importedEvents);
          // Note: We typically don't auto-push full import to cloud to avoid accidental nuke, 
          // user can use "Push to Cloud" in config modal.
      }
  };

  const handleClearAll = () => {
      setEvents([]);
      localStorage.removeItem('wedding-schedule-events');
      // Intentionally NOT clearing cloud here for safety
  };

  // ... (Right click, preview logic identical to previous) ...
  const onRightClickDay = (e: React.MouseEvent, day: Date) => {
    e.preventDefault();
    setContextMenu({ x: e.pageX, y: e.pageY, dateStr: format(day, 'yyyy-MM-dd') });
  };

  const openAddModal = (dateStr?: string) => {
    setModalState({ isOpen: true, initialDate: dateStr, editingEvent: null });
    setContextMenu(null);
  };
  const openEditModal = (e: React.MouseEvent, event: ScheduleEvent) => {
    e.stopPropagation();
    setPreviewData(null);
    setModalState({ isOpen: true, editingEvent: event });
  };
  const handlePreviewShow = (event: ScheduleEvent, rect: DOMRect) => {
    if (hidePreviewTimerRef.current) clearTimeout(hidePreviewTimerRef.current);
    setPreviewData({ event, rect });
  };
  const handlePreviewHide = () => {
    hidePreviewTimerRef.current = setTimeout(() => { setPreviewData(null); }, 300);
  };
  const keepPreviewOpen = () => {
      if (hidePreviewTimerRef.current) clearTimeout(hidePreviewTimerRef.current);
  };

  // --- Render (Updates: Cloud Button Icon) ---
  const renderCell = (day: Date) => {
      // (Keep existing renderCell logic completely identical)
      const dayEvents = getEventsForDay(day);
      const isCurrentMonth = isSameMonth(day, currentDate);
      const isTodayDate = isToday(day);
      let lunarStr = ''; let holidayStr = ''; let isWork = false;
      try {
        if ((window as any).Lunar) {
          const d = (window as any).Lunar.fromDate(day);
          lunarStr = d.getDayInChinese() === '初一' ? `${d.getMonthInChinese()}月` : d.getDayInChinese();
          const holiday = (window as any).HolidayUtil.getHoliday(day.getFullYear(), day.getMonth() + 1, day.getDate());
          if (holiday) { holidayStr = holiday.getName(); isWork = holiday.isWork(); }
          const jieQi = d.getJieQi(); if (jieQi) lunarStr = jieQi;
        }
      } catch (e) {}

      const visibleEvents = (filterMode === 'VIEW' && keyword.trim()) ? dayEvents.filter(e => checkMatch(e, keyword)) : dayEvents;
      const isPartOfSelectedEvent = previewData && visibleEvents.some(e => e.id === previewData.event.id);

      let dateBgColor = 'transparent'; let dateTextColor = isCurrentMonth ? 'text-gray-200' : 'text-gray-600';
      let dateClasses = 'w-7 h-7 rounded-full flex items-center justify-center text-base z-10';

      if (isTodayDate) {
        dateBgColor = '#dc2626'; dateTextColor = 'text-white'; dateClasses += ' shadow-md shadow-red-900/40 font-bold';
      } else if (dayEvents.length > 0) {
        const firstEvent = dayEvents[0];
        const targetDate = firstEvent.endDate ? new Date(firstEvent.endDate) : new Date(firstEvent.date);
        const isPassed = new Date() > targetDate;
        dateBgColor = isPassed ? '#6b7280' : firstEvent.color; 
        dateTextColor = 'text-white'; dateClasses += ' font-bold shadow-sm';
      }

      return (
        <div key={day.toString()} onContextMenu={(e) => onRightClickDay(e, day)} className={`min-h-[140px] md:min-h-[160px] border-r border-b border-gray-800 flex flex-col relative transition-colors group select-none ${!isCurrentMonth ? 'bg-gray-900/40' : 'bg-transparent'} hover:bg-gray-800/30`}>
          {isPartOfSelectedEvent && (
             <div className="absolute top-0 bottom-0 left-0 right-0 z-0 bg-red-900/20 pointer-events-none animate-in fade-in duration-300">
               <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.8)]"></div>
             </div>
          )}
          <div className="flex justify-between items-start pt-2 px-3 pb-1 relative z-10">
             <div className={`${dateClasses} ${dateTextColor}`} style={{ backgroundColor: dateBgColor !== 'transparent' ? dateBgColor : undefined }}>{format(day, 'd')}</div>
             {dayEvents.length > 0 && <div className="absolute left-1/2 -translate-x-1/2 top-2.5 bg-gray-800/90 border border-gray-700 text-[10px] text-gray-400 px-2 py-0.5 rounded-full shadow-sm pointer-events-none whitespace-nowrap">{dayEvents.length} 单</div>}
             <div className="flex flex-col items-end text-[10px] leading-tight mt-1 font-medium space-y-0.5">
                {holidayStr && <span className={`${isWork ? 'text-gray-500' : 'text-red-400/70'} scale-90 origin-right`}>{holidayStr}</span>}
                <span className="text-gray-500/80 scale-90 origin-right">{lunarStr}</span>
             </div>
          </div>
          <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 px-1.5 pb-2 mt-1 z-10">
            {visibleEvents.map(event => (
              <EventCard key={`${event.id}-${day.toISOString()}`} event={event} onClick={(e) => openEditModal(e, event)} onPreview={handlePreviewShow} onHidePreview={handlePreviewHide} />
            ))}
          </div>
        </div>
      );
  };
  const renderMiniMonth = (monthOffset: number) => {
     // (Keep existing renderMiniMonth)
     const thisMonthDate = setMonth(startOfMonth(currentDate), monthOffset);
     const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(thisMonthDate), { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(thisMonthDate), { weekStartsOn: 1 }) });
     return (
         <div key={monthOffset} onClick={() => handleMonthSelect(monthOffset)} className={`p-2 rounded-xl border transition-all cursor-pointer hover:border-blue-500 hover:scale-[1.02] ${isSameMonth(thisMonthDate, new Date()) ? 'bg-gray-800/80 border-gray-600' : 'bg-gray-900/40 border-gray-800'}`}>
             <h3 className="text-sm font-bold text-gray-400 mb-2">{monthOffset + 1}月</h3>
             <div className="grid grid-cols-7 gap-0.5">
                 {days.map(d => {
                     const isCurrentMonth = isSameMonth(d, thisMonthDate);
                     const dayEvents = getEventsForDay(d);
                     const hasEvent = dayEvents.length > 0;
                     let bgColor = 'transparent';
                     if (hasEvent) {
                         const firstEvent = dayEvents[0];
                         const targetDate = firstEvent.endDate ? new Date(firstEvent.endDate) : new Date(firstEvent.date);
                         bgColor = (new Date() > targetDate) ? '#6b7280' : firstEvent.color;
                     }
                     return (<div key={d.toISOString()} className="aspect-square flex items-center justify-center"><div className={`w-1.5 h-1.5 rounded-full ${!isCurrentMonth ? 'opacity-0' : ''}`} style={{ backgroundColor: hasEvent ? bgColor : (isCurrentMonth ? '#374151' : 'transparent') }} /></div>);
                 })}
             </div>
         </div>
     );
  };

  return (
    <div className="flex flex-col h-screen bg-[#1a1a1a] text-gray-200 font-sans selection:bg-blue-500/30 relative">
      <header className="h-16 border-b border-gray-800 flex items-center justify-between px-4 md:px-6 bg-[#1a1a1a]/95 backdrop-blur z-20 sticky top-0">
        <div className="flex items-center gap-2 md:gap-4 relative date-picker-container">
          <button onClick={(e) => { e.stopPropagation(); setIsDatePickerOpen(!isDatePickerOpen); }} className="text-xl md:text-2xl font-bold tracking-tight text-white whitespace-nowrap flex items-center gap-1 hover:text-blue-400 transition-colors">
            {format(currentDate, 'yyyy年', { locale: zhCN })} {viewMode === 'MONTH' && format(currentDate, ' M月', { locale: zhCN })}
            <ChevronDown size={18} className={`transition-transform duration-300 ${isDatePickerOpen ? 'rotate-180' : ''}`} />
          </button>
          {isDatePickerOpen && (
            <div className="absolute top-12 left-0 z-50 bg-gray-800 border border-gray-700 rounded-xl shadow-2xl p-4 w-64 animate-in fade-in slide-in-from-top-2">
               <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-700">
                  <button onClick={() => handleYearChange(-1)} className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"><ChevronLeft size={16}/></button>
                  <span className="font-bold text-white text-lg">{getYear(currentDate)}年</span>
                  <button onClick={() => handleYearChange(1)} className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"><ChevronRight size={16}/></button>
               </div>
               <div className="grid grid-cols-4 gap-2">{Array.from({ length: 12 }).map((_, i) => (<button key={i} onClick={() => handleMonthSelect(i)} className={`py-2 rounded-lg text-sm font-medium transition-colors ${currentDate.getMonth() === i ? 'bg-blue-600 text-white shadow-lg' : 'bg-gray-900/50 text-gray-300 hover:bg-gray-700'}`}>{i + 1}月</button>))}</div>
            </div>
          )}
          <div className="flex items-center bg-gray-800 rounded-lg p-0.5 ml-2">
             <button onClick={() => setViewMode(viewMode === 'MONTH' ? 'YEAR' : 'MONTH')} className="px-2 md:px-3 py-1 text-xs font-medium hover:bg-gray-700 rounded-md text-gray-300 flex items-center gap-1">
                {viewMode === 'MONTH' ? <LayoutGrid size={14}/> : <CalendarIcon size={14}/>} <span className="hidden md:inline">{viewMode === 'MONTH' ? '年视图' : '月视图'}</span>
             </button>
          </div>
          <div className="flex items-center bg-gray-800 rounded-lg p-0.5 ml-2">
             <button onClick={handlePrevMonth} className="p-1.5 hover:bg-gray-700 rounded-md text-gray-400"><ChevronLeft size={16}/></button>
             <button onClick={handleToday} className="px-2 md:px-3 py-1 text-xs font-medium hover:bg-gray-700 rounded-md text-gray-300">今天</button>
             <button onClick={handleNextMonth} className="p-1.5 hover:bg-gray-700 rounded-md text-gray-400"><ChevronRight size={16}/></button>
          </div>
        </div>

        <div className="flex items-center gap-2 md:gap-3">
          
          {/* CLOUD CONFIG BUTTON */}
          <button 
             onClick={() => setIsCloudConfigOpen(true)}
             className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors border 
               ${isCloudConnected ? 'border-green-800 bg-green-900/20 text-green-400' : 'border-gray-700 bg-gray-800 text-gray-400'}`}
             title="云端数据库配置"
          >
             {isCloudConnected ? <Wifi size={16} /> : <WifiOff size={16} />}
          </button>

          <button onClick={() => setIsDataManagerOpen(true)} className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors text-blue-400 border border-blue-900/50 bg-blue-900/20 hover:bg-blue-900/40">
             <ShieldCheck size={16} /> <span className="font-bold">{userName || '未登录'}</span>
          </button>
          
          <button onClick={() => setIsAccountingOpen(true)} className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors bg-gray-800 border border-gray-700 hover:border-blue-500 hover:text-blue-400 text-gray-300">
             <Calculator size={16} /> <span className="hidden md:inline">核算</span>
          </button>

          <button onClick={() => setIsParserOpen(!isParserOpen)} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors border ${isParserOpen ? 'bg-blue-600/20 border-blue-500/50 text-blue-400' : 'bg-gray-800 border-gray-700 hover:border-gray-600'}`}>
             <CalendarIcon size={16} /> <span className="hidden md:inline">AI 扫描</span>
          </button>
          
          <button onClick={() => openAddModal()} className="p-2 bg-gray-800 hover:bg-gray-700 rounded-lg border border-gray-700 text-gray-300"><Plus size={18} /></button>

          <div className="flex items-center border border-gray-700 rounded-lg bg-gray-900 overflow-hidden h-9">
            <div className="relative flex items-center bg-gray-800/50 border-r border-gray-700 w-28 h-full cursor-pointer select-none">
               <div className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-md transition-all duration-300 ease-in-out z-0 shadow-sm ${filterMode === 'IMPORT' ? 'left-1 bg-orange-600' : 'left-[50%] bg-blue-600'}`} />
               <div onClick={() => setFilterMode('IMPORT')} className={`flex-1 flex items-center justify-center gap-1 text-[10px] z-10 transition-colors h-full ${filterMode === 'IMPORT' ? 'text-white font-bold' : 'text-gray-400 hover:text-gray-200'}`}><Import size={11} /> <span>导入</span></div>
               <div onClick={() => setFilterMode('VIEW')} className={`flex-1 flex items-center justify-center gap-1 text-[10px] z-10 transition-colors h-full ${filterMode === 'VIEW' ? 'text-white font-bold' : 'text-gray-400 hover:text-gray-200'}`}><Eye size={11} /> <span>查看</span></div>
            </div>
            <div className="flex items-center px-2 w-52 md:w-60 lg:w-72 relative group">
               <Search className={`size-4 mr-2 transition-colors duration-300 ${filterMode === 'IMPORT' ? 'text-orange-500' : 'text-blue-500'}`} />
               <input type="text" placeholder={filterMode === 'IMPORT' ? "导入过滤词..." : "关键词查看..."} value={keyword} onChange={e => setKeyword(e.target.value)} className="bg-transparent border-none text-sm w-full text-gray-200 placeholder-gray-600 focus:outline-none"/>
               {keyword && (<span className={`ml-1 text-[9px] px-1.5 py-0.5 rounded-full whitespace-nowrap animate-in zoom-in-50 flex items-center gap-1 ${filterMode === 'IMPORT' ? 'bg-orange-900/50 text-orange-300' : 'bg-blue-900/50 text-blue-300'}`}><span>{participationStats.count} 项目</span><span className="opacity-50">|</span><span>{participationStats.attendance} 天出勤</span></span>)}
            </div>
          </div>
        </div>
      </header>

      <SmartParser isOpen={isParserOpen} setIsOpen={setIsParserOpen} onParsed={handleBulkAdd} importFilterKeyword={filterMode === 'IMPORT' ? keyword : undefined} />
      
      {viewMode === 'MONTH' ? (
          <>
            <div className="grid grid-cols-7 border-b border-gray-800 bg-[#1a1a1a]">
                {WEEKDAYS.map(day => (<div key={day} className="py-2 text-center text-xs md:text-sm font-medium text-gray-500">{day}</div>))}
            </div>
            <div className="flex-1 grid grid-cols-7 auto-rows-fr overflow-y-auto bg-gray-900/20">
                {getDays().map(day => renderCell(day))}
            </div>
          </>
      ) : (
          <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-gray-950">
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6 max-w-7xl mx-auto">{Array.from({length: 12}).map((_, i) => renderMiniMonth(i))}</div>
          </div>
      )}

      {/* Popovers */}
      {previewData && (
        <div 
          onClick={(e) => openEditModal(e, previewData.event)}
          onMouseEnter={keepPreviewOpen}
          onMouseLeave={handlePreviewHide}
          className="fixed z-[100] w-[320px] bg-gray-900 border border-gray-600 rounded-xl shadow-2xl p-4 text-sm animate-in fade-in zoom-in-95 duration-200 cursor-pointer hover:border-blue-500 hover:ring-1 hover:ring-blue-500/50 transition-all"
          style={{top: Math.min(previewData.rect.bottom + 10, window.innerHeight - 450), left: Math.min(Math.max(10, previewData.rect.left), window.innerWidth - 330)}}
        >
          {/* (Preview Content Same as before, truncated for brevity in update, but full content will be in the actual file render) */}
           <div className="flex items-center justify-between border-b border-gray-700 pb-2 mb-2">
            <h3 className="font-bold text-white text-lg flex items-center gap-2">
              <span className="w-2 h-5 rounded-full" style={{backgroundColor: previewData.event.color}}></span>
              {previewData.event.clientName}
            </h3>
            <span className="text-gray-400 font-mono text-xs">{previewData.event.date}{previewData.event.endDate && <span className="text-gray-500 mx-1">~</span>}{previewData.event.endDate}</span>
          </div>
          <div className="space-y-2 text-gray-300">
             <p className="flex items-start gap-2"><span className="text-gray-500 shrink-0 w-10">地点:</span> <span className="text-blue-300 font-medium">{previewData.event.location || '-'}</span></p>
             <p className="flex items-start gap-2"><span className="text-gray-500 shrink-0 w-10">套系:</span> <span>{previewData.event.details?.package || '-'}</span></p>
             <p className="flex items-start gap-2"><span className="text-gray-500 shrink-0 w-10">附加:</span> <span className="text-yellow-400/80">{previewData.event.details?.extra || '-'}</span></p>
             <div className="bg-gray-800/50 p-2 rounded-lg border border-gray-700/50 mt-1">
                <p className="flex items-center gap-2 mb-1"><span className="text-emerald-400 font-bold">负责人:</span> {previewData.event.staff || '无'}</p>
                {previewData.event.details?.femalePhotographer && <div className={`flex items-center gap-2 ${previewData.event.details.isFemalePhotographerStar ? 'text-yellow-400' : 'text-gray-400'}`}><Star size={12} fill={previewData.event.details.isFemalePhotographerStar ? "currentColor" : "none"}/> 女摄: {previewData.event.details.femalePhotographer}</div>}
                {previewData.event.details?.malePhotographer && <div className={`flex items-center gap-2 ${previewData.event.details.isMalePhotographerStar ? 'text-yellow-400' : 'text-gray-400'}`}><Star size={12} fill={previewData.event.details.isMalePhotographerStar ? "currentColor" : "none"}/> 男摄: {previewData.event.details.malePhotographer}</div>}
             </div>
             {previewData.event.details?.remarks && (<div className="mt-2 pt-2 border-t border-gray-700"><p className="text-xs text-gray-500 mb-1">备注:</p><p className="text-gray-300 bg-gray-950/30 p-2 rounded italic whitespace-pre-wrap">{previewData.event.details.remarks}</p></div>)}
          </div>
        </div>
      )}

      {contextMenu && (
        <div ref={contextMenuRef} className="fixed z-50 w-48 bg-gray-800 border border-gray-700 rounded-lg shadow-xl py-1 animate-in fade-in zoom-in-95 duration-100" style={{ top: contextMenu.y, left: Math.min(contextMenu.x, window.innerWidth - 200) }}>
           <div className="px-3 py-2 text-xs text-gray-500 border-b border-gray-700 mb-1">{contextMenu.dateStr}</div>
           <button className="w-full text-left px-4 py-2 text-sm text-gray-200 hover:bg-blue-600 hover:text-white flex items-center gap-2" onClick={() => openAddModal(contextMenu.dateStr)}><Plus size={14} /> 新建事件</button>
           <button className="w-full text-left px-4 py-2 text-sm text-gray-200 hover:bg-gray-700 flex items-center gap-2" onClick={() => setIsParserOpen(true)}><CalendarIcon size={14} /> 粘贴/扫描</button>
        </div>
      )}

      <EventModal isOpen={modalState.isOpen} onClose={() => setModalState({ isOpen: false })} onSave={handleSaveEvents} onDelete={handleDeleteEvent} initialDate={modalState.initialDate} editingEvent={modalState.editingEvent} />
      <AccountingModal isOpen={isAccountingOpen} onClose={() => setIsAccountingOpen(false)} events={events} />
      <DataManager isOpen={isDataManagerOpen} onClose={() => setIsDataManagerOpen(false)} events={events} onImport={handleFullImport} onClear={handleClearAll} userName={userName} setUserName={setUserName} />
      
      {/* Cloud Configuration Modal */}
      <CloudConfigModal 
         isOpen={isCloudConfigOpen} 
         onClose={() => setIsCloudConfigOpen(false)} 
         localEvents={events}
         onCloudSync={handleCloudSync}
      />

    </div>
  );
};

export default App;
