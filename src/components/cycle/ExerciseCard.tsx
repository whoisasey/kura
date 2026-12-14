'use client'

import { Box, Card, CardContent, Chip, Divider, Link as MuiLink, Skeleton, Typography } from '@mui/material'
import NextLink from 'next/link'
import { useEffect, useState } from 'react'
import type { CycleInsight } from '@/types/index'
import type { CyclePhase } from '@/lib/cycle/phaseCalculator'
import type { ActivityType, FlexDay, FlexPlan } from '@/types/training'
import { ACTIVITY_OPTIONS } from '@/types/training'
import { getFlexPlan } from '@/lib/training/flexScheduleService'
import { getAvgCycleLength, getLatestCycle } from '@/lib/supabase/queries/cycles'
import { getCycleBlockWeekInfo } from '@/lib/training/getCycleBlockWeek'
import { createClient } from '@/lib/supabase/client'

interface ExerciseCardProps {
  insight: CycleInsight | null
  loading: boolean
}

// Phase-aware notes keyed by ActivityType
const phaseNote: Record<CyclePhase, Partial<Record<ActivityType, string>>> = {
  follicular: {
    heavy:            'Rising estrogen supports muscle protein synthesis — this is a genuine strength window. Add 5–10% to your working sets if it feels available.',
    run:              'Your aerobic system responds well to stimulus during follicular phase. Keep it truly conversational so the adaptation lands without digging into recovery.',
    pilates:          'Proprioception and coordination are heightened as estrogen rises — you will feel the mind-muscle connection more clearly.',
    yoga:             'Follicular rest days restore without cost — your recovery rate is faster now. Use it as a true recharge.',
    morning_practice: 'A great phase for energising morning movement — estrogen supports mood and motivation, so shorter sessions feel efficient.',
  },
  ovulation: {
    heavy:            'Testosterone and estrogen are both peaking — your highest strength potential of the month. Worth going for a working max, but keep form tight: ligament laxity also peaks at ovulation.',
    run:              'VO2 max and pain tolerance are at their highest right now. If any day is a good day to push the pace, this is it.',
    pilates:          'Power output and coordination are both high at ovulation. A good session to add load or reps — your single-leg stability and glute recruitment will feel sharp.',
    yoga:             'Your body is primed for movement; use yoga to channel the energy into mobility and length rather than forcing rest.',
    morning_practice: 'Peak energy window — ovulation-phase mornings often feel effortless. Make the most of it.',
  },
  luteal: {
    heavy:            'Progesterone raises perceived effort for the same output — what feels hard genuinely is harder. Pull back 10–15% on load and treat this as quality over numbers.',
    run:              'Progesterone raises your resting heart rate so the same pace will feel harder. Run by RPE rather than pace today — slower splits at the same effort are completely normal.',
    pilates:          'Reduce load slightly and focus on activation quality. Luteal phase is not the time to push volume.',
    yoga:             'Restorative yoga is well-matched to late luteal — your nervous system benefits more from parasympathetic work than stimulation.',
    morning_practice: 'Keep morning practice gentle and short. Luteal phase favours lower intensity; a 20–30 min session is plenty.',
  },
  menstrual: {
    heavy:            'Work well below your normal load — focus on the movement pattern rather than output. Hip hinge and posterior chain tends to feel more tolerable than pressing.',
    run:              'Prostaglandins drive inflammation and cramping — higher intensity can amplify both. A very easy effort or walk is appropriate if you feel up to it.',
    pilates:          'Light pilates at 50–60% load is fine if you feel okay. Activation work can actually ease lower back and glute tension during menstruation.',
    yoga:             'Your body is completing its monthly hormonal reset — this is the most physiologically justified rest day of your entire cycle. Gentle yoga or full rest.',
    morning_practice: 'Gentle morning movement is fine; keep it short and low-effort. If you are fatigued or in pain, rest is the practice today.',
  },
}

const getDayForDow = (plan: FlexPlan, blockWeekNum: number, dow: number): FlexDay | undefined => {
  const week = plan.weeks.find(w => w.weekNumber === blockWeekNum)
  return week?.days.find(d => d.dayOfWeek === dow)
}

interface FlexDayDisplayProps {
  day: FlexDay
  phase: CyclePhase
  label: string
  aiNote?: string | null
  noteLoading?: boolean
}

const FlexDayDisplay = ({ day, phase, label, aiNote, noteLoading }: FlexDayDisplayProps) => {
  const hasActivities = day.activities.length > 0

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography variant="caption" color="text.disabled" fontWeight={500} sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
        {label}
      </Typography>

      {hasActivities ? (
        <>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
            {day.activities.map((actType) => {
              const opt = ACTIVITY_OPTIONS.find(o => o.type === actType)
              if (!opt) return null
              return (
                <Chip
                  key={actType}
                  label={opt.label}
                  size="small"
                  sx={{
                    fontSize: '0.75rem',
                    bgcolor: `${opt.color}22`,
                    borderColor: opt.color,
                    border: '1px solid',
                    color: opt.color,
                  }}
                />
              )
            })}
          </Box>

          {noteLoading && <Skeleton variant="text" width="100%" height={20} />}

          {!noteLoading && (() => {
            const note = aiNote ?? phaseNote[phase]?.[day.activities[0]]
            return note ? (
              <Typography variant="body2" color="text.secondary">{note}</Typography>
            ) : null
          })()}
        </>
      ) : (
        <Typography variant="body2" color="text.disabled">Rest</Typography>
      )}
    </Box>
  )
}

const ExerciseCard = ({ insight, loading }: ExerciseCardProps) => {
  const todayDow    = new Date().getDay()
  const tomorrowDow = (todayDow + 1) % 7

  const [activePlan, setActivePlan] = useState<FlexPlan | null>(null)
  const [avgCycleLength, setAvgCycleLength] = useState(28)
  const [periodStart, setPeriodStart] = useState<string | null>(null)
  const [planLoaded, setPlanLoaded] = useState(false)

  useEffect(() => {
    const load = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const [plan, avgLen, latestCycle] = await Promise.all([
        getFlexPlan(supabase, user.id),
        getAvgCycleLength(supabase, user.id),
        getLatestCycle(supabase, user.id),
      ])
      if (plan) setActivePlan(plan)
      setAvgCycleLength(avgLen)
      if (latestCycle) setPeriodStart(latestCycle.period_start)
      setPlanLoaded(true)
    }
    load()
  }, [])

  const blockWeekNum = insight && periodStart ? getCycleBlockWeekInfo(periodStart, avgCycleLength).weekNumber : null
  const todayDay    = blockWeekNum != null && activePlan ? getDayForDow(activePlan, blockWeekNum, todayDow) : undefined
  const tomorrowDay = blockWeekNum != null && activePlan ? getDayForDow(activePlan, blockWeekNum, tomorrowDow) : undefined

  // The note is stored with the activities it was written for, so it can never show under a different set.
  const todayKey = todayDay?.activities.join('+') ?? ''
  const [aiNote, setAiNote]           = useState<{ key: string; text: string } | null>(null)
  const [noteLoading, setNoteLoading] = useState(false)

  useEffect(() => {
    if (!insight || !todayKey) return

    const fetchNote = async () => {
      setNoteLoading(true)
      try {
        const params = new URLSearchParams({
          phase: insight.phase,
          cycleDay: String(insight.cycle_day),
          date: new Date().toLocaleDateString('en-CA'),
          blockWeek: String(blockWeekNum ?? 1),
        })
        const res = await fetch(`/api/training/exercise-note?${params}`, { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json() as { note: string | null }
        if (data.note) setAiNote({ key: todayKey, text: data.note })
      } finally {
        setNoteLoading(false)
      }
    }

    fetchNote()
  }, [insight?.phase, insight?.cycle_day, todayKey, blockWeekNum]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Card elevation={0} sx={{ border: '0.5px solid', borderColor: 'divider' }}>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Typography variant="body2" color="text.secondary" fontWeight={500}>
          Movement
        </Typography>

        {loading && (
          <>
            <Skeleton variant="text" width="50%" height={32} />
            <Skeleton variant="rounded" width="100%" height={32} />
            <Skeleton variant="text" width="90%" height={20} />
          </>
        )}

        {!loading && !insight && (
          <Typography variant="body2" color="text.disabled">
            Log your first period to get movement recommendations.
          </Typography>
        )}

        {!loading && insight && (
          <>
            {todayDay && todayDay.activities.length > 0 ? (
              <FlexDayDisplay day={todayDay} phase={insight.phase} label="Today" aiNote={aiNote?.key === todayKey ? aiNote.text : null} noteLoading={noteLoading} />
            ) : planLoaded ? (
              <>
                <Typography variant="caption" color="text.disabled" fontWeight={500} sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Today
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  No activity added yet. <MuiLink component={NextLink} href="/training">Add one on Training</MuiLink> to get today&apos;s movement note.
                </Typography>
              </>
            ) : (
              <Skeleton variant="text" width="90%" height={20} />
            )}

            {tomorrowDay && tomorrowDay.activities.length > 0 && (
              <>
                <Divider sx={{ my: 0.5 }} />
                <FlexDayDisplay day={tomorrowDay} phase={insight.phase} label="Tomorrow" />
              </>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

export default ExerciseCard
