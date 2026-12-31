/**
 * exportProfiles.js — Standardized Environment Render Resolution & GTAO Quality Profiles
 *
 * - `draft_1080p30`:     Fast vertical look-dev & environment inspection (1080×1920)
 * - `landscape_1080p`:   Standard 16:9 HD environment render (1920×1080)
 * - `master_2k60`:       High-resolution 2K vertical master (1440×2560, half-res GTAO for crisp speed)
 * - `landscape_2k`:      High-resolution 2K 16:9 master (2560×1440)
 */
export const EXPORT_PROFILES = {
  draft_1080p30: {
    id: 'draft_1080p30',
    label: '1080×1920 Vertical Look-Dev',
    width: 1080,
    height: 1920,
    fps: 30,
    gtaoHalfRes: false,
  },
  landscape_1080p: {
    id: 'landscape_1080p',
    label: '1920×1080 Landscape HD',
    width: 1920,
    height: 1080,
    fps: 30,
    gtaoHalfRes: false,
  },
  master_2k60: {
    id: 'master_2k60',
    label: '1440×2560 Vertical 2K Master',
    width: 1440,
    height: 2560,
    fps: 60,
    gtaoHalfRes: true,
  },
  landscape_2k: {
    id: 'landscape_2k',
    label: '2560×1440 Landscape 2K Master',
    width: 2560,
    height: 1440,
    fps: 60,
    gtaoHalfRes: true,
  },
};

export function resolveExportProfile(id = 'draft_1080p30') {
  return EXPORT_PROFILES[id] || EXPORT_PROFILES.draft_1080p30;
}
