"use client";

import { Box, Card, CardContent, Typography } from "@mui/material";
import { useEffect, useState } from "react";

import {
  computeAvgCycleInterval,
  computeCycleDay,
  computePhase,
  computePredictedNextPeriod,
} from "@/lib/cycle/phaseCalculator";
import { getBaseTips, getGlanceTips, getPersonalTips, getPrepTips, type Entry, type LoggedSymptom, type PeriodLog } from "@/lib/cycle/phaseTips";
import { createClient } from "@/lib/supabase/client";
import { getLast6Cycles } from "@/lib/supabase/queries/cycles";
import { getRecentEntries, getRecentSymptoms } from "@/lib/supabase/queries/insights";

const LOOKBACK_DAYS = 180;

type Data = { periods: PeriodLog[]; entries: Entry[]; symptoms: LoggedSymptom[] };

const TipList = ({ title, tips }: { title: string; tips: string[] }) =>
  tips.length === 0 ? null : (
    <Box sx={{ mt: 1.5 }}>
      <Typography variant="caption" color="text.secondary">
        {title}
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        {tips.map((tip) => (
          <Typography key={tip} component="li" variant="body2" sx={{ mt: 0.5 }}>
            {tip}
          </Typography>
        ))}
      </Box>
    </Box>
  );

// "glance" is the short home-page version; "full" adds detail and patterns from your logs.
const PhaseTipsCard = ({ variant }: { variant: "glance" | "full" }) => {
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const [periods, entries, rows] = await Promise.all([
        getLast6Cycles(supabase, user.id),
        getRecentEntries(user.id, LOOKBACK_DAYS),
        getRecentSymptoms(user.id, LOOKBACK_DAYS),
      ]);
      // Supabase types the joined row loosely, so narrow it from unknown.
      const symptoms = (rows as unknown as { symptom: string; journal_entries: { entry_date: string } }[]).map((r) => ({
        symptom: r.symptom,
        date: r.journal_entries.entry_date,
      }));
      setData({ periods, entries: entries as Entry[], symptoms });
    };
    load();
  }, []);

  if (!data || data.periods.length === 0) return null;

  const today = new Date().toLocaleDateString("en-CA");
  const starts = data.periods.map((p) => p.period_start);
  const cycleLength = computeAvgCycleInterval(starts);
  const phase = computePhase(computeCycleDay(data.periods[0].period_start, today), cycleLength);
  const nextPeriod = computePredictedNextPeriod(starts);
  const prepTips = nextPeriod && phase !== "menstrual" ? getPrepTips(today, nextPeriod) : [];

  return (
    <Card elevation={0} sx={{ border: "0.5px solid", borderColor: "divider" }}>
      <CardContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
          Phase tips
        </Typography>

        {variant === "glance" ? (
          getGlanceTips(phase, today, nextPeriod).map((tip) => (
            <Typography key={tip} variant="body2" sx={{ mt: 0.5 }}>
              {tip}
            </Typography>
          ))
        ) : (
          <>
            <TipList title="Before your period" tips={prepTips} />
            <TipList title="For this phase" tips={getBaseTips(phase).filter((t) => !prepTips.includes(t))} />
            <TipList
              title="From your logs"
              tips={getPersonalTips(phase, data.periods, data.entries, data.symptoms, cycleLength)}
            />
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.5 }}>
              General wellness ideas, not medical advice.
            </Typography>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default PhaseTipsCard;
