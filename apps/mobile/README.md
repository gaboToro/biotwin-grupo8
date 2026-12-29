# BioTwin Mobile (`apps/mobile`)

Aplicación móvil del paciente para **BioTwin — Gemelo Digital Clínico y Salud Preventiva** (Universidad Central del Ecuador · *Dispositivos Móviles*).

Construida con **React Native + Expo SDK 58 (TypeScript)** bajo **Node.js 22 LTS**, siguiendo **Atomic Design** y alineada al prototipo final **Figma `V7`** y a los contratos de API congelados en Confluence (`DOC-09`).

---

## 1. Requisitos e instalación

- **Node.js 22 LTS** (fijado en `.nvmrc` y en `engines` de `package.json`).
- **npm 10+** (`npm ci` recomendado para respetar `package-lock.json`).
- **Expo Go** actualizado en tu teléfono (Android o iOS).

```powershell
cd apps/mobile
npm ci
```

---

## 2. Cómo levantar y probar la app

### Ejecutar en dispositivo físico (Expo Go)
```powershell
cd apps/mobile
npx expo start
```
Si tu red Wi-Fi o firewall bloquea la conexión local, usa el modo túnel:
```powershell
npx expo start --tunnel
```

### Verificaciones técnicas y pruebas unitarias
```powershell
npm run typecheck     # Verifica TypeScript (tsc --noEmit)
npm test              # Ejecuta todas las pruebas unitarias (Jest)
npm run test:changed  # Ejecuta solo las pruebas de archivos modificados respecto a origin/qa
```

> **CI selectivo:** `.github/workflows/ci-mobile.yml` se ejecuta automáticamente en `push` y `pull_request` hacia `qa` y `main` **únicamente cuando cambian archivos de código dentro de `apps/mobile/**`** (ignora `.md` y microservicios backend).

### Generar APK real instalable (Android)
```powershell
npx eas-cli build -p android --profile preview
```
> **Nota sobre el podómetro (`expo-sensors`):** En Android, la app genérica *Expo Go* no incluye el permiso `ACTIVITY_RECOGNITION` en su manifiesto. Los permisos nativos ya están configurados en `app.json` (`ACTIVITY_RECOGNITION` en Android y `NSMotionUsageDescription` en iOS) y funcionan en tiempo real al instalar el APK real (o en iPhone con Expo Go).

---

## 3. Estructura de carpetas (`Atomic Design`)

```text
apps/mobile/
├── App.tsx                          # Carga de fuentes, AuthProvider y RootNavigator
├── app.json                         # Configuración Expo y permisos nativos
├── jest.config.js                   # Configuración Jest (preset jest-expo)
├── tsconfig.json                    # TypeScript estricto
└── src/
    ├── assets/                      # Imágenes reales exportadas desde Figma V7
    │   ├── login-hero.png           # Fotografía principal (01A · Login)
    │   ├── body-twin.png            # Ilustración clínica (03 · Salud)
    │   └── reward-*.png             # Fotografías de premios (05 · Plan)
    ├── theme/                       # Variables globales (único lugar con hex y fuentes)
    │   ├── colors.ts                # Paleta clínica (#0F766E) y semáforos
    │   ├── typography.ts            # Escala Plus Jakarta Sans e Inter
    │   └── spacing.ts               # Espaciados, radios y límite de 5 MB (ADR-08)
    ├── types/
    │   └── api.ts                   # Contratos JSON 1 a 1 con DOC-09
    ├── services/
    │   ├── api/config.ts            # Interruptor useMocks y bóveda expo-secure-store
    │   ├── api/biotwinApi.ts        # Servicios por dominio (auth, profile, exams, twin, activity, rewards, subscription)
    │   ├── mocks/mockData.ts        # Datos simulados realistas (María Castro)
    │   └── __tests__/               # Pruebas unitarias de servicios y seguridad
    ├── hooks/
    │   ├── AuthContext.tsx          # Estado de sesión persistente
    │   ├── useAuth.ts               # Hook de autenticación
    │   └── usePedometer.ts          # Hook de podómetro real con estados explícitos
    ├── utils/
    │   ├── authValidation.ts        # Validación de correo, cédula (10 dígitos) y LOPDP
    │   ├── formatters.ts            # Tamaños de archivo, fechas en español y escalas
    │   ├── bodyTwinGeometry.ts      # Proporción y coordenadas anatómicas (928×1152)
    │   ├── stepProgress.ts          # Pasos restantes, minutos y precios
    │   ├── profileValidation.ts     # Validación de perfil y cambio de contraseña
    │   └── __tests__/               # Pruebas unitarias puras
    ├── components/
    │   ├── atoms/                   # AppText, Icon, Button, StatusBadge, Pill, ProfileButton, BrandLogo
    │   ├── molecules/               # TextField, StatusCard, ExamFileRow, ScreenHeader, BiomarkerScaleRow, WeekDaysRow
    │   ├── organisms/               # ExamUploadTray, BodyTwin, ZoneBottomSheet
    │   └── templates/               # AuthTemplate, MainTemplate (barra superior con logo y Volver opcional)
    ├── navigation/                  # AuthNavigator, MainTabsNavigator (3 pestañas), RootNavigator y types
    └── screens/
        ├── auth/                    # 01A LoginScreen, 01B RegisterScreen
        ├── health/                  # 03 HealthScreen (Gemelo digital)
        ├── exams/                   # 02 UploadExamScreen, 04A ExamsScreen, 04B ExamDetailScreen
        ├── plan/                    # 05 PlanScreen, 07 GoalReachedScreen, 08 PlusScreen
        └── profile/                 # 06A ProfileScreen, 06B PersonalInfoScreen
```

---

## 4. Pantallas implementadas (Figma `V7` — 100%)

| Código | Pantalla | Ruta | Funcionalidades clave |
| :---: | :--- | :--- | :--- |
| **01A** | Iniciar sesión | `Login` | Foto real, validación correo/cédula, `Mostrar/Ocultar` clave |
| **01B** | Crear cuenta | `Register` | Validación cédula (10 dígitos) y consentimiento obligatorio **LOPDP** |
| **02** | Subir exámenes | `UploadExam` | Cámara (`expo-image-picker`), PDF (`expo-document-picker`), `<= 5 MB`, bandeja unificada |
| **03** | Salud | `Salud` (Tab) | Gemelo digital clínico con 4 zonas (`Corazón`, `Metabolismo`, `Riñones`, `Músculo`) y *Bottom Sheet* ético |
| **04A** | Exámenes | `Examenes` (Tab) | Historial con fecha de subida, contador fuera de meta y eliminación con confirmación |
| **04B** | Examen abierto | `ExamDetail` | Secciones `Fuera de meta` y `En meta` con reglas visuales de rango |
| **05** | Plan | `Plan` (Tab) | Tarjeta BioTwin Plus, podómetro en vivo, racha semanal y 3 premios bloqueados |
| **06A** | Perfil | `Profile` | Medidas corporales, accesos de privacidad y cierre de sesión |
| **06B** | Información personal | `PersonalInfo` | Edición de nombre, correo, cambio de contraseña y eliminación de cuenta |
| **07** | Meta cumplida | `GoalReached` | Celebración animada (trofeo, confeti, vibración) y envío del código al correo |
| **08** | BioTwin Plus | `Plus` | 4 beneficios, selector Mensual (`$2.99`) / Anual (`$24.99`) y banda *Siempre gratis* |

---

## 5. Seguridad y reglas aplicadas

- **Sesión cifrada (`ADR-08`):** El JWT se almacena exclusivamente con `expo-secure-store` (nunca en `AsyncStorage`).
- **Carga segura:** Validación en cliente de MIME (`PDF`, `JPG`, `PNG`) y tamaño máximo de **`5 MB`**.
- **Tema centralizado:** `0` colores hexadecimales, `0` tamaños de fuente fijos y `0` etiquetas `<Text>` fuera de `src/theme/` y `AppText.tsx`.
- **Navegación estándar:** Pestañas principales (`Salud`, `Exámenes`, `Plan`) muestran `BrandLogo` + `ProfileButton`; pantallas secundarias agregan la flecha para regresar.

---

## 6. Estado actual e integración con Backend

Actualmente la app opera en **modo Mock (`useMocks: true`)** para permitir pruebas y demostraciones completas de forma autónoma.

La integración real se dividirá en **2 etapas** (seguimiento en Jira bajo la épica `KAN-18`):
1. **`MOB-08B` (`KAN-41`) — Etapa 1 (`Móvil ↔ core-api`):**
   Definir las variables de entorno en `apps/mobile/.env`:
   ```env
   EXPO_PUBLIC_USE_MOCKS=false
   EXPO_PUBLIC_CORE_API_URL=http://<IP_O_DOMINIO>:4000/api
   ```
   Conecta autenticación real (JWT), perfil, exámenes, pasos, recompensas y suscripción.
2. **`MOB-08C` (`KAN-42`) — Etapa 2 (`core-api ↔ ai-rag-api`):**
   Sin cambios requeridos en `apps/mobile`; los biomarcadores reales (OCR), predicciones y recomendaciones RAG fluirán automáticamente a través de `core-api`.

---

## 7. Módulos completados

- `MOB-01` (`KAN-19`) · Setup Expo TS, tema Figma V7, contratos `DOC-09`, mocks y Jest.
- `MOB-01B` (`KAN-27`) · CI selectivo en GitHub Actions (`ci-mobile.yml`).
- `MOB-02` (`KAN-20`) · Átomos y moléculas base (Atomic Design).
- `MOB-03` (`KAN-21`) · Navegación principal, menú de 3 pestañas y persistencia segura de sesión.
- `MOB-04` (`KAN-22`) · Pantallas de acceso `01A` y `01B` con LOPDP.
- `MOB-05` (`KAN-23`) · Exámenes `02`, `04A`, `04B` + eliminación con confirmación (`MOB-05B`).
- `MOB-06` (`KAN-24`) · Gemelo digital interactivo (`03 · Salud`) y *Bottom Sheet* ético.
- `MOB-07` (`KAN-25`) · Podómetro (`expo-sensors`), `05 · Plan`, `07 · Meta cumplida` y `08 · BioTwin Plus` + permisos nativos (`MOB-07B`).
- `MOB-08A` (`KAN-26`) · Pantallas `06A · Perfil` y `06B · Información personal`.
