/**
 * exportProfiles.js — V6.4 Standardized Dual-Tier Export Profiles (`Draft 1080p30` + `Final Master 2K60`)
 *
 * - `draft_1080p30`: Fast iteration, blocking & QA audits (1080×1920 @ 30fps)
 * - `master_2k60`:   Flagship YouTube Shorts / Reels final export (1440×2560 @ 60fps, triggers VP9/AV1 high-bitrate!)
 * - `master_1080p60`: Smooth 60fps FHD export (1080×1920 @ 60fps)
 */
export const EXPORT_PROFILES = {
  draft_1080p30: {
    id: 'draft_1080p30',
    label: '1080p 30fps (Draft / QA)',
    width: 1080,
    height: 1920,
    fps: 30,
    crf: 17,
    preset: 'medium',
    h264Level: '4.2',
    jpegQuality: 0.93,
    gtaoHalfRes: false,
    defaultWorkers: 1,
  },
  master_1080p60: {
    id: 'master_1080p60',
    label: '1080p 60fps (Smooth FHD)',
    width: 1080,
    height: 1920,
    fps: 60,
    crf: 16,
    preset: 'medium',
    h264Level: '4.2',
    jpegQuality: 0.94,
    gtaoHalfRes: false,
    defaultWorkers: 2,
  },
  master_2k60: {
    id: 'master_2k60',
    label: '2K QHD 60fps (Final Master)',
    width: 1440,
    height: 2560,
    fps: 60,
    crf: 16,
    preset: 'medium',
    h264Level: '5.1',
    jpegQuality: 0.95,
    gtaoHalfRes: true,
    defaultWorkers: 2,
  },
};

export function resolveExportProfile(id = 'draft_1080p30') {
  return EXPORT_PROFILES[id] || EXPORT_PROFILES.draft_1080p30;
}
