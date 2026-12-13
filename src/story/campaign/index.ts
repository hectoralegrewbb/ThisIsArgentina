import type { ChapterDef } from '../chapters';
import { campo } from './campo';
import { diciembreNegro } from './diciembreNegro';
import { hiperinflacion } from './hiperinflacion';
import { toneladas } from './toneladas';
import { vacunatorio } from './vacunatorio';
import { motosierra } from './motosierra';
import { scaloneta } from './scaloneta';

/**
 * Campaña "Historia argentina" (GDD §7): siete capítulos, cada uno con 3 o 4 misiones por
 * objetivos y una mecánica propia. Los que todavía no tienen misiones se muestran como "Próximamente".
 */
export interface CampaignChapter {
  id: string;
  number: number;
  year: string;
  title: string;
  teaser: string;
  /** La mecánica propia del capítulo, en una línea. */
  mechanic: string;
  /** Color del capítulo en la pantalla de historia. */
  color: string;
  missions: ChapterDef[];
}

export const campaign: CampaignChapter[] = [
  {
    id: 'diciembreNegro',
    number: 1,
    year: '2001',
    title: 'Diciembre negro',
    teaser: 'Del Puente Pueyrredón a la puerta de la Rosada, con un bombo y muchas cacerolas.',
    mechanic: 'La columna crece sumando gente en el camino.',
    color: '#e2453c',
    missions: diciembreNegro,
  },
  {
    id: 'hiper',
    number: 2,
    year: '1989',
    title: 'Hiperinflación',
    teaser: 'Rulito estrena su bombo mientras los precios suben solos, de Rosario a la City.',
    mechanic: 'El cartel remarca en vivo: tomá almacenes y súper para frenarlo.',
    color: '#f6c445',
    missions: hiperinflacion,
  },
  {
    id: 'campo',
    number: 3,
    year: '2008',
    title: 'El campo',
    teaser: 'Rulo queda varado en un corte de ruta y termina tomando mate arriba de un tractor.',
    mechanic: 'Tractorazo: los tractores cortan, cubren a los suyos y el barro no los frena.',
    color: '#79bd62',
    missions: campo,
  },
  {
    id: 'toneladas',
    number: 4,
    year: '2017',
    title: 'Las 14 toneladas',
    teaser: 'Rulo, con canas, baja con los jubilados hasta el Congreso mientras llueven piedras.',
    mechanic: 'El suelo cambia: las pedradas dejan escombros que frenan y cubren.',
    color: '#9aa3b5',
    missions: toneladas,
  },
  {
    id: 'vacunatorio',
    number: 5,
    year: '2021',
    title: 'Vacunatorio VIP',
    teaser: 'Rulo hace la fila de la vacuna y se entera de que hay otra fila.',
    mechanic: 'Infiltración: guardias que miran, alarma y credenciales de amigo.',
    color: '#74acdf',
    missions: vacunatorio,
  },
  {
    id: 'motosierra',
    number: 6,
    year: '2023',
    title: 'La motosierra',
    teaser: 'Rulo, jubilado, contra El Ajustador y su motosierra.',
    mechanic: 'Recortes: te sacan algo cada tanto y lo recuperás tomando ministerios.',
    color: '#8b5cf6',
    missions: motosierra,
  },
  {
    id: 'scaloneta',
    number: 7,
    year: '2022',
    title: 'La Scaloneta',
    teaser: 'Epílogo: Rulo, con su nieta en los hombros, festeja con todas las facciones juntas.',
    mechanic: 'Festejo: no hay rival, hay gente. Cantá con los amontonamientos para que abran paso.',
    color: '#f4f1ea',
    missions: scaloneta,
  },
];

/** Todas las misiones de la campaña, en orden de juego. */
export const campaignMissions = (): ChapterDef[] => campaign.flatMap((chapter) => chapter.missions);

/** El capítulo de la campaña al que pertenece una misión. */
export const campaignChapterOf = (missionId: string | null | undefined): CampaignChapter | undefined =>
  campaign.find((chapter) => chapter.missions.some((mission) => mission.id === missionId));
