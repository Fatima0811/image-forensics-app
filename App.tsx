import React, { useState } from 'react';
import InputView from './components/InputView';
import AnalysisView from './components/AnalysisView';
import { performForensicAnalysis } from './services/forensics';
import { AppState, ImageSource, AnalysisResult } from './types';
import { Loader2 } from 'lucide-react';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>({
    currentView: 'INPUT',
    result: null,
    error: null,
  });

  const handleImageSelected = async (src: string, source: ImageSource, fileName?: string) => {
    setState(prev => ({ ...prev, currentView: 'ANALYZING', error: null }));
    
    // Slight delay to allow UI to update to loading state
    setTimeout(async () => {
      try {
        const result = await performForensicAnalysis(src, source, fileName);
        setState({
          currentView: 'RESULT',
          result,
          error: null
        });
      } catch (e) {
        console.error(e);
        setState({
          currentView: 'INPUT',
          result: null,
          error: "Analysis failed. Please try a different image."
        });
      }
    }, 1000);
  };

  const resetApp = () => {
    setState({
      currentView: 'INPUT',
      result: null,
      error: null
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-blue-500/30">
      {/* Top Navigation / Status Bar */}
      <nav className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse"></div>
            <span className="font-mono font-bold tracking-widest text-sm text-slate-300">
              Image Detector <span className="text-slate-600">v1.0.0</span>
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono text-slate-500">
            <span className={state.currentView === 'INPUT' ? 'text-blue-400' : ''}>INPUT</span>
            <span>→</span>
            <span className={state.currentView === 'ANALYZING' ? 'text-blue-400' : ''}>PROCESS</span>
            <span>→</span>
            <span className={state.currentView === 'RESULT' ? 'text-blue-400' : ''}>REPORT</span>
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="container mx-auto px-4 py-8">
        
        {state.currentView === 'INPUT' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <InputView onImageSelected={handleImageSelected} />
            {state.error && (
              <div className="text-center mt-4 text-red-400 bg-red-900/20 p-2 rounded max-w-md mx-auto border border-red-900">
                {state.error}
              </div>
            )}
          </div>
        )}

        {state.currentView === 'ANALYZING' && (
          <div className="flex flex-col items-center justify-center min-h-[50vh] animate-in fade-in duration-300">
            <Loader2 className="w-16 h-16 text-blue-500 animate-spin mb-6" />
            <h2 className="text-2xl font-bold text-slate-200 mb-2">Analyzing Forensics</h2>
            <div className="flex flex-col gap-1 text-slate-500 font-mono text-sm text-center">
              <span>Extracting noise patterns...</span>
              <span>Running ELA simulation...</span>
              <span>Calculating gradient histograms...</span>
            </div>
          </div>
        )}

        {state.currentView === 'RESULT' && state.result && (
          <div className="animate-in zoom-in-95 duration-500">
            <AnalysisView result={state.result} onReset={resetApp} />
          </div>
        )}

      </main>
      
      {/* Footer */}
      <footer className="fixed bottom-0 w-full py-2 bg-slate-950 border-t border-slate-900 text-center text-xs text-slate-600 font-mono">
        SECURE OFFLINE ENVIRONMENT // NO DATA LEAVES THIS DEVICE
      </footer>
    </div>
  );
};

export default App;
