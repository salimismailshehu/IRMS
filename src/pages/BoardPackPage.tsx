import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CheckSquare, Download, FileText, Printer, SlidersHorizontal, Square } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { useNISMS } from '../context/NISMSContext';
import {
  computeOpportunityISPI,
  computeTradeConcentrationMetrics,
  formatCompactNGN,
  formatCompactQty,
  formatCompactUSD,
  formatNGN,
  formatNumber,
  formatPct,
  formatScoreOrNA,
} from '../services/calculations';
import { runFullRelationshipAudit } from '../services/dataQuality/relationshipAudit';
import { calculateLocalContentSummary } from '../services/scoring/localContentCalculator';
import { PageHeader, PrimaryButton, SecondaryButton } from '../components/ui/Primitives';

interface SectionToggle {
  id: keyof SectionState;
  label: string;
}

interface SectionState {
  coverKpis: boolean;
  suppliedBaseline: boolean;
  concentrationHotspots: boolean;
  sectoralDependency: boolean;
  ispiOpportunities: boolean;
  programmesRisks: boolean;
  dataQualityLocalContent: boolean;
  recommendationsSignoff: boolean;
}

const SECTION_LIST: SectionToggle[] = [
  { id: 'coverKpis', label: 'Cover & Executive KPI Summary' },
  { id: 'suppliedBaseline', label: '6 Supplied Historical Baseline Reconciliation' },
  { id: 'concentrationHotspots', label: 'Trade Concentration & Strategic Hotspots' },
  { id: 'sectoralDependency', label: 'Sectoral Dependency & Supply Gaps' },
  { id: 'ispiOpportunities', label: 'Priority ISPI Opportunities & FX Savings' },
  { id: 'programmesRisks', label: 'Active Programmes & Risk Watchlist' },
  { id: 'dataQualityLocalContent', label: 'Data Quality Audit & Local Content Assessment' },
  { id: 'recommendationsSignoff', label: 'Recommended Policy Actions & Sign-off' },
];

export function BoardPackPage() {
  const { state, sectors, notify } = useNISMS();

  const [meetingTitle, setMeetingTitle] = useState(
    'Executive Board Pack: National Import Substitution Briefing',
  );
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().slice(0, 10));
  const [referenceNo, setReferenceNo] = useState('RMRDC/IRMS/EB/2026-04');
  const [preparedBy, setPreparedBy] = useState<string>(state.currentRole);
  const [remarks, setRemarks] = useState(
    'This management pack synthesises Nigeria’s baseline import exposure across 150 monitored HS 10-digit lines, highlighting strategic hotspot products, sectoral import dependencies, and priority domestic substitution programmes ready for Director-General and Board review.',
  );
  const [sections, setSections] = useState<SectionState>({
    coverKpis: true,
    suppliedBaseline: true,
    concentrationHotspots: true,
    sectoralDependency: true,
    ispiOpportunities: true,
    programmesRisks: true,
    dataQualityLocalContent: true,
    recommendationsSignoff: true,
  });

  const concentration = useMemo(
    () => computeTradeConcentrationMetrics(state.products),
    [state.products],
  );

  const suppliedRecords = useMemo(
    () => state.products.filter((p) => p.provenance === 'Supplied Historical Record'),
    [state.products],
  );

  const totalNGN = useMemo(() => state.products.reduce((s, p) => s + p.valueNGN, 0), [state.products]);
  const totalUSD = useMemo(() => state.products.reduce((s, p) => s + p.valueUSD, 0), [state.products]);
  const totalQty = useMemo(() => state.products.reduce((s, p) => s + p.quantityKG, 0), [state.products]);
  const totalFreq = useMemo(() => state.products.reduce((s, p) => s + p.frequency, 0), [state.products]);

  const totalEstFx = useMemo(
    () => state.programmes.reduce((s, p) => s + p.estimatedFxSavingsUSD, 0),
    [state.programmes],
  );
  const totalVerFx = useMemo(
    () => state.programmes.reduce((s, p) => s + p.verifiedFxSavingsUSD, 0),
    [state.programmes],
  );
  const avgSubRate = useMemo(
    () =>
      state.programmes.length
        ? state.programmes.reduce((s, p) => s + p.actualSubstitutionPct, 0) / state.programmes.length
        : 0,
    [state.programmes],
  );

  const topHotspots = useMemo(
    () =>
      [...concentration.snapshots]
        .sort((a, b) => {
          const aHot = a.quadrant === 'Strategic Hotspot' ? 1 : 0;
          const bHot = b.quadrant === 'Strategic Hotspot' ? 1 : 0;
          if (aHot !== bHot) return bHot - aHot;
          return b.valueNGN - a.valueNGN;
        })
        .slice(0, 10),
    [concentration.snapshots],
  );

  const sectoralRows = useMemo(
    () =>
      sectors.map((s) => {
        const prods = state.products.filter((p) => p.sectorId === s.id);
        const demand = prods.reduce((a, p) => a + p.domesticDemandKG, 0) || 1;
        const supply = prods.reduce((a, p) => a + p.domesticSupplyKG, 0);
        const dep = ((demand - supply) / demand) * 100;
        return {
          code: s.code,
          name: s.name,
          products: prods.length,
          spendNGN: prods.reduce((a, p) => a + p.valueNGN, 0),
          supplyMT: Math.round(supply / 1000),
          gapMT: Math.round((demand - supply) / 1000),
          depPct: Number(dep.toFixed(1)),
        };
      }),
    [sectors, state.products],
  );

  const topOpportunities = useMemo(
    () =>
      state.opportunities
        .map((o) => ({ opp: o, ispi: computeOpportunityISPI(o, state.ispiWeights) }))
        .filter((x) => x.ispi.eligibleForScoring && x.ispi.totalScore !== null)
        .sort((a, b) => (b.ispi.totalScore ?? -1) - (a.ispi.totalScore ?? -1))
        .slice(0, 10),
    [state.opportunities, state.ispiWeights],
  );

  const delayedOrHighRiskProjects = useMemo(
    () =>
      state.projects
        .filter((p) => p.status === 'Delayed' || p.riskLevel === 'High' || p.status === 'Suspended')
        .slice(0, 8),
    [state.projects],
  );

  const topOriginBars = useMemo(
    () =>
      concentration.countryBreakdown.slice(0, 8).map((c) => ({
        country: c.country,
        sharePct: c.sharePct,
      })),
    [concentration.countryBreakdown],
  );

  const dqAudit = useMemo(
    () =>
      runFullRelationshipAudit({
        products: state.products,
        rawMaterials: state.rawMaterials,
        relationships: state.relationships,
        opportunities: state.opportunities,
      }),
    [state.products, state.rawMaterials, state.relationships, state.opportunities],
  );

  const localContentBoardRows = useMemo(() => {
    const pids = Array.from(new Set(state.localContentRecords.map((r) => r.productId)));
    return pids.map((pid) => {
      const prod = state.products.find((p) => p.id === pid);
      const summary = calculateLocalContentSummary(pid, state.localContentRecords);
      return {
        ...summary,
        hsCode: prod?.hsCode ?? pid,
        name: prod?.name ?? pid,
      };
    });
  }, [state.localContentRecords, state.products]);

  const toggleSection = (id: keyof SectionState) => {
    setSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeCount = Object.values(sections).filter(Boolean).length;

  const handleDownloadPDF = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    let hasPage = false;

    const addHeaderBand = (pageTitle: string, pageSubtitle: string) => {
      if (hasPage) doc.addPage();
      hasPage = true;
      doc.setFillColor(0, 103, 71);
      doc.rect(0, 0, pw, 20, 'F');
      doc.setFillColor(212, 160, 23);
      doc.rect(0, 20, pw, 1.5, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('RAW MATERIALS RESEARCH AND DEVELOPMENT COUNCIL (RMRDC), NIGERIA', 14, 9);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(`IRMS Executive Board Pack · Ref: ${referenceNo}`, 14, 15);
      doc.text(sessionDate, pw - 14, 15, { align: 'right' });

      doc.setTextColor(16, 42, 67);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text(pageTitle, 14, 30);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(pageSubtitle, 14, 35.5);
    };

    const addFooter = () => {
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setDrawColor(226, 232, 240);
        doc.line(14, ph - 12, pw - 14, ph - 12);
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(
          'DEMONSTRATION PROTOTYPE: Supplied 2023–2025 totals preserved verbatim; other records are synthetic demonstration estimates.',
          14,
          ph - 7,
        );
        doc.text(`Page ${i} of ${totalPages}`, pw - 14, ph - 7, { align: 'right' });
      }
    };

    // 1. Cover & Executive KPI Summary
    if (sections.coverKpis) {
      addHeaderBand(meetingTitle, `Prepared by: ${preparedBy} · National Import Substitution Management System`);
      let y = 44;

      doc.setFillColor(245, 247, 250);
      doc.setDrawColor(226, 232, 240);
      doc.rect(14, y, pw - 28, 28, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(16, 42, 67);
      doc.text('EXECUTIVE BRIEFING REMARKS', 18, y + 6);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      doc.text(remarks, 18, y + 12, { maxWidth: pw - 36 });
      y += 35;

      autoTable(doc, {
        startY: y,
        head: [['Executive Performance Indicator', 'Current Figure', 'Context / Scope']],
        body: [
          ['Total Import Expenditure (2023–2025)', formatCompactNGN(totalNGN), formatCompactUSD(totalUSD)],
          ['Total Import Weight & Events', formatCompactQty(totalQty), `${formatNumber(totalFreq)} clearance events`],
          ['Products & Raw Materials Monitored', `${state.products.length} HS lines`, `${state.rawMaterials.length} mapped local feedstocks`],
          ['Product Concentration (HHI)', formatNumber(concentration.hhiProduct), `${concentration.concentrationLabel} · Top 10 = ${concentration.top10SharePct}%`],
          ['Portfolio Spend Momentum (2025 vs 2024)', `${concentration.portfolioYoYPct > 0 ? '+' : ''}${concentration.portfolioYoYPct.toFixed(1)}%`, 'Year-on-year NGN expenditure change'],
          ['Active Substitution Programmes', String(state.programmes.length), `Avg. actual substitution rate: ${formatPct(avgSubRate)}`],
          ['Estimated vs Verified FX Savings', formatCompactUSD(totalEstFx), `Verified cumulative: ${formatCompactUSD(totalVerFx)}`],
          ['Participating Manufacturers', String(state.manufacturers.length), `${state.projects.length} tracked intervention projects`],
        ],
        styles: { fontSize: 8.5, cellPadding: 3, textColor: [23, 43, 77] },
        headStyles: { fillColor: [16, 42, 67], textColor: [255, 255, 255] },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: 14, right: 14 },
      });

      y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150) + 10;
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text('Contents Included in This Pack:', 14, y);
      y += 5;
      SECTION_LIST.filter((s) => sections[s.id]).forEach((s, i) => {
        doc.text(`${i + 1}. ${s.label}`, 18, y);
        y += 4.5;
      });
    }

    // 2. Supplied Historical Baseline Reconciliation
    if (sections.suppliedBaseline) {
      addHeaderBand(
        'Supplied Historical Baseline Reconciliation (2023–2025)',
        'Verbatim combined totals from Nigeria Top 150 Most Frequently Imported Raw Materials/Products report',
      );
      autoTable(doc, {
        startY: 43,
        head: [['HS Code', 'Description', 'Quantity (KG)', 'Value (NGN)', 'Frequency']],
        body: suppliedRecords.map((r) => [
          r.hsCode,
          r.hsDescription,
          formatNumber(r.quantityKG),
          formatNGN(r.valueNGN, 2),
          formatNumber(r.frequency),
        ]),
        styles: { fontSize: 8, cellPadding: 2.8, textColor: [23, 43, 77] },
        headStyles: { fillColor: [0, 103, 71], textColor: [255, 255, 255] },
        columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
        margin: { left: 14, right: 14 },
      });
      const y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120) + 8;
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(
        'Reconciliation Guarantee: Simulated monthly and annual time-series breakdowns across 2023–2025 sum strictly to the exact supplied NGN values, net weights (KG), and clearance event counts above. Aggregate figures are never summed alongside sample declaration transactions.',
        14,
        y,
        { maxWidth: pw - 28 },
      );
    }

    // 3. Trade Concentration & Strategic Hotspots
    if (sections.concentrationHotspots) {
      addHeaderBand(
        'Trade Concentration & Strategic Hotspot Analysis',
        `Product HHI: ${formatNumber(concentration.hhiProduct)} (${concentration.concentrationLabel}) · Country Origin HHI: ${formatNumber(concentration.hhiCountry)}`,
      );
      autoTable(doc, {
        startY: 43,
        head: [['HS Code', 'Product', 'Value (NGN)', 'Share %', 'Events', 'YoY (25/24)', 'Quadrant']],
        body: topHotspots.map((s) => [
          s.hsCode,
          s.name,
          formatCompactNGN(s.valueNGN),
          `${s.shareOfTotalValuePct}%`,
          formatNumber(s.frequency),
          `${s.yoy2025vs2024Pct > 0 ? '+' : ''}${s.yoy2025vs2024Pct}%`,
          s.quadrant,
        ]),
        styles: { fontSize: 7.5, cellPadding: 2.5, textColor: [23, 43, 77] },
        headStyles: { fillColor: [16, 42, 67], textColor: [255, 255, 255] },
        columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
        margin: { left: 14, right: 14 },
      });

      const y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 130) + 10;
      autoTable(doc, {
        startY: y,
        head: [['Origin Country', 'Estimated Spend', 'Share %', 'HS Lines', 'Primary Supplied Product']],
        body: concentration.countryBreakdown.slice(0, 8).map((c) => [
          c.country,
          formatCompactNGN(c.valueNGN),
          `${c.sharePct}%`,
          String(c.products),
          c.topProduct,
        ]),
        styles: { fontSize: 7.5, cellPadding: 2.3, textColor: [23, 43, 77] },
        headStyles: { fillColor: [0, 103, 71], textColor: [255, 255, 255] },
        columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
        margin: { left: 14, right: 14 },
      });
    }

    // 4. Sectoral Dependency & Supply Gaps
    if (sections.sectoralDependency) {
      addHeaderBand(
        'Sectoral Import Dependency & Domestic Supply Gaps',
        'Comparison of import spend, local production capacity, and unsatisfied demand across monitored sectors',
      );
      autoTable(doc, {
        startY: 43,
        head: [['Sector', 'HS Lines', 'Import Spend', 'Local Supply (MT)', 'Supply Gap (MT)', 'Dependency %']],
        body: sectoralRows.map((r) => [
          `${r.name} (${r.code})`,
          String(r.products),
          formatCompactNGN(r.spendNGN),
          formatNumber(r.supplyMT),
          formatNumber(r.gapMT),
          formatPct(r.depPct),
        ]),
        styles: { fontSize: 8, cellPadding: 3, textColor: [23, 43, 77] },
        headStyles: { fillColor: [16, 42, 67], textColor: [255, 255, 255] },
        columnStyles: {
          1: { halign: 'right' },
          2: { halign: 'right' },
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right' },
        },
        margin: { left: 14, right: 14 },
      });
    }

    // 5. Priority ISPI Opportunities & FX Savings
    if (sections.ispiOpportunities) {
      addHeaderBand(
        'Priority ISPI Opportunities & FX Savings Potential',
        'Top 10 ranked substitution candidates based on the 10-criterion Import Substitution Potential Index (ISPI)',
      );
      autoTable(doc, {
        startY: 43,
        head: [['HS Code', 'Opportunity', 'Local Feedstock', 'ISPI', 'Band', 'Est. FX / yr', 'CAPEX']],
        body: topOpportunities.map(({ opp, ispi }) => [
          opp.hsCode,
          opp.productName,
          opp.rawMaterialName,
          formatScoreOrNA(ispi.totalScore),
          ispi.classification,
          opp.netAnnualFxSavingsUSD !== null && opp.netAnnualFxSavingsUSD !== undefined
            ? formatCompactUSD(opp.netAnnualFxSavingsUSD)
            : opp.estimatedAnnualFxSavingsUSD !== null
            ? formatCompactUSD(opp.estimatedAnnualFxSavingsUSD)
            : 'N/A',
          formatCompactUSD(opp.estimatedCapexUSD),
        ]),
        styles: { fontSize: 7.5, cellPadding: 2.5, textColor: [23, 43, 77] },
        headStyles: { fillColor: [0, 103, 71], textColor: [255, 255, 255] },
        columnStyles: { 3: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' } },
        margin: { left: 14, right: 14 },
      });
    }

    // 6. Active Programmes & Risk Watchlist
    if (sections.programmesRisks) {
      addHeaderBand(
        'Active Substitution Programmes & Risk Watchlist',
        `${state.programmes.length} active programmes · ${delayedOrHighRiskProjects.length} flagged high-risk or delayed interventions`,
      );
      autoTable(doc, {
        startY: 43,
        head: [['Code', 'Programme Title', 'Status', 'Actual %', 'Target %', 'Est. FX', 'Verified FX']],
        body: state.programmes.slice(0, 12).map((p) => [
          p.code,
          p.name,
          p.status,
          `${p.actualSubstitutionPct}%`,
          `${p.targetSubstitutionPct}%`,
          formatCompactUSD(p.estimatedFxSavingsUSD),
          formatCompactUSD(p.verifiedFxSavingsUSD),
        ]),
        styles: { fontSize: 7.2, cellPadding: 2.2, textColor: [23, 43, 77] },
        headStyles: { fillColor: [16, 42, 67], textColor: [255, 255, 255] },
        columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' } },
        margin: { left: 14, right: 14 },
      });

      const y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 135) + 8;
      autoTable(doc, {
        startY: y,
        head: [['Project Code', 'Intervention Project', 'Status', 'Risk', 'Progress %', 'Primary Challenge']],
        body: delayedOrHighRiskProjects.map((pj) => [
          pj.code,
          pj.title,
          pj.status,
          pj.riskLevel,
          `${pj.progressPct}%`,
          pj.riskSummary,
        ]),
        styles: { fontSize: 7.2, cellPadding: 2.2, textColor: [23, 43, 77] },
        headStyles: { fillColor: [185, 28, 28], textColor: [255, 255, 255] },
        columnStyles: { 4: { halign: 'right' } },
        margin: { left: 14, right: 14 },
      });
    }

    // 7. Data Quality Audit & Local Content Assessment
    if (sections.dataQualityLocalContent) {
      addHeaderBand(
        'Data Quality Audit & Local Content Assessment',
        'Technical compatibility integrity checks and domestic value-added summary for finished goods (RM07/RM08)',
      );
      const s = dqAudit.summary;
      autoTable(doc, {
        startY: 43,
        head: [['Governance Indicator', 'Value', 'Governance Indicator', 'Value']],
        body: [
          ['Total Monitored Products', formatNumber(s.totalProducts), 'Curated Relationships Audited', formatNumber(s.totalRelationships)],
          ['Verified Compatible', formatNumber(s.verifiedCompatibleCount), 'Conditionally Compatible', formatNumber(s.conditionallyCompatibleCount)],
          ['Indirect Value Chain Links', formatNumber(s.indirectCount), 'Research Required (R&D Only)', formatNumber(s.researchCount)],
          ['Incompatible (Blocked)', formatNumber(s.incompatibleCount), 'Awaiting Expert Verification', formatNumber(s.awaitingVerificationCount)],
          ['No Valid Substitute Yet', formatNumber(s.productsWithoutSubstitutesCount), 'Duplicate / Invalid Scores', `${s.duplicateRelationshipsCount} / ${s.invalidScoresCount}`],
        ],
        styles: { fontSize: 8, cellPadding: 2.6, textColor: [23, 43, 77] },
        headStyles: { fillColor: [0, 103, 71], textColor: [255, 255, 255] },
        columnStyles: { 1: { halign: 'right' }, 3: { halign: 'right' } },
        margin: { left: 14, right: 14 },
      });

      const lcStartY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 100) + 10;
      autoTable(doc, {
        startY: lcStartY,
        head: [['HS Code', 'Finished Product', 'DVA / LC %', 'Raw Mat. %', 'Comp. %', 'Assembly %', 'Classification']],
        body: localContentBoardRows.map((r) => [
          r.hsCode,
          r.name,
          `${r.localContentRatioPct}%`,
          `${r.rawMaterialSourcingSharePct}%`,
          `${r.componentProductionSharePct}%`,
          `${r.assemblySharePct}%`,
          r.classificationLabel,
        ]),
        styles: { fontSize: 7.4, cellPadding: 2.4, textColor: [23, 43, 77] },
        headStyles: { fillColor: [16, 42, 67], textColor: [255, 255, 255] },
        columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
        margin: { left: 14, right: 14 },
      });
    }

    // 8. Policy Recommendations & Sign-off Block
    if (sections.recommendationsSignoff) {
      addHeaderBand(
        'Policy Recommendations & Executive Sign-Off',
        'Actionable directives proposed for endorsement by RMRDC Management',
      );
      autoTable(doc, {
        startY: 43,
        head: [['Policy Brief', 'Status', 'Est. Annual Impact', 'Lead Recommendation']],
        body: state.policyBriefs.map((pb) => [
          pb.title,
          pb.status,
          formatCompactUSD(pb.estimatedImpactUSD),
          pb.recommendations[0] || pb.summary,
        ]),
        styles: { fontSize: 8, cellPadding: 2.8, textColor: [23, 43, 77] },
        headStyles: { fillColor: [0, 103, 71], textColor: [255, 255, 255] },
        columnStyles: { 2: { halign: 'right' } },
        margin: { left: 14, right: 14 },
      });

      const sigY = Math.max(
        180,
        ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150) + 25,
      );
      doc.setDrawColor(100, 116, 139);
      doc.line(20, sigY, 85, sigY);
      doc.line(120, sigY, pw - 20, sigY);
      doc.setFontSize(8.5);
      doc.setTextColor(23, 43, 77);
      doc.text('Prepared By', 20, sigY + 5);
      doc.text('Reviewed & Endorsed By', 120, sigY + 5);
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`${preparedBy} · Date: ${sessionDate}`, 20, sigY + 10);
      doc.text('Director-General / Chair of Board · Date: ___________', 120, sigY + 10);
    }

    if (!hasPage) {
      notify('Select at least one section to export.', 'warning');
      return;
    }

    addFooter();
    doc.save(`RMRDC_IRMS_Board_Pack_${sessionDate}.pdf`);
    notify('Multi-page Executive Board Pack PDF downloaded');
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls (hidden in print) */}
      <div className="no-print space-y-5">
        <PageHeader
          meta="Reports · Executive Governance Pack"
          title="Executive Board Pack"
          description="Live meeting-ready briefing compiled directly from current IRMS datasets. Configure included sections, print cleanly to A4, or download a multi-page institutional PDF."
          actions={
            <>
              <SecondaryButton icon={Printer} onClick={() => window.print()}>
                Print / Save as PDF
              </SecondaryButton>
              <PrimaryButton icon={Download} onClick={handleDownloadPDF}>
                Download Multi-Page PDF
              </PrimaryButton>
            </>
          }
        />

        <div className="grid grid-cols-1 gap-4 rounded-lg border border-[#DCE4EC] bg-white p-5 lg:grid-cols-12 dark:border-[#21344D] dark:bg-[#101C2E]">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#006747] dark:text-[#70BF9C]">
              <FileText className="h-3.5 w-3.5" />
              Meeting Header Configuration
            </div>
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-[#102A43] dark:text-[#D1DBE6]">
                  Pack Title
                </label>
                <input
                  value={meetingTitle}
                  onChange={(e) => setMeetingTitle(e.target.value)}
                  className="w-full rounded border border-[#DCE4EC] bg-[#F4F6F9] px-3 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#102A43] dark:text-[#D1DBE6]">
                  Session Date
                </label>
                <input
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="w-full rounded border border-[#DCE4EC] bg-[#F4F6F9] px-3 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#102A43] dark:text-[#D1DBE6]">
                  Reference Number
                </label>
                <input
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  className="w-full rounded border border-[#DCE4EC] bg-[#F4F6F9] px-3 py-1.5 font-mono dark:border-[#2E4563] dark:bg-[#16253B]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-[#102A43] dark:text-[#D1DBE6]">
                  Prepared By
                </label>
                <input
                  value={preparedBy}
                  onChange={(e) => setPreparedBy(e.target.value)}
                  className="w-full rounded border border-[#DCE4EC] bg-[#F4F6F9] px-3 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-[#102A43] dark:text-[#D1DBE6]">
                  Opening Remarks / Key Takeaways
                </label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full rounded border border-[#DCE4EC] bg-[#F4F6F9] px-3 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-5 lg:border-l lg:border-[#DCE4EC] lg:pl-5 dark:lg:border-slate-800">
            <div className="flex items-center justify-between text-xs font-semibold text-[#006747] dark:text-[#70BF9C]">
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Included Sections ({activeCount}/{SECTION_LIST.length})
              </span>
            </div>
            <div className="space-y-1.5 text-xs">
              {SECTION_LIST.map((s) => {
                const checked = sections[s.id];
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSection(s.id)}
                    className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-[#F4F6F9] dark:hover:bg-[#16253B]/60"
                  >
                    {checked ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-[#006747] dark:text-[#70BF9C]" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-[#526A84]" />
                    )}
                    <span className={checked ? 'font-medium text-[#102A43] dark:text-[#E8EEF5]' : 'text-[#526A84]'}>
                      {s.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Live A4 Board Pack Document Preview */}
      <div className="mx-auto max-w-[900px] space-y-6">
        {sections.coverKpis && (
          <section className="board-pack-page rounded-md border border-[#DCE4EC] bg-white p-6 text-[#102A43] shadow-surface sm:p-8">
            <div className="border-b-4 border-[#D4A017] bg-[#006747] px-6 py-5 text-white">
              <div className="text-[11px] font-semibold tracking-widest opacity-90">
                RAW MATERIALS RESEARCH AND DEVELOPMENT COUNCIL (RMRDC) · NIGERIA
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold leading-tight">{meetingTitle}</h2>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs opacity-90">
                <span>Ref: {referenceNo} · Prepared by: {preparedBy}</span>
                <span className="font-mono">{sessionDate}</span>
              </div>
            </div>

            <div className="mt-6 rounded border border-[#DCE4EC] bg-[#F4F6F9] p-4 sm:p-5">
              <div className="text-xs font-semibold text-[#006747]">
                Executive Briefing Remarks
              </div>
              <div className="mt-2 pl-4">
                <blockquote className="hanging-quote text-xs leading-relaxed text-[#374F6B]">
                  {remarks}
                </blockquote>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { k: 'Import Expenditure', v: formatCompactNGN(totalNGN), s: formatCompactUSD(totalUSD) },
                { k: 'Clearance Events', v: formatNumber(totalFreq), s: formatCompactQty(totalQty) },
                { k: 'Product HHI', v: formatNumber(concentration.hhiProduct), s: `Top 10: ${concentration.top10SharePct}%` },
                { k: 'Spend YoY (25/24)', v: `${concentration.portfolioYoYPct > 0 ? '+' : ''}${concentration.portfolioYoYPct.toFixed(1)}%`, s: 'Portfolio momentum' },
                { k: 'Active Programmes', v: String(state.programmes.length), s: `Avg Sub: ${formatPct(avgSubRate)}` },
                { k: 'Est. FX Savings', v: formatCompactUSD(totalEstFx), s: 'Programme target' },
                { k: 'Verified FX Saved', v: formatCompactUSD(totalVerFx), s: 'Audited demo' },
                { k: 'Manufacturers', v: String(state.manufacturers.length), s: `${state.projects.length} projects` },
              ].map((m) => (
                <div key={m.k} className="rounded border border-[#DCE4EC] p-3">
                  <div className="text-[11px] font-semibold text-[#526A84]">{m.k}</div>
                  <div className="mt-1 font-mono text-base font-bold text-[#102A43] tabular-nums">{m.v}</div>
                  <div className="text-[11px] text-[#526A84]">{m.s}</div>
                </div>
              ))}
            </div>

            <div className="mt-6 border-t border-[#DCE4EC] pt-4 text-[11px] text-[#526A84]">
              <strong className="text-[#102A43]">Provenance Notice:</strong> Combined 2023–2025 baseline totals for the 6 supplied HS reference records are preserved verbatim. Additional catalog items, monthly disaggregations, and future targets represent deterministic demonstration estimates.
            </div>
          </section>
        )}

        {sections.suppliedBaseline && (
          <section className="board-pack-page rounded-md border border-[#DCE4EC] bg-white p-6 text-[#102A43] shadow-surface sm:p-8">
            <BoardPackSectionHeader
              index="02"
              title="Supplied Historical Baseline Reconciliation (2023–2025)"
              subtitle="Exact figures from Nigeria Top 150 Most Frequently Imported Raw Materials/Products report"
              refNo={referenceNo}
            />
            <div className="table-scroll mt-4">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#006747] text-white">
                    <th className="px-3 py-2 font-semibold">HS Code</th>
                    <th className="px-3 py-2 font-semibold">Description</th>
                    <th className="px-3 py-2 text-right font-semibold">Quantity (KG)</th>
                    <th className="px-3 py-2 text-right font-semibold">Value (NGN)</th>
                    <th className="px-3 py-2 text-right font-semibold">Frequency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4EC]">
                  {suppliedRecords.map((r) => (
                    <tr key={r.id}>
                      <td className="px-3 py-2 font-mono font-semibold text-[#006747]">{r.hsCode}</td>
                      <td className="px-3 py-2">{r.hsDescription}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{formatNumber(r.quantityKG)}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{formatNGN(r.valueNGN, 2)}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{formatNumber(r.frequency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-[11px] leading-relaxed text-[#526A84]">
              All simulated monthly and annual breakdowns across 2023–2025 reconcile strictly to the supplied aggregate NGN values, net weights (KG), and event counts above. Transaction declaration records remain segregated from aggregate totals to eliminate double counting.
            </p>
          </section>
        )}

        {sections.concentrationHotspots && (
          <section className="board-pack-page rounded-md border border-[#DCE4EC] bg-white p-6 text-[#102A43] shadow-surface sm:p-8">
            <BoardPackSectionHeader
              index="03"
              title="Trade Concentration & Strategic Hotspot Analysis"
              subtitle={`Product HHI: ${formatNumber(concentration.hhiProduct)} (${concentration.concentrationLabel}) · Origin HHI: ${formatNumber(concentration.hhiCountry)}`}
              refNo={referenceNo}
            />
            <div className="mt-4 h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topOriginBars} margin={{ top: 8, right: 12, bottom: 20, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" />
                  <XAxis dataKey="country" tick={{ fontSize: 11, fill: '#374F6B' }} angle={-15} textAnchor="end" />
                  <YAxis tick={{ fontSize: 11, fill: '#374F6B' }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip formatter={(v: unknown) => [`${v}%`, 'Import Share']} />
                  <Bar dataKey="sharePct" isAnimationActive={false} radius={[3, 3, 0, 0]}>
                    {topOriginBars.map((entry, idx) => (
                      <Cell key={entry.country} fill={idx === 0 ? '#006747' : idx < 3 ? '#102A43' : '#526A84'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="table-scroll mt-3">
              <table className="w-full min-w-[640px] border-collapse text-left text-[11px]">
                <thead>
                  <tr className="bg-[#102A43] text-white">
                    <th className="px-2.5 py-2 font-semibold">HS Code</th>
                    <th className="px-2.5 py-2 font-semibold">Product</th>
                    <th className="px-2.5 py-2 text-right font-semibold">Value (NGN)</th>
                    <th className="px-2.5 py-2 text-right font-semibold">Share %</th>
                    <th className="px-2.5 py-2 text-right font-semibold">Events</th>
                    <th className="px-2.5 py-2 text-right font-semibold">YoY</th>
                    <th className="px-2.5 py-2 font-semibold">Quadrant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4EC]">
                  {topHotspots.map((s) => (
                    <tr key={s.productId}>
                      <td className="px-2.5 py-1.5 font-mono font-semibold text-[#006747]">{s.hsCode}</td>
                      <td className="px-2.5 py-1.5">{s.name}</td>
                      <td className="px-2.5 py-1.5 text-right font-mono">{formatCompactNGN(s.valueNGN)}</td>
                      <td className="px-2.5 py-1.5 text-right font-mono">{s.shareOfTotalValuePct}%</td>
                      <td className="px-2.5 py-1.5 text-right font-mono">{formatNumber(s.frequency)}</td>
                      <td className="px-2.5 py-1.5 text-right font-mono">
                        {s.yoy2025vs2024Pct > 0 ? '+' : ''}
                        {s.yoy2025vs2024Pct}%
                      </td>
                      <td className="px-2.5 py-1.5 font-medium">{s.quadrant}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {sections.sectoralDependency && (
          <section className="board-pack-page rounded-md border border-[#DCE4EC] bg-white p-6 text-[#102A43] shadow-surface sm:p-8">
            <BoardPackSectionHeader
              index="04"
              title="Sectoral Import Dependency & Supply Gaps"
              subtitle="Share of domestic industrial demand satisfied by imports across monitored RMRDC sectors"
              refNo={referenceNo}
            />
            <div className="mt-4 h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sectoralRows} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" />
                  <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#374F6B' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#374F6B' }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip formatter={(v: unknown) => [`${v}%`, 'Dependency']} />
                  <Bar dataKey="depPct" fill="#DC2626" isAnimationActive={false} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="table-scroll mt-3">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#102A43] text-white">
                    <th className="px-3 py-2 font-semibold">Sector</th>
                    <th className="px-3 py-2 text-right font-semibold">HS Lines</th>
                    <th className="px-3 py-2 text-right font-semibold">Import Spend</th>
                    <th className="px-3 py-2 text-right font-semibold">Local Supply (MT)</th>
                    <th className="px-3 py-2 text-right font-semibold">Supply Gap (MT)</th>
                    <th className="px-3 py-2 text-right font-semibold">Dependency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4EC]">
                  {sectoralRows.map((r) => (
                    <tr key={r.code}>
                      <td className="px-3 py-2 font-medium">{r.name}</td>
                      <td className="px-3 py-2 text-right font-mono">{r.products}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatCompactNGN(r.spendNGN)}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatNumber(r.supplyMT)}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatNumber(r.gapMT)}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-[#DC2626]">
                        {formatPct(r.depPct)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {sections.ispiOpportunities && (
          <section className="board-pack-page rounded-md border border-[#DCE4EC] bg-white p-6 text-[#102A43] shadow-surface sm:p-8">
            <BoardPackSectionHeader
              index="05"
              title="Priority ISPI Opportunities & FX Savings"
              subtitle="Top 10 ranked substitution candidates from the 10-criterion weighted feasibility index"
              refNo={referenceNo}
            />
            <div className="table-scroll mt-4">
              <table className="w-full min-w-[640px] border-collapse text-left text-[11px]">
                <thead>
                  <tr className="bg-[#006747] text-white">
                    <th className="px-2.5 py-2 font-semibold">HS Code</th>
                    <th className="px-2.5 py-2 font-semibold">Product</th>
                    <th className="px-2.5 py-2 font-semibold">Local Feedstock</th>
                    <th className="px-2.5 py-2 text-right font-semibold">ISPI</th>
                    <th className="px-2.5 py-2 font-semibold">Band</th>
                    <th className="px-2.5 py-2 text-right font-semibold">Est. FX / yr</th>
                    <th className="px-2.5 py-2 text-right font-semibold">CAPEX</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4EC]">
                  {topOpportunities.map(({ opp, ispi }) => (
                    <tr key={opp.id}>
                      <td className="px-2.5 py-1.5 font-mono font-semibold text-[#006747]">{opp.hsCode}</td>
                      <td className="px-2.5 py-1.5">{opp.productName}</td>
                      <td className="px-2.5 py-1.5">{opp.rawMaterialName}</td>
                      <td className="px-2.5 py-1.5 text-right font-mono font-bold">{formatScoreOrNA(ispi.totalScore)}</td>
                      <td className="px-2.5 py-1.5">{ispi.classification}</td>
                      <td className="px-2.5 py-1.5 text-right font-mono">
                        {opp.netAnnualFxSavingsUSD !== null && opp.netAnnualFxSavingsUSD !== undefined
                          ? formatCompactUSD(opp.netAnnualFxSavingsUSD)
                          : opp.estimatedAnnualFxSavingsUSD !== null
                          ? formatCompactUSD(opp.estimatedAnnualFxSavingsUSD)
                          : 'N/A'}
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-mono">{formatCompactUSD(opp.estimatedCapexUSD)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {sections.programmesRisks && (
          <section className="board-pack-page rounded-md border border-[#DCE4EC] bg-white p-6 text-[#102A43] shadow-surface sm:p-8">
            <BoardPackSectionHeader
              index="06"
              title="Active Programmes & Risk Watchlist"
              subtitle="Implementation status across 15 substitution programmes and flagged interventions"
              refNo={referenceNo}
            />
            <div className="table-scroll mt-4">
              <table className="w-full min-w-[580px] border-collapse text-left text-[11px]">
                <thead>
                  <tr className="bg-[#102A43] text-white">
                    <th className="px-2.5 py-1.5 font-semibold">Code</th>
                    <th className="px-2.5 py-1.5 font-semibold">Programme</th>
                    <th className="px-2.5 py-1.5 font-semibold">Status</th>
                    <th className="px-2.5 py-1.5 text-right font-semibold">Actual %</th>
                    <th className="px-2.5 py-1.5 text-right font-semibold">Target %</th>
                    <th className="px-2.5 py-1.5 text-right font-semibold">Verified FX</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4EC]">
                  {state.programmes.slice(0, 10).map((p) => (
                    <tr key={p.id}>
                      <td className="px-2.5 py-1.5 font-mono">{p.code}</td>
                      <td className="px-2.5 py-1.5">{p.name}</td>
                      <td className="px-2.5 py-1.5">{p.status}</td>
                      <td className="px-2.5 py-1.5 text-right font-mono">{p.actualSubstitutionPct}%</td>
                      <td className="px-2.5 py-1.5 text-right font-mono">{p.targetSubstitutionPct}%</td>
                      <td className="px-2.5 py-1.5 text-right font-mono">{formatCompactUSD(p.verifiedFxSavingsUSD)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h4 className="mt-5 text-xs font-bold text-[#DC2626]">
              Delayed / High-Risk Intervention Watchlist
            </h4>
            <div className="table-scroll mt-2">
              <table className="w-full min-w-[580px] border-collapse text-left text-[11px]">
                <thead>
                  <tr className="bg-[#F4F6F9] text-[#102A43]">
                    <th className="border-b border-[#DCE4EC] px-2.5 py-1.5 font-semibold">Code</th>
                    <th className="border-b border-[#DCE4EC] px-2.5 py-1.5 font-semibold">Project</th>
                    <th className="border-b border-[#DCE4EC] px-2.5 py-1.5 font-semibold">Risk</th>
                    <th className="border-b border-[#DCE4EC] px-2.5 py-1.5 text-right font-semibold">Progress</th>
                    <th className="border-b border-[#DCE4EC] px-2.5 py-1.5 font-semibold">Key Challenge</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4EC]">
                  {delayedOrHighRiskProjects.map((pj) => (
                    <tr key={pj.id}>
                      <td className="px-2.5 py-1.5 font-mono">{pj.code}</td>
                      <td className="px-2.5 py-1.5">{pj.title}</td>
                      <td className="px-2.5 py-1.5 font-semibold text-[#DC2626]">{pj.riskLevel}</td>
                      <td className="px-2.5 py-1.5 text-right font-mono">{pj.progressPct}%</td>
                      <td className="px-2.5 py-1.5 text-[#374F6B]">{pj.riskSummary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {sections.dataQualityLocalContent && (
          <section className="board-pack-page rounded-md border border-[#DCE4EC] bg-white p-6 text-[#102A43] shadow-surface sm:p-8">
            <BoardPackSectionHeader
              index="07"
              title="Data Quality Audit & Local Content Assessment"
              subtitle="Live relationship compatibility audit and domestic value-added ratios for assessed finished products"
              refNo={referenceNo}
            />
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
              {[
                { label: 'Relationships Audited', value: dqAudit.summary.totalRelationships },
                { label: 'Verified Compatible', value: dqAudit.summary.verifiedCompatibleCount },
                { label: 'Conditionally Compatible', value: dqAudit.summary.conditionallyCompatibleCount },
                { label: 'Awaiting Verification', value: dqAudit.summary.awaitingVerificationCount },
                { label: 'Invalid Scores Blocked', value: dqAudit.summary.invalidScoresCount },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded border border-[#DCE4EC] bg-[#F4F6F9] p-3">
                  <div className="text-[11px] font-medium text-[#526A84]">{kpi.label}</div>
                  <div className="mt-1 font-mono text-base font-bold text-[#102A43] tabular-nums">
                    {formatNumber(kpi.value)}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 text-[11px] text-[#374F6B]">
              Indirect Value Chain Links: <strong>{dqAudit.summary.indirectCount}</strong> · Research Required:{' '}
              <strong>{dqAudit.summary.researchCount}</strong> · Incompatible (Blocked):{' '}
              <strong>{dqAudit.summary.incompatibleCount}</strong> · Products Without Validated Substitute:{' '}
              <strong>{dqAudit.summary.productsWithoutSubstitutesCount}</strong> · Duplicate Links:{' '}
              <strong>{dqAudit.summary.duplicateRelationshipsCount}</strong>
            </div>

            <h4 className="mt-5 text-xs font-bold text-[#006747]">
              Finished-Product Local Content &amp; Domestic Value-Added Breakdown (RM07 / RM08)
            </h4>
            <div className="table-scroll mt-2">
              <table className="w-full min-w-[600px] border-collapse text-left text-[11px]">
                <thead>
                  <tr className="bg-[#006747] text-white">
                    <th className="px-2.5 py-1.5 font-semibold">HS Code</th>
                    <th className="px-2.5 py-1.5 font-semibold">Finished Product</th>
                    <th className="px-2.5 py-1.5 text-right font-semibold">DVA / LC %</th>
                    <th className="px-2.5 py-1.5 text-right font-semibold">Raw Mat. %</th>
                    <th className="px-2.5 py-1.5 text-right font-semibold">Comp. %</th>
                    <th className="px-2.5 py-1.5 text-right font-semibold">Assembly %</th>
                    <th className="px-2.5 py-1.5 font-semibold">Classification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4EC]">
                  {localContentBoardRows.map((r) => (
                    <tr key={r.productId}>
                      <td className="px-2.5 py-1.5 font-mono">{r.hsCode}</td>
                      <td className="px-2.5 py-1.5">{r.name}</td>
                      <td className="px-2.5 py-1.5 text-right font-mono font-bold text-[#006747]">
                        {r.localContentRatioPct}%
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-mono">{r.rawMaterialSourcingSharePct}%</td>
                      <td className="px-2.5 py-1.5 text-right font-mono">{r.componentProductionSharePct}%</td>
                      <td className="px-2.5 py-1.5 text-right font-mono">{r.assemblySharePct}%</td>
                      <td className="px-2.5 py-1.5">{r.classificationLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {sections.recommendationsSignoff && (
          <section className="board-pack-page rounded-md border border-[#DCE4EC] bg-white p-6 text-[#102A43] shadow-surface sm:p-8">
            <BoardPackSectionHeader
              index="08"
              title="Recommended Policy Actions & Executive Sign-Off"
              subtitle="Priority policy interventions and formal board endorsement block"
              refNo={referenceNo}
            />
            <div className="mt-4 space-y-3">
              {state.policyBriefs.map((pb) => (
                <div key={pb.id} className="rounded border border-[#DCE4EC] p-3.5 text-xs">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-[#102A43]">{pb.title}</span>
                    <span className="font-mono text-[11px] font-semibold text-[#006747]">
                      Est. {formatCompactUSD(pb.estimatedImpactUSD)}/yr · {pb.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[#374F6B]">{pb.summary}</p>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[#526A84]">
                    {pb.recommendations.map((rec) => (
                      <li key={rec}>{rec}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="mt-10 grid grid-cols-1 gap-8 pt-6 sm:grid-cols-2">
              <div>
                <div className="h-10 border-b border-[#526A84]" />
                <div className="mt-1.5 text-xs font-semibold text-[#102A43]">Prepared By</div>
                <div className="text-[11px] text-[#526A84]">{preparedBy} · Date: {sessionDate}</div>
              </div>
              <div>
                <div className="h-10 border-b border-[#526A84]" />
                <div className="mt-1.5 text-xs font-semibold text-[#102A43]">Endorsed By</div>
                <div className="text-[11px] text-[#526A84]">Director-General / Chair · Date: ____________</div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function BoardPackSectionHeader({
  index,
  title,
  subtitle,
  refNo,
}: {
  index: string;
  title: string;
  subtitle: string;
  refNo: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b-2 border-[#006747] pb-3">
      <div>
        <div className="text-[11px] font-bold tracking-wide text-[#006747]">
          Section {index} · RMRDC IRMS Board Pack
        </div>
        <h3 className="mt-0.5 font-display text-lg font-bold text-[#102A43]">{title}</h3>
        <p className="text-xs text-[#526A84]">{subtitle}</p>
      </div>
      <div className="shrink-0 text-right font-mono text-[11px] text-[#526A84]">
        <div>{refNo}</div>
        <div>DEMONSTRATION</div>
      </div>
    </div>
  );
}
