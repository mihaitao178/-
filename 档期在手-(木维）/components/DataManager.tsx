
import React, { useRef, useState } from 'react';
import { X, Download, Upload, User, Save, Trash2, ShieldCheck, FileJson, FileSpreadsheet, Image as ImageIcon } from 'lucide-react';
import { ScheduleEvent } from '../types';

interface DataManagerProps {
  isOpen: boolean;
  onClose: () => void;
  events: ScheduleEvent[];
  onImport: (data: ScheduleEvent[]) => void;
  onClear: () => void;
  userName: string;
  setUserName: (name: string) => void;
}

const DataManager: React.FC<DataManagerProps> = ({ 
  isOpen, 
  onClose, 
  events, 
  onImport, 
  onClear,
  userName,
  setUserName
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tempName, setTempName] = useState(userName);
  const [importStatus, setImportStatus] = useState<string>('');

  if (!isOpen) return null;

  // 1. JSON Backup Export (Original)
  const handleExportBackup = () => {
    const dataStr = JSON.stringify(events, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().split('T')[0];
    const safeName = tempName || 'User';
    link.href = url;
    link.download = `档期备份_${safeName}_${dateStr}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // 2. Excel Export
  const handleExportExcel = () => {
      const XLSX = (window as any).XLSX;
      if (!XLSX) {
          alert('组件加载中，请稍后...');
          return;
      }

      // Flat map for Excel
      const data = events.map(e => ({
          '开始日期': e.date,
          '结束日期': e.endDate || '',
          '客户姓名': e.clientName,
          '地点/酒店': e.location,
          '状态': e.status,
          '套系': e.details?.package || '',
          '附加': e.details?.extra || '',
          '负责人': e.staff || '',
          '女方摄影': e.details?.femalePhotographer || '',
          '男方摄影': e.details?.malePhotographer || '',
          '摄像A': e.details?.videographerA || '',
          '摄像B': e.details?.videographerB || '',
          '剪辑': e.details?.editor || '',
          '婚庆': e.details?.weddingPlanner || '',
          '客服': e.details?.customerService || '',
          '备注': e.details?.remarks || ''
      }));

      const worksheet = XLSX.utils.json_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "档期明细");
      
      const fileName = `档期表_${tempName || 'Export'}_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(workbook, fileName);
  };

  // 3. Image Export (Screenshot)
  const handleExportImage = () => {
      // Need to close modal first to see the calendar
      onClose();
      
      // Wait for modal transition to finish
      setTimeout(() => {
          const html2canvas = (window as any).html2canvas;
          if (!html2canvas) {
               alert('截图组件未加载');
               return;
          }
          
          const element = document.getElementById('root'); 
          if(element) {
              html2canvas(element, {
                  backgroundColor: '#1a1a1a', // Match theme
                  scale: 2, // Better quality
                  useCORS: true, 
              }).then((canvas: HTMLCanvasElement) => {
                  const link = document.createElement('a');
                  link.download = `档期截图_${new Date().toISOString().split('T')[0]}.png`;
                  link.href = canvas.toDataURL('image/png');
                  link.click();
              });
          }
      }, 500);
  };

  // Import Data
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (Array.isArray(json)) {
            const isValid = json.every(item => item.id && item.date && item.clientName);
            if(isValid) {
                onImport(json);
                setImportStatus('导入成功！数据已更新');
                setTimeout(() => setImportStatus(''), 3000);
            } else {
                setImportStatus('错误：文件格式不正确');
            }
        } else {
            setImportStatus('错误：无效的备份文件');
        }
      } catch (err) {
        setImportStatus('错误：无法解析 JSON 文件');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveProfile = () => {
      setUserName(tempName);
      alert(`用户名称已更新为: ${tempName}`);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-gray-800 border border-gray-700 w-full max-w-lg rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="bg-gray-900/50 p-4 border-b border-gray-700 flex justify-between items-center">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <ShieldCheck className="text-blue-500" size={20}/>
                数据中心 (Data Center)
            </h2>
            <button onClick={onClose} className="p-1 hover:bg-gray-700 rounded-full text-gray-400 hover:text-white">
                <X size={20} />
            </button>
        </div>

        <div className="p-6 space-y-8 overflow-y-auto">
            
            {/* Section 1: User Profile */}
            <div className="space-y-3">
                <label className="text-sm font-medium text-gray-400 flex items-center gap-2">
                    <User size={16} /> 用户标识 (User ID)
                </label>
                <div className="flex gap-2">
                    <input 
                        type="text" 
                        value={tempName}
                        onChange={(e) => setTempName(e.target.value)}
                        placeholder="请输入您的姓名或团队名"
                        className="flex-1 bg-gray-900 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:border-blue-500 outline-none"
                    />
                    <button 
                        onClick={handleSaveProfile}
                        className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                    >
                        保存
                    </button>
                </div>
            </div>

            <hr className="border-gray-700" />

            {/* Section 2: Share & Export */}
            <div className="space-y-4">
                <h3 className="text-sm font-medium text-gray-300 flex items-center gap-2">
                    <Download size={16} className="text-blue-400"/> 
                    导出与分享 (Export & Share)
                </h3>
                
                <div className="grid grid-cols-2 gap-4">
                    {/* Excel Export */}
                    <button 
                        onClick={handleExportExcel}
                        className="flex flex-col items-center justify-center gap-2 p-4 bg-gray-700/30 hover:bg-green-900/30 border border-gray-600 hover:border-green-500 rounded-xl transition-all group"
                    >
                        <div className="bg-gray-800 p-3 rounded-full group-hover:bg-green-500/20 transition-colors">
                            <FileSpreadsheet size={24} className="text-green-400" />
                        </div>
                        <span className="text-sm font-medium text-gray-200">导出表格 (.xlsx)</span>
                        <span className="text-[10px] text-gray-500">生成 Excel 档期表</span>
                    </button>

                    {/* Image Export */}
                    <button 
                        onClick={handleExportImage}
                        className="flex flex-col items-center justify-center gap-2 p-4 bg-gray-700/30 hover:bg-purple-900/30 border border-gray-600 hover:border-purple-500 rounded-xl transition-all group"
                    >
                        <div className="bg-gray-800 p-3 rounded-full group-hover:bg-purple-500/20 transition-colors">
                            <ImageIcon size={24} className="text-purple-400" />
                        </div>
                        <span className="text-sm font-medium text-gray-200">保存图片 (.png)</span>
                        <span className="text-[10px] text-gray-500">当前视图截图</span>
                    </button>
                </div>
            </div>

            <hr className="border-gray-700" />

            {/* Section 3: System Backup */}
            <div className="space-y-4">
                <h3 className="text-sm font-medium text-gray-300 flex items-center gap-2">
                    <FileJson size={16} className="text-yellow-500"/> 
                    系统备份 (System Backup)
                </h3>
                
                <div className="grid grid-cols-2 gap-4">
                    {/* JSON Export */}
                    <button 
                        onClick={handleExportBackup}
                        className="flex flex-col items-center justify-center gap-2 p-3 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg transition-all"
                    >
                        <Download size={18} className="text-yellow-500" />
                        <span className="text-xs font-medium text-gray-300">下载备份文件</span>
                    </button>

                    {/* JSON Import */}
                    <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="flex flex-col items-center justify-center gap-2 p-3 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg transition-all relative"
                    >
                        <Upload size={18} className="text-emerald-500" />
                        <span className="text-xs font-medium text-gray-300">恢复备份文件</span>
                        <input 
                            ref={fileInputRef}
                            type="file"
                            accept=".json"
                            className="hidden"
                            onChange={handleFileChange}
                        />
                    </button>
                </div>
                
                {importStatus && (
                    <div className={`text-center text-xs py-2 rounded ${importStatus.includes('成功') ? 'text-green-400 bg-green-900/20' : 'text-red-400 bg-red-900/20'}`}>
                        {importStatus}
                    </div>
                )}
            </div>

            {/* Section 4: Danger Zone */}
            <div className="pt-2">
                 <button 
                    onClick={() => {
                        if(confirm('警告：此操作将清空所有本地档期数据！确定要重置吗？')) {
                            onClear();
                        }
                    }}
                    className="w-full flex items-center justify-center gap-2 text-red-400 hover:text-red-300 hover:bg-red-900/20 p-2 rounded-lg transition-colors text-sm"
                 >
                    <Trash2 size={14} /> 清空所有数据 (Reset Data)
                 </button>
            </div>

        </div>
      </div>
    </div>
  );
};

export default DataManager;
