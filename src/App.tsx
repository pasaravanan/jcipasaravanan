import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import MobileBottomBar from "./components/MobileBottomBar";
import HeroSection from "./sections/HeroSection";
import LogoStrip from "./sections/LogoStrip";
import ServicesCards from "./sections/ServicesCards";
import ProcessSection from "./sections/ProcessSection";
import CalculatorsSection from "./sections/CalculatorsSection";
import AboutIntro from "./sections/AboutIntro";
import DetailedServices from "./sections/DetailedServices";
import WhyChooseMe from "./sections/WhyChooseMe";
import AboutFull from "./sections/AboutFull";
import Testimonials from "./sections/Testimonials";
import ContactSection from "./sections/ContactSection";
import InstagramFeed from "./components/instagram/InstagramFeed";
import GallerySection from "./components/gallery/GallerySection";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminUpload from "./pages/admin/AdminUpload";
import AdminGallery from "./pages/admin/AdminGallery";
import AdminInstagram from "./pages/admin/AdminInstagram";
import AdminTestimonials from "./pages/admin/AdminTestimonials";
import AdminProtectedRoute from "./components/admin/AdminProtectedRoute";
import AdminAnalytics from "./pages/admin/AdminAnalytics";
import OverviewPage from "./pages/admin/instagram-automation/OverviewPage";
import AccountPage from "./pages/admin/instagram-automation/AccountPage";
import ReelsPage from "./pages/admin/instagram-automation/ReelsPage";
import VideoAnalysisPage from "./pages/admin/instagram-automation/VideoAnalysisPage";
import KnowledgeBasePage from "./pages/admin/instagram-automation/KnowledgeBasePage";
import DmTemplatesPage from "./pages/admin/instagram-automation/DmTemplatesPage";
import CommentAutomationPage from "./pages/admin/instagram-automation/CommentAutomationPage";
import LeadsPage from "./pages/admin/instagram-automation/LeadsPage";
import FollowUpsPage from "./pages/admin/instagram-automation/FollowUpsPage";
import AutomationAnalyticsPage from "./pages/admin/instagram-automation/AnalyticsPage";
import SettingsPage from "./pages/admin/instagram-automation/SettingsPage";
import VisitorTracker from "./components/VisitorTracker";
import HelpBot from "./components/helpbot/HelpBot";

const PublicSite = () => (
  <div className="flex min-h-screen flex-col">
    <Navbar />
    <main className="flex-1">
      <HeroSection />
      <LogoStrip />
      <InstagramFeed />
      <CalculatorsSection />
      <GallerySection />
      <ServicesCards />
      <ProcessSection />
      <AboutIntro />
      <DetailedServices />
      <WhyChooseMe />
      <AboutFull />
      <Testimonials />
      <ContactSection />
    </main>
    <Footer />
    <MobileBottomBar />
    <HelpBot />
  </div>
);

const App = () => (
  <TooltipProvider>
    <Toaster />
    <Sonner />
    <BrowserRouter>
      <VisitorTracker />
      <Routes>
        <Route path="/" element={<PublicSite />} />
        <Route path="/admin" element={<AdminLogin />} />
        <Route
          path="/admin/dashboard"
          element={<AdminProtectedRoute><AdminDashboard /></AdminProtectedRoute>}
        />
        <Route
          path="/admin/upload"
          element={<AdminProtectedRoute><AdminUpload /></AdminProtectedRoute>}
        />
        <Route
          path="/admin/gallery"
          element={<AdminProtectedRoute><AdminGallery /></AdminProtectedRoute>}
        />
        <Route
          path="/admin/instagram"
          element={<AdminProtectedRoute><AdminInstagram /></AdminProtectedRoute>}
        />
        <Route
          path="/admin/testimonials"
          element={<AdminProtectedRoute><AdminTestimonials /></AdminProtectedRoute>}
        />
        <Route
          path="/admin/analytics"
          element={<AdminProtectedRoute><AdminAnalytics /></AdminProtectedRoute>}
        />
        <Route path="/admin/instagram-automation" element={<AdminProtectedRoute><OverviewPage /></AdminProtectedRoute>} />
        <Route path="/admin/instagram-automation/account" element={<AdminProtectedRoute><AccountPage /></AdminProtectedRoute>} />
        <Route path="/admin/instagram-automation/reels" element={<AdminProtectedRoute><ReelsPage /></AdminProtectedRoute>} />
        <Route path="/admin/instagram-automation/analysis" element={<AdminProtectedRoute><VideoAnalysisPage /></AdminProtectedRoute>} />
        <Route path="/admin/instagram-automation/knowledge-base" element={<AdminProtectedRoute><KnowledgeBasePage /></AdminProtectedRoute>} />
        <Route path="/admin/instagram-automation/templates" element={<AdminProtectedRoute><DmTemplatesPage /></AdminProtectedRoute>} />
        <Route path="/admin/instagram-automation/comments" element={<AdminProtectedRoute><CommentAutomationPage /></AdminProtectedRoute>} />
        <Route path="/admin/instagram-automation/leads" element={<AdminProtectedRoute><LeadsPage /></AdminProtectedRoute>} />
        <Route path="/admin/instagram-automation/follow-ups" element={<AdminProtectedRoute><FollowUpsPage /></AdminProtectedRoute>} />
        <Route path="/admin/instagram-automation/analytics" element={<AdminProtectedRoute><AutomationAnalyticsPage /></AdminProtectedRoute>} />
        <Route path="/admin/instagram-automation/settings" element={<AdminProtectedRoute><SettingsPage /></AdminProtectedRoute>} />
        <Route path="*" element={<PublicSite />} />
      </Routes>
    </BrowserRouter>
  </TooltipProvider>
);

export default App;
