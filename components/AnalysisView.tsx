import React from 'react';
import { AnalysisResult } from '../types';
import { ShieldCheck, ShieldAlert, Activity } from 'lucide-react';
import { 
  BarChart, Bar, XAxis, Tooltip, ResponsiveContainer 
} from 'recharts';

interface AnalysisViewProps {
  result: AnalysisResult;
  onReset: () => void;
}

const MetricBar: React.FC<{ label: string; value: number; color: string }> = ({ label, value, color }) => (
  <div className="mb-3">
    <div className="flex justify-between text-xs font-mono mb-1 text-slate-400">
      <span>{label}</span>
      <span>{value.toFixed(1)}/100</span>
    </div>
    <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
      <div 
        className="h-full rounded-full transition-all duration-1000 ease-out"
        style={{ width: `${value}%`, backgroundColor: color }}
      ></div>
    </div>
  </div>
);

const AnalysisView: React.FC<AnalysisViewProps> = ({ result, onReset }) => {
  const isReal = result.classification === 'REAL';
  
  const statusColor = isReal ? 'text-green-400' : 'text-red-500';
  const borderColor = isReal ? 'border-green-500' : 'border-red-500';
  const StatusIcon = isReal ? ShieldCheck : ShieldAlert;

  const histogramData = result.histogram.r.map((val, idx) => ({
    index: idx,
    r: Math.round(val),
    g: Math.round(result.histogram.g[idx]),
    b: Math.round(result.histogram.b[idx]),
  }));

  // Downsample histogram for clearer chart
  const simpleHist = histogramData.filter((_, i) => i % 8 === 0);

  return (
    <div className="w-full max-w-6xl mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
      
      {/* Left Column: Image & Verdict */}
      <div className="lg:col-span-5 space-y-6">
        
        {/* Classification Card */}
        <div className={`relative bg-slate-900 border-2 ${borderColor} rounded-xl p-6 shadow-2xl overflow-hidden`}>
          <div className={`absolute top-0 right-0 p-4 opacity-10 ${statusColor}`}>
            <StatusIcon size={120} />
          </div>
          
          <div className="relative z-10">
            <h3 className="text-slate-400 text-xs font-mono uppercase tracking-widest mb-1">Final Verdict</h3>
            <div className={`text-4xl md:text-5xl font-black italic tracking-tighter ${statusColor} mb-2`}>
              {result.classification}
            </div>
            
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-slate-800 px-3 py-1 rounded text-xs font-mono text-slate-300">
                CONFIDENCE: {result.confidenceScore.toFixed(1)}%
              </div>
              <div className="bg-slate-800 px-3 py-1 rounded text-xs font-mono text-slate-300">
                SOURCE: {result.source}
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed border-t border-slate-800 pt-4">
               System has analyzed the input based on forensic markers. 
               {isReal 
                 ? " Consistency found in noise patterns and edge detection consistent with optical capture." 
                 : " Anomalies detected in noise variance, color distribution, or compression artifacts suggesting synthetic generation or manipulation."}
            </p>
          </div>
        </div>

        {/* Image Preview */}
        <div className="bg-slate-800 p-2 rounded-xl border border-slate-700">
          <img 
            src={result.imageUrl} 
            alt="Analyzed" 
            className="w-full h-auto rounded-lg object-contain max-h-[400px]" 
          />
          <div className="mt-2 flex justify-between px-2 text-xs font-mono text-slate-500">
            <span>{result.fileName || 'unknown_file'}</span>
            <span>ID: {result.id.slice(-6)}</span>
          </div>
        </div>

        <button 
          onClick={onReset}
          className="w-full py-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          <Activity size={18} /> Process New Image
        </button>
      </div>

      {/* Right Column: Data */}
      <div className="lg:col-span-7 space-y-6">
        
        {/* Metrics Grid */}
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-200 mb-6">
            <Activity className="text-blue-400" /> Forensic Metrics
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
            <MetricBar 
              label="Sensor Noise Variance" 
              value={result.metrics.noiseLevel} 
              color={result.metrics.noiseLevel < 10 ? "#ef4444" : "#3b82f6"} 
            />
            <MetricBar 
              label="Compression Structure (ELA)" 
              value={result.metrics.compressionArtifacts} 
              color="#8b5cf6" 
            />
            <MetricBar 
              label="Edge Sharpness" 
              value={result.metrics.sharpness} 
              color="#10b981" 
            />
            <MetricBar 
              label="Luminance Exposure" 
              value={result.metrics.exposure} 
              color="#f59e0b" 
            />
          </div>
        </div>

        {/* Histogram */}
        <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 h-64 overflow-hidden">
           <h3 className="text-sm font-semibold text-slate-200 mb-4 font-mono">RGB Distribution</h3>
           <ResponsiveContainer width="100%" height="100%">
             <BarChart data={simpleHist} margin={{ top: 10, right: 12, left: 12, bottom: 10 }}>
               <XAxis dataKey="index" hide />
               <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', border: 'none', color: '#fff' }}
                  itemStyle={{ fontSize: '12px' }}
               />
               {/* draw blue first, then green, then red last so red appears on top */}
               <Bar dataKey="b" fill="#3b82f6" stackId="a" opacity={0.7} />
               <Bar dataKey="g" fill="#22c55e" stackId="a" opacity={0.7} />
               <Bar dataKey="r" fill="#ef4444" stackId="a" opacity={0.7} />
             </BarChart>
           </ResponsiveContainer>
        </div>

      </div>
    </div>
  );
};

export default AnalysisView;