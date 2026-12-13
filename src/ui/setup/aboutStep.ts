import type { GameActions } from '../../core/actions';
import { attachRipple, h } from '../dom';
import type { PickerStep } from './pickerKit';

const faq: Array<[string, string]> = [
  ['¿Cómo se gana?', 'Derribá el Centro de Mando rival o quedate con la Casa Rosada el tiempo que marca la barra de arriba.'],
  ['¿Qué es la Influencia?', 'La plata de la política: entra sola, sube con los puntos que controlás y con los recolectables dorados. Con ella producís, construís y comprás mejoras.'],
  ['¿Cómo subo de nivel?', 'Juntá Influencia y controlá banderas del mapa: una para el Nivel 1, dos para el 2 y el 3. Cada nivel abre una habilidad y tropas nuevas.'],
  ['¿Qué son las cosas doradas del mapa?', 'Recolectables: choripanes, maletines, plata de jubilados y periodistas ensobrados. Llevalos a tu base con alguien a pie.'],
  ['¿Quién le gana a quién?', 'Cuerpo a cuerpo le gana a distancia, distancia al blindado y el blindado al cuerpo a cuerpo.'],
  ['¿Se guarda mi progreso?', 'Sí, en este navegador: victorias, capítulos de la historia y la racha del desafío del día.'],
  ['¿Los líderes son gente real?', 'No. Son personajes paródicos con nombre inventado, guiños a la historia política y no retratos de nadie.'],
];

/** Acerca de y preguntas frecuentes, con la guía a un toque. */
export function createAboutStep(actions: GameActions): PickerStep {
  const guide = h('button', { class: 'about__guide', type: 'button' }, [h('span', { class: 'about__guideMark', 'aria-hidden': 'true', text: '?' }), h('span', { text: 'Ver la guía de cómo jugar' })]);
  attachRipple(guide);
  guide.addEventListener('click', () => actions.openHelp());

  const el = h('section', { class: 'picker__step picker__step--about', 'data-step': 'about' }, [
    h('div', { class: 'about__intro' }, [
      h('p', { text: 'This Is Argentina es un juego de estrategia en tiempo real: cinco bandos se pelean la plaza y la Casa Rosada, con la historia argentina como escenario.' }),
      h('p', { class: 'about__disclaimer', text: 'Sátira con cariño: ninguna facción tiene toda la razón. Los personajes son inventados y cualquier parecido es pura coincidencia histórica.' }),
    ]),
    guide,
    h('h3', { class: 'settings__label', text: 'Preguntas frecuentes' }),
    h('div', { class: 'about__faq' }, faq.map(([question, answer]) => h('details', { class: 'about__item' }, [h('summary', { text: question }), h('p', { text: answer })]))),
    h('p', { class: 'about__credits', text: 'Hecho a mano en pixel art, con sonido armado por código. Proyecto independiente.' }),
    h('p', { class: 'about__credits', text: 'Marcos y botones inspirados en «Golden UI - Bigger Than Ever Edition», de Michele "Buch" Bucelli (CC BY-SA 3.0).' }),
    h('p', { class: 'about__credits', text: 'Globos de emociones: «Animated emote bubbles», de Romain Oltra (CC0).' }),
  ]);

  return { el, title: 'Acerca de', render: () => undefined };
}
