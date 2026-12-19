import { Box, Film, File as FileIcon, FileText, Image as ImageIcon, Music2, type LucideIcon } from 'lucide-react';
import type { MediaKind } from './types';

/** Footer icon per kind (MediaCard.jsx ICON). */
export const KIND_ICON: Record<MediaKind, LucideIcon> = {
  image: ImageIcon,
  video: Film,
  audio: Music2,
  model: Box,
  pdf: FileText,
  file: FileIcon,
  recording: Film,
};
