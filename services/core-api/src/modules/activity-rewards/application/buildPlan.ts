import type { StepsByDate } from '../domain/IActivityRepository';
import { REWARD_CATALOG, type RewardCatalogItem } from '../domain/RewardCatalogItem';
import { StepGoalProgress } from '../domain/StepGoalProgress';

// Respuesta de GET /activity/plan y POST /activity/steps (DOC-09)
export interface ActivityPlan {
  todaySteps: number;
  dailyGoal: number;
  remainingSteps: number;
  estimatedMinutesLeft: number;
  completedDaysThisWeek: number;
  requiredDaysForReward: number;
  weekDays: StepGoalProgress['weekDays'];
  rewardsUnlocked: boolean;
  rewards: Array<RewardCatalogItem & { locked: boolean }>;
}

export function buildPlan(steps: StepsByDate, today: string): ActivityPlan {
  const progress = StepGoalProgress.create(steps, today);
  return {
    todaySteps: progress.todaySteps,
    dailyGoal: progress.dailyGoal,
    remainingSteps: progress.remainingSteps,
    estimatedMinutesLeft: progress.estimatedMinutesLeft,
    completedDaysThisWeek: progress.completedDays,
    requiredDaysForReward: progress.requiredDays,
    weekDays: progress.weekDays,
    rewardsUnlocked: progress.rewardsUnlocked,
    rewards: REWARD_CATALOG.map((reward) => ({ ...reward, locked: !progress.rewardsUnlocked })),
  };
}
