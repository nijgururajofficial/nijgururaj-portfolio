// Entry for the standalone /work case-study pages.
import './styles/fonts';
import './styles/tokens.css';
import './styles/base.css';
import './styles/chrome.css';
import './styles/diagram.css';
import './styles/case.css';
import { mountDiagrams } from './diagrams/mount';
import { mountLive } from './ui/live';
import { enhanceCases } from './ui/caseEnhance';
import { initTransitions } from './ui/motion';

mountDiagrams(document);
mountLive(document);
enhanceCases(document);
initTransitions();
