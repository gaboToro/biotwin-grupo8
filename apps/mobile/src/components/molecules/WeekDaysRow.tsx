import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '../../theme';
import { WeekDayProgress } from '../../types';
import { AppText, Icon } from '../atoms';

interface WeekDaysRowProps {
  days: WeekDayProgress[];
}

// Molécula racha semanal (Lun–Dom) compartida entre 05 · Plan y 07 · Meta cumplida (Figma V7)
export function WeekDaysRow({ days }: WeekDaysRowProps) {
  return (
    <View style={styles.row}>
      {days.map((item) => {
        const isTodayPending = Boolean(item.isToday && !item.done);
        return (
          <View key={item.day} style={styles.dayCol}>
            <View
              style={[
                styles.circle,
                item.done && styles.circleDone,
                isTodayPending && styles.circleToday,
              ]}
            >
              {item.done ? (
                <Icon name="checkmark" size={18} color={colors.text.inverse} />
              ) : null}
            </View>
            <AppText
              variant={item.isToday ? 'captionSemiBold' : 'caption'}
              tone={item.done || item.isToday ? 'primary' : 'muted'}
            >
              {item.day}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dayCol: {
    alignItems: 'center',
    gap: 6,
  },
  circle: {
    width: 36,
    height: 36,
    borderRadius: radii.avatar,
    borderWidth: 1.5,
    borderColor: colors.border.control,
    backgroundColor: colors.surface.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleDone: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  circleToday: {
    borderWidth: 2.5,
    borderColor: colors.brand.primary,
  },
});
