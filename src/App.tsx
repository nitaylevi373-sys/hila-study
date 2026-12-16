import { MotionConfig } from 'motion/react';
import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { useContentState } from './content';
import { Shell } from './features/shell/Shell';
import { Home } from './features/home/Home';
import { TopicPage } from './features/topic/TopicPage';
import { LabGame } from './features/lab/LabGame';
import { PracticeSetup } from './features/practice/Practice';
import { Mistakes } from './features/practice/Mistakes';
import { Review } from './features/review/Review';
import { Mock } from './features/mock/Mock';
import { Cheat } from './features/cheat/Cheat';
import { SearchPage, SearchCard, SearchQuestion } from './features/search/SearchPages';
import { JourneyPage } from './features/journey/JourneyPage';
import { Settings } from './features/settings/Settings';
import { NotFound } from './features/shell/NotFound';

// the entrance exams are opened rarely, so their 325 questions load only when needed
const ExamsRoutes = lazy(() => import('./features/exams/ExamsRoutes').then(m => ({ default: m.ExamsRoutes })));
const pageWait = <div className="boot" style={{ minHeight: '40vh' }}><div className="boot-dot" /></div>;

export function App() {
  const { c, error } = useContentState();
  if (error)
    return (
      <div className="boot">
        <p style={{ maxWidth: 360, textAlign: 'center' }}>
          לא הצלחתי לטעון את החומר. בדקי את החיבור לאינטרנט ורענני את הדף.
          <br />
          <small>{error}</small>
        </p>
      </div>
    );
  if (!c)
    return (
      <div className="boot">
        <div className="boot-dot" />
      </div>
    );
  return (
    <MotionConfig reducedMotion="user">
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Home />} />
          <Route path="topic/:id" element={<TopicPage />} />
          <Route path="topic/:id/:tab" element={<TopicPage />} />
          <Route path="topic/:id/lab/:kind/:idx" element={<LabGame />} />
          <Route path="practice" element={<PracticeSetup />} />
          <Route path="mistakes" element={<Mistakes />} />
          <Route path="review" element={<Review />} />
          <Route path="mock" element={<Mock />} />
          <Route path="cheat" element={<Cheat />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="search/card/:topic/:idx" element={<SearchCard />} />
          <Route path="search/q/:qid" element={<SearchQuestion />} />
          <Route path="exams/*" element={<Suspense fallback={pageWait}><ExamsRoutes /></Suspense>} />
          <Route path="journey" element={<JourneyPage />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </MotionConfig>
  );
}
