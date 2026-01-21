export enum ImageSource {
  UPLOAD = 'UPLOAD',
  CAMERA = 'CAMERA',
}

export interface HistogramData {
  r: number[];
  g: number[];
  b: number[];
}

export interface AnalysisMetrics {
  noiseLevel: number; // 0-100 (Variance)
  compressionArtifacts: number; // 0-100 (ELA intensity)
  sharpness: number; // 0-100 (Edge density)
  exposure: number; // 0-100 (Luminance mean)
  colorDiversity: number; // 0-100 (Unique colors / pixel count)
}

export interface AnalysisResult {
  id: string;
  timestamp: number;
  source: ImageSource;
  fileName?: string;
  imageUrl: string;
  classification: 'REAL' | 'FAKE';
  confidenceScore: number; // 0-100
  metrics: AnalysisMetrics;
  logs: string[];
  histogram: HistogramData;
}

export interface AppState {
  currentView: 'INPUT' | 'ANALYZING' | 'RESULT';
  result: AnalysisResult | null;
  error: string | null;
}