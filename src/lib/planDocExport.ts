import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, BorderStyle } from "docx";
import { robotoBase64, robotoBoldBase64 } from "./pdfFonts";
import type { FaqItem } from "./instagramAutomation";

export interface PlanDocumentData {
  policyName: string;
  insurer: string;
  planNumber?: string | null;
  category?: string | null;
  overview: string;
  englishExplanation?: string | null;
  tamilExplanation?: string | null;
  benefits: { label: string; value: string }[];
  eligibility?: string | null;
  premiumDetails?: string | null;
  conditions?: string | null;
  faqs: FaqItem[];
  sourceReferences: string[];
  advisor: {
    name: string;
    title: string;
    phone: string;
    whatsapp: string;
    email: string;
    address: string;
  };
  disclaimer: string;
}

const NAVY: [number, number, number] = [17, 43, 92];
const GOLD: [number, number, number] = [201, 162, 39];

export function downloadPlanPDF(data: PlanDocumentData) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  doc.addFileToVFS("Roboto-Regular.ttf", robotoBase64);
  doc.addFont("Roboto-Regular.ttf", "Roboto", "normal");
  doc.addFileToVFS("Roboto-Bold.ttf", robotoBoldBase64);
  doc.addFont("Roboto-Bold.ttf", "Roboto", "bold");

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // Top branding bar
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageW, 10, "F");
  doc.setFillColor(...GOLD);
  doc.rect(0, 10, pageW, 3, "F");

  doc.setTextColor(...NAVY);
  doc.setFont("Roboto", "bold");
  doc.setFontSize(15);
  doc.text(data.advisor.name, 40, 38);

  doc.setFont("Roboto", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(90, 100, 115);
  doc.text(data.advisor.title, 40, 51);
  doc.text(`${data.advisor.phone}  |  WhatsApp: ${data.advisor.whatsapp}`, pageW - 40, 38, { align: "right" });
  doc.text(data.advisor.email, pageW - 40, 51, { align: "right" });

  doc.setDrawColor(...NAVY);
  doc.setLineWidth(1);
  doc.line(40, 62, pageW - 40, 62);

  // Title block
  doc.setFont("Roboto", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...NAVY);
  doc.text(data.policyName, 40, 88);

  doc.setFont("Roboto", "normal");
  doc.setFontSize(9);
  doc.setTextColor(110, 115, 125);
  const subtitle = [
    data.insurer,
    data.planNumber ? `Plan No. ${data.planNumber}` : null,
    data.category || null,
    `Issued ${new Date().toLocaleDateString("en-IN")}`,
  ]
    .filter(Boolean)
    .join("  •  ");
  doc.text(subtitle, 40, 103);

  let y = 122;

  // Overview
  doc.setFont("Roboto", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...NAVY);
  doc.text("Plan Overview", 40, y);
  y += 14;
  doc.setFont("Roboto", "normal");
  doc.setFontSize(9);
  doc.setTextColor(50, 58, 70);
  const overviewLines = doc.splitTextToSize(data.overview || "—", pageW - 80);
  doc.text(overviewLines, 40, y);
  y += overviewLines.length * 12 + 10;

  // Benefits & Details table
  const rows = [
    ...data.benefits.map((b) => [b.label, b.value || "—"]),
    ...(data.eligibility ? [["Eligibility", data.eligibility]] : []),
    ...(data.premiumDetails ? [["Premium Details", data.premiumDetails]] : []),
    ...(data.conditions ? [["Important Conditions", data.conditions]] : []),
  ];

  autoTable(doc, {
    startY: y,
    head: [["Attribute", "Verified / Summarized Details"]],
    body: rows.length > 0 ? rows : [["Summary", data.englishExplanation || data.overview || "—"]],
    theme: "striped",
    headStyles: { fillColor: NAVY, textColor: 255, font: "Roboto", fontStyle: "bold", fontSize: 9 },
    styles: { font: "Roboto", fontSize: 8.5, cellPadding: 5 },
    columnStyles: { 0: { cellWidth: 165, fontStyle: "bold" } },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

  // FAQs
  if (data.faqs.length > 0) {
    if (y > pageH - 150) {
      doc.addPage();
      y = 48;
    }
    doc.setFont("Roboto", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...NAVY);
    doc.text("Frequently Asked Questions", 40, y);
    y += 12;

    autoTable(doc, {
      startY: y,
      head: [["Question", "Answer"]],
      body: data.faqs.map((f) => [f.question, f.answer]),
      theme: "grid",
      headStyles: { fillColor: GOLD, textColor: NAVY, font: "Roboto", fontStyle: "bold", fontSize: 8.5 },
      styles: { font: "Roboto", fontSize: 8, cellPadding: 4.5 },
      columnStyles: { 0: { cellWidth: 190, fontStyle: "bold" } },
    });

    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;
  }

  // Sources & Disclaimer
  if (y > pageH - 110) {
    doc.addPage();
    y = 48;
  }
  if (data.sourceReferences.length > 0) {
    doc.setFont("Roboto", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...NAVY);
    doc.text("Official Source References:", 40, y);
    y += 11;
    doc.setFont("Roboto", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(90, 98, 110);
    const refLines = doc.splitTextToSize(data.sourceReferences.join(" | "), pageW - 80);
    doc.text(refLines, 40, y);
    y += refLines.length * 10 + 8;
  }

  doc.setFont("Roboto", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(120, 125, 135);
  const discLines = doc.splitTextToSize(data.disclaimer, pageW - 80);
  doc.text(discLines, 40, y);

  // Footer
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFillColor(...NAVY);
    doc.rect(0, pageH - 28, pageW, 28, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("Roboto", "normal");
    doc.setFontSize(7.5);
    doc.text(data.advisor.address, 40, pageH - 11);
    doc.text(`Page ${i} of ${totalPages}`, pageW - 40, pageH - 11, { align: "right" });
  }

  const safeName = data.policyName.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
  doc.save(`${safeName || "Insurance-Plan"}.pdf`);
}

export async function downloadPlanDOCX(data: PlanDocumentData) {
  const sections: Paragraph[] = [
    new Paragraph({
      children: [new TextRun({ text: data.advisor.name, bold: true, size: 28, color: "112B5C" })],
      alignment: AlignmentType.LEFT,
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `${data.advisor.title}  |  ${data.advisor.phone}  |  WhatsApp: ${data.advisor.whatsapp}`,
          size: 18,
          color: "666666",
        }),
      ],
      border: { bottom: { color: "C9A227", size: 12, space: 6, style: BorderStyle.SINGLE } },
      spacing: { after: 240 },
    }),
    new Paragraph({
      text: `${data.policyName}${data.planNumber ? ` (Plan ${data.planNumber})` : ""}`,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 80 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `${data.insurer}${data.category ? `  •  ${data.category}` : ""}  •  Generated ${new Date().toLocaleDateString("en-IN")}`,
          italics: true,
          color: "555555",
          size: 20,
        }),
      ],
      spacing: { after: 200 },
    }),
    new Paragraph({ text: "Plan Overview", heading: HeadingLevel.HEADING_2 }),
    new Paragraph({ text: data.overview || "—", spacing: { after: 180 } }),
  ];

  if (data.tamilExplanation) {
    sections.push(
      new Paragraph({ text: "Tamil Explanation (தமிழ் விளக்கம்)", heading: HeadingLevel.HEADING_2 }),
      new Paragraph({ text: data.tamilExplanation, spacing: { after: 180 } }),
    );
  }

  if (data.englishExplanation) {
    sections.push(
      new Paragraph({ text: "English Explanation", heading: HeadingLevel.HEADING_2 }),
      new Paragraph({ text: data.englishExplanation, spacing: { after: 180 } }),
    );
  }

  if (data.benefits.length > 0) {
    sections.push(new Paragraph({ text: "Benefits & Key Details", heading: HeadingLevel.HEADING_2 }));
    for (const b of data.benefits) {
      sections.push(
        new Paragraph({
          children: [
            new TextRun({ text: `${b.label}: `, bold: true }),
            new TextRun({ text: b.value || "—" }),
          ],
          spacing: { after: 80 },
        }),
      );
    }
  }

  if (data.eligibility) {
    sections.push(
      new Paragraph({ text: "Eligibility", heading: HeadingLevel.HEADING_2 }),
      new Paragraph({ text: data.eligibility, spacing: { after: 140 } }),
    );
  }

  if (data.premiumDetails) {
    sections.push(
      new Paragraph({ text: "Premium Details", heading: HeadingLevel.HEADING_2 }),
      new Paragraph({ text: data.premiumDetails, spacing: { after: 140 } }),
    );
  }

  if (data.conditions) {
    sections.push(
      new Paragraph({ text: "Important Conditions", heading: HeadingLevel.HEADING_2 }),
      new Paragraph({ text: data.conditions, spacing: { after: 140 } }),
    );
  }

  if (data.faqs.length > 0) {
    sections.push(new Paragraph({ text: "Frequently Asked Questions", heading: HeadingLevel.HEADING_2 }));
    for (const f of data.faqs) {
      sections.push(
        new Paragraph({ children: [new TextRun({ text: `Q: ${f.question}`, bold: true })], spacing: { after: 40 } }),
        new Paragraph({ text: `A: ${f.answer}`, spacing: { after: 120 } }),
      );
    }
  }

  if (data.sourceReferences.length > 0) {
    sections.push(
      new Paragraph({ text: "Official Source References", heading: HeadingLevel.HEADING_2 }),
      new Paragraph({ text: data.sourceReferences.join("; "), spacing: { after: 140 } }),
    );
  }

  sections.push(
    new Paragraph({
      children: [new TextRun({ text: data.disclaimer, italics: true, size: 17, color: "666666" })],
      spacing: { before: 160, after: 160 },
    }),
    new Paragraph({
      children: [new TextRun({ text: `Contact: ${data.advisor.name}  |  ${data.advisor.phone}  |  ${data.advisor.email}`, bold: true, size: 18, color: "112B5C" })],
    }),
    new Paragraph({
      children: [new TextRun({ text: data.advisor.address, size: 17, color: "666666" })],
    }),
  );

  const doc = new Document({ sections: [{ properties: {}, children: sections }] });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeName = data.policyName.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
  a.href = url;
  a.download = `${safeName || "Insurance-Plan"}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
