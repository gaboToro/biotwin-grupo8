import React, { useState } from 'react';
import { Image, LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { colors, radii } from '../../theme';
import { BodyZoneId, BodyZoneSummary, HealthStatus } from '../../types';
import { AppText } from '../atoms';

import {
  BODY_TWIN_ANCHORS,
  computeBodyTwinImageRect,
  getZoneDotPosition,
} from '../../utils/bodyTwinGeometry';

// Imagen anatómica real exportada desde Figma V7 (928 × 1152 px)
const bodyTwinImage = require('../../assets/body-twin.png');

const statusVisual: Record<HealthStatus, { symbol: string; label: string; color: string }> = {
  OPTIMAL: { symbol: '●', label: 'Óptimo', color: colors.status.optimal.text },
  ATTENTION: { symbol: '▲', label: 'Atención', color: colors.status.attention.text },
  HIGH: { symbol: '◆', label: 'Fuera de rango', color: colors.status.high.text },
};

// Coordenadas importadas desde src/utils/bodyTwinGeometry.ts (probadas con Jest)

interface BodyTwinProps {
  zones: BodyZoneSummary[];
  selectedZone: BodyZoneId | null;
  onSelectZone: (zone: BodyZoneSummary) => void;
}

// Organismo interactivo del Gemelo Digital (03 · Salud — fiel a Figma V7 234:683)
export function BodyTwin({ zones, selectedZone, onSelectZone }: BodyTwinProps) {
  const [box, setBox] = useState({ width: 0, height: 0 });

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ width, height });
  };

  // Calcula el rectángulo exacto de la imagen sin deformarse dentro del contenedor
  const imgRect = computeBodyTwinImageRect(box.width, box.height);
  const { width: imgWidth, height: imgHeight, left: imgLeft, top: imgTop } = imgRect;

  return (
    <View style={styles.canvas} onLayout={handleLayout}>
      {box.width > 0 && box.height > 0 ? (
        <>
          <Image
            source={bodyTwinImage}
            style={{
              position: 'absolute',
              left: imgLeft,
              top: imgTop,
              width: imgWidth,
              height: imgHeight,
            }}
            resizeMode="cover"
          />

          {zones.map((item) => {
            const anchor = BODY_TWIN_ANCHORS[item.zone];
            const visual = statusVisual[item.status];
            const isSelected = selectedZone === item.zone;
            const isDimmed = selectedZone !== null && !isSelected;
            const hasAlert = item.status !== 'OPTIMAL';

            const { x: dotX, y: dotY } = getZoneDotPosition(item.zone, imgRect);
            const labelPadding = 16;

            return (
              <Pressable
                key={item.zone}
                accessibilityRole="button"
                accessibilityLabel={`${item.label}, estado ${visual.label}`}
                onPress={() => onSelectZone(item)}
                style={[
                  styles.hotspotLayer,
                  {
                    top: dotY - 22,
                    opacity: isDimmed ? 0.3 : 1,
                    left: anchor.side === 'left' ? labelPadding : dotX - 14,
                    right: anchor.side === 'right' ? labelPadding : box.width - dotX - 14,
                    flexDirection: anchor.side === 'left' ? 'row' : 'row-reverse',
                  },
                ]}
              >
                {/* Etiqueta con nombre de la zona y estado */}
                <View style={[styles.labelBox, anchor.side === 'right' && styles.labelRight]}>
                  <AppText variant="bodySemiBold" style={styles.zoneName}>
                    {item.label}
                  </AppText>
                  <AppText variant="captionSemiBold" style={{ color: visual.color }}>
                    {visual.symbol} {visual.label}
                  </AppText>
                </View>

                {/* Línea guía horizontal conectada exactamente al punto */}
                <View
                  style={[
                    styles.guideLine,
                    {
                      backgroundColor:
                        isSelected || hasAlert ? colors.text.primary : colors.text.muted,
                    },
                  ]}
                />

                {/* Punto anatómico con halo suave cuando requiere atención */}
                <View style={styles.markerWrap}>
                  {hasAlert ? (
                    <View style={[styles.halo, { backgroundColor: visual.color, opacity: 0.22 }]} />
                  ) : null}
                  <View style={[styles.dot, { backgroundColor: visual.color }]} />
                </View>
              </Pressable>
            );
          })}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
    backgroundColor: colors.surface.subtle,
    position: 'relative',
    overflow: 'hidden',
  },
  hotspotLayer: {
    position: 'absolute',
    height: 44,
    alignItems: 'center',
  },
  labelBox: {
    gap: 1,
  },
  labelRight: {
    alignItems: 'flex-end',
  },
  zoneName: {
    lineHeight: 20,
  },
  guideLine: {
    flex: 1,
    height: 1.5,
    marginHorizontal: 6,
  },
  markerWrap: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.surface.background,
  },
});
