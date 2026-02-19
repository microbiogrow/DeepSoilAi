export interface OrganismAnnotation {
  id?: string;
  mediaId?: string;
  taxonId: string;
  name: string;
  confidence?: number; // 0..1
  tags?: string[];
}

export interface MicroscopeSettings {
  id?: string;
  mediaId?: string;
  objective?: string; // e.g., 4x/10x/40x
  tubeMag?: number; // e.g., 1.5
  totalMag?: number; // e.g., 60
  eyepieceFactor?: number | string; // usually 10×; may be bypassed by camera path
  cameraModel?: string; // camera make/model
  microscopeModel?: string; // microscope make/model
  exposureMs?: number;
  gain?: number;
  whiteBalance?: string; // auto/manual
  illumination?: string; // brightfield, darkfield, etc.
  notes?: string;
}

export interface CaptureParams {
  width?: number;
  height?: number;
  bitDepth?: number;
  pixelSizeUm?: number; // optional pixel size estimate
  sdk?: string; // toupcam/native/opencv
}

export interface ProvenanceInfo {
  deviceId?: string;
  os?: string;
  appVersion?: string;
  schemaVersion?: string;
  operator?: string;
  timestamp?: string; // ISO
}

export interface MediaMetadata {
  mediaId: string;
  sampleId: string;
  slideId: string;
  sessionId?: string;
  gridPosition?: string;
  depthLevel?: number;
  organisms?: OrganismAnnotation[];
  microscopeSettings?: MicroscopeSettings;
  captureParams?: CaptureParams;
  provenance?: ProvenanceInfo;
}

export interface CurrentEquipment {
  microscope?: string; // legacy single-field (unused in UI)
  microscopeMake?: string;
  microscopeModel?: string;
  camera?: string; // legacy single-field (unused in UI)
  computer?: string;
  cameraMake?: string;
  cameraModel?: string;
  objectives?: Array<{
    make?: string;
    model?: string;
    type?: string; // e.g., Plan, Achromat, etc.
    mag?: number | string; // magnification
  }>;
  slideSize?: string; // e.g., 25x75 mm
  coverslipSize?: string; // e.g., 18x18 mm
}