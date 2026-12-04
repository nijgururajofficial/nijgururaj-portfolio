import { TrackPlayer, type Track } from './track';

/**
 * The recorded score, served from /public. Measured with ffmpeg: 2:52, mastered at −11.4 LUFS
 * with peaks just over 0 dBFS, fading out from 2:46 into 2.2 s of silence. So it plays about
 * 7.5 dB down (around −19 LUFS, background level), and loops at 2:49.5, where the end of the
 * fade-out blends into the quiet opening.
 */
const TRACK: Track = { src: '/audio/seven-ticks-before-dawn.mp3', end: 169.5, level: 0.42 };

interface Voice {
  start(): Promise<void>;
  stop(): void;
  duck(on: boolean): void;
  setHidden(hidden: boolean): void;
  setMood(i: number): void;
  setMotion(v: number): void;
}

/**
 * The sound toggle. The score is off until a visitor turns it on (browsers only allow audio
 * after a click anyway). It plays the recorded track; if that can't load, it falls back to the
 * score generated in the browser (./score), which follows the chapter and the camera. Either
 * way it fades in and out, quiets under a letter, and pauses with the tab.
 */
export function initSound(sections: HTMLElement[], credits: HTMLElement | null) {
  const root = document.documentElement;
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-sound]')];
  if (!buttons.length || typeof AudioContext === 'undefined') {
    buttons.forEach((b) => (b.hidden = true));
    return { duck() {} };
  }
  let player: Voice | null = null;
  let fellBack = false;
  let on = false, raf = 0, lastY = scrollY, motion = 0, frame = 0, ducked = false;

  const moodAt = () => {
    const mid = innerHeight * 0.5;
    if (credits && credits.getBoundingClientRect().top < mid) return sections.length;
    let i = 0;
    sections.forEach((s, k) => { if (s.getBoundingClientRect().top < mid) i = k; });
    return i;
  };
  const follow = () => {
    raf = requestAnimationFrame(follow);
    const y = scrollY;
    motion += (Math.min(1, Math.abs(y - lastY) / 36) - motion) * 0.08;
    lastY = y;
    player?.setMotion(motion);
    if (frame++ % 10 === 0) player?.setMood(moodAt());
  };

  const fallBack = async () => {
    if (fellBack) return;
    fellBack = true;
    console.warn('The recorded score could not load; playing the generated one instead.');
    player?.stop();
    const { Player } = await import('./score');
    player = new Player();
    if (on) {
      player.setMood(moodAt());
      player.duck(ducked);
      await player.start();
    }
  };

  const set = (next: boolean) => {
    on = next;
    root.classList.toggle('sound-on', on);
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(on)));
    if (on) {
      // created and started inside the click, so every browser counts it as user-initiated
      if (!player) player = new TrackPlayer(TRACK, () => void fallBack());
      player.setMood(moodAt());
      player.duck(ducked);
      player.start().catch(() => void fallBack());
      cancelAnimationFrame(raf);
      follow();
    } else {
      cancelAnimationFrame(raf);
      player?.stop();
    }
  };
  buttons.forEach((b) => b.addEventListener('click', () => set(!on)));
  document.addEventListener('visibilitychange', () => player?.setHidden(document.hidden));

  return {
    /** Lowers the score while a letter is open. */
    duck(d: boolean) {
      ducked = d;
      player?.duck(d);
    },
  };
}
