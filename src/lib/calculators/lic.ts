// LIC premium & maturity indicative calculator
// Indicative only; actual premium as per LIC official quote.

export type LICPlan =
  | "endowment"
  | "term"
  | "moneyback"
  | "jeevanLabh"
  | "jeevanUtsav"
  | "jeevanSathi"
  | "jeevanAnand"
  | "jeevanLakshya"
  | "jeevanUmang"
  | "jeevanTarun"
  | "jeevanShanti"
  | "jeevanAzad"
  | "indexPlus"
  | "saralPension"
  | "jeevanUtsavSingle"
  | "jeevanSathiSingle"
  | "bimaLakshmi"
  | "amritbaal"
  | "bimaJyoti"
  | "singlePremiumEndowment"
  | "childrenMoneyBack";

export interface LICInput {
  age: number;
  sumAssured: number;
  policyTerm: number;
  premiumPayingTerm: number;
  plan: LICPlan;
}

export interface LICResult {
  annualPremium: number;
  monthlyPremium: number;
  totalPremium: number;
  maturityValue: number;
  netGain: number;
  bonusAmount: number;
  yearlyBreakdown: { year: number; invested: number; value: number }[];
}

export const LIC_AGE_LIMITS: Record<LICPlan, { min: number; max: number }> = {
  endowment: { min: 8, max: 55 },
  term: { min: 18, max: 65 },
  moneyback: { min: 13, max: 50 },
  jeevanLabh: { min: 8, max: 59 },
  jeevanUtsav: { min: 0, max: 65 },
  jeevanUtsavSingle: { min: 0, max: 65 },
  jeevanSathi: { min: 18, max: 50 },
  jeevanSathiSingle: { min: 18, max: 50 },
  jeevanAnand: { min: 18, max: 50 },
  jeevanLakshya: { min: 18, max: 50 },
  jeevanUmang: { min: 0, max: 55 },
  jeevanTarun: { min: 0, max: 12 },
  jeevanShanti: { min: 30, max: 79 },
  jeevanAzad: { min: 0, max: 50 },
  indexPlus: { min: 0, max: 60 },
  saralPension: { min: 40, max: 80 },
  bimaLakshmi: { min: 18, max: 55 },
  amritbaal: { min: 0, max: 12 },
  bimaJyoti: { min: 1, max: 60 },
  singlePremiumEndowment: { min: 0, max: 65 },
  childrenMoneyBack: { min: 0, max: 12 },
};

// Base premium rate per ₹1000 SA — indicative averages by plan & age band.
const BASE_RATES: Record<LICPlan, { max: number; rate: number }[]> = {
  endowment: [
    { max: 25, rate: 42 },
    { max: 35, rate: 48 },
    { max: 45, rate: 58 },
    { max: 55, rate: 74 },
    { max: 65, rate: 95 },
  ],
  term: [
    { max: 25, rate: 3.2 },
    { max: 35, rate: 4.5 },
    { max: 45, rate: 8.5 },
    { max: 55, rate: 16 },
    { max: 65, rate: 28 },
  ],
  moneyback: [
    { max: 25, rate: 55 },
    { max: 35, rate: 62 },
    { max: 45, rate: 74 },
    { max: 55, rate: 92 },
    { max: 65, rate: 115 },
  ],
  jeevanLabh: [
    { max: 25, rate: 50 },
    { max: 35, rate: 56 },
    { max: 45, rate: 68 },
    { max: 55, rate: 85 },
    { max: 65, rate: 108 },
  ],
  jeevanUtsav: [
    { max: 25, rate: 58 },
    { max: 35, rate: 65 },
    { max: 45, rate: 76 },
    { max: 55, rate: 92 },
    { max: 65, rate: 112 },
  ],
  jeevanSathi: [
    { max: 25, rate: 52 },
    { max: 35, rate: 60 },
    { max: 45, rate: 72 },
    { max: 55, rate: 88 },
    { max: 65, rate: 110 },
  ],
  jeevanAnand: [
    { max: 25, rate: 45 },
    { max: 35, rate: 50 },
    { max: 45, rate: 60 },
    { max: 55, rate: 76 },
    { max: 65, rate: 98 },
  ],
  jeevanLakshya: [
    { max: 25, rate: 43 },
    { max: 35, rate: 49 },
    { max: 45, rate: 59 },
    { max: 55, rate: 75 },
    { max: 65, rate: 96 },
  ],
  jeevanUmang: [
    { max: 25, rate: 52 },
    { max: 35, rate: 60 },
    { max: 45, rate: 72 },
    { max: 55, rate: 88 },
    { max: 65, rate: 110 },
  ],
  jeevanTarun: [
    { max: 5, rate: 40 },
    { max: 12, rate: 45 },
    { max: 65, rate: 50 },
  ],
  jeevanShanti: [
    { max: 100, rate: 1000 },
  ],
  jeevanAzad: [
    { max: 25, rate: 30 },
    { max: 35, rate: 34 },
    { max: 45, rate: 42 },
    { max: 55, rate: 56 },
    { max: 65, rate: 75 },
  ],
  indexPlus: [
    { max: 25, rate: 45 },
    { max: 35, rate: 50 },
    { max: 45, rate: 60 },
    { max: 55, rate: 75 },
    { max: 65, rate: 95 },
  ],
  saralPension: [
    { max: 100, rate: 1000 },
  ],
  jeevanUtsavSingle: [
    { max: 100, rate: 1000 },
  ],
  jeevanSathiSingle: [
    { max: 100, rate: 1000 },
  ],
  bimaLakshmi: [
    { max: 25, rate: 46 },
    { max: 35, rate: 52 },
    { max: 45, rate: 64 },
    { max: 55, rate: 80 },
    { max: 65, rate: 102 },
  ],
  amritbaal: [
    { max: 5, rate: 145 },
    { max: 12, rate: 152 },
  ],
  bimaJyoti: [
    { max: 25, rate: 70 },
    { max: 35, rate: 78 },
    { max: 45, rate: 90 },
    { max: 55, rate: 108 },
    { max: 65, rate: 130 },
  ],
  singlePremiumEndowment: [
    { max: 100, rate: 1000 },
  ],
  childrenMoneyBack: [
    { max: 5, rate: 40 },
    { max: 12, rate: 45 },
  ],
};

// Term adjustment factor (longer PPT → slightly lower rate/yr)
function termFactor(term: number) {
  if (term <= 10) return 1.15;
  if (term <= 15) return 1.05;
  if (term <= 20) return 1.0;
  if (term <= 25) return 0.95;
  return 0.9;
}

function baseRate(plan: LICPlan, age: number) {
  const bands = BASE_RATES[plan];
  return (bands.find((b) => age <= b.max) ?? bands[bands.length - 1]).rate;
}

export const LIC_PLAN_LABELS: Record<LICPlan, string> = {
  endowment: "New Endowment Plan (Plan 714)",
  term: "Term Insurance (Tech-Term)",
  moneyback: "New Money Back Plan (Plan 720/721)",
  jeevanLabh: "Jeevan Labh (Plan 736)",
  jeevanUtsav: "Jeevan Utsav (Plan 771)",
  jeevanSathi: "New Jeevan Sathi (Plan 889)",
  jeevanAnand: "New Jeevan Anand (Plan 715)",
  jeevanLakshya: "Jeevan Lakshya (Plan 733)",
  jeevanUmang: "Jeevan Umang (Plan 745)",
  jeevanTarun: "Jeevan Tarun (Plan 734)",
  jeevanShanti: "New Jeevan Shanti (Plan 758)",
  jeevanAzad: "Jeevan Azad (Plan 868)",
  indexPlus: "LIC Index Plus (Plan 873 ULIP)",
  saralPension: "Saral Pension (Plan 862)",
  jeevanUtsavSingle: "Jeevan Utsav Single (Plan 883)",
  jeevanSathiSingle: "New Jeevan Sathi Single (Plan 888)",
  bimaLakshmi: "Bima Lakshmi (Plan 881)",
  amritbaal: "Amritbaal (Plan 774)",
  bimaJyoti: "Bima Jyoti (Plan 760)",
  singlePremiumEndowment: "Single Premium Endowment (Plan 717)",
  childrenMoneyBack: "New Children's Money Back (Plan 732)",
};

export function calculateLIC(input: LICInput): LICResult {
  const { age, sumAssured, policyTerm, premiumPayingTerm, plan } = input;
  const rate = baseRate(plan, age) * termFactor(policyTerm);
  const isSingle = ["jeevanShanti", "saralPension", "jeevanUtsavSingle", "jeevanSathiSingle", "singlePremiumEndowment"].includes(plan);
  const basePremium = plan === "singlePremiumEndowment" ? sumAssured * 0.45 : (isSingle ? sumAssured : (sumAssured * rate) / 1000);
  
  // GST: 4.5% Y1, 2.25% Y2+ blended over PPT. For Single Premium plans, GST is 1.8%
  const gstBlend = isSingle ? 0.018 : (premiumPayingTerm <= 1 ? 0.045 : (0.045 + 0.0225 * (premiumPayingTerm - 1)) / premiumPayingTerm);
  const annualPremium = Math.round(basePremium * (1 + gstBlend));
  const monthlyPremium = Math.round(annualPremium / 12);
  const totalPremium = isSingle ? annualPremium : annualPremium * premiumPayingTerm;

  let bonusAmount = 0;
  let maturityValue = 0;

  if (plan === "term") {
    bonusAmount = 0;
    maturityValue = 0;
  } else if (plan === "jeevanUtsav") {
    bonusAmount = Math.round((sumAssured / 1000) * 40 * premiumPayingTerm);
    const survivalYears = Math.max(0, policyTerm - (premiumPayingTerm + 2));
    const totalSurvivalBenefits = Math.round(sumAssured * 0.10 * survivalYears);
    maturityValue = sumAssured + bonusAmount + totalSurvivalBenefits;
  } else if (plan === "jeevanUtsavSingle") {
    // Single premium version: GA accrued over first 15 years
    bonusAmount = Math.round((sumAssured / 1000) * 40 * 15);
    const survivalYears = Math.max(0, policyTerm - 2);
    const totalSurvivalBenefits = Math.round(sumAssured * 0.10 * survivalYears);
    maturityValue = sumAssured + bonusAmount + totalSurvivalBenefits;
  } else if (plan === "jeevanSathi") {
    bonusAmount = Math.round(0.07 * annualPremium * policyTerm);
    maturityValue = sumAssured + bonusAmount;
  } else if (plan === "jeevanSathiSingle") {
    bonusAmount = Math.round(0.07 * annualPremium * policyTerm);
    maturityValue = sumAssured + bonusAmount;
  } else if (plan === "jeevanAnand") {
    bonusAmount = Math.round((sumAssured / 1000) * 45 * policyTerm);
    maturityValue = sumAssured + bonusAmount;
  } else if (plan === "jeevanLakshya") {
    bonusAmount = Math.round((sumAssured / 1000) * 46 * policyTerm);
    maturityValue = sumAssured + bonusAmount;
  } else if (plan === "jeevanUmang") {
    bonusAmount = Math.round((sumAssured / 1000) * 48 * premiumPayingTerm);
    const survivalYears = Math.max(0, policyTerm - premiumPayingTerm);
    const totalSurvivalBenefits = Math.round(sumAssured * 0.08 * survivalYears);
    maturityValue = sumAssured + bonusAmount + totalSurvivalBenefits;
  } else if (plan === "jeevanTarun") {
    bonusAmount = Math.round((sumAssured / 1000) * 42 * policyTerm);
    maturityValue = sumAssured + bonusAmount;
  } else if (plan === "jeevanShanti") {
    const annuityRate = 0.055 + (policyTerm * 0.0035);
    const annualAnnuity = Math.round(sumAssured * annuityRate);
    bonusAmount = annualAnnuity;
    maturityValue = sumAssured + annualAnnuity * policyTerm;
  } else if (plan === "jeevanAzad") {
    bonusAmount = Math.round((sumAssured / 1000) * 15 * policyTerm);
    maturityValue = sumAssured + bonusAmount;
  } else if (plan === "indexPlus") {
    let corpus = 0;
    for (let y = 1; y <= policyTerm; y++) {
      corpus = (corpus + annualPremium) * 1.10;
    }
    maturityValue = Math.round(corpus);
    bonusAmount = Math.round(maturityValue - totalPremium);
  } else if (plan === "saralPension") {
    const annualAnnuity = Math.round(sumAssured * 0.06);
    bonusAmount = annualAnnuity;
    maturityValue = sumAssured + annualAnnuity * policyTerm;
  } else if (plan === "bimaLakshmi") {
    // Guaranteed addition ₹40 per 1000 SA
    bonusAmount = Math.round((sumAssured / 1000) * 40 * policyTerm);
    const survivalBenefits = Math.round(sumAssured * 0.15 * 2);
    maturityValue = sumAssured + bonusAmount - survivalBenefits;
  } else if (plan === "amritbaal") {
    // Guaranteed addition ₹80 per 1000 SA
    bonusAmount = Math.round((sumAssured / 1000) * 80 * policyTerm);
    maturityValue = sumAssured + bonusAmount;
  } else if (plan === "bimaJyoti") {
    // Guaranteed addition ₹50 per 1000 SA
    bonusAmount = Math.round((sumAssured / 1000) * 50 * policyTerm);
    maturityValue = sumAssured + bonusAmount;
  } else if (plan === "singlePremiumEndowment") {
    bonusAmount = Math.round((sumAssured / 1000) * 48 * policyTerm);
    maturityValue = sumAssured + bonusAmount;
  } else if (plan === "childrenMoneyBack") {
    bonusAmount = Math.round((sumAssured / 1000) * 42 * policyTerm);
    let survivalPaid = 0;
    if (age <= 18) survivalPaid += sumAssured * 0.20;
    if (age <= 20) survivalPaid += sumAssured * 0.20;
    if (age <= 22) survivalPaid += sumAssured * 0.20;
    maturityValue = sumAssured + bonusAmount - Math.round(survivalPaid);
  } else {
    const bonusPerK = plan === "moneyback" ? 42 : plan === "jeevanLabh" ? 50 : 48;
    bonusAmount = Math.round((sumAssured / 1000) * bonusPerK * policyTerm);
    maturityValue = sumAssured + bonusAmount;
  }

  const netGain = maturityValue - totalPremium;

  // Compute yearly projection breakdown
  const yearlyBreakdown: { year: number; invested: number; value: number }[] = [];
  let runningCorpus = 0;
  for (let y = 1; y <= policyTerm; y++) {
    const invested = isSingle ? annualPremium : (y <= premiumPayingTerm ? annualPremium * y : annualPremium * premiumPayingTerm);

    let value = 0;
    if (plan === "term") {
      value = sumAssured;
    } else if (plan === "jeevanUtsav") {
      const activeGuaranteedAdditions = Math.round((sumAssured / 1000) * 40 * Math.min(y, premiumPayingTerm));
      const survivalYears = Math.max(0, y - (premiumPayingTerm + 2));
      const activeSurvivalBenefits = Math.round(sumAssured * 0.10 * survivalYears);
      value = sumAssured + activeGuaranteedAdditions + activeSurvivalBenefits;
    } else if (plan === "jeevanUtsavSingle") {
      const activeGuaranteedAdditions = Math.round((sumAssured / 1000) * 40 * Math.min(y, 15));
      const survivalYears = Math.max(0, y - 2);
      const activeSurvivalBenefits = Math.round(sumAssured * 0.10 * survivalYears);
      value = sumAssured + activeGuaranteedAdditions + activeSurvivalBenefits;
    } else if (plan === "jeevanSathi" || plan === "jeevanSathiSingle") {
      value = sumAssured + Math.round(0.07 * annualPremium * y);
    } else if (plan === "jeevanAnand") {
      value = sumAssured + Math.round((sumAssured / 1000) * 45 * y);
    } else if (plan === "jeevanLakshya") {
      value = sumAssured + Math.round((sumAssured / 1000) * 46 * y);
    } else if (plan === "jeevanUmang") {
      if (y <= premiumPayingTerm) {
        value = sumAssured + Math.round((sumAssured / 1000) * 48 * y);
      } else {
        const activeSurvivalBenefits = Math.round(sumAssured * 0.08 * (y - premiumPayingTerm));
        value = sumAssured + Math.round((sumAssured / 1000) * 48 * premiumPayingTerm) + activeSurvivalBenefits;
      }
    } else if (plan === "jeevanTarun") {
      value = sumAssured + Math.round((sumAssured / 1000) * 42 * y);
    } else if (plan === "jeevanShanti") {
      const annuityRate = 0.055 + (policyTerm * 0.0035);
      const annualAnnuity = Math.round(sumAssured * annuityRate);
      value = sumAssured + annualAnnuity * y;
    } else if (plan === "jeevanAzad") {
      value = sumAssured + Math.round((sumAssured / 1000) * 15 * y);
    } else if (plan === "indexPlus") {
      runningCorpus = (runningCorpus + annualPremium) * 1.10;
      value = Math.round(runningCorpus);
    } else if (plan === "saralPension") {
      value = sumAssured + Math.round(sumAssured * 0.06 * y);
    } else if (plan === "bimaLakshmi") {
      const activeGuaranteedAdditions = Math.round((sumAssured / 1000) * 40 * y);
      let survivalPaid = 0;
      if (y >= policyTerm - 4) survivalPaid += Math.round(sumAssured * 0.15);
      if (y >= policyTerm - 2) survivalPaid += Math.round(sumAssured * 0.15);
      value = sumAssured + activeGuaranteedAdditions - survivalPaid;
    } else if (plan === "amritbaal") {
      value = sumAssured + Math.round((sumAssured / 1000) * 80 * y);
    } else if (plan === "bimaJyoti") {
      value = sumAssured + Math.round((sumAssured / 1000) * 50 * y);
    } else if (plan === "singlePremiumEndowment") {
      value = sumAssured + Math.round((sumAssured / 1000) * 48 * y);
    } else if (plan === "childrenMoneyBack") {
      const activeGuaranteedAdditions = Math.round((sumAssured / 1000) * 42 * y);
      let survivalPaid = 0;
      if (y >= 18 - age) survivalPaid += Math.round(sumAssured * 0.20);
      if (y >= 20 - age) survivalPaid += Math.round(sumAssured * 0.20);
      if (y >= 22 - age) survivalPaid += Math.round(sumAssured * 0.20);
      value = sumAssured + activeGuaranteedAdditions - survivalPaid;
    } else {
      const bonusPerK = plan === "moneyback" ? 42 : plan === "jeevanLabh" ? 50 : 48;
      value = sumAssured + Math.round((sumAssured / 1000) * bonusPerK * y);
    }

    yearlyBreakdown.push({ year: y, invested, value });
  }

  return { annualPremium, monthlyPremium, totalPremium, maturityValue, netGain, bonusAmount, yearlyBreakdown };
}