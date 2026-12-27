export type SessionType = "run" | "tempo" | "heavy" | "yoga" | "unilateral" | "rest" | "physio" | "resistance" | "pilates";
export type SessionStatus = "scheduled" | "completed" | "skipped" | "modified";
export type { CyclePhase } from "@/lib/cycle/phaseCalculator";

export interface PlannedSession {
  dayOfWeek: number;
  type: SessionType;
  label: string;
  sub?: string;
  distanceKm?: number;
  durationMin?: number;
  notes?: string;
  exercises?: string[];
  note?: string;
  isOptional?: boolean;
  isWeekend?: boolean;
}

export interface TrainingWeek {
  weekNumber: number;
  phase?: string;
  intent?: string;
  weekNote?: string;
  isDeload?: boolean;
  sessions: PlannedSession[];
  weeklyKm?: number;
  weekStartDate?: string; // ISO date of Monday, e.g. "2026-06-02"
}

export interface TrainingPlan {
  id?: string;
  name: string;
  description?: string;
  totalWeeks: number;
  currentWeek: number;
  weeks: TrainingWeek[];
}

export interface AISuggestion {
  suggestionText: string;
  suggestionType: "reduce_load" | "swap_session" | "add_rest" | "increase_intensity" | "general";
  reasoning: string;
}

export type ActivityType = "heavy" | "pilates" | "mat_pilates" | "yoga" | "morning_practice" | "run";

export interface ActivityOption {
  type: ActivityType;
  label: string;
  color: string;
}

export const ACTIVITY_OPTIONS: ActivityOption[] = [
  { type: "heavy", label: "Heavy lift", color: "secondary.dark" },
  { type: "pilates", label: "Reformer pilates", color: "warning.dark" },
  { type: "mat_pilates", label: "Mat pilates", color: "warning.light" },
  { type: "yoga", label: "Yoga", color: "success.light" },
  { type: "morning_practice", label: "Morning yoga/pilates", color: "success.main" },
  { type: "run", label: "Running", color: "primary.main" },
];

export interface FlexDay {
  dayOfWeek: number;
  activities: ActivityType[];
}

export interface FlexWeek {
  weekNumber: 1 | 2 | 3 | 4;
  phase: string;
  intent?: string;
  isDeload?: boolean;
  days: FlexDay[];
}

export interface FlexPlan {
  scheduleType: "flex";
  weeks: FlexWeek[];
}
