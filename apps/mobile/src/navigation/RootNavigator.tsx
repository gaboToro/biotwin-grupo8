import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../hooks';
import { ExamDetailScreen } from '../screens/exams/ExamDetailScreen';
import { UploadExamScreen } from '../screens/exams/UploadExamScreen';
import { GoalReachedScreen } from '../screens/plan/GoalReachedScreen';
import { PlusScreen } from '../screens/plan/PlusScreen';
import { PersonalInfoScreen } from '../screens/profile/PersonalInfoScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { colors } from '../theme';
import { AuthNavigator } from './AuthNavigator';
import { MainTabsNavigator } from './MainTabsNavigator';
import { RootStackParamList } from './types';

const RootStack = createNativeStackNavigator<RootStackParamList>();

// Enrutador principal: decide entre acceso (AuthStack) y la app autenticada (MainTabs + pantallas secundarias)
export function RootNavigator() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={colors.brand.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {isAuthenticated ? (
        <RootStack.Navigator screenOptions={{ headerShown: false }}>
          <RootStack.Screen name="MainTabs" component={MainTabsNavigator} />
          <RootStack.Screen name="UploadExam" component={UploadExamScreen} />
          <RootStack.Screen name="ExamDetail" component={ExamDetailScreen} />
          <RootStack.Screen name="Profile" component={ProfileScreen} />
          <RootStack.Screen name="PersonalInfo" component={PersonalInfoScreen} />
          <RootStack.Screen name="GoalReached" component={GoalReachedScreen} />
          <RootStack.Screen name="Plus" component={PlusScreen} />
        </RootStack.Navigator>
      ) : (
        <AuthNavigator />
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface.background,
  },
});
