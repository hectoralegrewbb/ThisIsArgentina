import { describe, expect, it } from 'vitest';
import { campaignMissions } from '../src/story/campaign';
import { chapters } from '../src/story/chapters';
import type { SpeakerIcon } from '../src/story/missionScript';
import { speakerArt } from '../src/ui/speakerPortrait';

const emoji = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u;

describe('modo historia en pixel art', () => {
  const data = JSON.stringify([campaignMissions(), chapters]);

  it('no usa emojis en diálogos ni datos de misión', () => {
    expect(data.match(emoji)).toBeNull();
  });

  it('cada personaje que habla tiene su retrato pixel', () => {
    const icons = new Set([...data.matchAll(/"icon":"([^"]+)"/g)].map((m) => m[1] as SpeakerIcon));
    expect(icons.size).toBeGreaterThan(20);
    icons.forEach((icon) => {
      const art = speakerArt(icon);
      let painted = 0;
      for (let i = 3; i < art.data.length; i += 4) if (art.data[i]) painted += 1;
      expect(painted, icon).toBeGreaterThan(40);
    });
  });
});
