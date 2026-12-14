import { describe, expect, it } from 'vitest';
import { pixelAudit, type AuditNode } from '../src/world/pixelAudit';

const image = (extra: Partial<AuditNode> = {}): AuditNode => ({ type: 'Image', texture: { key: 'pxDot' }, scaleX: 3, scaleY: 3, angle: 0, blendMode: 0, ...extra });

describe('control de la regla pixel', () => {
  it('deja pasar escalas enteras y giros de a cuarto', () => {
    expect(pixelAudit([image(), image({ scaleX: -3, angle: 90 }), image({ scaleX: 6, scaleY: 6, angle: -180 })])).toEqual([]);
  });

  it('marca escalas sueltas, giros libres, texto, figuras y brillo aditivo', () => {
    const found = pixelAudit([
      image({ scaleX: 4.2 }),
      image({ angle: 12 }),
      { type: 'Text', scaleX: 1, scaleY: 1 },
      { type: 'Ellipse', scaleX: 1, scaleY: 1 },
      image({ blendMode: 1 }),
    ]);
    expect(found).toHaveLength(5);
  });

  it('mira adentro de los contenedores y de las partículas vivas, y salta lo oculto', () => {
    const found = pixelAudit([
      { type: 'Container', scaleX: 0.5, scaleY: 0.5, list: [image({ scaleX: 1.5 })] },
      { type: 'ParticleEmitter', scaleX: 1, scaleY: 1, alive: [{ scaleX: 2.4, scaleY: 2.4, angle: 0 }] },
      image({ scaleX: 2.5, visible: false }),
      image({ scaleX: 2.5, getData: (key) => key === 'pixelAuditSkip' }),
    ]);
    expect(found).toHaveLength(2);
  });
});
