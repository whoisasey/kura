"use client";

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import {
  ACTIVITY_OPTIONS,
  type ActivityType,
  type FlexDay,
  type FlexPlan,
  type PlannedSession,
} from "@/types/training";
import {
  DEFAULT_FLEX_PLAN,
  getFlexPlan,
  saveFlexPlan,
} from "@/lib/training/flexScheduleService";
import {
  getCycleBlockWeekInfo,
  getBlockTransitionMessage,
} from "@/lib/training/getCycleBlockWeek";
import { computeCycleDay, daysUntilNextPhase, getNextPhaseLabel } from "@/lib/cycle/phaseCalculator";
import { useEffect, useState } from "react";

import AddRoundedIcon from "@mui/icons-material/AddRounded";
import AISuggestionPanel from "@/components/training/AISuggestionPanel";
import ArrowBackIosNewRoundedIcon from "@mui/icons-material/ArrowBackIosNewRounded";
import ArrowForwardIosRoundedIcon from "@mui/icons-material/ArrowForwardIosRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import LockRoundedIcon from "@mui/icons-material/LockRounded";
import SessionOutcomeLogger from "@/components/training/SessionOutcomeLogger";
import type { CyclePhase } from "@/types/training";
import { createClient } from "@/lib/supabase/client";
import { formatWeekRange } from "@/lib/training/formatWeekRange";
import { getAvgCycleLength } from "@/lib/supabase/queries/cycles";
import { useRouter } from "next/navigation";

const DOW_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const buildSession = (day: FlexDay): PlannedSession => {
  const labels = day.activities
    .map((a) => ACTIVITY_OPTIONS.find((o) => o.type === a)?.label ?? a)
    .join(" + ");
  return {
    dayOfWeek: day.dayOfWeek,
    type: (day.activities[0] as PlannedSession["type"]) ?? "rest",
    label: labels || "Rest",
  };
};

interface DayCardProps {
  day: FlexDay;
  isToday: boolean;
  isSunday: boolean;
  cyclePhase?: CyclePhase;
  cycleDay?: number;
  blockWeek: 1 | 2 | 3 | 4;
  addingDay: number | null;
  onTogglePicker: (dow: number) => void;
  onAddActivity: (dow: number, type: ActivityType) => void;
  onRemoveActivity: (dow: number, type: ActivityType) => void;
}

const DayCard = ({
  day,
  isToday,
  isSunday,
  cyclePhase,
  cycleDay,
  blockWeek,
  addingDay,
  onTogglePicker,
  onAddActivity,
  onRemoveActivity,
}: DayCardProps) => {
  const [showAi, setShowAi] = useState(false);
  const isPickerOpen = addingDay === day.dayOfWeek;
  const dayName = DOW_NAMES[day.dayOfWeek];

  return (
    <Box
      sx={{
        borderRadius: 3,
        border: "1.5px solid",
        borderColor: isToday ? "primary.main" : "divider",
        bgcolor: isToday ? "action.hover" : "background.paper",
        overflow: "hidden",
        p: 2,
      }}
    >
      <Stack direction="row" alignItems="center" gap={1} mb={day.activities.length > 0 ? 1.25 : 0}>
        <Typography variant="subtitle2" fontWeight={600}>{dayName}</Typography>
        {isToday && (
          <Chip
            label="Today"
            size="small"
            sx={{ fontSize: "0.65rem", height: 18, bgcolor: "primary.main", color: "background.paper" }}
          />
        )}
        {isSunday && (
          <LockRoundedIcon sx={{ fontSize: 14, color: "text.disabled", ml: 0.25 }} />
        )}
      </Stack>

      {day.activities.length > 0 && (
        <Stack direction="row" flexWrap="wrap" gap={0.75} mb={1}>
          {day.activities.map((actType) => {
            const opt = ACTIVITY_OPTIONS.find((o) => o.type === actType);
            if (!opt) return null;
            return (
              <Chip
                key={actType}
                label={opt.label}
                size="small"
                onDelete={isSunday ? undefined : () => onRemoveActivity(day.dayOfWeek, actType)}
                deleteIcon={<CloseRoundedIcon sx={{ fontSize: "14px !important" }} />}
                sx={{
                  fontSize: "0.75rem",
                  bgcolor: `${opt.color}22`,
                  borderColor: opt.color,
                  border: "1px solid",
                  color: opt.color,
                  "& .MuiChip-deleteIcon": { color: opt.color },
                }}
              />
            );
          })}
        </Stack>
      )}

      {!isSunday && (
        <>
          {isPickerOpen ? (
            <Stack direction="row" flexWrap="wrap" gap={0.75} mt={day.activities.length > 0 ? 0 : 0.5}>
              {ACTIVITY_OPTIONS.map((opt) => {
                const already = day.activities.includes(opt.type);
                return (
                  <Chip
                    key={opt.type}
                    label={opt.label}
                    size="small"
                    variant="outlined"
                    onClick={already ? undefined : () => onAddActivity(day.dayOfWeek, opt.type)}
                    sx={{
                      fontSize: "0.75rem",
                      cursor: already ? "default" : "pointer",
                      opacity: already ? 0.4 : 1,
                      borderColor: opt.color,
                      color: opt.color,
                    }}
                  />
                );
              })}
              <IconButton
                size="small"
                onClick={() => onTogglePicker(day.dayOfWeek)}
                sx={{ color: "text.disabled", p: 0.25 }}
              >
                <CloseRoundedIcon fontSize="small" />
              </IconButton>
            </Stack>
          ) : (
            <Button
              size="small"
              startIcon={<AddRoundedIcon fontSize="small" />}
              onClick={() => onTogglePicker(day.dayOfWeek)}
              sx={{
                textTransform: "none",
                fontSize: "0.75rem",
                color: "text.secondary",
                p: 0,
                minWidth: 0,
                "&:hover": { bgcolor: "transparent", color: "text.primary" },
              }}
            >
              Add
            </Button>
          )}
        </>
      )}

      {isToday && (
        <Box mt={1.5}>
          <Button
            size="small"
            variant={showAi ? "contained" : "outlined"}
            startIcon={<AutoAwesomeRoundedIcon fontSize="small" />}
            onClick={() => setShowAi((v) => !v)}
            sx={{ borderRadius: 2, textTransform: "none", fontSize: "0.8rem" }}
          >
            AI suggest
          </Button>
          {showAi && (
            <Box mt={1}>
              <AISuggestionPanel
                session={buildSession(day)}
                cyclePhase={cyclePhase}
                cycleDay={cycleDay}
                blockWeek={blockWeek}
              />
            </Box>
          )}
        </Box>
      )}

      {isToday && cycleDay != null && (
        <SessionOutcomeLogger
          session={buildSession(day)}
          cycleDay={cycleDay}
          blockWeek={blockWeek}
        />
      )}
    </Box>
  );
};

const TrainingPage = () => {
  const router = useRouter();
  const [plan, setPlan] = useState<FlexPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [cyclePhase, setCyclePhase] = useState<CyclePhase | undefined>();
  const [cycleDay, setCycleDay] = useState<number | undefined>();
  const [periodStart, setPeriodStart] = useState<string | undefined>();
  const [avgCycleLength, setAvgCycleLength] = useState(28);
  const [viewWeek, setViewWeek] = useState<1 | 2 | 3 | 4>(1);
  const [addingDay, setAddingDay] = useState<number | null>(null);

  const todayDow = new Date().getDay();
  const todayStr = new Date().toLocaleDateString("en-CA");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }

      const [flexPlan, cycleRes, avgLen] = await Promise.all([
        getFlexPlan(supabase, user.id),
        supabase
          .from("cycles")
          .select("phase, period_start")
          .eq("user_id", user.id)
          .order("period_start", { ascending: false })
          .limit(1)
          .maybeSingle(),
        getAvgCycleLength(supabase, user.id),
      ]);

      setPlan(flexPlan ?? DEFAULT_FLEX_PLAN);
      setAvgCycleLength(avgLen);

      if (cycleRes.data) {
        setCyclePhase((cycleRes.data.phase as CyclePhase) ?? undefined);
        setPeriodStart(cycleRes.data.period_start);
        const derived = computeCycleDay(cycleRes.data.period_start);
        if (derived > 0) {
          setCycleDay(derived);
          setViewWeek(getCycleBlockWeekInfo(cycleRes.data.period_start, avgLen, todayStr).weekNumber);
        }
      }

      setLoading(false);
    };
    load();
  }, [router, todayStr]);

  const updateDay = (weekNum: 1 | 2 | 3 | 4, dow: number, activities: ActivityType[]) => {
    if (!plan) return;
    const updatedPlan: FlexPlan = {
      ...plan,
      weeks: plan.weeks.map((w) =>
        w.weekNumber === weekNum
          ? { ...w, days: w.days.map((d) => d.dayOfWeek === dow ? { ...d, activities } : d) }
          : w
      ),
    };
    setPlan(updatedPlan);
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) saveFlexPlan(supabase, user.id, updatedPlan);
    });
  };

  const handleAddActivity = (dow: number, type: ActivityType) => {
    if (!plan) return;
    const week = plan.weeks.find((w) => w.weekNumber === viewWeek);
    const day = week?.days.find((d) => d.dayOfWeek === dow);
    if (!day || day.activities.includes(type)) return;
    updateDay(viewWeek, dow, [...day.activities, type]);
  };

  const handleRemoveActivity = (dow: number, type: ActivityType) => {
    if (!plan) return;
    const week = plan.weeks.find((w) => w.weekNumber === viewWeek);
    const day = week?.days.find((d) => d.dayOfWeek === dow);
    if (!day) return;
    updateDay(viewWeek, dow, day.activities.filter((a) => a !== type));
  };

  const handleTogglePicker = (dow: number) => {
    setAddingDay((prev) => (prev === dow ? null : dow));
  };

  if (loading) {
    return (
      <Stack alignItems="center" justifyContent="center" minHeight="60vh">
        <CircularProgress />
      </Stack>
    );
  }

  const blockWeekInfo = cycleDay != null && periodStart
    ? getCycleBlockWeekInfo(periodStart, avgCycleLength, todayStr)
    : null;
  const blockWeekNum = blockWeekInfo?.weekNumber ?? null;
  const transitionMsg = cycleDay != null && blockWeekInfo
    ? getBlockTransitionMessage(cycleDay, blockWeekInfo, todayStr, avgCycleLength)
    : null;
  const daysUntilNext = cycleDay != null ? daysUntilNextPhase(cycleDay, avgCycleLength) : null;
  const nextPhase = cycleDay != null ? getNextPhaseLabel(cycleDay, avgCycleLength) : null;
  const isViewingCurrentWeek = viewWeek === blockWeekNum;

  const viewWeekData = plan?.weeks.find((w) => w.weekNumber === viewWeek);

  return (
    <Box p={3} pb={4}>
      <Typography variant="h6" fontWeight={700} mb={2}>Training</Typography>

      {/* Week navigator */}
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={0.5}>
        <IconButton
          size="small"
          onClick={() => setViewWeek((w) => Math.max(1, w - 1) as 1 | 2 | 3 | 4)}
          disabled={viewWeek === 1}
        >
          <ArrowBackIosNewRoundedIcon fontSize="small" />
        </IconButton>

        <Box textAlign="center" flex={1}>
          <Stack direction="row" alignItems="center" justifyContent="center" gap={1}>
            <Typography variant="subtitle1" fontWeight={700}>
              Week {viewWeek} — {viewWeekData?.phase ?? ""}
            </Typography>
            {viewWeek === 3 && (
              <Chip label="PR window" size="small" color="warning" sx={{ fontSize: "0.7rem" }} />
            )}
          </Stack>
          {!isViewingCurrentWeek && blockWeekNum && (
            <Typography
              variant="caption"
              color="text.disabled"
              sx={{ cursor: "pointer", textDecoration: "underline" }}
              onClick={() => setViewWeek(blockWeekNum)}
            >
              Back to current (Week {blockWeekNum})
            </Typography>
          )}
        </Box>

        <IconButton
          size="small"
          onClick={() => setViewWeek((w) => Math.min(4, w + 1) as 1 | 2 | 3 | 4)}
          disabled={viewWeek === 4}
        >
          <ArrowForwardIosRoundedIcon fontSize="small" />
        </IconButton>
      </Stack>

      {viewWeekData?.intent && (
        <Typography variant="body2" color="text.secondary" mb={0.5} textAlign="center">
          {viewWeekData.intent}
        </Typography>
      )}

      {isViewingCurrentWeek && (
        <Typography variant="caption" color="text.disabled" display="block" textAlign="center">
          {blockWeekInfo && `${formatWeekRange(blockWeekInfo.weekStartDate)} · `}
          Cycle day {cycleDay}
          {daysUntilNext != null && daysUntilNext > 0 && (
            <> · {daysUntilNext} day{daysUntilNext !== 1 ? "s" : ""} until {nextPhase}</>
          )}
        </Typography>
      )}

      {/* Week progress dots */}
      <Stack direction="row" gap={0.75} mt={1.25} mb={2} justifyContent="center">
        {([1, 2, 3, 4] as const).map((w) => (
          <Box
            key={w}
            onClick={() => setViewWeek(w)}
            sx={{
              width: w === viewWeek ? 20 : 8,
              height: 8,
              borderRadius: 4,
              bgcolor: w === blockWeekNum
                ? "primary.main"
                : w === viewWeek
                ? "action.active"
                : w < (blockWeekNum ?? 0)
                ? "primary.light"
                : "divider",
              transition: "width 0.2s",
              cursor: "pointer",
            }}
          />
        ))}
      </Stack>

      {isViewingCurrentWeek && transitionMsg && (
        <Alert severity="info" sx={{ mb: 2, borderRadius: 2, fontSize: "0.85rem" }}>
          {transitionMsg}
        </Alert>
      )}

      <Divider sx={{ mb: 2 }} />

      <Stack gap={1}>
        {DISPLAY_ORDER.map((dow) => {
          const day = viewWeekData?.days.find((d) => d.dayOfWeek === dow) ?? {
            dayOfWeek: dow,
            activities: dow === 0 ? (["heavy"] as ActivityType[]) : [],
          };
          return (
            <DayCard
              key={dow}
              day={day}
              isToday={isViewingCurrentWeek && dow === todayDow}
              isSunday={dow === 0}
              cyclePhase={cyclePhase}
              cycleDay={cycleDay}
              blockWeek={viewWeek}
              addingDay={addingDay}
              onTogglePicker={handleTogglePicker}
              onAddActivity={handleAddActivity}
              onRemoveActivity={handleRemoveActivity}
            />
          );
        })}
      </Stack>
    </Box>
  );
};

export default TrainingPage;
