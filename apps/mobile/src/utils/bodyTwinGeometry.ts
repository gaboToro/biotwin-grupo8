import { BodyZoneId } from '../types';

export const BODY_TWIN_IMAGE_WIDTH = 928;
export const BODY_TWIN_IMAGE_HEIGHT = 1152;
export const BODY_TWIN_ASPECT_RATIO = BODY_TWIN_IMAGE_WIDTH / BODY_TWIN_IMAGE_HEIGHT;

// Coordenadas normalizadas (0–1) sobre la imagen 928×1152 (calculadas desde Figma V7 234:683)
export const BODY_TWIN_ANCHORS: Record<
  BodyZoneId,
  { side: 'left' | 'right'; imgX: number; imgY: number }
> = {
  HEART: { side: 'right', imgX: 0.51, imgY: 0.269 },
  METABOLISM: { side: 'left', imgX: 0.466, imgY: 0.333 },
  KIDNEYS: { side: 'right', imgX: 0.542, imgY: 0.377 },
  MUSCLE: { side: 'left', imgX: 0.428, imgY: 0.625 },
};

export interface ImageRect {
  width: number;
  height: number;
  left: number;
  top: number;
}

export function computeBodyTwinImageRect(containerWidth: number, containerHeight: number): ImageRect {
  if (containerWidth <= 0 || containerHeight <= 0) {
    return { width: 0, height: 0, left: 0, top: 0 };
  }
  const height = containerHeight * 1.04;
  const width = height * BODY_TWIN_ASPECT_RATIO;
  const left = (containerWidth - width) / 2;
  const top = (containerHeight - height) / 2;
  return { width, height, left, top };
}

export function getZoneDotPosition(zone: BodyZoneId, rect: ImageRect): { x: number; y: number } {
  const anchor = BODY_TWIN_ANCHORS[zone];
  return {
    x: rect.left + anchor.imgX * rect.width,
    y: rect.top + anchor.imgY * rect.height,
  };
}
