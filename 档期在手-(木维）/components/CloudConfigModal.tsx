
import React, { useState, useEffect } from 'react';
import { Cloud, CheckCircle2, AlertCircle, X, Save, Eye, EyeOff } from 'lucide-react';
import { initSupabase, getSupabase, fetchCloudEvents, batchSaveCloudEvents } from '../services/supabaseClient';
import { ScheduleEvent } from '../types';

interface CloudConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  localEvents: ScheduleEvent[];
  onCloudSync: (events: ScheduleEvent[]) => void; // Callback when cloud data loads
}

const CloudConfigModal: React.FC<CloudConfigModalProps> = ({ isOpen, onClose, localEvents, onCloudSync }) => {
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [status, setStatus] = useState<'DISCONNECTED' | 'CONNECTED' | 'ERROR'>('DISCONNECTED');
  const [showKey, setShowKey] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    // Load saved config
    const savedUrl = localStorage.getItem('supabase-url');
    const savedKey = localStorage.getItem('supabase-key');
    if (savedUrl && savedKey) {
      setUrl(savedUrl);
      setKey(savedKey);
      // Attempt silent init
      if (initSupabase(savedUrl, savedKey)) {
          setStatus('CONNECTED');
      }
    }
  }, []);

  const handleConnect = async () => {
    if (!url || !key) return;
    
    setMsg('正在连接...');
    const client = initSupabase(url, key);
    
    if (client) {
      try {
        // Test connection by fetching 1 row
        const { count, error } = await client.from('events').select('*', { count: 'exact', head: true });
        
        if (error) throw error;
        
        localStorage.setItem('supabase-url', url);
        localStorage.setItem('supabase-key', key);
        setStatus('CONNECTED');
        setMsg('连接成功！实时同步已开启。');
        
        // Initial Fetch
        const cloudData = await fetchCloudEvents();
        onCloudSync(cloudData);

      } catch (e: any) {
        setStatus('ERROR');
        setMsg(`连接失败: 请检查 URL 和 Key 是否正确。(${e.message})`);
      }
    }
  };

  const handleDisconnect = () => {
      localStorage.removeItem('supabase-url');
      localStorage.removeItem('supabase-key');
      setUrl('');
      setKey('');
      setStatus('DISCONNECTED');
      setMsg('已断开连接，转为本地模式。');
      window.location.reload(); // Simple reload to clear service state
  };

  const handlePushToCloud = async () => {
      if(!confirm('确定要将当前的本地数据全部上传覆盖到云端吗？')) return;
      try {
          await batchSaveCloudEvents(localEvents);
          alert('上传成功！其他设备稍后将自动更新。');
      } catch(e) {
          alert('上传失败');
      }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-gray-800 border border-gray-700 w-full max-w-md rounded-xl shadow-2xl p-6">
        
        <div className="flex justify-between items-center mb-6">
           <h2 className="text-xl font-bold text-white flex items-center gap-2">
             <Cloud className={status === 'CONNECTED' ? 'text-green-500' : 'text-gray-400'} />
             云端实时同步配置
           </h2>
           <button onClick={onClose}><X className="text-gray-400 hover:text-white" /></button>
        </div>

        <div className="space-y-4">
           {status === 'CONNECTED' ? (
               <div className="bg-green-900/30 border border-green-800 p-4 rounded-lg flex items-start gap-3">
                  <CheckCircle2 className="text-green-500 mt-1 shrink-0" />
                  <div>
                      <h3 className="font-bold text-green-400">已连接到 Supabase</h3>
                      <p className="text-xs text-green-300/80 mt-1">
                          当前为多人协作模式。您的任何修改都会实时同步给其他连接此数据库的设备。
                      </p>
                  </div>
               </div>
           ) : (
               <div className="bg-blue-900/20 border border-blue-800 p-4 rounded-lg text-xs text-blue-200">
                   <p className="mb-2"><strong>如何获取配置?</strong></p>
                   <ol className="list-decimal list-inside space-y-1 opacity-80">
                       <li>访问 supabase.com 创建免费项目</li>
                       <li>进入 Project Settings -&gt; API</li>
                       <li>复制 Project URL 和 anon public key</li>
                   </ol>
               </div>
           )}

           <div>
              <label className="text-xs text-gray-400 block mb-1">Project URL</label>
              <input 
                 type="text" 
                 value={url}
                 onChange={e => setUrl(e.target.value)}
                 className="w-full bg-gray-900 border border-gray-600 rounded p-2 text-sm text-white focus:border-blue-500 outline-none"
                 placeholder="https://xyz.supabase.co"
                 disabled={status === 'CONNECTED'}
              />
           </div>

           <div>
              <label className="text-xs text-gray-400 block mb-1">API Key (anon / public)</label>
              <div className="relative">
                <input 
                    type={showKey ? "text" : "password"} 
                    value={key}
                    onChange={e => setKey(e.target.value)}
                    className="w-full bg-gray-900 border border-gray-600 rounded p-2 text-sm text-white focus:border-blue-500 outline-none pr-10"
                    placeholder="eyJhbGciOiJIUzI1NiIsInR..."
                    disabled={status === 'CONNECTED'}
                />
                <button 
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-2 top-2 text-gray-500 hover:text-gray-300"
                >
                    {showKey ? <EyeOff size={16}/> : <Eye size={16}/>}
                </button>
              </div>
           </div>

           {msg && (
               <div className={`text-xs p-2 rounded ${status === 'ERROR' ? 'text-red-400 bg-red-900/20' : 'text-blue-400 bg-blue-900/20'}`}>
                   {msg}
               </div>
           )}
           
           <div className="flex gap-3 mt-4">
              {status === 'CONNECTED' ? (
                  <>
                    <button 
                        onClick={handlePushToCloud}
                        className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2 rounded-lg text-sm font-medium transition-colors"
                    >
                        将本地数据推送到云端
                    </button>
                    <button 
                        onClick={handleDisconnect}
                        className="px-4 py-2 bg-red-900/30 text-red-400 hover:bg-red-900/50 rounded-lg text-sm border border-red-900"
                    >
                        断开
                    </button>
                  </>
              ) : (
                  <button 
                    onClick={handleConnect}
                    className="w-full bg-blue-600 hover:bg-blue-500 text-white py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
                  >
                     <Cloud size={16} /> 连接云端数据库
                  </button>
              )}
           </div>
        </div>

      </div>
    </div>
  );
};

export default CloudConfigModal;
