import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ResultCard from "./ResultCard";
import { calculateStar, CityTier, StarPlan, STAR_PLAN_LABELS } from "@/lib/calculators/starHealth";
import { downloadCalculatorPDF } from "@/lib/pdfExport";
import { shareOnWhatsApp, formatINR } from "@/lib/whatsappShare";

const PLAN_BENEFITS: Record<StarPlan, string[]> = {
  familyOptima: [
    "Room Rent: Single Standard A/C room limit",
    "No Claim Bonus: Up to 100% of Sum Insured",
    "Health Checkup: Included annually",
    "Restore Benefit: 3 times automatic restoration (100% each)",
  ],
  redCarpet: [
    "Entry Age: 60 to 75 Years (no pre-insurance screening)",
    "Co-payment: 30% co-payment on all claims",
    "Sub-limits: Specific caps on treatments and ICU charges",
    "Outpatient: OPD doctor consultations at network hospitals",
  ],
  youngStar: [
    "Entry Age: 18 to 40 Years",
    "Co-payment: 0% co-payment (fully covered)",
    "Room Rent: No sub-limits (choose any room type)",
    "Automatic Restoration: 100% restoration on exhaustion",
  ],
  comprehensive: [
    "Room Rent: Private single A/C room (no cap)",
    "Special Coverage: Delivery expenses, dental, & ophthalmic",
    "No Claim Bonus: 50% first year, up to 100% max",
    "Out-patient: OPD consultations & tests up to limit",
  ],
  superStar: [
    "Freeze Your Age: Lock entry age for premium calculation",
    "Unlimited Restoration: Unlimited automatic restoration of Sum Insured",
    "Unlimited Renewal Bonus: Renewal bonus scales up indefinitely",
    "No Limits: No sub-limits on room rent or specific treatments",
  ],
  valuePlus: [
    "Affordable Premium: ~20% lower premiums than comparable plans",
    "Freeze Your Age: Lock entry age for premium calculation",
    "Premium Return: Return of 1st-year base premium after 5 claim-free years",
    "Wide Coverage: Floater options and up to ₹25 Lakh Sum Insured",
  ],
};

const SI_OPTIONS = [300000, 500000, 1000000, 1500000, 2500000, 5000000, 10000000];
const DEFAULTS = {
  eldestAge: 35, members: 2, sumInsured: 500000,
  plan: "familyOptima" as StarPlan, tier: "nonMetro" as CityTier, preExisting: false,
};

export default function StarHealthCalculator() {
  const [state, setState] = useState(DEFAULTS);
  const result = useMemo(() => calculateStar(state), [state]);

  const chart = [
    { name: "Base", value: result.basePremium, fill: "hsl(217, 71%, 45%)" },
    { name: "PED Loading", value: result.loading, fill: "hsl(11, 87%, 65%)" },
    { name: "GST (18%)", value: result.gst, fill: "hsl(174, 63%, 40%)" },
  ];

  const summary = `👋 *Hello JC.HGF.PA.SARAVANAN,*

I just estimated a health insurance premium using your Star Health Calculator:

📋 *STAR HEALTH PLAN: ${STAR_PLAN_LABELS[state.plan]}*
---------------------------------------
👤 *Age of Eldest Member:* ${state.eldestAge} Years
👥 *Total Members Covered:* ${state.members}
🛡️ *Sum Insured (Cover):* ₹${formatINR(state.sumInsured)}
📍 *City Tier:* ${state.tier === "metro" ? "Metro" : "Non-Metro"}
⚠️ *Pre-existing Conditions:* ${state.preExisting ? "Yes" : "No"}

📊 *ESTIMATED PREMIUMS:*
• *Base Premium:* ₹${formatINR(result.basePremium)}
• *PED Loading (if any):* ₹${formatINR(result.loading)}
• *GST (18%):* ₹${formatINR(result.gst)}
• *Total Annual Premium:* ₹${formatINR(result.annualPremium)}
• *Monthly Equivalent:* ₹${formatINR(result.monthlyPremium)}
---------------------------------------
Please contact me to share the policy brochure and start my application.`;

  const onDownload = () =>
    downloadCalculatorPDF({
      title: "Star Health Premium Estimate",
      brand: "Star Health",
      inputs: [
        { label: "Plan", value: STAR_PLAN_LABELS[state.plan] },
        { label: "Age of Eldest Member", value: `${state.eldestAge} years` },
        { label: "Members Covered", value: state.members },
        { label: "Sum Insured", value: `₹ ${formatINR(state.sumInsured)}` },
        { label: "City Tier", value: state.tier === "metro" ? "Metro" : "Non-Metro" },
        { label: "Pre-existing Conditions", value: state.preExisting ? "Yes" : "No" },
      ],
      results: [
        { label: "Base Premium", value: result.basePremium },
        { label: "PED Loading", value: result.loading },
        { label: "GST (18%)", value: result.gst },
        { label: "Annual Premium", value: result.annualPremium, highlight: true },
        { label: "Monthly Equivalent", value: result.monthlyPremium },
      ],
      disclaimer:
        "Indicative premium only. Final Star Health premium is subject to medical underwriting, exact date of birth, plan variant and prevailing tariff.",
    });

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="space-y-5">
        <div>
          <Label>Plan</Label>
          <Select value={state.plan} onValueChange={(v) => setState({ ...state, plan: v as StarPlan })}>
            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(STAR_PLAN_LABELS) as StarPlan[]).map((k) => (
                <SelectItem key={k} value={k}>{STAR_PLAN_LABELS[k]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <SliderField label="Age of Eldest Member" value={state.eldestAge} min={18} max={80} suffix=" yrs"
          onChange={(v) => setState({ ...state, eldestAge: v })} />

        <SliderField label="Members Covered" value={state.members} min={1} max={6}
          onChange={(v) => setState({ ...state, members: v })} />

        <div>
          <Label>Sum Insured</Label>
          <Select
            value={String(state.sumInsured)}
            onValueChange={(v) => setState({ ...state, sumInsured: +v })}
          >
            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              {SI_OPTIONS.map((s) => (
                <SelectItem key={s} value={String(s)}>₹ {formatINR(s)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label>City Tier</Label>
          <Select value={state.tier} onValueChange={(v) => setState({ ...state, tier: v as CityTier })}>
            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="metro">Metro</SelectItem>
              <SelectItem value="nonMetro">Non-Metro</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-border p-3">
          <div>
            <Label className="cursor-pointer">Any Pre-existing Conditions?</Label>
            <p className="text-xs text-muted-foreground">Adds ~25% loading</p>
          </div>
          <Switch
            checked={state.preExisting}
            onCheckedChange={(v) => setState({ ...state, preExisting: v })}
          />
        </div>

        <div className="rounded-xl border border-[hsl(14,70%,42%)]/15 bg-[hsl(14,70%,98%)] p-4">
          <h5 className="text-xs font-bold uppercase tracking-wider text-[hsl(14,70%,42%)]">Key Plan Benefits</h5>
          <ul className="mt-2 space-y-1.5">
            {PLAN_BENEFITS[state.plan].map((benefit, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-[hsl(14,70%,25%)]">
                <span className="mt-1 text-[hsl(14,70%,42%)]">•</span>
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <ResultCard
        brand="Star Health"
        rows={[
          { label: "Base Premium", value: result.basePremium },
          { label: "PED Loading", value: result.loading },
          { label: "GST (18%)", value: result.gst },
          { label: "Annual Premium", value: result.annualPremium, highlight: true },
          { label: "Monthly Equivalent", value: result.monthlyPremium },
        ]}
        chart={
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis type="number" fontSize={11} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
              <YAxis type="category" dataKey="name" fontSize={12} width={90} />
              <Tooltip formatter={(v: number) => `₹ ${formatINR(v)}`} />
              <Bar dataKey="value" radius={[0, 8, 8, 0]}>
                {chart.map((d, i) => <Cell key={i} fill={d.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        }
        disclaimer="Indicative. Final Star Health premium is subject to medical underwriting, plan variant and prevailing tariff."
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
        <span className="text-sm font-semibold text-primary">{value}{suffix ?? ""}</span>
      </div>
      <Slider className="mt-2" value={[value]} min={min} max={max} step={step}
        onValueChange={(v) => onChange(v[0])} />
    </div>
  );
}