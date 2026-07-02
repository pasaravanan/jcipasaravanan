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
}

const NAVY: [number, number, number] = [17, 43, 92];
const GOLD: [number, number, number] = [201, 162, 39];

function getPlanRemarks(brand: string, title: string): string {
  if (brand === "LIC") {
    const t = title.toLowerCase();
    if (t.includes("anand")) {
      return "New Jeevan Anand (Plan 715) is a unique double benefit plan. It pays the Sum Assured + accrued bonuses at maturity, and ALSO provides a lifelong free risk cover of the Sum Assured after maturity.";
    }
    if (t.includes("lakshya")) {
      return "Jeevan Lakshya (Plan 733) is designed for child future planning. If the policyholder dies, future premiums are waived, 10% of Sum Assured is paid annually to the family, and maturity benefits are paid as scheduled.";
    }
    if (t.includes("umang")) {
      return "Jeevan Umang (Plan 745) is a lifelong savings/income plan. After the Premium Paying Term (PPT), it pays a guaranteed tax-free survival benefit of 8% of the Sum Assured annually until age 100 or maturity.";
    }
    if (t.includes("utsav")) {
      if (t.includes("single")) {
        return "Jeevan Utsav Single Premium (Plan 883) is a single premium whole life plan paying a guaranteed lifelong income of 10% of the Sum Assured annually starting from policy year 3.";
      }
      return "Jeevan Utsav (Plan 771) offers lifetime cover. It starts paying a guaranteed lifelong income of 10% of the Sum Assured annually beginning 2 years after the Premium Paying Term (PPT).";
    }
    if (t.includes("sathi")) {
      if (t.includes("single")) {
        return "New Jeevan Sathi Single Premium (Plan 888) is a joint-life couple plan. Invest once to secure joint life savings and protection with a guaranteed 7% annual premium addition.";
      }
      return "New Jeevan Sathi (Plan 889) is a joint-life savings plan for married couples. It features a Premium Waiver Benefit where all future premiums are waived upon the first death, and the policy continues.";
    }
    if (t.includes("tarun")) {
      return "Jeevan Tarun (Plan 734) is a child savings plan. Premiums are paid until the child completes age 20, and maturity benefit (Sum Assured + Bonus) is paid when the child completes 25 years of age.";
    }
    if (t.includes("shanti")) {
      return "New Jeevan Shanti (Plan 758) is a single premium deferred annuity. Invest once to secure a guaranteed lifelong annuity payout (pension) starting after the chosen deferment period.";
    }
    if (t.includes("azad")) {
      return "Jeevan Azad (Plan 868) is a limited premium paying endowment plan. PPT is 8 years less than Policy Term. It offers high value savings-cum-protection at very competitive premium rates.";
    }
    if (t.includes("index")) {
      return "LIC Index Plus (Plan 873 ULIP) is a unit-linked plan compounding premiums directly in leading stock market indices for wealth creation with life insurance cover.";
    }
    if (t.includes("saral")) {
      return "Saral Pension (Plan 862) is a single premium immediate annuity plan. Invest once to secure a guaranteed 6% p.a. pension starting immediately for the lifetime of the policyholder.";
    }
    if (t.includes("lakshmi")) {
      return "Bima Lakshmi (Plan 881) is a female-exclusive savings plan with PPT equal to Term - 4 years, periodic money-back payouts of 15% SA, and maturity benefits including guaranteed additions.";
    }
    if (t.includes("amritbaal")) {
      return "Amritbaal (Plan 774) is a child wealth growth plan offering a fixed high guaranteed addition of ₹80 per ₹1,000 Sum Assured per year added to the child's corpus.";
    }
    if (t.includes("jyoti")) {
      return "Bima Jyoti (Plan 760) is an endowment savings plan offering guaranteed additions of ₹50 per ₹1,000 Sum Assured per year, with premium paying term equal to Term - 5 years.";
    }
    if (t.includes("717") || t.includes("single premium endowment")) {
      return "Single Premium Endowment (Plan 717) is a single premium endowment plan. Invest once to secure high-growth reversionary bonuses with full life insurance protection.";
    }
    if (t.includes("732") || t.includes("children's money back")) {
      return "New Children's Money Back (Plan 732) is a child savings plan. Pays survival benefits of 20% of Sum Assured at child age 18, 20, and 22, and remaining 40% + bonuses at age 25.";
    }
  }
  return "";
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

  // 7. Dynamic Plan Highlights Summary Card
  const remarks = getPlanRemarks(p.brand, p.title);
  if (remarks) {
    doc.setFillColor(246, 248, 251); // cool grey/blue
    doc.setDrawColor(218, 224, 232);
    doc.setLineWidth(0.5);
    doc.roundedRect(40, currentY, pageW - 80, 42, 4, 4, "FD");

    doc.setTextColor(...NAVY);
    doc.setFont("Roboto", "bold");
    doc.setFontSize(7.5);
    doc.text("LIC PLAN EXCLUSIVES & NOTES", 52, currentY + 15);

    doc.setTextColor(80, 90, 100);
    doc.setFont("Roboto", "normal");
    doc.setFontSize(7.5);
    const wrappedRemarks = doc.splitTextToSize(remarks, pageW - 105);
    doc.text(wrappedRemarks, 52, currentY + 27);
    
    currentY += 54;
  }

  // 8. Disclaimer
  doc.setFont("Roboto", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(130, 130, 130);
  const wrappedDiscl = doc.splitTextToSize(p.disclaimer, pageW - 80);
  doc.text(wrappedDiscl, 40, currentY);
  
  // 9. Signatures Block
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

  // 10. Footer Band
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

  doc.save(`${p.brand.replace(/\s+/g, "-")}-${Date.now()}.pdf`);
}