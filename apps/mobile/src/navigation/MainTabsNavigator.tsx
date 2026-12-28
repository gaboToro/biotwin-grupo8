import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Icon, IconName } from '../components';
import { ExamsScreen } from '../screens/exams/ExamsScreen';
import { HealthScreen } from '../screens/health/HealthScreen';
import { PlanScreen } from '../screens/plan/PlanScreen';
import { colors, sizes, typography } from '../theme';
import { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

const tabIcons: Record<keyof MainTabParamList, { active: IconName; inactive: IconName }> = {
  Salud: { active: 'heart', inactive: 'heart-outline' },
  Examenes: { active: 'document-text', inactive: 'document-text-outline' },
  Plan: { active: 'walk', inactive: 'walk-outline' },
};

// Menú inferior estándar de 3 pestañas según Figma V7: Salud, Exámenes y Plan
export function MainTabsNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.brand.primary,
        tabBarInactiveTintColor: colors.text.muted,
        tabBarLabelStyle: typography.micro,
        tabBarStyle: {
          height: sizes.bottomTabHeight,
          paddingTop: 8,
          paddingBottom: 16,
          backgroundColor: colors.surface.background,
          borderTopColor: colors.border.default,
        },
        tabBarIcon: ({ focused, color, size }) => {
          const icons = tabIcons[route.name];
          return <Icon name={focused ? icons.active : icons.inactive} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Salud" component={HealthScreen} options={{ title: 'Salud' }} />
      <Tab.Screen name="Examenes" component={ExamsScreen} options={{ title: 'Exámenes' }} />
      <Tab.Screen name="Plan" component={PlanScreen} options={{ title: 'Plan' }} />
    </Tab.Navigator>
  );
}
