
import React, { useState, useMemo } from 'react';
import { X, Plus, Trash2, Calculator, Calendar } from 'lucide-react';
import { ScheduleEvent } from '../types';
import { format, parseISO, isSameMonth, eachDayOfInterval } from 'date-fns';

interface AccountingModalProps {
  isOpen: boolean;
  onClose: () => void;
  events: ScheduleEvent[];
}

const AccountingModal: React.FC<AccountingModalProps> = ({ isOpen, onClose, events }) => {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [keywords, setKeywords] = useState<string[]>(['婚礼', '旅拍']); // Default keywords
  const [inputVal, setInputVal] = useState('');

  // Add Keyword
  const handleAddKeyword = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (inputVal.trim() && !keywords.includes(inputVal.trim())) {
      setKeywords([...keywords, inputVal.trim()]);
      setInputVal('');
    }
  };

  // Remove Keyword
  const removeKeyword = (k: string) => {
    setKeywords(keywords.filter(w => w !== k));
  };

  // Calculation Logic
  const stats = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, i) => i); // 0-11
    
    // Filter events for the selected year
    const yearEvents = events.filter(e => {
      const d = parseISO(e.date);
      return d.getFullYear() === selectedYear;
    });

    const report = months.map(monthIndex => {
      const monthStats: Record<string, { count: number, days: number, staffCount: number }> = {};
      
      // Initialize for each keyword
      keywords.forEach(k => {
        monthStats[k] = { count: 0, days: 0, staffCount: 0 };
      });

      // Filter events for this month
      const monthEvents = yearEvents.filter(e => parseISO(e.date).getMonth() === monthIndex);

      // Process events against keywords
      monthEvents.forEach(e => {
        // String to search in
        const content = `${e.clientName} ${e.title} ${e.location} ${JSON.stringify(e.details)}`.toLowerCase();
        
        keywords.forEach(k => {
          if (content.includes(k.toLowerCase())) {
            // 1. Order Count
            monthStats[k].count += 1;
            
            // 2. Attendance Days (Unique)
            const start = parseISO(e.date);
            const end = e.endDate ? parseISO(e.endDate) : start;
            // Only count days falling in THIS month
            const days = eachDayOfInterval({ start, end })
                .filter(d => d.getMonth() === monthIndex)
                .length;
            // Note: This simple addition assumes non-overlapping events for "Attendance" per project. 
            // If strictly "Attendance Days" for the user (deduplicated), we'd need a Set of dates. 
            // For now, calculating "Days Occupied by Projects matching Keyword".
            monthStats[k].days += days;

            // 3. Staff Count (If staff exists)
            if (e.staff) {
               monthStats[k].staffCount += 1;
            }
          }
        });
      });

      return {
        month: monthIndex + 1,
        data: monthStats
      };
    });

    // Totals
    const totals: Record<string, { count: number, days: number, staffCount: number }> = {};
    keywords.forEach(k => {
      totals[k] = { 
        count: report.reduce((acc, curr) => acc + curr.data[k].count, 0),
        days: report.reduce((acc, curr) => acc + curr.data[k].days, 0),
        staffCount: report.reduce((acc, curr) => acc + curr.data[k].staffCount, 0),
      };
    });

    return { report, totals };
  }, [selectedYear, keywords, events]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-gray-800 border border-gray-700 w-full max-w-5xl rounded-xl shadow-2xl flex flex-col h-[85vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-700 bg-gray-900/50">
          <div className="flex items-center gap-3">
             <div className="bg-blue-600/20 p-2 rounded-lg text-blue-400">
               <Calculator size={24} />
             </div>
             <div>
               <h2 className="text-xl font-bold text-white">年度数据核算 (Accounting)</h2>
               <p className="text-xs text-gray-400">统计关键词的单量、占用天数及负责人频次</p>
             </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-700 rounded-full text-gray-400 hover:text-white">
            <X size={20} />
          </button>
        </div>

        {/* Controls */}
        <div className="p-4 border-b border-gray-700 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between bg-gray-800">
           {/* Year Selector */}
           <div className="flex items-center gap-2">
              <span className="text-sm text-gray-400">年份:</span>
              <select 
                value={selectedYear} 
                onChange={e => setSelectedYear(Number(e.target.value))}
                className="bg-gray-900 border border-gray-600 rounded-lg px-3 py-1.5 text-white outline-none text-sm font-bold"
              >
                {Array.from({length: 5}, (_, i) => new Date().getFullYear() - 2 + i).map(y => (
                  <option key={y} value={y}>{y}年</option>
                ))}
              </select>
           </div>

           {/* Keywords Input */}
           <div className="flex-1 w-full md:w-auto">
              <form onSubmit={handleAddKeyword} className="flex gap-2 mb-2">
                 <input 
                   type="text" 
                   value={inputVal}
                   onChange={e => setInputVal(e.target.value)}
                   placeholder="输入关键词 (如: 婚纱, 视频)..."
                   className="bg-gray-900 border border-gray-600 rounded-lg px-3 py-1.5 text-white text-sm outline-none flex-1 focus:border-blue-500"
                 />
                 <button type="submit" className="bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 rounded-lg text-sm flex items-center gap-1">
                   <Plus size={14} /> 添加
                 </button>
              </form>
              <div className="flex flex-wrap gap-2">
                 {keywords.map(k => (
                   <span key={k} className="bg-gray-700 text-gray-200 text-xs px-2 py-1 rounded-full flex items-center gap-1 border border-gray-600">
                     {k}
                     <button onClick={() => removeKeyword(k)} className="hover:text-red-400"><X size={10} /></button>
                   </span>
                 ))}
              </div>
           </div>
        </div>

        {/* Table Content */}
        <div className="flex-1 overflow-auto p-4 bg-[#1a1a1a]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className="sticky top-0 z-20 bg-gray-900 p-3 text-gray-400 font-medium text-sm border-b border-gray-700 w-20">
                  月份
                </th>
                {keywords.map(k => (
                  <th key={k} className="sticky top-0 z-20 bg-gray-800 p-2 text-center border-b border-gray-700 border-l border-gray-700 min-w-[180px]">
                    <div className="text-blue-300 font-bold mb-1">{k}</div>
                    <div className="grid grid-cols-3 text-[10px] text-gray-500 font-normal">
                      <span>单量</span>
                      <span>天数</span>
                      <span>负责人</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {stats.report.map((row) => (
                <tr key={row.month} className="hover:bg-gray-800/30 transition-colors">
                  <td className="p-3 text-gray-300 font-medium border-r border-gray-800 bg-gray-900/20">
                    {row.month}月
                  </td>
                  {keywords.map(k => {
                    const d = row.data[k];
                    return (
                      <td key={`${row.month}-${k}`} className="p-2 border-r border-gray-800 text-center">
                        <div className="grid grid-cols-3 text-sm">
                           <span className={`font-mono ${d.count > 0 ? 'text-white' : 'text-gray-700'}`}>{d.count}</span>
                           <span className={`font-mono ${d.days > 0 ? 'text-yellow-500' : 'text-gray-700'}`}>{d.days}</span>
                           <span className={`font-mono ${d.staffCount > 0 ? 'text-emerald-500' : 'text-gray-700'}`}>{d.staffCount}</span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
              
              {/* Total Row */}
              <tr className="bg-blue-900/20 font-bold">
                 <td className="p-3 text-blue-300 border-r border-gray-700">合计</td>
                 {keywords.map(k => {
                    const t = stats.totals[k];
                    return (
                      <td key={`total-${k}`} className="p-2 border-r border-gray-700 text-center">
                        <div className="grid grid-cols-3 text-sm">
                           <span className="text-white">{t.count}</span>
                           <span className="text-yellow-400">{t.days}</span>
                           <span className="text-emerald-400">{t.staffCount}</span>
                        </div>
                      </td>
                    );
                  })}
              </tr>
            </tbody>
          </table>
          
          {keywords.length === 0 && (
            <div className="flex flex-col items-center justify-center h-48 text-gray-500">
               <Calculator size={48} className="mb-2 opacity-20" />
               <p>请添加关键词以开始核算</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default AccountingModal;
