import Database from 'better-sqlite3';
import { SamplesRepository } from './samples.repository';
import { SlidesRepository } from './slides.repository';
import { FramesRepository } from './frames.repository';
import { MediaRepository } from './media.repository';
import { AlignmentStatus } from './types';
import { getAllGridPositions } from './utils';

export class AlignmentRepository {
  constructor(
    private db: Database.Database,
    private samplesRepo: SamplesRepository,
    private slidesRepo: SlidesRepository,
    private framesRepo: FramesRepository,
    private mediaRepo: MediaRepository
  ) {}

  getAlignmentStatus(userId: string): AlignmentStatus[] {
    const samples = this.samplesRepo.getAll(userId);
    return samples.map((s) => {
      const slides = this.slidesRepo.getBySampleId(s.id);
      let framesCount = 0, mediaCount = 0;
      for (const sl of slides) {
        framesCount += this.framesRepo.getBySlideId(sl.id).length;
        mediaCount += this.mediaRepo.getBySlide(s.id, sl.id).length;
      }
      let status: AlignmentStatus['status'] = 'aligned';
      if (slides.length === 0) status = 'missing_slides';
      else if (framesCount === 0) status = 'missing_frames';
      else if (mediaCount === 0) status = 'missing_media';
      return { sampleId: s.id, name: s.name, slidesCount: slides.length, framesCount, mediaCount, status };
    });
  }

  getAlignmentDetails(sampleId: string): {
    sampleId: string;
    slides: Array<{ slideId: string; name: string; gridPositions: number; frames: number; media: number; orphanMedia: number; missingGridPositions: string[] }>;
  } {
    const slides = this.slidesRepo.getBySampleId(sampleId);
    const details = slides.map((sl) => {
      const frames = this.framesRepo.getBySlideId(sl.id);
      const uniqueGrid = new Set(frames.map((f) => f.gridPosition));
      const media = this.mediaRepo.getBySlide(sampleId, sl.id);
      const orphan = media.filter((m) => !uniqueGrid.has(m.gridPosition)).length;
      const allPositions = getAllGridPositions();
      const missing = allPositions.filter((p) => !uniqueGrid.has(p));
      return { slideId: sl.id, name: sl.name, gridPositions: uniqueGrid.size, frames: frames.length, media: media.length, orphanMedia: orphan, missingGridPositions: missing };
    });
    return { sampleId, slides: details };
  }

  reconcileSample(sampleId: string): { createdFrames: number } {
    let createdFrames = 0;
    const slides = this.slidesRepo.getBySampleId(sampleId);
    for (const sl of slides) {
      const frames = this.framesRepo.getBySlideId(sl.id);
      const framePositions = new Set(frames.map((f) => f.gridPosition));
      const media = this.mediaRepo.getBySlide(sampleId, sl.id);
      const mediaByPos: Record<string, any[]> = {};
      for (const m of media) {
        mediaByPos[m.gridPosition] = mediaByPos[m.gridPosition] || [];
        mediaByPos[m.gridPosition].push(m);
      }
      const missing = Object.keys(mediaByPos).filter((pos) => !framePositions.has(pos));
      for (const pos of missing) {
        const m = mediaByPos[pos][0];
        this.framesRepo.create({
          slide_id: sl.id, gridPosition: pos, depth_level: m.depthLevel ?? 0,
          image_number: m.mediaNumber ?? 1, file_path: m.filePath ?? '',
          file_type: m.fileType ?? 'image',
          metadata: JSON.stringify({ reconciled: true, sourceMediaId: m.id })
        } as any);
        createdFrames++;
      }
    }
    return { createdFrames };
  }
}
