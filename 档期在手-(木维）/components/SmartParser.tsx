
import React, { useState } from 'react';
import { Sparkles, Upload, Loader2, ArrowRight, FileText, Filter } from 'lucide-react';
import { parseSchedule } from '../services/geminiService';
import { ScheduleEvent } from '../types';

interface SmartParserProps {
  onParsed: (events: Partial<ScheduleEvent>[]) => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  importFilterKeyword?: string; // New prop for active filter keyword
}

const SmartParser: React.FC<SmartParserProps> = ({ onParsed, isOpen, setIsOpen, importFilterKeyword }) => {
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [parsingDoc, setParsingDoc] = useState(false);
  const [error, setError] = useState('');

  // Handle file selection and immediate text extraction for non-images
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setError('');
    
    // If it's an image, keep it as a file for Gemini Vision
    if (selectedFile.type.startsWith('image/')) {
      setFile(selectedFile);
      return;
    }

    // For Docs/Excel, parse client-side
    setParsingDoc(true);
    try {
      const buffer = await selectedFile.arrayBuffer();
      let extracted = '';
      let isDoc = false;

      if (selectedFile.name.endsWith('.xlsx') || selectedFile.name.endsWith('.xls')) {
        isDoc = true;
        // Parse Excel
        const XLSX = (window as any).XLSX;
        if (XLSX) {
          const workbook = XLSX.read(buffer, { type: 'array' });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          extracted = XLSX.utils.sheet_to_csv(firstSheet);
        }
      } else if (selectedFile.name.endsWith('.docx')) {
        isDoc = true;
        // Parse Word
        const mammoth = (window as any).mammoth;
        if (mammoth) {
          const result = await mammoth.extractRawText({ arrayBuffer: buffer });
          extracted = result.value;
        }
      }

      if (isDoc && extracted) {
        setText(prev => {
           const header = `\n\n--- Content from ${selectedFile.name} ---\n`;
           return prev ? prev + header + extracted : header + extracted;
        });
        // Clear the file input for Gemini (since we extracted text)
        setFile(null); 
      } else if (!isDoc) {
        setError('不支持的文件格式 (Unsupported format)');
      }
    } catch (err) {
      console.error(err);
      setError('文档解析失败 (Document parse failed)');
    } finally {
      setParsingDoc(false);
      // Reset input value to allow re-selecting same file
      e.target.value = '';
    }
  };

  const handleParse = async () => {
    if (!text && !file) return;
    setLoading(true);
    setError('');

    try {
      const events = await parseSchedule(text, file || undefined);
      onParsed(events);
      setText('');
      setFile(null);
      setIsOpen(false);
    } catch (e) {
      setError('无法识别内容，请重试 (Failed to parse)');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="border-b border-gray-700 bg-gray-800/50 backdrop-blur-md p-4 animate-in slide-in-from-top duration-300">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-2 mb-3 text-blue-400">
          <Sparkles size={18} />
          <h3 className="font-medium">AI 智能扫描 (Smart Scan)</h3>
          <span className="text-xs text-gray-500 ml-auto">支持: 文本, 图片, Excel, Word</span>
        </div>

        {/* Import Filter Alert */}
        {importFilterKeyword && (
          <div className="mb-3 px-3 py-2 bg-orange-900/30 border border-orange-700/50 rounded-lg flex items-center gap-2 text-sm text-orange-200">
             <Filter size={14} className="animate-pulse" />
             <span>
               <strong>导入过滤已开启 (Import Filter Active):</strong> 仅导入包含关键词 <span className="underline font-bold px-1">{importFilterKeyword}</span> 的事件，其他将被自动忽略。
             </span>
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-4">
          <textarea
            className="flex-1 bg-gray-900 border border-gray-700 rounded-lg p-3 text-sm text-gray-200 focus:ring-1 focus:ring-blue-500 outline-none resize-none h-32"
            placeholder="粘贴文本，或上传图片/文档... (Paste text or upload file...)"
            value={text}
            onChange={e => setText(e.target.value)}
          />

          <div className="flex flex-col gap-2 min-w-[200px]">
            <label className="flex-1 flex flex-col items-center justify-center border border-dashed border-gray-600 rounded-lg hover:bg-gray-800/50 cursor-pointer transition-colors relative overflow-hidden group bg-gray-900/30">
              <input 
                type="file" 
                accept="image/*,.xlsx,.xls,.docx" 
                className="hidden" 
                onChange={handleFileChange}
              />
              {parsingDoc ? (
                 <div className="flex flex-col items-center text-blue-400">
                   <Loader2 size={24} className="animate-spin mb-2"/>
                   <span className="text-xs">读取文档中...</span>
                 </div>
              ) : file ? (
                <div className="absolute inset-0 bg-gray-800 flex flex-col items-center justify-center p-2 text-center">
                  <FileText size={24} className="text-blue-400 mb-1"/>
                  <span className="text-xs text-blue-300 break-all line-clamp-2">{file.name}</span>
                  <span className="text-[10px] text-gray-500 mt-1">Ready to scan</span>
                </div>
              ) : (
                <>
                  <Upload size={24} className="text-gray-500 mb-2 group-hover:text-blue-400 transition-colors" />
                  <span className="text-xs text-gray-400 group-hover:text-blue-400">上传图片/文档</span>
                  <span className="text-[10px] text-gray-600 mt-1">.jpg .png .xlsx .docx</span>
                </>
              )}
            </label>

            <button
              onClick={handleParse}
              disabled={loading || parsingDoc || (!text && !file)}
              className="bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-lg h-10 flex items-center justify-center gap-2 transition-colors text-sm font-medium shadow-lg shadow-blue-900/20"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : <>识别并添加 <ArrowRight size={16}/></>}
            </button>
          </div>
        </div>
        {error && <p className="text-red-400 text-xs mt-2">{error}</p>}
      </div>
    </div>
  );
};

export default SmartParser;
