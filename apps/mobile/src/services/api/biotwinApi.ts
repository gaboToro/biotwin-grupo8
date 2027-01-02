import { sizes } from '../../theme';
import {
  AuthResponse,
  BillingCycle,
  DigitalTwinSummaryResponse,
  ExamDetail,
  ExamListItem,
  LoginPayload,
  PlanActivityResponse,
  PlanTier,
  ProfileResponse,
  RedeemRewardResponse,
  RegisterPayload,
  StepsSyncPayload,
  UpdateProfilePayload,
  UpdateProfileResponse,
  UploadExamAsset,
  UploadExamResponse,
} from '../../types';
import { getMockExamList, mockState } from '../mocks/mockData';
import { parseApiError } from './apiError';
import { API_CONFIG, tokenStorage } from './config';

const waitMock = () =>
  new Promise<void>((resolve) => setTimeout(resolve, API_CONFIG.mockLatencyMs));

let onUnauthorizedHandler: (() => void) | null = null;

// Permite que AuthProvider cierre sesión automáticamente ante un 401 durante el uso
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedHandler = handler;
}

// Cliente HTTP central: adjunta el token de sesión automáticamente en cada petición real
async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await tokenStorage.getToken();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...((init.headers as Record<string, string>) ?? {}),
  };

  if (!(init.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_CONFIG.baseUrl}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    const errorBody = await response.text();
    const apiError = parseApiError(errorBody, response.status);
    if (apiError.status === 401 && token && !path.startsWith('/auth/')) {
      await tokenStorage.clearToken();
      onUnauthorizedHandler?.();
    }
    throw apiError;
  }
  return (await response.json()) as T;
}

export const authService = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    if (API_CONFIG.useMocks) {
      await waitMock();
      const fakeJwt = 'mock-jwt-biotwin-maria-castro';
      await tokenStorage.setToken(fakeJwt);
      return { token: fakeJwt, user: { ...mockState.user } };
    }
    const res = await requestJson<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await tokenStorage.setToken(res.token);
    return res;
  },

  async register(payload: RegisterPayload): Promise<AuthResponse> {
    if (!payload.lopdpAccepted) {
      throw new Error('Debes aceptar el consentimiento de privacidad LOPDP.');
    }
    if (API_CONFIG.useMocks) {
      await waitMock();
      mockState.user = {
        ...mockState.user,
        fullName: payload.fullName,
        email: payload.email,
      };
      mockState.profile.user.fullName = payload.fullName;
      mockState.profile.user.email = payload.email;
      const fakeJwt = 'mock-jwt-biotwin-registered';
      await tokenStorage.setToken(fakeJwt);
      return { token: fakeJwt, user: { ...mockState.user } };
    }
    const res = await requestJson<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await tokenStorage.setToken(res.token);
    return res;
  },

  async logout(): Promise<void> {
    await tokenStorage.clearToken();
  },
};

export const profileService = {
  async getMe(): Promise<ProfileResponse> {
    if (API_CONFIG.useMocks) {
      await waitMock();
      return structuredClone(mockState.profile);
    }
    return requestJson<ProfileResponse>('/profile/me');
  },

  async updateMe(payload: UpdateProfilePayload): Promise<UpdateProfileResponse> {
    if (API_CONFIG.useMocks) {
      await waitMock();
      if (payload.fullName) {
        mockState.user.fullName = payload.fullName;
        mockState.profile.user.fullName = payload.fullName;
      }
      if (payload.email) {
        mockState.user.email = payload.email;
        mockState.profile.user.email = payload.email;
      }
      return {
        updated: true,
        user: {
          fullName: mockState.user.fullName,
          email: mockState.user.email,
        },
      };
    }
    return requestJson<UpdateProfileResponse>('/profile/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteAccount(): Promise<{ deleted: boolean }> {
    if (API_CONFIG.useMocks) {
      await waitMock();
      await tokenStorage.clearToken();
      return { deleted: true };
    }
    const res = await requestJson<{ deleted: boolean }>('/profile/me', {
      method: 'DELETE',
    });
    await tokenStorage.clearToken();
    return res;
  },
};

export const examsService = {
  async uploadExam(asset: UploadExamAsset): Promise<UploadExamResponse> {
    // Validación obligatoria en cliente de seguridad MIME y tamaño <= 5 MB (ADR-08)
    const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowedMimes.includes(asset.mimeType)) {
      throw new Error('Formato no permitido. Solo se aceptan archivos PDF, JPG o PNG.');
    }
    if (asset.sizeBytes > sizes.maxUploadBytes) {
      throw new Error('El archivo supera el tamaño máximo permitido de 5 MB.');
    }

    if (API_CONFIG.useMocks) {
      await waitMock();
      const fileType =
        asset.mimeType === 'application/pdf'
          ? 'PDF'
          : asset.mimeType === 'image/png'
            ? 'PNG'
            : 'JPG';
      const created: ExamDetail = {
        id: `exam-${Date.now()}`,
        fileName: asset.name,
        fileType,
        uploadedAt: new Date().toISOString(),
        biomarkers: mockState.exams[0].biomarkers,
      };
      mockState.exams = [created, ...mockState.exams];
      return {
        id: created.id,
        fileName: created.fileName,
        fileType: created.fileType,
        uploadedAt: created.uploadedAt,
        biomarkersCount: created.biomarkers.length,
        status: 'ATTENTION',
      };
    }

    const formData = new FormData();
    formData.append('file', {
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType,
    } as unknown as Blob);

    return requestJson<UploadExamResponse>('/exams/upload', {
      method: 'POST',
      body: formData,
    });
  },

  async listExams(): Promise<ExamListItem[]> {
    if (API_CONFIG.useMocks) {
      await waitMock();
      return getMockExamList();
    }
    return requestJson<ExamListItem[]>('/exams');
  },

  async getExamById(id: string): Promise<ExamDetail> {
    if (API_CONFIG.useMocks) {
      await waitMock();
      const found = mockState.exams.find((e) => e.id === id) ?? mockState.exams[0];
      return structuredClone(found);
    }
    return requestJson<ExamDetail>(`/exams/${encodeURIComponent(id)}`);
  },

  async deleteExam(id: string): Promise<{ deleted: boolean }> {
    if (API_CONFIG.useMocks) {
      await waitMock();
      mockState.exams = mockState.exams.filter((e) => e.id !== id);
      return { deleted: true };
    }
    return requestJson<{ deleted: boolean }>(`/exams/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

export const twinService = {
  async getSummary(): Promise<DigitalTwinSummaryResponse> {
    if (API_CONFIG.useMocks) {
      await waitMock();
      return structuredClone(mockState.twin);
    }
    return requestJson<DigitalTwinSummaryResponse>('/twin/summary');
  },
};

export const activityService = {
  async getPlan(): Promise<PlanActivityResponse> {
    if (API_CONFIG.useMocks) {
      await waitMock();
      return structuredClone(mockState.plan);
    }
    return requestJson<PlanActivityResponse>('/activity/plan');
  },

  // Sincroniza los pasos del día y desbloquea recompensas al cumplir los días requeridos
  async syncSteps(payload: StepsSyncPayload): Promise<PlanActivityResponse> {
    if (API_CONFIG.useMocks) {
      await waitMock();
      const steps = Math.max(0, payload.steps);
      const remaining = Math.max(0, mockState.plan.dailyGoal - steps);
      const reachedToday = steps >= mockState.plan.dailyGoal;
      const completedDays = reachedToday ? 5 : 4;
      const unlocked = completedDays >= mockState.plan.requiredDaysForReward;

      mockState.plan = {
        ...mockState.plan,
        todaySteps: steps,
        remainingSteps: remaining,
        estimatedMinutesLeft: Math.ceil(remaining / 95),
        completedDaysThisWeek: completedDays,
        rewardsUnlocked: unlocked,
        weekDays: mockState.plan.weekDays.map((d) =>
          d.isToday ? { ...d, done: reachedToday } : d
        ),
        rewards: mockState.plan.rewards.map((r) => ({ ...r, locked: !unlocked })),
      };
      return structuredClone(mockState.plan);
    }
    return requestJson<PlanActivityResponse>('/activity/steps', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export const rewardsService = {
  async redeemReward(rewardId: string): Promise<RedeemRewardResponse> {
    if (API_CONFIG.useMocks) {
      await waitMock();
      return {
        sentToEmail: mockState.user.email,
        expiresInDays: 30,
        message: `Enviamos tu código promocional a ${mockState.user.email}. La marca solo recibe el código, no tus datos de salud.`,
      };
    }
    return requestJson<RedeemRewardResponse>('/rewards/redeem', {
      method: 'POST',
      body: JSON.stringify({ rewardId }),
    });
  },
};

export const subscriptionService = {
  async upgradePlan(billingCycle: BillingCycle): Promise<{ planTier: PlanTier }> {
    if (API_CONFIG.useMocks) {
      await waitMock();
      mockState.user.planTier = 'PLUS';
      mockState.profile.user.planTier = 'PLUS';
      return { planTier: 'PLUS' };
    }
    return requestJson<{ planTier: PlanTier }>('/subscription/upgrade', {
      method: 'POST',
      body: JSON.stringify({ billingCycle }),
    });
  },
};
