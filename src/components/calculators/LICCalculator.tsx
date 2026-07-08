import { useMemo, useState } from "react";
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ResultCard from "./ResultCard";
import { calculateLIC, LIC_PLAN_LABELS, LICPlan, LIC_AGE_LIMITS } from "@/lib/calculators/lic";
import { downloadCalculatorPDF } from "@/lib/pdfExport";
import { shareOnWhatsApp, formatINR } from "@/lib/whatsappShare";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Sparkles, Coins, Gift, Milestone as MilestoneIcon, ShieldCheck } from "lucide-react";

interface Milestone {
  year: number;
  age: number;
  title: string;
  description: string;
  type: "premium" | "payout" | "maturity" | "milestone";
  amount?: string;
}

function getPlanMilestones(
  plan: LICPlan,
  age: number,
  sumAssured: number,
  policyTerm: number,
  ppt: number,
  annualPremium: number,
  totalPremium: number,
  maturityValue: number,
  bonusAmount: number
): Milestone[] {
  const list: Milestone[] = [];
  const startAge = age;
  
  // Year 0 (Commencement)
  const isSingle = ["jeevanShanti", "saralPension", "jeevanUtsavSingle", "jeevanSathiSingle", "singlePremiumEndowment"].includes(plan);
  list.push({
    year: 0,
    age: startAge,
    title: "Policy Commences",
    description: isSingle 
      ? `Pay single premium of ₹${formatINR(annualPremium)} (including GST). Policy cover begins immediately.`
      : `Pay first annual premium of ₹${formatINR(annualPremium)} (including GST). Policy cover begins immediately.`,
    type: "premium",
    amount: `₹${formatINR(annualPremium)}`
  });

  // Premium Paying Years
  if (!isSingle) {
    list.push({
      year: 1,
      age: startAge + 1,
      title: "Premium Paying Term Begins",
      description: `Pay annual premiums of ₹${formatINR(annualPremium)} for a total of ${ppt} years. Your life cover is active.`,
      type: "premium"
    });
  }

  // Payout / Intermediate Milestones
  if (plan === "moneyback") {
    const intervals = policyTerm === 20 ? [5, 10, 15] : [5, 10, 15, 20];
    const amount = sumAssured * 0.20;
    intervals.forEach(y => {
      list.push({
        year: y,
        age: startAge + y,
        title: `${y}th Year Survival Payout`,
        description: `Get guaranteed 20% of Sum Assured. Life cover remains fully active.`,
        type: "payout",
        amount: `₹${formatINR(amount)}`
      });
    });
  } else if (plan === "childrenMoneyBack") {
    const ages = [18, 20, 22];
    const amount = sumAssured * 0.20;
    ages.forEach(a => {
      if (a > startAge && a < startAge + policyTerm) {
        const y = a - startAge;
        list.push({
          year: y,
          age: a,
          title: `Education Milestone (Age ${a})`,
          description: `Get guaranteed 20% of Sum Assured for child's higher education or career.`,
          type: "payout",
          amount: `₹${formatINR(amount)}`
        });
      }
    });
  } else if (plan === "jeevanTarun") {
    const amount = sumAssured * 0.15;
    for (let a = 20; a <= 24; a++) {
      if (a > startAge && a < startAge + policyTerm) {
        const y = a - startAge;
        list.push({
          year: y,
          age: a,
          title: `Academic Survival Payout (Age ${a})`,
          description: `Get 15% of Sum Assured annually for child's professional studies.`,
          type: "payout",
          amount: `₹${formatINR(amount)}`
        });
      }
    }
  } else if (plan === "bimaLakshmi") {
    const years = [policyTerm - 4, policyTerm - 2];
    const amount = sumAssured * 0.15;
    years.forEach(y => {
      if (y > 0) {
        list.push({
          year: y,
          age: startAge + y,
          title: `Survival Payout (Term - ${policyTerm - y} Years)`,
          description: `Get guaranteed 15% of Sum Assured. Specially reserved for female empowerment benefits.`,
          type: "payout",
          amount: `₹${formatINR(amount)}`
        });
      }
    });
  } else if (plan === "jeevanUmang") {
    const payoutAmount = sumAssured * 0.08;
    list.push({
      year: ppt + 1,
      age: startAge + ppt + 1,
      title: "Guaranteed Annual Lifetime Income Begins",
      description: `Receive a guaranteed 8% of Sum Assured (₹${formatINR(payoutAmount)}) annually. This payout repeats every year for life (up to age 100).`,
      type: "payout",
      amount: `₹${formatINR(payoutAmount)}/yr`
    });
  } else if (plan === "jeevanUtsav" || plan === "jeevanUtsavSingle") {
    const payoutAmount = sumAssured * 0.10;
    list.push({
      year: ppt + 2,
      age: startAge + ppt + 2,
      title: "Guaranteed Lifetime Income Begins",
      description: `Receive a guaranteed 10% of Sum Assured (₹${formatINR(payoutAmount)}) annually. Payout starts from year ${ppt + 2} onwards and continues for life.`,
      type: "payout",
      amount: `₹${formatINR(payoutAmount)}/yr`
    });
  } else if (plan === "jeevanShanti") {
    list.push({
      year: policyTerm,
      age: startAge + policyTerm,
      title: "Guaranteed Lifetime Pension Begins",
      description: `Your chosen deferment period of ${policyTerm} years ends. Receive an estimated guaranteed annual pension of ₹${formatINR(bonusAmount)} for life.`,
      type: "payout",
      amount: `₹${formatINR(bonusAmount)}/yr`
    });
  } else if (plan === "saralPension") {
    list.push({
      year: 1,
      age: startAge + 1,
      title: "Immediate Annual Pension Commences",
      description: `Get a guaranteed immediate pension of ₹${formatINR(bonusAmount)} annually, paid for life starting from Year 1.`,
      type: "payout",
      amount: `₹${formatINR(bonusAmount)}/yr`
    });
  }

  // Maturity Milestone
  const isTerm = plan === "term";
  const isIncomePlan = ["jeevanUmang", "jeevanUtsav", "jeevanUtsavSingle", "jeevanShanti", "saralPension"].includes(plan);

  if (isTerm) {
    list.push({
      year: policyTerm,
      age: startAge + policyTerm,
      title: "Policy Term Ends",
      description: `The policy term of ${policyTerm} years completes. Life cover ends. As this is a pure protection term plan, no maturity amount is paid.`,
      type: "maturity",
      amount: "₹0"
    });
  } else if (isIncomePlan) {
    list.push({
      year: policyTerm,
      age: startAge + policyTerm,
      title: "Estimated Cash Value / Maturity",
      description: `At year ${policyTerm}, the estimated surrender cash value of the policy stands at ₹${formatINR(maturityValue)}. Total premiums paid: ₹${formatINR(totalPremium)}. Net Gain: ₹${formatINR(maturityValue - totalPremium)}.`,
      type: "maturity",
      amount: `₹${formatINR(maturityValue)}`
    });
  } else {
    let matDesc = `At maturity, receive Sum Assured of ₹${formatINR(sumAssured)} + accumulated bonus/additions of ₹${formatINR(bonusAmount)}. Total maturity payout: ₹${formatINR(maturityValue)}.`;
    if (plan === "jeevanAnand") {
      matDesc += ` Additionally, Jeevan Anand provides FREE lifetime cover of ₹${formatINR(sumAssured)} post-maturity. Your nominees will receive ₹${formatINR(sumAssured)} on death, even after you've collected the maturity payout.`;
    }
    list.push({
      year: policyTerm,
      age: startAge + policyTerm,
      title: "Maturity Payout",
      description: matDesc,
      type: "maturity",
      amount: `₹${formatINR(maturityValue)}`
    });
  }

  return list;
}

const DEFAULTS = { age: 30, sumAssured: 1000000, policyTerm: 20, premiumPayingTerm: 20, plan: "endowment" as LICPlan };

export default function LICCalculator() {
  const [state, setState] = useState(DEFAULTS);
  const result = useMemo(() => calculateLIC(state), [state]);
  const isSingle = ["jeevanShanti", "saralPension", "jeevanUtsavSingle", "jeevanSathiSingle", "singlePremiumEndowment"].includes(state.plan);

  const summary = `👋 *Hello JC.HGF.PA.SARAVANAN,*

I just estimated a policy premium using your LIC Calculator:

📋 *LIC PLAN: ${LIC_PLAN_LABELS[state.plan]}*
---------------------------------------
👤 *Age:* ${state.age} Years
🛡️ *Sum Assured:* ₹${formatINR(state.sumAssured)}
⏳ *Policy Term/Deferment:* ${state.policyTerm} Years
💳 *Premium Paying Term:* ${isSingle ? "Single Premium" : `${state.premiumPayingTerm} Years`}

📊 *ESTIMATED VALUES:*
• *Annual/Single Premium:* ₹${formatINR(result.annualPremium)} (incl. GST)
• *Total Premiums Paid:* ₹${formatINR(result.totalPremium)}
• *Expected Maturity Value:* ₹${formatINR(result.maturityValue)}
• *Projected Net Gain:* ₹${formatINR(result.netGain)}
---------------------------------------
Please contact me to discuss the official quote and benefits.`;

  const onDownload = () => {
    return downloadCalculatorPDF({
      title: `${LIC_PLAN_LABELS[state.plan]} Premium Quote`,
      brand: "LIC",
      inputs: [
        { label: state.plan === "jeevanTarun" ? "Child Age" : "Age", value: state.age },
        { label: "Sum Assured", value: `₹ ${formatINR(state.sumAssured)}` },
        { label: state.plan === "jeevanShanti" ? "Deferment Term" : "Policy Term", value: `${state.policyTerm} years` },
        { label: "Premium Paying Term", value: isSingle ? "Single Premium" : `${state.premiumPayingTerm} years` },
        { label: "Plan", value: LIC_PLAN_LABELS[state.plan] },
      ],
      results: [
        { label: isSingle ? "Single Premium (incl. GST)" : "Annual Premium (incl. GST)", value: result.annualPremium },
        ...(isSingle ? [] : [{ label: "Monthly Premium", value: result.monthlyPremium }]),
        { label: isSingle ? "Total Invested" : "Total Premium Payable", value: result.totalPremium },
        {
          label: ["jeevanUtsav", "jeevanUtsavSingle", "jeevanSathi", "jeevanSathiSingle", "amritbaal", "bimaJyoti"].includes(state.plan) ? "Guaranteed Additions" : isSingle ? "Annual Pension" : state.plan === "indexPlus" ? "Projected Wealth Growth" : "Estimated Bonus",
          value: result.bonusAmount,
        },
        ...(state.plan === "jeevanAnand"
          ? [{ label: "Post-Maturity Whole Life Cover (Free)", value: `₹ ${formatINR(state.sumAssured)}` }]
          : []),
        ...(state.plan === "jeevanLakshya"
          ? [{ label: "Nominee Annual Income on Death", value: `₹ ${formatINR(state.sumAssured * 0.10)}` }]
          : []),
        ...(state.plan === "jeevanUmang"
          ? [{ label: "Annual Post-PPT Income", value: `₹ ${formatINR(state.sumAssured * 0.08)}` }]
          : []),
        ...(state.plan === "saralPension"
          ? [{ label: "Guaranteed Annual Pension (Immediate)", value: `₹ ${formatINR(result.bonusAmount)}` }]
          : []),
        {
          label: ["jeevanUtsav", "jeevanUtsavSingle", "jeevanUmang", "jeevanShanti", "saralPension"].includes(state.plan) ? "Estimated Value (at term)" : "Maturity Value",
          value: result.maturityValue,
          highlight: true,
        },
        { label: "Net Gain", value: result.netGain },
      ],
      disclaimer:
        "Indicative values based on illustrative bonus rates. Actual premium & maturity as per official LIC policy quote and prevailing bonus declared by LIC of India.",
      yearlyBreakdown: result.yearlyBreakdown,
    });
  };

  const rows = useMemo(() => {
    const isSingle = ["jeevanShanti", "saralPension", "jeevanUtsavSingle", "jeevanSathiSingle", "singlePremiumEndowment"].includes(state.plan);
    const list: import("./ResultCard").ResultRow[] = [
      { label: isSingle ? "Single Premium" : "Annual Premium", value: result.annualPremium },
      ...(isSingle ? [] : [{ label: "Monthly Premium", value: result.monthlyPremium }]),
      { label: isSingle ? "Total Invested" : "Total Paid Over Term", value: result.totalPremium },
    ];

    if (state.plan === "jeevanAnand") {
      list.push({ label: "Post-Maturity Life Cover", value: `₹ ${formatINR(state.sumAssured)}`, currency: false });
    } else if (state.plan === "jeevanLakshya") {
      list.push({ label: "Nominee Income on Death (p.a.)", value: `₹ ${formatINR(state.sumAssured * 0.10)}`, currency: false });
    } else if (state.plan === "jeevanUmang") {
      list.push({ label: "Annual Income Post-PPT", value: `₹ ${formatINR(state.sumAssured * 0.08)}`, currency: false });
    } else if (state.plan === "jeevanShanti") {
      list.push({ label: "Guaranteed Annual Pension", value: `₹ ${formatINR(result.bonusAmount)}`, currency: false });
    } else if (state.plan === "saralPension") {
      list.push({ label: "Immediate Annual Pension", value: `₹ ${formatINR(result.bonusAmount)}`, currency: false });
    } else if (state.plan === "indexPlus") {
      list.push({ label: "Equity Fund Wealth Gain", value: `₹ ${formatINR(result.bonusAmount)}`, currency: false });
    } else if (state.plan === "jeevanUtsavSingle") {
      list.push({ label: "Guaranteed Annual Payout Post-Y2", value: `₹ ${formatINR(state.sumAssured * 0.10)}`, currency: false });
    } else if (state.plan === "bimaLakshmi") {
      list.push({ label: "Money-Back Installments (x2)", value: `₹ ${formatINR(state.sumAssured * 0.15)}`, currency: false });
    } else if (state.plan === "amritbaal") {
      list.push({ label: "Guaranteed Additions (₹80/k p.a.)", value: `₹ ${formatINR(result.bonusAmount)}`, currency: false });
    } else if (state.plan === "bimaJyoti") {
      list.push({ label: "Guaranteed Additions (₹50/k p.a.)", value: `₹ ${formatINR(result.bonusAmount)}`, currency: false });
    }

    list.push({
      label: ["jeevanUtsav", "jeevanUtsavSingle", "jeevanUmang", "jeevanShanti", "saralPension"].includes(state.plan) ? "Est. Value (at term)" : "Maturity Value",
      value: result.maturityValue,
      highlight: true,
    });
    list.push({ label: "Net Gain", value: result.netGain });

    return list;
  }, [state.plan, state.sumAssured, result]);

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="space-y-5">
        {state.plan === "bimaLakshmi" && (
          <div className="bg-pink-50 border border-pink-200 text-pink-700 px-4 py-3 rounded-xl flex items-center gap-2.5 text-xs font-semibold">
            <span>🌸</span>
            <span>This plan is exclusively designed and reserved for Female Applicants.</span>
          </div>
        )}
        <div>
          <Label>Plan Type</Label>
          <Select
            value={state.plan}
            onValueChange={(v) => {
              const nextPlan = v as LICPlan;
              const limits = LIC_AGE_LIMITS[nextPlan];
              let nextAge = Math.max(limits.min, Math.min(state.age, limits.max));
              let nextTerm = state.policyTerm;
              let nextPPT = state.premiumPayingTerm;

              if (nextPlan === "jeevanTarun" || nextPlan === "childrenMoneyBack") {
                nextTerm = 25 - nextAge;
                nextPPT = nextPlan === "jeevanTarun" ? 20 - nextAge : 25 - nextAge;
              } else if (nextPlan === "amritbaal") {
                nextTerm = 25 - nextAge;
                nextTerm = Math.max(10, Math.min(nextTerm, 25));
                nextPPT = 7;
              } else {
                if (nextPlan === "jeevanUmang") {
                  nextTerm = 100 - nextAge;
                  nextPPT = 15;
                } else if (nextPlan === "jeevanLakshya") {
                  nextPPT = nextTerm - 3;
                } else if (nextPlan === "jeevanAnand") {
                  nextPPT = nextTerm;
                } else if (nextPlan === "jeevanAzad") {
                  nextTerm = Math.max(15, Math.min(nextTerm, 20));
                  nextPPT = nextTerm - 8;
                } else if (nextPlan === "bimaJyoti") {
                  nextTerm = Math.max(15, Math.min(nextTerm, 20));
                  nextPPT = nextTerm - 5;
                } else if (nextPlan === "indexPlus") {
                  nextPPT = nextTerm;
                } else if (nextPlan === "bimaLakshmi") {
                  nextTerm = 20;
                  nextPPT = nextTerm - 4;
                } else if (nextPlan === "jeevanUtsav") {
                  nextPPT = Math.min(nextPPT, 16);
                } else if (["jeevanShanti", "saralPension", "jeevanUtsavSingle", "jeevanSathiSingle", "singlePremiumEndowment"].includes(nextPlan)) {
                  nextPPT = 1;
                  if (nextPlan === "jeevanShanti") {
                    nextTerm = 5;
                  } else {
                    nextTerm = 20;
                  }
                }
              }

              setState({ ...state, plan: nextPlan, age: nextAge, policyTerm: nextTerm, premiumPayingTerm: nextPPT });
            }}
          >
            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(LIC_PLAN_LABELS) as LICPlan[]).map((k) => (
                <SelectItem key={k} value={k}>{LIC_PLAN_LABELS[k]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <SliderField
          label={["jeevanTarun", "jeevanUmang", "jeevanUtsav", "jeevanUtsavSingle", "jeevanAzad", "indexPlus", "amritbaal", "childrenMoneyBack", "singlePremiumEndowment"].includes(state.plan) && state.age <= 12 ? "Child Age" : "Age"}
          value={state.age}
          min={LIC_AGE_LIMITS[state.plan].min}
          max={LIC_AGE_LIMITS[state.plan].max}
          step={1}
          suffix=" yrs"
          onChange={(v) => {
            let nextTerm = state.policyTerm;
            if (state.plan === "jeevanUmang") {
              nextTerm = 100 - v;
            } else if (state.plan === "jeevanTarun" || state.plan === "childrenMoneyBack") {
              nextTerm = 25 - v;
            }
            setState({ ...state, age: v, policyTerm: nextTerm });
          }}
        />

        <div>
          <Label>Sum Assured (₹)</Label>
          <Input type="number" min={100000} step={50000} value={state.sumAssured}
            onChange={(e) => setState({ ...state, sumAssured: Math.max(100000, +e.target.value || 0) })}
            className="mt-1" />
          <p className="mt-1 text-xs text-muted-foreground">₹ {formatINR(state.sumAssured)}</p>
        </div>

        {!["jeevanUmang", "jeevanTarun", "childrenMoneyBack"].includes(state.plan) && (
          <SliderField
            label={state.plan === "jeevanShanti" ? "Deferment Period" : "Policy Term"}
            value={state.policyTerm}
            min={state.plan === "jeevanShanti" ? 1 : state.plan === "jeevanAzad" ? 15 : state.plan === "bimaLakshmi" ? 14 : ["amritbaal", "singlePremiumEndowment"].includes(state.plan) ? 10 : state.plan === "bimaJyoti" ? 15 : 5}
            max={state.plan === "jeevanShanti" ? 12 : state.plan === "jeevanAzad" ? 20 : state.plan === "bimaLakshmi" ? 20 : ["amritbaal", "singlePremiumEndowment"].includes(state.plan) ? 25 : state.plan === "bimaJyoti" ? 20 : 40}
            step={1}
            suffix=" yrs"
            onChange={(v) => {
              let nextPPT = state.premiumPayingTerm;
              if (state.plan === "jeevanLakshya") {
                nextPPT = v - 3;
              } else if (state.plan === "jeevanAnand" || state.plan === "indexPlus") {
                nextPPT = v;
              } else if (state.plan === "jeevanAzad") {
                nextPPT = v - 8;
              } else if (state.plan === "bimaLakshmi") {
                nextPPT = v - 4;
              } else if (state.plan === "bimaJyoti") {
                nextPPT = v - 5;
              } else if (state.plan === "amritbaal") {
                nextPPT = Math.min(state.premiumPayingTerm, v, 7);
              } else if (["jeevanShanti", "saralPension", "jeevanUtsavSingle", "jeevanSathiSingle", "singlePremiumEndowment"].includes(state.plan)) {
                nextPPT = 1;
              } else {
                nextPPT = Math.min(state.premiumPayingTerm, v, state.plan === "jeevanUtsav" ? 16 : v);
              }
              setState({ ...state, policyTerm: v, premiumPayingTerm: nextPPT });
            }}
          />
        )}

        {state.plan === "jeevanUmang" ? (
          <div>
            <Label>Premium Paying Term</Label>
            <Select
              value={String(state.premiumPayingTerm)}
              onValueChange={(v) => setState({ ...state, premiumPayingTerm: +v })}
            >
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[15, 20, 25, 30].map((t) => (
                  <SelectItem key={t} value={String(t)}>{t} Years</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : state.plan === "amritbaal" ? (
          <div>
            <Label>Premium Paying Term</Label>
            <Select
              value={String(state.premiumPayingTerm)}
              onValueChange={(v) => setState({ ...state, premiumPayingTerm: +v })}
            >
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[5, 6, 7].map((t) => (
                  <SelectItem key={t} value={String(t)}>{t} Years</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : ["jeevanLakshya", "jeevanAnand", "jeevanTarun", "jeevanShanti", "saralPension", "jeevanAzad", "indexPlus", "jeevanUtsavSingle", "jeevanSathiSingle", "bimaLakshmi", "bimaJyoti", "singlePremiumEndowment", "childrenMoneyBack"].includes(state.plan) ? (
          <div>
            <Label>Premium Paying Term</Label>
            <div className="mt-2 text-sm font-semibold text-primary bg-primary/5 p-3 rounded-lg border border-primary/10">
              {state.plan === "jeevanLakshya" && `${state.policyTerm - 3} Years (Policy Term - 3)`}
              {state.plan === "jeevanAnand" && `${state.policyTerm} Years (Same as Policy Term)`}
              {state.plan === "indexPlus" && `${state.policyTerm} Years (Same as Policy Term)`}
              {state.plan === "jeevanAzad" && `${state.policyTerm - 8} Years (Policy Term - 8)`}
              {state.plan === "bimaLakshmi" && `${state.policyTerm - 4} Years (Policy Term - 4)`}
              {state.plan === "bimaJyoti" && `${state.policyTerm - 5} Years (Policy Term - 5)`}
              {state.plan === "jeevanTarun" && `${20 - state.age} Years (Paid up to child age 20)`}
              {state.plan === "childrenMoneyBack" && `${state.policyTerm} Years (Same as Policy Term)`}
              {["jeevanShanti", "saralPension", "jeevanUtsavSingle", "jeevanSathiSingle", "singlePremiumEndowment"].includes(state.plan) && "Single Premium (One-time Lumpsum)"}
            </div>
          </div>
        ) : (
          <SliderField
            label="Premium Paying Term"
            value={state.premiumPayingTerm}
            min={5}
            max={state.plan === "jeevanUtsav" ? Math.min(state.policyTerm, 16) : state.policyTerm}
            step={1}
            suffix=" yrs"
            onChange={(v) => setState({ ...state, premiumPayingTerm: v })}
          />
        )}

        {/* Payout Milestones & Detailed Benefits Trigger */}
        <div className="pt-3 pb-2">
          <Dialog>
            <DialogTrigger asChild>
              <Button className="w-full h-12 bg-[#0c142c] hover:bg-[#c9922a] text-white font-semibold rounded-xl shadow-md transition-all duration-300 flex items-center justify-center gap-2 group border border-transparent">
                <Sparkles className="h-4 w-4 text-[#c9922a] group-hover:text-white transition-colors animate-pulse" />
                <span>View Payout Milestones & Detailed Benefits</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto rounded-2xl">
              <DialogHeader>
                <DialogTitle className="font-display text-lg font-bold text-[#0c142c] text-left">
                  {LIC_PLAN_LABELS[state.plan]} - Benefits & Milestones
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground text-left">
                  Illustrative breakdown for Age {state.age}, Sum Assured ₹{formatINR(state.sumAssured)}, Term {state.policyTerm} years.
                </DialogDescription>
              </DialogHeader>

              <div className="relative border-l border-neutral-200 ml-4 pl-6 space-y-6 my-6 text-left">
                {getPlanMilestones(
                  state.plan,
                  state.age,
                  state.sumAssured,
                  state.policyTerm,
                  state.premiumPayingTerm,
                  result.annualPremium,
                  result.totalPremium,
                  result.maturityValue,
                  result.bonusAmount
                ).map((m, idx) => (
                  <div key={idx} className="relative">
                    <span className="absolute -left-[33px] top-0.5 flex h-[16px] w-[16px] items-center justify-center rounded-full border border-white bg-amber-500 text-white shadow-sm ring-4 ring-neutral-50">
                      {m.type === "premium" && <Coins className="h-2.5 w-2.5" />}
                      {m.type === "payout" && <Sparkles className="h-2.5 w-2.5" />}
                      {m.type === "maturity" && <Gift className="h-2.5 w-2.5" />}
                      {m.type === "milestone" && <MilestoneIcon className="h-2.5 w-2.5" />}
                    </span>
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-2 py-0.5 text-[9px] font-bold text-neutral-600 uppercase tracking-wider">
                        Year {m.year} (Age {m.age})
                      </span>
                      <h4 className="mt-1 text-sm font-semibold text-neutral-800 flex items-center justify-between gap-4">
                        <span>{m.title}</span>
                        {m.amount && (
                          <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-100 px-2 py-0.5 rounded-md whitespace-nowrap">
                            {m.amount}
                          </span>
                        )}
                      </h4>
                      <p className="mt-1 text-xs text-neutral-500 leading-relaxed">
                        {m.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-neutral-50 border border-neutral-200/60 p-4 text-xs text-neutral-600 text-left space-y-2">
                <h5 className="font-semibold text-neutral-800 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" /> LIC Tax & Security Guarantees
                </h5>
                <p className="leading-relaxed">
                  • <strong>Section 80C Benefit:</strong> Premiums paid are fully eligible for tax deduction under Section 80C.
                </p>
                <p className="leading-relaxed">
                  • <strong>Section 10(10D) Exemption:</strong> Maturity amount and survival benefits are completely tax-free under Section 10(10D) of the Income Tax Act.
                </p>
                <p className="leading-relaxed">
                  • <strong>Sovereign Guarantee:</strong> All LIC policies carry a full sovereign guarantee of the Government of India for the Sum Assured and accrued bonuses.
                </p>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {state.plan === "jeevanUtsav" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">Jeevan Utsav Features</h5>
            <p>• <strong>Guaranteed Additions:</strong> ₹40 per ₹1,000 Sum Assured per year accrued during the premium paying term (PPT).</p>
            <p>• <strong>Lifelong Survival Benefit:</strong> 10% of Sum Assured paid annually starting from PPT + 2 years.</p>
            <p>• <strong>Whole Life Cover:</strong> Lifelong insurance cover for the policyholder.</p>
          </div>
        )}

        {state.plan === "jeevanSathi" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">New Jeevan Sathi Features</h5>
            <p>• <strong>Joint Life Coverage:</strong> Covers both you and your spouse under a single policy.</p>
            <p>• <strong>Guaranteed Additions:</strong> 7% of annual premiums paid accrued throughout the policy term.</p>
            <p>• <strong>Premium Waiver Benefit:</strong> If either spouse passes away during the PPT, all future premiums are waived, and the policy continues.</p>
          </div>
        )}

        {state.plan === "jeevanTarun" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">Jeevan Tarun Features</h5>
            <p>• <strong>Child Growth Plan:</strong> Ideal savings plan for educational/marriage funding for child ages 0-12.</p>
            <p>• <strong>Maturity at 25:</strong> Policy matures when the child completes 25 years of age.</p>
            <p>• <strong>PPT to Age 20:</strong> Premium payments are only required until the child completes 20 years.</p>
          </div>
        )}

        {state.plan === "jeevanShanti" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">New Jeevan Shanti Features</h5>
            <p>• <strong>Single Premium:</strong> Invest a lumpsum once to secure a guaranteed lifelong pension.</p>
            <p>• <strong>Guaranteed Annuity:</strong> Lock in high interest rates with a deferment period from 1 to 12 years.</p>
            <p>• <strong>Capital Return:</strong> Purchase price is returned to the nominee in case of death.</p>
          </div>
        )}

        {state.plan === "jeevanAnand" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">New Jeevan Anand Features</h5>
            <p>• <strong>Double Benefit:</strong> Maturity payout of Sum Assured + Bonus, plus lifelong risk cover continues.</p>
            <p>• <strong>Accrued Bonuses:</strong> Simple reversionary bonuses paid at maturity.</p>
            <p>• <strong>Post-Maturity Cover:</strong> Free lifelong death benefit cover equal to the Sum Assured.</p>
          </div>
        )}

        {state.plan === "jeevanLakshya" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">Jeevan Lakshya Features</h5>
            <p>• <strong>Nominee Annual Income:</strong> Nominee receives 10% of Sum Assured every year until maturity upon death.</p>
            <p>• <strong>Premium Waiver:</strong> Future premium payments are completely waived upon death of the policyholder.</p>
            <p>• <strong>Maturity Benefit:</strong> 110% of Sum Assured + bonuses paid at policy term maturity.</p>
          </div>
        )}

        {state.plan === "jeevanUmang" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">Jeevan Umang Features</h5>
            <p>• <strong>Whole Life Income:</strong> Pays 8% of the Sum Assured annually starting from the end of the PPT until age 100.</p>
            <p>• <strong>Maturity Payout:</strong> Sum Assured + vested bonuses paid at age 100.</p>
            <p>• <strong>Risk Cover:</strong> Lifelong insurance coverage up to age 100.</p>
          </div>
        )}

        {state.plan === "jeevanAzad" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">Jeevan Azad Features</h5>
            <p>• <strong>Short Premium Term:</strong> Pay premiums for a term shorter by 8 years than the policy term.</p>
            <p>• <strong>Affordable Protection:</strong> High value savings-cum-protection at very competitive premium rates.</p>
            <p>• <strong>Guaranteed Additions:</strong> Guaranteed benefits accrued and paid at maturity.</p>
          </div>
        )}

        {state.plan === "indexPlus" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">LIC Index Plus Features</h5>
            <p>• <strong>Market-Linked Returns:</strong> ULIP plan compounding premiums directly in leading stock indices.</p>
            <p>• <strong>Dual Benefit:</strong> Direct investment wealth creation plus standard life insurance coverage.</p>
            <p>• <strong>Flexible withdrawals:</strong> Allows partial withdrawal facilities after completing 5 policy years.</p>
          </div>
        )}

        {state.plan === "saralPension" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">Saral Pension Features</h5>
            <p>• <strong>Immediate Annuity:</strong> Lifelong pension starts immediately upon making the single premium deposit.</p>
            <p>• <strong>Fixed Pension Rate:</strong> Lock in a guaranteed pension income of 6% p.a. for life.</p>
            <p>• <strong>Capital Return:</strong> Purchase price is fully refunded to the nominee upon policyholder's demise.</p>
          </div>
        )}

        {state.plan === "jeevanUtsavSingle" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">Jeevan Utsav Single Premium Features</h5>
            <p>• <strong>One-time Investment:</strong> Single premium whole life plan launched in 2026.</p>
            <p>• <strong>Guaranteed Additions:</strong> ₹40 per ₹1,000 Sum Assured per year for the first 15 years.</p>
            <p>• <strong>Lifelong Income:</strong> Guaranteed 10% of Sum Assured paid annually starting from year 3 for life.</p>
          </div>
        )}

        {state.plan === "jeevanSathiSingle" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">New Jeevan Sathi Single Premium Features</h5>
            <p>• <strong>Joint Life Single Cover:</strong> Brand new June 2026 release. Cover both you and your spouse with a single lumpsum.</p>
            <p>• <strong>Accrued Additions:</strong> 7% of the single premium paid is guaranteed and added annually.</p>
            <p>• <strong>Survival Payout:</strong> Sum Assured + high accrued additions paid at maturity.</p>
          </div>
        )}

        {state.plan === "bimaLakshmi" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px] flex items-center gap-1.5">
              <span>🌸</span> BIMA LAKSHMI FEATURES (FEMALE EXCLUSIVE)
            </h5>
            <p>• <strong>Empowerment Plan:</strong> Specially designed high-benefit plan reserved for female applicants.</p>
            <p>• <strong>PPT of Term - 4:</strong> Shorter premium paying term for ease of savings.</p>
            <p>• <strong>Double Money Back:</strong> Periodic survival benefits of 15% of SA paid at Term-4 and Term-2 years.</p>
          </div>
        )}

        {state.plan === "amritbaal" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">Amritbaal Features</h5>
            <p>• <strong>Child Wealth Plan:</strong> Designed for child education/marriage funding (ages 0-12).</p>
            <p>• <strong>High Guaranteed Additions:</strong> Fixed rate of **₹80 per ₹1,000 Sum Assured per year** added to the corpus.</p>
            <p>• <strong>Flexible Terms:</strong> Choose PPT of 5, 6, or 7 years with policy term up to 25 years.</p>
          </div>
        )}

        {state.plan === "bimaJyoti" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">Bima Jyoti Features</h5>
            <p>• <strong>Guaranteed Savings:</strong> High-yield endowment plan offering a guaranteed addition of **₹50 per ₹1,000 Sum Assured per year**.</p>
            <p>• <strong>Short Premium Term:</strong> PPT is fixed at exactly `Policy Term - 5` years.</p>
            <p>• <strong>Dual Protection:</strong> Full life insurance cover combined with steady guaranteed corpus growth.</p>
          </div>
        )}

        {state.plan === "singlePremiumEndowment" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">Single Premium Endowment Features</h5>
            <p>• <strong>One-time Investment:</strong> Pay premium once at launch. Zero future premium liabilities.</p>
            <p>• <strong>Full Savings + Protection:</strong> Enjoy standard endowment growth benefits and full death coverage throughout the term.</p>
            <p>• <strong>Reversionary Bonuses:</strong> Eligible for annual revisionary bonuses declared by LIC.</p>
          </div>
        )}

        {state.plan === "childrenMoneyBack" && (
          <div className="rounded-xl border border-[hsl(222,68%,22%)]/15 bg-[hsl(222,68%,98%)] p-4 text-xs text-[hsl(222,68%,25%)] space-y-1">
            <h5 className="font-bold uppercase tracking-wider text-[hsl(222,68%,22%)] mb-1 text-[10px]">New Children's Money Back Features</h5>
            <p>• <strong>Educational Milestones Payouts:</strong> Pays survival benefits equal to **20% of Sum Assured** when child completes age 18, 20, and 22.</p>
            <p>• <strong>Maturity at 25:</strong> remaining **40% of Sum Assured + accrued bonuses** paid at child completion of 25 years.</p>
            <p>• <strong>PPT to 25:</strong> Premium paying term is equal to child term (`25 - Age`).</p>
          </div>
        )}
      </div>

      <ResultCard
        brand="LIC"
        rows={rows}
        chart={
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={result.yearlyBreakdown}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="year" fontSize={11} />
              <YAxis fontSize={11} tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} />
              <Tooltip formatter={(v: number) => `₹ ${formatINR(v)}`} labelFormatter={(l) => `Year ${l}`} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="invested" stroke="hsl(217, 71%, 45%)" strokeWidth={2} name="Total Paid" dot={false} />
              <Line type="monotone" dataKey="value" stroke="hsl(43, 76%, 47%)" strokeWidth={3} name={state.plan === "term" ? "Insurance Cover" : "Projected Value"} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        }
        disclaimer="Indicative only. Actual LIC premium and bonus vary by plan option, rider selection and underwriting."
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