import React, { useCallback, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { NISMSProvider } from './context/NISMSContext';
import { AppLayout } from './components/layout/AppLayout';
import { LeadershipTour } from './components/LeadershipTour';
import { HelpTipsDrawer } from './components/HelpTipsDrawer';
import { ExecutiveDashboard } from './pages/ExecutiveDashboard';
import { AlertsPage, NationalPerformancePage } from './pages/OverviewSubpages';
import { TradeIntelligencePage } from './pages/TradeIntelligence';
import { ProductDirectoryPage, ProductProfilePage } from './pages/ProductManagement';
import { RawMaterialsPage, ValueChainExplorerPage } from './pages/RawMaterials';
import { IndustrialIntelligencePage } from './pages/IndustrialIntelligence';
import { ResearchTechnologyPage } from './pages/ResearchTechnology';
import { ImportSubstitutionPage } from './pages/ImportSubstitution';
import { TechnicalReviewPage } from './pages/TechnicalReviewPage';
import { DataQualityPage } from './pages/DataQualityPage';
import {
  MonitoringEvaluationPage,
  ProgrammesPage,
  ProjectsPage,
} from './pages/ProgrammesAndProjects';
import { EconomicImpactPage } from './pages/EconomicImpact';
import { AdminPage, DataManagementPage, ReportsPage } from './pages/DataReportsAdmin';
import { ProductComparisonPage } from './pages/ProductComparisonPage';
import { BoardPackPage } from './pages/BoardPackPage';
import { LandingPage } from './pages/LandingPage';

export default function App() {
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [tourInitialScreen, setTourInitialScreen] = useState<'welcome' | 'step'>('welcome');
  const [helpOpen, setHelpOpen] = useState(false);

  const openTour = useCallback((startStep = 0, screen: 'welcome' | 'step' = 'welcome') => {
    setTourStep(startStep);
    setTourInitialScreen(screen);
    setTourOpen(true);
  }, []);

  const openHelp = useCallback(() => setHelpOpen(true), []);

  return (
    <NISMSProvider>
      <BrowserRouter>
        <Routes>
          {/* STANDALONE INSTITUTIONAL LANDING PAGE */}
          <Route path="/" element={<LandingPage onOpenTour={openTour} onOpenHelp={openHelp} />} />

          {/* APPLICATION WORKSPACE */}
          <Route
            path="/*"
            element={
              <AppLayout onOpenTour={openTour} onOpenHelp={openHelp}>
                <Routes>
                  {/* OVERVIEW */}
                  <Route path="/dashboard" element={<ExecutiveDashboard />} />
                  <Route path="/overview/performance" element={<NationalPerformancePage />} />
                  <Route path="/overview/alerts" element={<AlertsPage />} />

            {/* TRADE INTELLIGENCE */}
            <Route path="/trade/overview" element={<TradeIntelligencePage mode="overview" />} />
            <Route path="/trade/records" element={<TradeIntelligencePage mode="records" />} />
            <Route path="/trade/frequency" element={<TradeIntelligencePage mode="frequency" />} />
            <Route path="/trade/value" element={<TradeIntelligencePage mode="value" />} />
            <Route path="/trade/quantity" element={<TradeIntelligencePage mode="quantity" />} />
            <Route path="/trade/trends" element={<TradeIntelligencePage mode="trends" />} />
            <Route path="/trade/ipi" element={<TradeIntelligencePage mode="ipi" />} />
            <Route path="/trade/dependency" element={<TradeIntelligencePage mode="dependency" />} />
            <Route path="/trade/compare" element={<ProductComparisonPage />} />

            {/* PRODUCT MANAGEMENT */}
            <Route path="/products" element={<ProductDirectoryPage view="directory" />} />
            <Route path="/products/hs-classification" element={<ProductDirectoryPage view="hs" />} />
            <Route path="/products/sectors" element={<ProductDirectoryPage view="sectors" />} />
            <Route path="/products/categories" element={<ProductDirectoryPage view="categories" />} />
            <Route path="/products/:productId" element={<ProductProfilePage />} />

            {/* RAW MATERIALS INTELLIGENCE */}
            <Route path="/raw-materials" element={<RawMaterialsPage view="directory" />} />
            <Route path="/raw-materials/map" element={<RawMaterialsPage view="map" />} />
            <Route path="/raw-materials/alternatives" element={<RawMaterialsPage view="alternatives" />} />
            <Route path="/raw-materials/suppliers" element={<RawMaterialsPage view="suppliers" />} />
            <Route path="/raw-materials/value-chain" element={<ValueChainExplorerPage />} />

            {/* INDUSTRIAL INTELLIGENCE */}
            <Route path="/industrial/manufacturers" element={<IndustrialIntelligencePage view="manufacturers" />} />
            <Route path="/industrial/capacity" element={<IndustrialIntelligencePage view="capacity" />} />
            <Route path="/industrial/domestic" element={<IndustrialIntelligencePage view="domestic" />} />
            <Route path="/industrial/utilisation" element={<IndustrialIntelligencePage view="utilisation" />} />
            <Route path="/industrial/gaps" element={<IndustrialIntelligencePage view="gaps" />} />

            {/* RESEARCH AND TECHNOLOGY */}
            <Route path="/research" element={<ResearchTechnologyPage view="research" />} />
            <Route path="/research/commercialisation" element={<ResearchTechnologyPage view="commercialisation" />} />
            <Route path="/research/technologies" element={<ResearchTechnologyPage view="technologies" />} />
            <Route path="/research/machinery" element={<ResearchTechnologyPage view="machinery" />} />
            <Route path="/research/trl" element={<ResearchTechnologyPage view="trl" />} />

            {/* IMPORT SUBSTITUTION */}
            <Route path="/substitution/opportunities" element={<ImportSubstitutionPage view="opportunities" />} />
            <Route path="/substitution/review" element={<TechnicalReviewPage />} />
            <Route path="/substitution/ispi" element={<ImportSubstitutionPage view="ispi" />} />
            <Route path="/substitution/feasibility" element={<ImportSubstitutionPage view="feasibility" />} />
            <Route path="/substitution/priority" element={<ImportSubstitutionPage view="priority" />} />
            <Route path="/substitution/config" element={<ImportSubstitutionPage view="config" />} />

            {/* PROGRAMME MANAGEMENT */}
            <Route path="/programmes" element={<ProgrammesPage view="list" />} />
            <Route path="/programmes/baselines" element={<ProgrammesPage view="baselines" />} />
            <Route path="/programmes/targets" element={<ProgrammesPage view="targets" />} />
            <Route path="/programmes/manufacturers" element={<ProgrammesPage view="manufacturers" />} />
            <Route path="/programmes/approvals" element={<ProgrammesPage view="approvals" />} />

            {/* PROJECTS AND INTERVENTIONS */}
            <Route path="/projects" element={<ProjectsPage view="portfolio" />} />
            <Route path="/projects/tasks" element={<ProjectsPage view="tasks" />} />
            <Route path="/projects/timeline" element={<ProjectsPage view="timeline" />} />
            <Route path="/projects/milestones" element={<ProjectsPage view="milestones" />} />
            <Route path="/projects/budget" element={<ProjectsPage view="budget" />} />
            <Route path="/projects/risks" element={<ProjectsPage view="risks" />} />

            {/* MONITORING AND EVALUATION */}
            <Route path="/monitoring" element={<MonitoringEvaluationPage view="dashboard" />} />
            <Route path="/monitoring/tracking" element={<MonitoringEvaluationPage view="tracking" />} />
            <Route path="/monitoring/targets" element={<MonitoringEvaluationPage view="targets" />} />
            <Route path="/monitoring/verification" element={<MonitoringEvaluationPage view="verification" />} />
            <Route path="/monitoring/outcomes" element={<MonitoringEvaluationPage view="outcomes" />} />

            {/* ECONOMIC IMPACT */}
            <Route path="/impact/fx" element={<EconomicImpactPage view="fx" />} />
            <Route path="/impact/value-addition" element={<EconomicImpactPage view="value-addition" />} />
            <Route path="/impact/employment" element={<EconomicImpactPage view="employment" />} />
            <Route path="/impact/investment" element={<EconomicImpactPage view="investment" />} />
            <Route path="/impact/simulator" element={<EconomicImpactPage view="simulator" />} />

            {/* DATA MANAGEMENT */}
            <Route path="/data/upload" element={<DataManagementPage view="upload" />} />
            <Route path="/data/forms" element={<DataManagementPage view="forms" />} />
            <Route path="/data/returns" element={<DataManagementPage view="returns" />} />
            <Route path="/data/validation" element={<DataManagementPage view="validation" />} />
            <Route path="/data/quality" element={<DataQualityPage />} />
            <Route path="/data/approvals" element={<DataManagementPage view="approvals" />} />
            <Route path="/data/sources" element={<DataManagementPage view="sources" />} />
            <Route path="/data/history" element={<DataManagementPage view="history" />} />

            {/* REPORTS */}
            <Route path="/reports" element={<ReportsPage view="executive" />} />
            <Route path="/reports/board-pack" element={<BoardPackPage />} />
            <Route path="/reports/statistical" element={<ReportsPage view="statistical" />} />
            <Route path="/reports/programme" element={<ReportsPage view="programme" />} />
            <Route path="/reports/sectoral" element={<ReportsPage view="sectoral" />} />
            <Route path="/reports/briefs" element={<ReportsPage view="briefs" />} />
            <Route path="/reports/builder" element={<ReportsPage view="builder" />} />

            {/* ADMINISTRATION */}
            <Route path="/admin/users" element={<AdminPage view="users" />} />
            <Route path="/admin/roles" element={<AdminPage view="roles" />} />
            <Route path="/admin/config" element={<AdminPage view="config" />} />
            <Route path="/admin/audit-logs" element={<AdminPage view="audit" />} />
            <Route path="/admin/demo" element={<AdminPage view="demo" />} />

                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </AppLayout>
            }
          />
        </Routes>

        {/* Global Interactive Guided Tour Modal (shared by Landing Page & Workspace) */}
        <LeadershipTour
          open={tourOpen}
          stepIndex={tourStep}
          initialScreen={tourInitialScreen}
          onStepChange={setTourStep}
          onClose={() => setTourOpen(false)}
        />

        {/* Global Context-Aware Explanations, Tips & Glossary Drawer */}
        <HelpTipsDrawer
          open={helpOpen}
          onClose={() => setHelpOpen(false)}
          onOpenTour={() => openTour(0, 'welcome')}
        />
      </BrowserRouter>
    </NISMSProvider>
  );
}
