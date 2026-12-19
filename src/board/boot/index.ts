// Public entry for jody-kit/board/boot: the boot painter (plain DOM, before React) and its snapshot.
export {
  paintBoot,
  parseBootSnapshot,
  type BootPaint,
  type BootShape,
  type BootSnapshot,
  type PaintOptions,
} from './paint';
export { buildBootSnapshot, serializeBootSnapshot, type SnapshotOptions } from './snapshot';
