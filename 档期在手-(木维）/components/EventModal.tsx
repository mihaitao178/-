
import React, { useState, useEffect } from 'react';
import { ScheduleEvent, ProgressStatus } from '../types';
import { X, Clock, MapPin, User, Star, Palette, Calendar, Hourglass, BellRing, CheckCircle2 } from 'lucide-react';
import { addDays, differenceInDays, isSaturday, isSunday, parseISO, format } from 'date-fns';

interface EventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (events: ScheduleEvent) => void;
  initialDate?: string;
  editingEvent?: ScheduleEvent | null;
  onDelete?: (id: string) => void;
}

const COLORS = [
  '#ef4444', // Red (Default)
  '#3b82f6', // Blue
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#8b5cf6', // Violet
  '#ec4899', // Pink
  '#6366f1', // Indigo
];

const DEFAULT_DELIVERY_DAYS = 75;

const EventModal: React.FC<EventModalProps> = ({ isOpen, onClose, onSave, initialDate, editingEvent, onDelete }) => {
  const [formData, setFormData] = useState<Partial<ScheduleEvent>>({
    status: ProgressStatus.NOT_STARTED,
    color: COLORS[0],
    details: {},
    deliveryDuration: DEFAULT_DELIVERY_DAYS
  });

  // Calculate Delivery Deadline (Business Days)
  const [deliveryInfo, setDeliveryInfo] = useState<{ deadline: string, actualWait: number, isUrgent: boolean }>({ deadline: '', actualWait: 0, isUrgent: false });

  // Helper: Add Business Days
  const addBusinessDays = (startDate: Date, days: number): Date => {
    let count = 0;
    const cur = new Date(startDate);
    while (count < days) {
      cur.setDate(cur.getDate() + 1);
      if (!isSaturday(cur) && !isSunday(cur)) {
        count++;
      }
    }
    return cur;
  };

  useEffect(() => {
    if (formData.date) {
        // Use End Date (Balance Date) as base if available, otherwise Start Date
        const baseDateStr = formData.endDate || formData.date;
        const baseDate = parseISO(baseDateStr);
        const duration = formData.deliveryDuration || DEFAULT_DELIVERY_DAYS;
        
        const deadlineDate = addBusinessDays(baseDate, duration);
        const deadlineStr = format(deadlineDate, 'yyyy-MM-dd');
        
        // Actual wait: calendar days passed since event ended
        const today = new Date();
        const actualWait = differenceInDays(today, baseDate);
        
        // Urgent logic: if within 10 days of deadline
        const daysUntilDeadline = differenceInDays(deadlineDate, today);
        const isUrgent = daysUntilDeadline <= 10;

        setDeliveryInfo({
            deadline: deadlineStr,
            actualWait: actualWait > 0 ? actualWait : 0,
            isUrgent
        });
    }
  }, [formData.date, formData.endDate, formData.deliveryDuration]);


  useEffect(() => {
    if (isOpen) {
      if (editingEvent) {
        setFormData({ ...editingEvent, deliveryDuration: editingEvent.deliveryDuration || DEFAULT_DELIVERY_DAYS });
      } else {
        // New Event
        const date = initialDate || new Date().toISOString().split('T')[0];
        // Default alarm: 20 days before
        const d = new Date(date);
        d.setDate(d.getDate() - 20);
        const alarm = d.toISOString().split('T')[0];

        setFormData({
          id: crypto.randomUUID(),
          date: date,
          endDate: '', // Default empty
          alarmDate: alarm,
          deliveryDuration: DEFAULT_DELIVERY_DAYS,
          status: ProgressStatus.NOT_STARTED,
          color: COLORS[0], // Defaults to Red
          details: {},
          clientName: '',
          location: '',
          staff: ''
        });
      }
    }
  }, [isOpen, initialDate, editingEvent]);

  if (!isOpen) return null;

  const handleChange = (field: keyof ScheduleEvent, value: any) => {
    setFormData(prev => {
      const updated = { ...prev, [field]: value };
      
      // Auto-update title if date or client name changes
      if (field === 'date' || field === 'clientName') {
        const d = updated.date?.replace(/-/g, '.');
        const c = updated.clientName;
        updated.title = `${d} ${c}`;
      }
      return updated;
    });
  };

  const handleDetailChange = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      details: {
        ...prev.details,
        [field]: value
      }
    }));
  };

  // Logic for the Star Icon toggle
  const togglePhotographerStar = (type: 'female' | 'male') => {
    const isFemale = type === 'female';
    const starKey = isFemale ? 'isFemalePhotographerStar' : 'isMalePhotographerStar';
    const nameKey = isFemale ? 'femalePhotographer' : 'malePhotographer';
    
    const currentStarState = formData.details?.[starKey];
    const name = formData.details?.[nameKey];

    // Toggle state
    const newState = !currentStarState;

    setFormData(prev => {
      let newStaff = prev.staff || '';
      
      // If turning ON and there is a name, auto-fill into Staff
      if (newState && name) {
        // Simple check to avoid duplicates in staff string
        if (!newStaff.includes(name)) {
          newStaff = newStaff ? `${newStaff} ${name}` : name;
        }
      }

      return {
        ...prev,
        staff: newStaff,
        details: {
          ...prev.details,
          [starKey]: newState
        }
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.date || !formData.clientName) return;
    onSave(formData as ScheduleEvent);
    onClose();
  };

  const isFormValid = !!formData.date && !!formData.clientName;
  const isCustomColor = formData.color && !COLORS.includes(formData.color);

  // Helper styles
  const inputBaseClass = "w-full bg-gray-900 border border-gray-600 rounded-lg p-2 text-white focus:ring-2 focus:ring-blue-500 outline-none text-sm";
  const labelBaseClass = "block text-xs text-gray-400 mb-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-gray-800 border border-gray-700 w-full max-w-2xl rounded-xl shadow-2xl flex flex-col max-h-[95vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-700">
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            {editingEvent ? '编辑事件 (Edit Event)' : '新建事件 (New Event)'}
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-700 rounded-full text-gray-400 hover:text-white">
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto no-scrollbar space-y-4">
          
          {/* Row 1: Start Date & Client (Modified: Removed End Date from here) */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelBaseClass}>开始日期 (Start Date) <span className="text-red-500">*</span></label>
              <input 
                type="date" 
                value={formData.date || ''} 
                onChange={e => handleChange('date', e.target.value)}
                className={`${inputBaseClass} ${!formData.date ? 'border-red-900/50' : ''}`}
                required
              />
            </div>
            <div>
              <label className={labelBaseClass}>客户名称 (Client) <span className="text-red-500">*</span></label>
              <input 
                type="text" 
                value={formData.clientName || ''} 
                onChange={e => handleChange('clientName', e.target.value)}
                placeholder="例如: 李歆宁&马凌宾"
                className={`${inputBaseClass} ${!formData.clientName ? 'border-red-900/50 placeholder-red-400/30' : ''}`}
                required
              />
            </div>
          </div>

          {/* Row 2: Location */}
          <div>
            <label className={labelBaseClass}>地点/酒店 (Location)</label>
            <div className="flex items-center bg-gray-900 border border-gray-600 rounded-lg pr-2">
              <MapPin size={16} className="ml-2 text-gray-500"/>
              <input 
                type="text" 
                value={formData.location || ''} 
                onChange={e => handleChange('location', e.target.value)}
                className="w-full bg-transparent p-2 text-white outline-none text-sm"
              />
            </div>
          </div>

          {/* Row 3: Package & Customer Service */}
          <div className="grid grid-cols-2 gap-4">
            <div>
               <label className={labelBaseClass}>套系 (Package)</label>
               <input 
                  type="text"
                  value={formData.details?.package || ''} 
                  onChange={e => handleDetailChange('package', e.target.value)}
                  className={inputBaseClass} 
               />
            </div>
            <div>
               <label className={labelBaseClass}>客服 (Customer Service)</label>
               <input 
                  type="text"
                  value={formData.details?.customerService || ''} 
                  onChange={e => handleDetailChange('customerService', e.target.value)}
                  className={inputBaseClass} 
               />
            </div>
          </div>

          {/* Row 4: Planner & Extra */}
          <div className="grid grid-cols-2 gap-4">
             <div>
               <label className={labelBaseClass}>婚庆 (Planner)</label>
               <input 
                  type="text"
                  value={formData.details?.weddingPlanner || ''} 
                  onChange={e => handleDetailChange('weddingPlanner', e.target.value)}
                  className={inputBaseClass} 
               />
            </div>
            <div>
               <label className={labelBaseClass}>附加 (Extra)</label>
               <input 
                  type="text"
                  value={formData.details?.extra || ''} 
                  onChange={e => handleDetailChange('extra', e.target.value)}
                  className={inputBaseClass} 
               />
            </div>
          </div>

          {/* Row 5: Staff (Auto-filled by Stars) */}
          <div>
            <label className={labelBaseClass}>负责人 (Staff)</label>
            <div className="flex items-center bg-gray-900 border border-gray-600 rounded-lg pr-2">
              <User size={16} className="ml-2 text-gray-500"/>
              <input 
                type="text" 
                value={formData.staff || ''} 
                onChange={e => handleChange('staff', e.target.value)}
                className="w-full bg-transparent p-2 text-white outline-none text-sm"
                placeholder="点亮摄影师星标自动填入"
              />
            </div>
          </div>

          {/* Row 6: Photographers (Star Feature) */}
          <div className="grid grid-cols-2 gap-4">
             {/* Female Photographer */}
             <div>
                <label className={`block text-xs mb-1 flex items-center gap-1 transition-colors ${formData.details?.isFemalePhotographerStar ? 'text-yellow-400 font-bold' : 'text-gray-400'}`}>
                   女方主摄 (Female Photo)
                </label>
                <div className="flex items-center bg-gray-900 border border-gray-600 rounded-lg pr-2">
                  <button 
                    type="button"
                    onClick={() => togglePhotographerStar('female')}
                    className="p-2 hover:bg-gray-800 rounded-l-lg transition-colors focus:outline-none"
                    title="点亮自动加入负责人"
                  >
                    <Star 
                      size={16} 
                      className={`transition-colors ${formData.details?.isFemalePhotographerStar ? 'text-yellow-400 fill-yellow-400' : 'text-gray-500'}`} 
                    />
                  </button>
                  <input 
                    type="text"
                    value={formData.details?.femalePhotographer || ''} 
                    onChange={e => handleDetailChange('femalePhotographer', e.target.value)}
                    className="w-full bg-transparent p-2 text-white outline-none text-sm"
                    placeholder="姓名"
                  />
                </div>
             </div>
             
             {/* Male Photographer */}
             <div>
                <label className={`block text-xs mb-1 flex items-center gap-1 transition-colors ${formData.details?.isMalePhotographerStar ? 'text-yellow-400 font-bold' : 'text-gray-400'}`}>
                   男方主摄 (Male Photo)
                </label>
                <div className="flex items-center bg-gray-900 border border-gray-600 rounded-lg pr-2">
                  <button 
                    type="button"
                    onClick={() => togglePhotographerStar('male')}
                    className="p-2 hover:bg-gray-800 rounded-l-lg transition-colors focus:outline-none"
                    title="点亮自动加入负责人"
                  >
                    <Star 
                      size={16} 
                      className={`transition-colors ${formData.details?.isMalePhotographerStar ? 'text-yellow-400 fill-yellow-400' : 'text-gray-500'}`} 
                    />
                  </button>
                  <input 
                    type="text"
                    value={formData.details?.malePhotographer || ''} 
                    onChange={e => handleDetailChange('malePhotographer', e.target.value)}
                    className="w-full bg-transparent p-2 text-white outline-none text-sm"
                    placeholder="姓名"
                  />
                </div>
             </div>
          </div>

          {/* Row 7: Videographers */}
          <div className="grid grid-cols-2 gap-4">
             <div>
               <label className={labelBaseClass}>摄影师 A (Video A)</label>
               <input 
                  type="text"
                  value={formData.details?.videographerA || ''} 
                  onChange={e => handleDetailChange('videographerA', e.target.value)}
                  className={inputBaseClass} 
               />
            </div>
            <div>
               <label className={labelBaseClass}>摄影师 B (Video B)</label>
               <input 
                  type="text"
                  value={formData.details?.videographerB || ''} 
                  onChange={e => handleDetailChange('videographerB', e.target.value)}
                  className={inputBaseClass} 
               />
            </div>
          </div>

          {/* Row 8: Editor */}
          <div>
             <label className={labelBaseClass}>剪辑师 (Editor)</label>
             <input 
                type="text"
                value={formData.details?.editor || ''} 
                onChange={e => handleDetailChange('editor', e.target.value)}
                className={inputBaseClass} 
             />
          </div>

          {/* Row 9: Remarks */}
          <div>
             <label className={labelBaseClass}>备注 (Remarks)</label>
             <textarea 
                className="w-full bg-gray-900 border border-gray-600 rounded-lg p-2 text-white outline-none text-sm h-16 resize-none"
                value={formData.details?.remarks || ''} 
                onChange={e => handleDetailChange('remarks', e.target.value)}
             />
          </div>

          {/* Row 10: Status & Alarm */}
          <div className="grid grid-cols-2 gap-4">
             <div>
              <label className={labelBaseClass}>事件进度 (Status)</label>
              <select 
                value={formData.status} 
                onChange={e => handleChange('status', e.target.value as ProgressStatus)}
                className="w-full bg-gray-900 border border-gray-600 rounded-lg p-2 text-white outline-none appearance-none text-sm"
              >
                {Object.values(ProgressStatus).map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelBaseClass}>提醒闹钟 (Alarm - -20 days)</label>
              <div className="flex items-center bg-gray-900 border border-gray-600 rounded-lg pr-2">
                <Clock size={16} className="ml-2 text-gray-500"/>
                <input 
                  type="date" 
                  value={formData.alarmDate || ''} 
                  onChange={e => handleChange('alarmDate', e.target.value)}
                  className="w-full bg-transparent p-2 text-white outline-none text-sm"
                />
              </div>
            </div>
          </div>

          {/* Row 11: Color Picker */}
          <div>
            <label className={labelBaseClass}>颜色 (Color)</label>
            <div className="flex gap-3 items-center">
              {COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleChange('color', c)}
                  className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${formData.color === c ? 'border-white scale-110 shadow-lg' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
              
              {/* Custom Color Input */}
              <div className={`relative w-8 h-8 rounded-full overflow-hidden border-2 flex items-center justify-center transition-transform hover:scale-110 ${isCustomColor ? 'border-white scale-110 shadow-lg' : 'border-gray-600'}`}>
                 <div className="absolute inset-0 bg-gradient-to-br from-red-500 via-green-500 to-blue-500 opacity-80"></div>
                 <input 
                   type="color" 
                   value={formData.color}
                   onChange={(e) => handleChange('color', e.target.value)}
                   className="absolute inset-0 w-[150%] h-[150%] -top-1/4 -left-1/4 cursor-pointer p-0 border-0 opacity-0"
                   title="自定义颜色 (Custom)"
                 />
                 <Palette size={12} className="text-white relative z-10 pointer-events-none drop-shadow-md" />
              </div>
            </div>
          </div>

          {/* NEW: Bottom Section for Balance Date & Delivery (Post-Production) */}
          <div className="border-t border-gray-700 pt-4 mt-4">
            <h3 className="text-sm font-bold text-gray-300 mb-3 flex items-center gap-2">
               <CheckCircle2 size={16} className="text-green-500"/> 后期与交付 (Post-Production & Delivery)
            </h3>
            
            <div className="space-y-4">
                {/* Balance Due Date */}
                <div>
                   <label className={labelBaseClass}>尾款日期 (Balance Due Date) <span className="text-xs text-gray-500">(日期过后事件变灰)</span></label>
                   <div className="flex items-center bg-gray-900 border border-gray-600 rounded-lg pr-2">
                     <Calendar size={16} className="ml-2 text-gray-500"/>
                     <input 
                       type="date" 
                       value={formData.endDate || ''} 
                       onChange={e => handleChange('endDate', e.target.value)}
                       className="w-full bg-transparent p-2 text-white outline-none text-sm"
                     />
                   </div>
                </div>

                {/* Delivery Countdown Section */}
                <div className="bg-gray-900/50 p-3 rounded-lg border border-gray-700">
                   <div className="flex items-center justify-between mb-2">
                     <label className="text-xs text-blue-300 font-bold flex items-center gap-1">
                       <Hourglass size={12} /> 交付倒计时 (Countdown)
                     </label>
                     {deliveryInfo.isUrgent && (
                       <span className="text-[10px] text-red-400 flex items-center gap-1 animate-pulse font-bold">
                         <BellRing size={10} /> 即将到期 (Urgent)
                       </span>
                     )}
                   </div>
                   
                   <div className="flex gap-4 items-center">
                      <div className="flex-1">
                         <label className="text-[10px] text-gray-500 block mb-0.5">工作日 (Working Days)</label>
                         <input 
                           type="number"
                           value={formData.deliveryDuration || DEFAULT_DELIVERY_DAYS}
                           onChange={e => handleChange('deliveryDuration', parseInt(e.target.value) || 0)}
                           className="w-full bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs text-white"
                         />
                      </div>
                      <div className="flex-1">
                         <label className="text-[10px] text-gray-500 block mb-0.5">目标日期 (Target)</label>
                         <div className="text-xs text-gray-300 font-mono py-1">{deliveryInfo.deadline || '-'}</div>
                      </div>
                      <div className="flex-1">
                         <label className="text-[10px] text-gray-500 block mb-0.5">实际等待 (Waited)</label>
                         <div className="text-xs text-blue-300 font-mono py-1">{deliveryInfo.actualWait} 天</div>
                      </div>
                   </div>
                </div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-700 flex justify-between">
          {editingEvent && onDelete ? (
             <button 
                onClick={() => {
                   if(confirm('确定要删除吗?')) {
                     onDelete(editingEvent.id);
                     onClose();
                   }
                }}
                className="px-4 py-2 bg-red-900/50 text-red-400 hover:bg-red-900 rounded-lg transition-colors text-sm"
             >
                删除 (Delete)
             </button>
          ) : <div></div>}
          
          <div className="flex gap-3">
            <button onClick={onClose} className="px-4 py-2 text-gray-300 hover:text-white transition-colors text-sm">取消</button>
            <button 
              onClick={handleSubmit} 
              disabled={!isFormValid}
              className={`px-6 py-2 text-white font-medium rounded-lg transition-colors flex items-center gap-2 text-sm
                ${isFormValid ? 'bg-blue-600 hover:bg-blue-500' : 'bg-gray-700 text-gray-400 cursor-not-allowed'}
              `}
            >
              {isFormValid ? '保存 (Save)' : '请完善信息'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EventModal;
