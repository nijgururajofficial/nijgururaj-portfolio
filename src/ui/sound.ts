import type { Player } from './score';

/**
 * The sound toggle. The score is off until a visitor turns it on (browsers only allow audio
 * after a click anyway), loads on first use, follows the chapter on screen, ticks faster while
 * the page scrolls, and goes quiet with the tab.
 */
export function initSound(sections: HTMLElement[], credits: HTMLElement | null) {
  const root = document.documentElement;
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-sound]')];
  if (!buttons.length || typeof AudioContext === 'undefined') {
    buttons.forEach((b) => (b.hidden = true));
    return { duck() {} };
  }
  let player: Player | null = null;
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

  const set = async (next: boolean) => {
    on = next;
    root.classList.toggle('sound-on', on);
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(on)));
    if (on) {
      if (!player) {
        const { Player } = await import('./score');
        player = new Player();
      }
      if (!on) return;
      player.setMood(moodAt());
      player.duck(ducked);
      await player.start();
      cancelAnimationFrame(raf);
      follow();
    } else {
      cancelAnimationFrame(raf);
      player?.stop();
    }
  };
  buttons.forEach((b) => b.addEventListener('click', () => void set(!on)));
  document.addEventListener('visibilitychange', () => player?.setHidden(document.hidden));

  return {
    /** Lowers the score while a letter is open. */
    duck(d: boolean) {
      ducked = d;
      player?.duck(d);
    },
  };
}
