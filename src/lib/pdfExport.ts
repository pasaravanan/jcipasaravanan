import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatINR } from "./whatsappShare";
import { robotoBase64, robotoBoldBase64 } from "./pdfFonts";

export interface PDFPayload {
  title: string;
  brand: "LIC" | "UTI" | "Star Health";
  inputs: { label: string; value: string | number }[];
  results: { label: string; value: string | number; highlight?: boolean }[];
  disclaimer: string;
  yearlyBreakdown?: { year: number; invested: number; value: number }[];
}

const NAVY: [number, number, number] = [17, 43, 92];
const GOLD: [number, number, number] = [201, 162, 39];

export interface PlanDetails {
  summary: string;
  features: string[];
}

function getPlanDetails(brand: string, title: string): PlanDetails | null {
  if (brand !== "LIC") return null;
  const t = title.toLowerCase();

  if (t.includes("anand")) {
    return {
      summary: "New Jeevan Anand (Plan 915) is a highly popular double-benefit endowment plan offering both financial savings and lifelong risk cover.",
      features: [
        "Maturity Benefit: Pays Sum Assured + accrued Simple Reversionary Bonuses + Final Additional Bonus.",
        "Lifelong Risk Cover: Life insurance coverage of 100% Sum Assured remains active for life, completely free of charge, even after collecting maturity benefits.",
        "Tax Benefits: Premiums paid are deductible under Section 80C, and maturity payouts are completely tax-exempt under Section 10(10D)."
      ]
    };
  }
  if (t.includes("lakshya")) {
    return {
      summary: "Jeevan Lakshya (Plan 933) is an educational and family protection plan designed to secure child future milestones even in the parent's absence.",
      features: [
        "Premium Waiver Benefit: In case of policyholder's demise, all future premium payments are fully waived.",
        "Annual Family Income: Nominee receives 10% of Sum Assured every single year from death until policy maturity.",
        "Full Maturity Guarantee: Full maturity value (110% of Sum Assured + accrued bonuses) is paid at maturity as originally planned."
      ]
    };
  }
  if (t.includes("umang")) {
    return {
      summary: "Jeevan Umang (Plan 945) is a guaranteed whole-life survival income plan that acts as a secure asset compounding tax-free returns for life.",
      features: [
        "Guaranteed Cash Back: Pays a guaranteed annual survival benefit equal to 8% of Sum Assured starting immediately after PPT for life.",
        "Whole-Life Risk Cover: Life coverage is active up to age 100.",
        "Maturity Payout: Pays Sum Assured + high accumulated bonuses upon completion of age 100, or to nominees upon demise."
      ]
    };
  }
  if (t.includes("utsav")) {
    if (t.includes("single")) {
      return {
        summary: "Jeevan Utsav Single Premium (Plan 883) is a single-premium whole life plan launched in 2026, offering guaranteed lifetime income on a single deposit.",
        features: [
          "One-time Deposit: No recurring premium liabilities. Full life cover active with a single lumpsum premium payment.",
          "Guaranteed Additions: High guaranteed additions of ₹40 per ₹1,000 Sum Assured added every year for the first 15 years.",
          "Guaranteed Annual Income: Pays 10% of Sum Assured annually starting from policy year 3 onwards for life."
        ]
      };
    }
    return {
      summary: "Jeevan Utsav (Plan 771) is a limited premium paying whole life plan offering high guaranteed additions and lifetime cash flow benefits.",
      features: [
        "High Compounding Additions: Accumulates guaranteed additions at a rate of ₹40 per ₹1,000 Sum Assured annually during PPT.",
        "Guaranteed Annual Income: Pays 10% of Sum Assured every single year starting from 2 years after the end of PPT for life.",
        "Flexibility: Offers options for Regular Income or Flexi Income (where payouts accumulate with attractive interest rates)."
      ]
    };
  }
  if (t.includes("sathi")) {
    if (t.includes("single")) {
      return {
        summary: "New Jeevan Sathi Single Premium (Plan 888) is a joint-life single premium plan providing immediate financial security for both husband and wife.",
        features: [
          "Joint-Life Protection: Covers both spouses under a single policy cover with a single lumpsum deposit.",
          "Guaranteed Additions: Earns a high guaranteed addition of 7% of the single premium paid, added annually to the policy corpus.",
          "Maturity Payout: Payout of Sum Assured + high accumulated additions paid to the survivor at maturity."
        ]
      };
    }
    return {
      summary: "New Jeevan Sathi (Plan 889) is a limited premium joint-life savings plan designed specifically for married couples.",
      features: [
        "Unified Joint Life Cover: Offers dual protection covering both husband and wife.",
        "Premium Waiver Benefit: Upon first death during PPT, all future premium payments are completely waived, and cover continues for the survivor.",
        "Accrued Additions: Earns guaranteed additions of 7% of annual premiums paid, added to the savings corpus every year."
      ]
    };
  }
  if (t.includes("tarun")) {
    return {
      summary: "Jeevan Tarun (Plan 734) is an educational savings plan designed for kids aged 0 to 12 years to secure university and career milestones.",
      features: [
        "Short Premium Paying Term: Premiums are paid only until the child completes age 20 (policy term runs until age 25).",
        "Survival Payout Options: Option to receive 15% of Sum Assured annually as educational cashbacks from child ages 20 to 24.",
        "Maturity Payout: Pays remaining Sum Assured + simple reversionary bonuses when the child completes 25 years."
      ]
    };
  }
  if (t.includes("shanti")) {
    return {
      summary: "New Jeevan Shanti (Plan 758) is a single-premium deferred annuity pension plan providing a guaranteed lifelong regular income.",
      features: [
        "Flexible Deferment: Choose a waiting period from 1 to 12 years to significantly increase your monthly/annual pension rates.",
        "Guaranteed High Pension: Lock in current high interest rates for a guaranteed lifelong annuity payout (pension).",
        "Capital Refund Option: Choice of Joint Life or Single Life annuity with 100% refund of purchase price to nominees upon demise."
      ]
    };
  }
  if (t.includes("azad")) {
    return {
      summary: "Jeevan Azad (Plan 868) is a limited-premium paying endowment plan designed to provide high-value protection at low premium rates.",
      features: [
        "Short Premium Term: Premium Paying Term (PPT) is fixed at exactly 8 years less than the Policy Term (e.g. pay only 12 years for 20-year term).",
        "Guaranteed Additions: Accumulates fixed guaranteed benefits accrued and paid out at maturity.",
        "Affordable Protection: High-value life cover combined with savings benefits at highly competitive pricing."
      ]
    };
  }
  if (t.includes("index")) {
    return {
      summary: "LIC Index Plus (Plan 873) is a unit-linked, market-linked savings plan compounding premiums directly in leading stock indices.",
      features: [
        "Nifty Index Investing: Compounds your premium investments in Nifty 50 or Nifty 100 index funds for maximum long-term growth.",
        "Dual Advantage: Direct equity index growth combined with standard life insurance coverage.",
        "Liquidity: Allows tax-free partial withdrawals after completing 5 policy years."
      ]
    };
  }
  if (t.includes("saral")) {
    return {
      summary: "Saral Pension (Plan 862) is a single-premium immediate annuity plan providing regular guaranteed income immediately.",
      features: [
        "Immediate Payout: Pension payments start immediately from the next month/quarter after making the single lumpsum deposit.",
        "Lifetime Guarantee: Annuity rate is fixed at entry (approx. 6% p.a.) and remains guaranteed for the lifetime of the policyholder.",
        "100% Capital Refund: Purchase price is fully refunded to the spouse or nominees upon the demise of the annuitant."
      ]
    };
  }
  if (t.includes("lakshmi")) {
    return {
      summary: "Bima Lakshmi (Plan 881) is a savings and protection plan designed exclusively for women, combining money-back features with growth.",
      features: [
        "Female Exclusive Benefits: Higher bonus rates and lower premium rates reserved exclusively for female applicants.",
        "Double Money Back: Pays guaranteed survival benefits equal to 15% of Sum Assured at Term-4 and Term-2 years.",
        "Short Premium Paying Term: Pay premiums for a term shorter by 4 years than the Policy Term."
      ]
    };
  }
  if (t.includes("amritbaal")) {
    return {
      summary: "Amritbaal (Plan 774) is a premium child wealth creation plan offering unmatched guaranteed additions for children ages 0 to 12.",
      features: [
        "Unrivaled Guaranteed Additions: Earns a guaranteed addition of **₹80 per ₹1,000 Sum Assured** added to the corpus every single year.",
        "High Wealth compounding: Capital accumulates rapidly over policy terms up to 25 years to fund college or business setups.",
        "Premium Waiver Option: Add-on rider ensures child's future is secure even if the proposer passes away during PPT."
      ]
    };
  }
  if (t.includes("jyoti")) {
    return {
      summary: "Bima Jyoti (Plan 760) is an endowment savings plan with high guaranteed additions and a shorter premium term.",
      features: [
        "High Guaranteed Additions: Earns guaranteed additions of **₹50 per ₹1,000 Sum Assured** added to the corpus every year.",
        "Short Premium Paying Term: Pay premiums for a term shorter by 5 years than the Policy Term (PPT = Term - 5).",
        "Steady Protection: Full life cover active throughout the policy term alongside steady guaranteed growth."
      ]
    };
  }
  if (t.includes("717") || t.includes("single premium endowment")) {
    return {
      summary: "Single Premium Endowment (Plan 717) is a lump-sum investment plan offering excellent compound growth and protection benefits.",
      features: [
        "Lump-sum Growth: Invest once to build a high-value retirement or education corpus with LIC's reversionary bonuses.",
        "Tax Benefits: Section 80C and Section 10(10D) tax benefits on the lumpsum investment and maturity payout.",
        "Maturity Payout: Receives Sum Assured + high revisionary bonuses accumulated over the term."
      ]
    };
  }
  if (t.includes("732") || t.includes("children's money back")) {
    return {
      summary: "New Children's Money Back (Plan 732) is a specialized child survival benefit plan matching educational milestones.",
      features: [
        "Milestone Cashbacks: Pays guaranteed survival payouts equal to 20% of Sum Assured when child completes ages 18, 20, and 22.",
        "Maturity Payout: Pays remaining 40% of Sum Assured + simple reversionary bonuses when the child completes 25 years.",
        "PPT to Age 25: Premium paying term runs until the child completes 25 years of age."
      ]
    };
  }
  if (t.includes("cancer") || t.includes("908")) {
    return {
      summary: "LIC's New Cancer Cover (Plan 908) is a non-participating pure-risk health plan providing dedicated financial protection upon diagnosis of covered cancer stages.",
      features: [
        "Stage-Based Benefit: Covers early and major stage cancer diagnoses per official policy terms.",
        "Complements Health Insurance: Helps support non-hospitalization and recovery expenses.",
        "Verify Official Brochure: Confirm latest UIN, waiting periods, and exclusions on licindia.in."
      ]
    };
  }
  if (t.includes("health shield") || t.includes("907")) {
    return {
      summary: "LIC's Health Shield (Plan 907) is a non-participating fixed-benefit family health plan.",
      features: [
        "Fixed-Benefit Payouts: Pays defined benefit amounts per official plan schedule independent of actual hospital bills.",
        "Family Coverage: Designed for individual or family health protection planning.",
        "Verify Official Brochure: Confirm UIN 512N369V01, waiting periods, and covered procedures on licindia.in."
      ]
    };
  }
  if (t.includes("dhara") || t.includes("892")) {
    return {
      summary: "LIC's New Jeevan Dhara-II (Plan 892) is a non-participating deferred annuity pension plan for retirement income.",
      features: [
        "Flexible Deferment: Align guaranteed pension payouts with your retirement milestone.",
        "Annuity Options: Regular lifelong pension options locked at inception.",
        "Verify Official Brochure: Confirm latest annuity rates and eligibility on licindia.in."
      ]
    };
  }
  if (t.includes("raksha") || t.includes("894")) {
    return {
      summary: "LIC's Jeevan Raksha (Plan 894) is a non-participating pure-risk term insurance plan focused on family protection.",
      features: [
        "Pure Risk Protection: Safeguards dependents financially against income loss.",
        "Flexible Cover: Structured term protection tailored to breadwinners.",
        "Verify Official Brochure: Confirm exact rates, riders, and eligibility on licindia.in."
      ]
    };
  }
  if (t.includes("platinum") || t.includes("770")) {
    return {
      summary: "LIC's Bima Platinum (Plan 770) is a non-participating limited-premium savings plan.",
      features: [
        "Limited Premium Term: Shorter payment commitment with longer life cover.",
        "Savings + Protection: Structured long-term family financial planning.",
        "Verify Official Brochure: Confirm exact guaranteed benefits and terms on licindia.in."
      ]
    };
  }
  if (t.includes("890") || t.includes("new bima jyoti")) {
    return {
      summary: "LIC's New Bima Jyoti (Plan 890) is the updated limited-premium savings endowment plan.",
      features: [
        "Predictable Savings: Structured additions with disciplined long-term accumulation.",
        "Family Risk Cover: Active protection throughout the policy duration.",
        "Verify Official Brochure: Confirm latest addition rates and UIN on licindia.in."
      ]
    };
  }

  // Fallback for standard endowment/moneyback plans
  const planLabel = t.includes("moneyback") ? "Money Back" : t.includes("labh") ? "Jeevan Labh" : "Endowment Assurance";
  const rateLabel = t.includes("moneyback") ? "₹42" : t.includes("labh") ? "₹50" : "₹48";
  return {
    summary: `LIC ${planLabel} is a savings-oriented protection plan designed to build a secure long-term capital fund.`,
    features: [
      `Earnings: Accrues attractive reversionary bonuses (approx. ${rateLabel} per ₹1,000 SA) declared annually by LIC.`,
      "Life Insurance Cover: Full Sum Assured paid to nominees in case of demise during the term.",
      "Maturity Guarantee: Maturity value (Sum Assured + accrued bonuses) is paid at policy completion."
    ]
  };
}

export function downloadCalculatorPDF(p: PDFPayload) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  
  // Register Roboto Fonts for local character support
  doc.addFileToVFS("Roboto-Regular.ttf", robotoBase64);
  doc.addFont("Roboto-Regular.ttf", "Roboto", "normal");
  doc.addFileToVFS("Roboto-Bold.ttf", robotoBoldBase64);
  doc.addFont("Roboto-Bold.ttf", "Roboto", "bold");
  
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // 1. Sleek corporate top border
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageW, 8, "F");
  doc.setFillColor(...GOLD);
  doc.rect(0, 8, pageW, 3, "F");

  // 2. Letterhead Branding
  doc.setTextColor(...NAVY);
  doc.setFont("Roboto", "bold");
  doc.setFontSize(15);
  doc.text("JC.HGF.PA.SARAVANAN", 40, 36);
  
  doc.setFont("Roboto", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 110, 120);
  doc.text("Financial Consultant  |  HRD Trainer", 40, 48);
  doc.text("LIC of India  |  UTI Mutual Fund  |  Star Health Insurance", 40, 58);

  // Right-aligned header contact info
  doc.setFontSize(8);
  doc.setTextColor(80, 90, 100);
  doc.text("+91 7010105335", pageW - 40, 34, { align: "right" });
  doc.text("+91 9842362462 (WhatsApp)", pageW - 40, 45, { align: "right" });
  doc.text("pasaravananlic@gmail.com", pageW - 40, 56, { align: "right" });

  // Elegant divider lines below header
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(1.5);
  doc.line(40, 68, pageW - 40, 68);
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.5);
  doc.line(40, 71, pageW - 40, 71);

  // 3. Document Title
  doc.setTextColor(...NAVY);
  doc.setFont("Roboto", "bold");
  doc.setFontSize(13);
  doc.text(p.title, 40, 102);
  
  doc.setFont("Roboto", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(120, 120, 120);
  doc.text(`Authorized Advisory  |  Issued on ${new Date().toLocaleDateString("en-IN")}`, 40, 116);

  // 4. Highlight Callout Card (Top Right)
  const highlightResult = p.results.find((r) => r.highlight);
  if (highlightResult) {
    const cardX = pageW - 240;
    const cardY = 82;
    const cardW = 200;
    const cardH = 46;

    // Background card fill
    doc.setFillColor(254, 250, 238); // light cream gold
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.75);
    doc.roundedRect(cardX, cardY, cardW, cardH, 5, 5, "FD");

    // Title inside card
    doc.setTextColor(...NAVY);
    doc.setFont("Roboto", "bold");
    doc.setFontSize(7);
    doc.text(highlightResult.label.toUpperCase(), cardX + 12, cardY + 16);

    // Large currency inside card
    doc.setFont("Roboto", "bold");
    doc.setFontSize(12.5);
    const valText = typeof highlightResult.value === "number"
      ? `₹ ${formatINR(highlightResult.value)}`
      : String(highlightResult.value);
    doc.text(valText, cardX + 12, cardY + 34);
  }

  // 5. Inputs Table
  autoTable(doc, {
    startY: 140,
    head: [["Proposal Inputs", "Details"]],
    body: p.inputs.map((i) => [i.label, String(i.value)]),
    theme: "striped",
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: "bold", font: "Roboto", fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 4.5, font: "Roboto" },
    columnStyles: { 0: { cellWidth: 220 } },
  });

  // 6. Results Table
  const startY = (doc as any).lastAutoTable.finalY + 15;
  autoTable(doc, {
    startY,
    head: [["Benefit Breakdown", "Estimated Payouts"]],
    body: p.results.map((r) => [
      r.label,
      typeof r.value === "number" ? `₹ ${formatINR(r.value)}` : String(r.value),
    ]),
    theme: "striped",
    headStyles: { fillColor: GOLD, textColor: NAVY, fontStyle: "bold", font: "Roboto", fontSize: 9.5 },
    styles: { fontSize: 9, cellPadding: 5.5, font: "Roboto" },
    columnStyles: {
      0: { cellWidth: 220 },
      1: { fontStyle: "bold", font: "Roboto", textColor: NAVY },
    },
    didParseCell: (data) => {
      const row = p.results[data.row.index];
      if (row?.highlight && data.section === "body") {
        data.cell.styles.fillColor = [254, 250, 238];
        data.cell.styles.fontStyle = "bold";
      }
    },
  });

  let currentY = (doc as any).lastAutoTable.finalY + 15;

  // 7. Dynamic Plan Highlights Summary Card (Dynamic height calculation)
  const details = getPlanDetails(p.brand, p.title);
  if (details) {
    const wrappedSummary = doc.splitTextToSize(details.summary, pageW - 110);
    const summaryLines = wrappedSummary.length;
    
    const wrappedFeatures = details.features.map((f) => doc.splitTextToSize(`•  ${f}`, pageW - 110));
    const featureLinesCount = wrappedFeatures.reduce((acc, curr) => acc + curr.length, 0);
    
    // Dynamic height calculation:
    // Title padding (15pt) + Summary lines (summaryLines * 9.5) + gap (6pt) + Feature lines (featureLinesCount * 9.5) + bottom padding (10pt)
    const cardH = 22 + (summaryLines * 9.5) + 6 + (featureLinesCount * 9.5) + 10;

    doc.setFillColor(246, 248, 251); // cool grey/blue
    doc.setDrawColor(218, 224, 232);
    doc.setLineWidth(0.5);
    doc.roundedRect(40, currentY, pageW - 80, cardH, 4, 4, "FD");

    // Title inside card
    doc.setTextColor(...NAVY);
    doc.setFont("Roboto", "bold");
    doc.setFontSize(8);
    doc.text(`${p.title.toUpperCase()} - KEY PLAN BENEFITS`, 52, currentY + 14);

    // Summary Text inside card
    doc.setTextColor(50, 60, 70);
    doc.setFont("Roboto", "normal");
    doc.setFontSize(7.5);
    doc.text(wrappedSummary, 52, currentY + 25);

    // Features list inside card
    doc.setTextColor(80, 90, 100);
    let featY = currentY + 25 + (summaryLines * 9.5) + 5;
    wrappedFeatures.forEach((lines) => {
      doc.text(lines, 52, featY);
      featY += lines.length * 9.5;
    });
    
    currentY += cardH + 12;
  }

  // 8. Disclaimer
  doc.setFont("Roboto", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(130, 130, 130);
  const wrappedDiscl = doc.splitTextToSize(p.disclaimer, pageW - 80);
  doc.text(wrappedDiscl, 40, currentY);
  
  // 9. Signatures Block (Only if no projections are displayed, otherwise signatures go on page 2)
  if (!p.yearlyBreakdown || p.yearlyBreakdown.length === 0) {
    const sigY = pageH - 85;
    doc.setDrawColor(200, 204, 208);
    doc.setLineWidth(0.5);
    // Advisor Sign line
    doc.line(40, sigY, 180, sigY);
    // Client Sign line
    doc.line(pageW - 180, sigY, pageW - 40, sigY);

    doc.setTextColor(110, 115, 120);
    doc.setFont("Roboto", "normal");
    doc.setFontSize(7.5);
    doc.text("Consultant's Signature", 40, sigY + 10);
    doc.text("Client's Signature", pageW - 40, sigY + 10, { align: "right" });
  }

  // 10. Footer Band (Page 1)
  doc.setFillColor(...NAVY);
  doc.rect(0, pageH - 32, pageW, 32, "F");
  
  doc.setTextColor(255, 255, 255);
  doc.setFont("Roboto", "bold");
  doc.setFontSize(8.5);
  doc.text("Secure Your Family's Future Today", 40, pageH - 14);
  
  doc.setFont("Roboto", "normal");
  doc.setFontSize(7);
  doc.text("LIC Premium Point, Anantham Illam, 22, Besant Nagar, Karaikal – 609602", pageW - 40, pageH - 14, {
    align: "right",
  });

  // 11. Page 2: Cash Flow Projection Table
  if (p.yearlyBreakdown && p.yearlyBreakdown.length > 0) {
    doc.addPage();

    // Sleek corporate top border
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, pageW, 8, "F");
    doc.setFillColor(...GOLD);
    doc.rect(0, 8, pageW, 3, "F");

    // Letterhead Branding
    doc.setTextColor(...NAVY);
    doc.setFont("Roboto", "bold");
    doc.setFontSize(14);
    doc.text("JC.HGF.PA.SARAVANAN", 40, 36);
    
    doc.setFont("Roboto", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 110, 120);
    doc.text("Financial Illustration  |  Year-by-Year Cash Flow Projection", 40, 48);

    // Right header contact info
    doc.setFontSize(7.5);
    doc.setTextColor(110, 115, 120);
    doc.text("+91 7010105335  |  pasaravananlic@gmail.com", pageW - 40, 36, { align: "right" });
    doc.text("LIC Premium Point, Karaikal", pageW - 40, 48, { align: "right" });

    // Divider line below header
    doc.setDrawColor(...NAVY);
    doc.setLineWidth(1.0);
    doc.line(40, 56, pageW - 40, 56);

    // Page 2 Title
    doc.setTextColor(...NAVY);
    doc.setFont("Roboto", "bold");
    doc.setFontSize(11);
    doc.text(`${p.title.toUpperCase()} - CASH FLOW PROJECTION`, 40, 78);
    
    // Extract start age from proposal inputs
    const ageInput = p.inputs.find((i) => i.label.toLowerCase().includes("age"));
    const startAge = ageInput ? Number(ageInput.value) : 30;

    // Headers & body for the projection table
    const headers = p.brand === "LIC"
      ? ["Policy Year", "Age", "Cumulative Premiums Paid", "Estimated Life Cover Value"]
      : ["Year", "Age", "Cumulative Investment", "Projected Fund Valuation"];

    const bodyData = p.yearlyBreakdown.map((item) => [
      `Year ${item.year}`,
      `${startAge + item.year} yrs`,
      `₹ ${formatINR(item.invested)}`,
      `₹ ${formatINR(item.value)}`,
    ]);

    autoTable(doc, {
      startY: 94,
      head: [headers],
      body: bodyData,
      theme: "striped",
      headStyles: { fillColor: NAVY, textColor: 255, fontStyle: "bold", font: "Roboto", fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 4, font: "Roboto" },
      columnStyles: {
        0: { cellWidth: 100 },
        1: { cellWidth: 80 },
        2: { cellWidth: 160 },
        3: { cellWidth: 160, fontStyle: "bold", textColor: NAVY },
      },
    });

    // Add Signatures on page where the table completes
    let lastY = (doc as any).lastAutoTable.finalY + 30;
    
    // Ensure signatures don't overflow the page
    if (lastY > pageH - 95) {
      doc.addPage();
      // Sleek corporate top border
      doc.setFillColor(...NAVY);
      doc.rect(0, 0, pageW, 8, "F");
      doc.setFillColor(...GOLD);
      doc.rect(0, 8, pageW, 3, "F");
      lastY = 60;
    }

    const sigY = lastY + 35;
    doc.setDrawColor(200, 204, 208);
    doc.setLineWidth(0.5);
    doc.line(40, sigY, 180, sigY);
    doc.line(pageW - 180, sigY, pageW - 40, sigY);

    doc.setTextColor(110, 115, 120);
    doc.setFont("Roboto", "normal");
    doc.setFontSize(7.5);
    doc.text("Consultant's Signature", 40, sigY + 10);
    doc.text("Client's Signature", pageW - 40, sigY + 10, { align: "right" });

    // Footer Band on Page 2
    doc.setFillColor(...NAVY);
    doc.rect(0, pageH - 32, pageW, 32, "F");
    
    doc.setTextColor(255, 255, 255);
    doc.setFont("Roboto", "bold");
    doc.setFontSize(8.5);
    doc.text("Secure Your Family's Future Today", 40, pageH - 14);
    
    doc.setFont("Roboto", "normal");
    doc.setFontSize(7);
    doc.text("LIC Premium Point, Anantham Illam, 22, Besant Nagar, Karaikal – 609602", pageW - 40, pageH - 14, {
      align: "right",
    });
  }

  // 12. Add Page Numbers in footer center
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setTextColor(255, 255, 255);
    doc.setFont("Roboto", "normal");
    doc.setFontSize(7.5);
    doc.text(`Page ${i} of ${totalPages}`, pageW / 2, pageH - 14, { align: "center" });
  }

  doc.save(`${p.brand.replace(/\s+/g, "-")}-${Date.now()}.pdf`);
}