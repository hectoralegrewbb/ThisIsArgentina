/**
 * Recortes de diario del modo historia: al ganar cada misión, una tapa en pixel art cuenta lo
 * que pasó, como una cinemática. Diarios de mentira, personajes de mentira, historia de verdad.
 */
export type ClippingArt =
  | 'bridge'
  | 'cacerola'
  | 'crowd'
  | 'helicopter'
  | 'pot'
  | 'prices'
  | 'tractor'
  | 'vote'
  | 'congress'
  | 'rubble'
  | 'queue'
  | 'list'
  | 'camera'
  | 'chainsaw'
  | 'trophy'
  | 'obelisk';

export interface Clipping {
  paper: string;
  date: string;
  headline: string;
  deck: string;
  art: ClippingArt;
  /** Epígrafe chiquito bajo el dibujo. */
  caption: string;
}

export const papers = ['El Clarinete', 'La Noción', 'Página/13', 'Crónica Roja', 'Ámbito Gris'] as const;

export const clippings: Record<string, Clipping> = {
  dic1: {
    paper: 'Crónica Roja',
    date: '19 de diciembre de 2001',
    headline: '¡CRUZARON EL PUENTE!',
    deck: 'Columnas del conurbano rompieron el cordón y entraron a la Capital. El Gobierno dice que "es gente que pasea".',
    art: 'bridge',
    caption: 'Vecinos del sur, rumbo al centro. Ninguno con plazo fijo.',
  },
  dic2: {
    paper: 'El Clarinete',
    date: '19 de diciembre de 2001',
    headline: 'Cacerolazo en la 9 de Julio',
    deck: 'Miles de cacerolas llegaron al Obelisco tras el estado de sitio. El hidrante se quedó sin agua; la gente, sin miedo.',
    art: 'cacerola',
    caption: 'Ollas vacías, ruido lleno.',
  },
  dic3: {
    paper: 'Página/13',
    date: '20 de diciembre de 2001',
    headline: 'La Plaza es del pueblo',
    deck: 'Tras horas de represión, los vecinos sostuvieron la Pirámide, la Catedral y el Cabildo. En la Rosada ya calentaban motores. De hélice.',
    art: 'crowd',
    caption: 'La Pirámide, otra vez en manos de quienes la pagaron.',
  },
  dic4: {
    paper: 'El Clarinete',
    date: '20 de diciembre de 2001',
    headline: 'DON LENTÍSIMO SE FUE EN HELICÓPTERO',
    deck: 'Con la Plaza llena y las cacerolas sonando, el presidente renunció y despegó desde la terraza de la Rosada. Hubo cinco presidentes en once días. El corralito se quedó.',
    art: 'helicopter',
    caption: 'La última foto de un plan que no tenía plan.',
  },
  hip1: {
    paper: 'La Noción',
    date: 'Mayo de 1989',
    headline: 'Ollas populares en todo el conurbano',
    deck: 'Con precios que cambian dos veces por día, los barrios se organizan: lo que hay, se reparte. La Tía Pocha sirvió 300 platos.',
    art: 'pot',
    caption: 'Guiso de lo que hubo. Repetir, a la fila.',
  },
  hip2: {
    paper: 'Ámbito Gris',
    date: 'Junio de 1989',
    headline: 'Inflación del 200% mensual',
    deck: 'Los supermercados esconden mercadería para remarcarla. Vecinos tomaron tres sucursales y clavaron el cartel. Analistas: "el problema es que la gente come".',
    art: 'prices',
    caption: 'El único precio que no subió fue el del cartel.',
  },
  hip3: {
    paper: 'Crónica Roja',
    date: 'Julio de 1989',
    headline: 'SE QUEDÓ SIN ETIQUETAS',
    deck: 'El Remarcador abandonó la City con los bolsillos llenos. Hubo traspaso anticipado del mando. Los precios, como siempre, no se enteraron.',
    art: 'prices',
    caption: 'La remarcadora, abandonada. La ganancia, a salvo.',
  },
  cam1: {
    paper: 'La Noción',
    date: 'Marzo de 2008',
    headline: 'Cortes de ruta por las retenciones',
    deck: 'Tractores cortaron el puente, el cruce y la ruta sur. No pasa ni la soja ni los fideos. Los peones siguen en negro, pero eso no es noticia.',
    art: 'tractor',
    caption: 'Tres cortes y un patrón esperando: la imagen del año.',
  },
  cam2: {
    paper: 'El Clarinete',
    date: 'Junio de 2008',
    headline: 'La caravana llegó al pueblo',
    deck: 'Doscientos tractores llenaron la plaza. El precio de la soja se decide en Chicago; el conflicto, en el Congreso.',
    art: 'tractor',
    caption: 'Ruedas grandes, discusión más grande.',
  },
  cam3: {
    paper: 'Página/13',
    date: '17 de julio de 2008',
    headline: '"MI VOTO NO ES AFIRMATIVO"',
    deck: 'A las cuatro de la mañana, El Desempatador rompió el empate en el Senado y la ley de retenciones cayó. El silo, lleno. El peón, igual.',
    art: 'vote',
    caption: 'Una votación ganada por uno. Y nadie entendió si era sí o no.',
  },
  ton1: {
    paper: 'La Noción',
    date: '14 de diciembre de 2017',
    headline: 'Sesión especial con la plaza llena',
    deck: 'Jubilados y vecinos llegaron a la escalinata del Congreso antes de que se votara la reforma previsional. Adentro buscaban el micrófono.',
    art: 'congress',
    caption: 'Choripán para los que llegaron caminando.',
  },
  ton2: {
    paper: 'Crónica Roja',
    date: '18 de diciembre de 2017',
    headline: 'BATALLA EN LA PLAZA DEL CONGRESO',
    deck: 'Escombros, gases y balas de goma. Los jubilados subieron la escalinata igual. Despacio, pero todos.',
    art: 'rubble',
    caption: 'Ellos construyeron el país; ahora no los dejan subir una escalera.',
  },
  ton3: {
    paper: 'Ámbito Gris',
    date: '19 de diciembre de 2017',
    headline: '"Catorce toneladas de piedras"',
    deck: 'El Gobierno contó las piedras una por una. Las jubilaciones las recortó en bloque. Un diputado se despertó a tiempo para pedir un choripán.',
    art: 'rubble',
    caption: 'La balanza oficial pesa piedras. Los haberes, no.',
  },
  vac1: {
    paper: 'El Clarinete',
    date: 'Febrero de 2021',
    headline: 'Filas eternas en el vacunatorio',
    deck: 'Adultos mayores esperan al sol desde la madrugada. Una enfermera abrió la puerta de la guardia: "acá se vacuna por orden de llegada".',
    art: 'queue',
    caption: 'La fila de los que no conocen a nadie.',
  },
  vac2: {
    paper: 'Página/13',
    date: 'Febrero de 2021',
    headline: 'Apareció la lista VIP',
    deck: 'Nombres, apellidos y "amigo de". Ni un colectivero, ni una maestra. Estaba en el archivo, al lado de los protocolos que nadie respetó.',
    art: 'list',
    caption: 'Orden de llegada, según el apellido.',
  },
  vac3: {
    paper: 'La Noción',
    date: 'Febrero de 2021',
    headline: 'ESCÁNDALO EN VIVO',
    deck: 'La lista se leyó entera en la tele. El Padrino dice que es "una operación de prensa" aunque la firmó él. La Enfermera Firme sigue vacunando.',
    art: 'camera',
    caption: 'Al aire: la otra fila, la que tenía sillas.',
  },
  mot1: {
    paper: 'Ámbito Gris',
    date: 'Diciembre de 2023',
    headline: 'Motosierra a los ministerios',
    deck: 'El Ajustador recortó nueve ministerios en una tarde. Los vecinos recuperaron algunos y bancaron el Obelisco. El mercado aplaudió igual.',
    art: 'chainsaw',
    caption: 'Recortes para abajo; blanqueo para arriba.',
  },
  mot2: {
    paper: 'El Clarinete',
    date: 'Enero de 2024',
    headline: 'La licuadora no para',
    deck: 'Sueldos y jubilaciones, licuados. La Contadora presentó superávit en Excel. Los jubilados le recordaron quién sostiene la planilla.',
    art: 'prices',
    caption: 'La celda de abajo, la que sostiene todo.',
  },
  mot3: {
    paper: 'Crónica Roja',
    date: 'Marzo de 2024',
    headline: '¡SE QUEDÓ SIN NAFTA!',
    deck: 'La motosierra se apagó frente a la Rosada. El Ajustador llamó al mercado; el mercado no atendió. Los miércoles siguen.',
    art: 'chainsaw',
    caption: 'La organización no se licúa.',
  },
  sca1: {
    paper: 'Crónica Roja',
    date: '18 de diciembre de 2022',
    headline: '¡CAMPEONES DEL MUNDO!',
    deck: 'Después de treinta y seis años, por penales. Pibes que salieron del potrero. En el club del barrio lloraron hasta los de la otra facción.',
    art: 'trophy',
    caption: 'Esta copa no la cotiza ningún banco.',
  },
  sca2: {
    paper: 'Página/13',
    date: '18 de diciembre de 2022',
    headline: 'Todos al Obelisco',
    deck: 'Millones de personas en la 9 de Julio. Ninguna facción, ninguna grieta. Una nieta en los hombros de su abuelo vio todo.',
    art: 'obelisk',
    caption: 'Casi nunca es así. Por eso hay que acordarse.',
  },
  sca3: {
    paper: 'La Noción',
    date: '20 de diciembre de 2022',
    headline: 'La vuelta del pueblo',
    deck: 'Cinco crisis, tres ajustes y un bombo después, la Plaza se llenó de festejo. Cuando estamos todos juntos, no hay quien nos pare.',
    art: 'crowd',
    caption: 'La próxima historia la cuenta la nieta.',
  },
};

export function clippingFor(missionId: string | null): Clipping | undefined {
  return missionId ? clippings[missionId] : undefined;
}
