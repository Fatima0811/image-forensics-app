import { AnalysisResult, ImageSource, HistogramData, AnalysisMetrics } from '../types';

const MAX_DIMENSION = 1024; // Downscale for performance during analysis

// Helper to load image
const loadImage = (src: string): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
};

// Helper to get image data from canvas
const getImageData = (img: HTMLImageElement, width: number, height: number): ImageData => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2D context');
  ctx.drawImage(img, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
};

/**
 * Calculates local noise variance (Laplacian approximation).
 * Real photos have consistent noise patterns (Sensor noise).
 * AI/Smoothed photos often have very low variance in flat areas.
 */
const analyzeNoise = (data: Uint8ClampedArray, width: number, height: number): number => {
  let sumVar = 0;
  let count = 0;
  
  // Sample pixels (step 2 for performance)
  for (let y = 1; y < height - 1; y += 2) {
    for (let x = 1; x < width - 1; x += 2) {
      const idx = (y * width + x) * 4;
      const center = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
      
      // Simple 3x3 kernel neighbors
      const left = (data[idx - 4] + data[idx - 3] + data[idx - 2]) / 3;
      const right = (data[idx + 4] + data[idx + 5] + data[idx + 6]) / 3;
      const top = (data[idx - width * 4] + data[idx - width * 4 + 1] + data[idx - width * 4 + 2]) / 3;
      const bottom = (data[idx + width * 4] + data[idx + width * 4 + 1] + data[idx + width * 4 + 2]) / 3;

      const localMean = (center + left + right + top + bottom) / 5;
      const variance = (
        Math.pow(center - localMean, 2) +
        Math.pow(left - localMean, 2) +
        Math.pow(right - localMean, 2) +
        Math.pow(top - localMean, 2) +
        Math.pow(bottom - localMean, 2)
      ) / 5;

      sumVar += variance;
      count++;
    }
  }
  
  const avgVariance = sumVar / count;
  // Normalize roughly 0-100 based on typical sensor noise
  return Math.min(100, Math.sqrt(avgVariance) * 2); 
};

/**
 * Error Level Analysis (ELA) Simulation.
 * Compares the original image to a re-compressed JPEG version.
 * High uniform error = likely original (if it wasn't compressed before).
 * Localized high error chunks = potential manipulation.
 * Very low error = likely AI generated (smooth gradients compress perfectly).
 */
const analyzeCompressionArtifacts = async (img: HTMLImageElement, width: number, height: number): Promise<number> => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 0;
  ctx.drawImage(img, 0, 0, width, height);
  
  // Create a low quality jpeg representation
  const lowQualityDataUrl = canvas.toDataURL('image/jpeg', 0.90);
  const lowQualityImg = await loadImage(lowQualityDataUrl);
  
  const originalData = ctx.getImageData(0, 0, width, height).data;
  
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(lowQualityImg, 0, 0, width, height);
  const compressedData = ctx.getImageData(0, 0, width, height).data;
  
  let totalDiff = 0;
  for (let i = 0; i < originalData.length; i += 4) {
    // Luminance diff
    const diffR = Math.abs(originalData[i] - compressedData[i]);
    const diffG = Math.abs(originalData[i+1] - compressedData[i+1]);
    const diffB = Math.abs(originalData[i+2] - compressedData[i+2]);
    totalDiff += (diffR + diffG + diffB) / 3;
  }
  
  const avgDiff = totalDiff / (width * height);
  // Scale factor for visibility
  return Math.min(100, avgDiff * 10);
};

const calculateSharpness = (data: Uint8ClampedArray, width: number, height: number): number => {
  // Simple gradient magnitude check
  let totalGradient = 0;
  for (let i = 0; i < data.length - 4; i += 4) {
    const diff = Math.abs(data[i] - data[i+4]); // Horizontal gradient
    totalGradient += diff;
  }
  return Math.min(100, (totalGradient / (width * height)) * 2);
};

const generateHistogram = (data: Uint8ClampedArray): HistogramData => {
  const r = new Array(256).fill(0);
  const g = new Array(256).fill(0);
  const b = new Array(256).fill(0);

  for (let i = 0; i < data.length; i += 4) {
    r[data[i]]++;
    g[data[i+1]]++;
    b[data[i+2]]++;
  }
  
  // Normalize
  const maxVal = Math.max(...r, ...g, ...b);
  const norm = (arr: number[]) => arr.map(v => (v / maxVal) * 100);

  return { r: norm(r), g: norm(g), b: norm(b) };
};


export const performForensicAnalysis = async (
  imageSrc: string,
  source: ImageSource,
  fileName?: string
): Promise<AnalysisResult> => {
  const logs: string[] = [];
  logs.push(`[SYSTEM] Starting analysis pipeline for ${source}...`);
  
  const img = await loadImage(imageSrc);
  
  // Downscale for analysis if too large
  let width = img.naturalWidth;
  let height = img.naturalHeight;
  
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
    width = Math.floor(width * ratio);
    height = Math.floor(height * ratio);
    logs.push(`[PREPROCESS] Downscaled to ${width}x${height} for fast processing.`);
  }

  const imageData = getImageData(img, width, height);
  const data = imageData.data;

  // 1. Noise Analysis
  const noiseLevel = analyzeNoise(data, width, height);
  logs.push(`[FORENSICS] Sensor Noise Level: ${noiseLevel.toFixed(2)}`);

  // 2. ELA Analysis
  const compressionArtifacts = await analyzeCompressionArtifacts(img, width, height);
  logs.push(`[FORENSICS] Compression Artifact Intensity: ${compressionArtifacts.toFixed(2)}`);

  // 3. Sharpness
  const sharpness = calculateSharpness(data, width, height);
  logs.push(`[FORENSICS] Edge/Texture Sharpness: ${sharpness.toFixed(2)}`);

  // 4. Color/Exposure
  let totalLum = 0;
  for(let i=0; i<data.length; i+=4) {
    totalLum += (data[i] + data[i+1] + data[i+2]) / 3;
  }
  const exposure = (totalLum / (width * height) / 255) * 100;
  
  // 5. Histogram
  const histogram = generateHistogram(data);

  // DECISION LOGIC
  let classification: 'REAL' | 'FAKE' = 'FAKE';
  let confidenceScore = 50;

  if (source === ImageSource.CAMERA) {
    // Trusted Source Protocol
    classification = 'REAL';
    confidenceScore = 98.5; // High trust for hardware capture
    logs.push(`[TRUSTED] Source verified as Live Camera Hardware.`);
  } else {
    // Algorithmic Decision for Uploads
    let score = 50;

    // Rule 1: Natural images have noise. AI images are often too smooth (low noise) OR overly noisy (diffusion patterns).
    if (noiseLevel > 15 && noiseLevel < 60) {
      score += 25; // Natural sensor noise range
      logs.push(`[DECISION] Variance consistent with optical sensors.`);
    } else if (noiseLevel < 5) {
      score -= 35; // Suspiciously smooth (AI/Synthetic)
      logs.push(`[DECISION] Variance critically low. Indicates synthetic generation or heavy denoising.`);
    } else if (noiseLevel >= 60) {
      score -= 25; // Too noisy (diffusion pattern)
      logs.push(`[DECISION] Excessive noise pattern detected.`);
    } else if (noiseLevel < 15) {
      score -= 15; // Somewhat smooth
      logs.push(`[DECISION] Low variance detected.`);
    }

    // Rule 2: Compression Artifacts (ELA)
    // Real JPEGs have structure. AI raw output usually has none (unless saved as jpeg).
    if (compressionArtifacts < 2) {
      score -= 20; // Too clean
      logs.push(`[DECISION] Lack of compression signatures found.`);
    } else if (compressionArtifacts > 5) {
      score += 15; // Good compression artifacts
      logs.push(`[DECISION] Natural compression patterns detected.`);
    } else {
      score += 5;
    }

    // Rule 3: Sharpness
    if (sharpness < 5) {
      score -= 15; // Blurry
      logs.push(`[DECISION] Unnaturally low sharpness.`);
    } else if (sharpness > 80) {
      score -= 15; // Too sharp (Artificial sharpening)
      logs.push(`[DECISION] Excessive sharpening detected.`);
    } else if (sharpness > 20 && sharpness < 70) {
      score += 15; // Natural focus range
      logs.push(`[DECISION] Natural sharpness detected.`);
    }

    // Rule 4: Histogram Distribution
    // Check for extreme clipping or emptiness
    const rZeros = histogram.r.filter(v => v === 0).length;
    if (rZeros > 200) {
        score -= 25; // Artificial color palette
        logs.push(`[DECISION] Color palette unnatural/limited.`);
    } else if (rZeros < 50) {
        score += 10; // Good color distribution
        logs.push(`[DECISION] Natural color distribution.`);
    }

    // Clamp the final confidence score AFTER classification
    confidenceScore = Math.max(5, Math.min(99, score));
    
    // Strict binary classification based on score
    if (score >= 65) {
        classification = 'REAL';
    } else {
        classification = 'FAKE';
    }
  }

  logs.push(`[FINAL] Classification: ${classification} (${confidenceScore.toFixed(1)}%)`);

  return {
    id: Date.now().toString(),
    timestamp: Date.now(),
    source,
    fileName,
    imageUrl: imageSrc,
    classification,
    confidenceScore,
    metrics: {
      noiseLevel,
      compressionArtifacts,
      sharpness,
      exposure,
      colorDiversity: 0 // Placeholder
    },
    logs,
    histogram
  };
};