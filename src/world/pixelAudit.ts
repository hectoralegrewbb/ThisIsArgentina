/**
 * Control de la regla pixel en el mundo: recorre lo que hay en escena y avisa lo que se salga
 * (texto de sistema, escalas no enteras, giros libres, figuras suaves, brillo aditivo).
 * Lo usan los tests E2E con __tia.pixelAudit(); no toca nada.
 */

/** Lo mínimo que se lee de cada objeto de Phaser (así se puede probar sin navegador). */
export interface AuditNode {
  type: string;
  name?: string;
  visible?: boolean;
  alpha?: number;
  scaleX?: number;
  scaleY?: number;
  angle?: number;
  blendMode?: number | string;
  texture?: { key: string };
  list?: AuditNode[];
  alive?: { scaleX: number; scaleY: number; angle: number }[];
  getData?: (key: string) => unknown;
}

/** Figuras de Phaser con borde suave o grosor libre: en este juego todo se dibuja en la grilla. */
const softShapes = new Set(['Arc', 'Ellipse', 'Polygon', 'Rectangle', 'Star', 'Triangle', 'IsoBox', 'IsoTriangle', 'Curve', 'Line', 'Grid']);
/** Modo de mezcla aditiva (brillo que se suma, se ve difuminado). */
const addBlend = 1;

const whole = (v: number): boolean => Math.abs(v - Math.round(v)) < 1e-3;

function label(node: AuditNode): string {
  return `${node.type}${node.texture ? `:${node.texture.key}` : ''}${node.name ? `#${node.name}` : ''}`;
}

/** Devuelve una línea por cada cosa visible que rompe la regla. */
export function pixelAudit(nodes: AuditNode[]): string[] {
  const found: string[] = [];
  const walk = (node: AuditNode): void => {
    if (node.visible === false || node.alpha === 0) return;
    if (node.getData?.('pixelAuditSkip')) return;
    const name = label(node);
    if (node.type === 'Text' || node.type === 'BitmapText') found.push(`${name} texto que no es pixel`);
    if (softShapes.has(node.type)) found.push(`${name} figura suave`);
    if (node.blendMode === addBlend || node.blendMode === 'ADD') found.push(`${name} brillo aditivo`);
    if (node.type !== 'Container' && (!whole(node.scaleX ?? 1) || !whole(node.scaleY ?? 1))) found.push(`${name} escala ${node.scaleX}×${node.scaleY}`);
    if (!whole((node.angle ?? 0) / 90)) found.push(`${name} girado ${node.angle}°`);
    node.alive?.forEach((p) => {
      if (!whole(p.scaleX) || !whole(p.scaleY)) found.push(`${name} partícula a escala ${p.scaleX.toFixed(2)}`);
      if (!whole(p.angle / 90)) found.push(`${name} partícula girada ${p.angle}°`);
    });
    node.list?.forEach(walk);
  };
  nodes.forEach(walk);
  // Una línea por motivo y objeto: muchas partículas iguales no tapan el resto.
  return [...new Set(found)];
}
