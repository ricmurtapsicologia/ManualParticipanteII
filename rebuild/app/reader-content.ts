import multimediaData from '../content/multimedia-manifest.json';
import semanticData from '../content/semantic-pages.json';
import quizData from '../content/chapter-quizzes.json';
import enrichmentData from '../content/chapter-enrichment.json';

export const readerContent = {
  pages: semanticData.pages,
  quizzes: quizData,
  enrichment: enrichmentData,
  multimedia: multimediaData
};
