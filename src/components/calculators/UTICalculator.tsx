import { useMemo, useState } from "react";
import {
  Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Legend,
} from "recharts";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import ResultCard from "./ResultCard";
import { calculateUTI, UTIMode } from "@/lib/calculators/uti";
import { downloadCalculatorPDF } from "@/lib/pdfExport";
import { shareOnWhatsApp, formatINR } from "@/lib/whatsappShare";

const DEFAULTS = { mode: "sip" as UTIMode, amount: 5000, years: 15, ratePct: 12, stepUpPct: 0 };

export default function UTICalculator() {
  const [state, setState] = useState(DEFAULTS);
  const result = useMemo(() => calculateUTI(state), [state]);

  const summary = `👋 *Hello JC.HGF.PA.SARAVANAN,*

I just projected a mutual fund investment using your UTI Calculator:

📋 *UTI INVESTMENT: ${
    state.mode === "sip" ? "Monthly SIP" : state.mode === "lumpsum" ? "Lump Sum" : "Retirement Pension Planner"
  }*
---------------------------------------
💰 *${state.mode === "sip" ? "Monthly SIP Amount" : state.mode === "lumpsum" ? "Lump Sum Amount" : "Target Monthly Pension"}:* ₹${formatINR(state.amount)}
⏳ *Duration:* ${state.years} Years
📈 *Expected Return Rate:* ${state.ratePct}% p.a.
${state.mode === "sip" && state.stepUpPct ? `⚡ *Annual Step-up:* ${state.stepUpPct}%\n` : ""}
📊 *ESTIMATED PROJECTIONS:*
• *${state.mode === "retirement" ? "Required Monthly SIP" : "Total Principal Invested"}:* ₹${formatINR(state.mode === "retirement" ? (result.requiredSIP || 0) : result.invested)}
• *${state.mode === "retirement" ? "Target Retirement Corpus" : "Expected Maturity Value"}:* ₹${formatINR(result.maturity)}
• *Projected Growth/Returns:* ₹${formatINR(result.returns)}
---------------------------------------
Please contact me to help plan my mutual fund investments.`;

  const onDownload = () => {
    const isRetirement = state.mode === "retirement";
    return downloadCalculatorPDF({
      title: isRetirement ? "UTI Retirement Pension Estimate" : `UTI Mutual Fund ${state.mode === "sip" ? "SIP" : "Lump Sum"} Projection`,
      brand: "UTI",
      inputs: [
        { label: "Mode", value: isRetirement ? "Retirement Pension" : state.mode === "sip" ? "Monthly SIP" : "Lump Sum" },
        {
          label: isRetirement ? "Target Monthly Pension" : state.mode === "sip" ? "Monthly Investment" : "Investment Amount",
          value: `₹ ${formatINR(state.amount)}`,
        },
        { label: isRetirement ? "Years to Retirement" : "Duration", value: `${state.years} years` },
        { label: "Expected Return", value: `${state.ratePct}% p.a.` },
        ...(state.mode === "sip" && state.stepUpPct
          ? [{ label: "Annual Step-up", value: `${state.stepUpPct}%` }]
          : []),
      ],
      results: isRetirement
        ? [
            { label: "Target Monthly Pension", value: state.amount },
            { label: "Target Retirement Corpus", value: result.maturity },
            { label: "Required Monthly SIP", value: result.requiredSIP || 0, highlight: true },
            { label: "Total Principal Invested", value: result.invested },
            { label: "Estimated Return/Growth", value: result.returns },
          ]
        : [
            { label: "Total Invested", value: result.invested },
            { label: "Estimated Returns", value: result.returns },
            { label: "Maturity Value", value: result.maturity, highlight: true },
          ],
      disclaimer: isRetirement
        ? "UTI Retirement Planning projections assume a safe withdrawal rate of 7% p.a. on the accumulated corpus post-retirement. Mutual fund investments are subject to market risks."
        : "Mutual fund investments are subject to market risks. Read all scheme related documents carefully. Returns shown are indicative projections at the assumed rate and not guaranteed.",
      yearlyBreakdown: result.yearlyBreakdown,
    });
  };

  const rows = useMemo(() => {
    if (state.mode === "retirement") {
      return [
        { label: "Target Monthly Pension", value: state.amount },
        { label: "Target Retirement Corpus", value: result.maturity },
        { label: "Required Monthly SIP", value: result.requiredSIP || 0, highlight: true },
        { label: "Total Invested (Principal)", value: result.invested },
        { label: "Projected Wealth Gain", value: result.returns },
      ];
    }
    return [
      { label: "Total Invested", value: result.invested },
      { label: "Estimated Returns", value: result.returns },
      { label: "Maturity Value", value: result.maturity, highlight: true },
    ];
  }, [state.mode, state.amount, result]);

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="space-y-5">
        <div>
          <Label>Investment Mode</Label>
          <RadioGroup
            value={state.mode}
            onValueChange={(v) => setState({ ...state, mode: v as UTIMode })}
            className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            {(["sip", "lumpsum", "retirement"] as UTIMode[]).map((m) => {
              const labelText = m === "sip" ? "Monthly SIP" : m === "lumpsum" ? "Lump Sum" : "Retirement Pension";
              return (
                <label
                  key={m}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 transition-colors ${
                    state.mode === m ? "border-primary bg-primary/5" : "border-border"
                  }`}
                >
                  <RadioGroupItem value={m} id={`uti-${m}`} />
                  <span className="text-sm font-medium">{labelText}</span>
                </label>
              );
            })}
          </RadioGroup>
        </div>

        <div>
          <Label>
            {state.mode === "sip"
              ? "Monthly Amount (₹)"
              : state.mode === "lumpsum"
              ? "Investment Amount (₹)"
              : "Target Monthly Pension (₹)"}
          </Label>
          <Input
            type="number"
            min={500}
            step={500}
            value={state.amount}
            onChange={(e) => setState({ ...state, amount: Math.max(500, +e.target.value || 0) })}
            className="mt-1"
          />
          <p className="mt-1 text-xs text-muted-foreground">₹ {formatINR(state.amount)}</p>
        </div>

        <SliderField
          label={state.mode === "retirement" ? "Years to Retirement" : "Duration"}
          value={state.years}
          min={1}
          max={35}
          suffix=" yrs"
          onChange={(v) => setState({ ...state, years: v })}
        />

        <SliderField
          label={state.mode === "retirement" ? "Expected Return (Accumulation)" : "Expected Return"}
          value={state.ratePct}
          min={6}
          max={20}
          step={0.5}
          suffix="%"
          onChange={(v) => setState({ ...state, ratePct: v })}
        />

        {state.mode === "sip" && (
          <SliderField label="Annual Step-up" value={state.stepUpPct} min={0} max={20} suffix="%"
            onChange={(v) => setState({ ...state, stepUpPct: v })} />
        )}

        {state.mode === "retirement" && (
          <div className="rounded-xl border border-[hsl(170,72%,28%)]/15 bg-[hsl(170,72%,98%)] p-4 text-xs text-[hsl(170,72%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(170,72%,28%)] mb-1 text-[10px]">Retirement Pension Planner</h5>
            <p>• <strong>Target Pension:</strong> Payout expected after retirement.</p>
            <p>• <strong>Target Corpus:</strong> Estimated retirement fund needed, assuming a safe withdrawal rate of 7% per annum.</p>
            <p>• <strong>Required Monthly SIP:</strong> The amount you need to invest monthly starting today to reach your target corpus by retirement.</p>
          </div>
        )}
      </div>

      <ResultCard
        brand="UTI"
        rows={rows}
        chart={
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={result.yearlyBreakdown}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="year" fontSize={11} />
              <YAxis fontSize={11} tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
              <Tooltip formatter={(v: number) => `₹ ${formatINR(v)}`} labelFormatter={(l) => `Year ${l}`} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="invested" stroke="hsl(217, 71%, 45%)" strokeWidth={2} name="Invested" dot={false} />
              <Line type="monotone" dataKey="value" stroke="hsl(43, 76%, 47%)" strokeWidth={3} name="Value" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        }
        disclaimer={
          state.mode === "retirement"
            ? "UTI Retirement Planning projections assume a safe withdrawal rate of 7% p.a. on the accumulated corpus post-retirement. Mutual fund investments are subject to market risks."
            : "Mutual fund investments are subject to market risks. Projections assume a constant annual return and do not guarantee actual performance."
        }
        onDownload={onDownload}
        onShare={() => shareOnWhatsApp(summary)}
        onReset={() => setState(DEFAULTS)}
      />
    </div>
  );
}

function SliderField({ label, value, min, max, step = 1, suffix, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; suffix?: string; onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <span className="text-sm font-semibold text-primary">{value}{suffix}</span>
      </div>
      <Slider className="mt-2" value={[value]} min={min} max={max} step={step}
        onValueChange={(v) => onChange(v[0])} />
    </div>
  );
}