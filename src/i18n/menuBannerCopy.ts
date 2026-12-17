import type { SupportedLocale } from "../core/models";

export type FlockMenuBannerVariant =
  | "inicio"
  | "gallinas"
  | "produccion"
  | "economia"
  | "coleccion"
  | "modulos";

export interface MenuBannerText {
  title: string;
  subtitle: string;
}

const MENU_BANNER_COPY: Record<
  SupportedLocale,
  Record<FlockMenuBannerVariant, MenuBannerText>
> = {
  es: {
    inicio: {
      title: "Tu Granja al Día",
      subtitle:
        "Consulta la puesta de hoy, el estado de tus gallineros y tus tareas diarias de un vistazo.",
    },
    gallinas: {
      title: "Gestión de Gallinas",
      subtitle:
        "Organiza tus aves por raza, edad y gallinero. Añade nuevas aves fácilmente.",
    },
    produccion: {
      title: "Control de Producción",
      subtitle:
        "Anota la puesta diaria, tamaño de huevos y porcentaje de producción.",
    },
    economia: {
      title: "Economía del Gallinero",
      subtitle:
        "Registra costes de pienso, ventas de huevos y calcula tu rentabilidad.",
    },
    coleccion: {
      title: "Colección de Razas",
      subtitle:
        "Explora y colecciona 50 razas de gallinas con origen y características.",
    },
    modulos: {
      title: "Módulos del Gallinero",
      subtitle:
        "Gestiona gallineros, salud, alimentación, tareas y herramientas activas.",
    },
  },
  en: {
    inicio: {
      title: "Your Farm Today",
      subtitle:
        "Check today's egg collection, coop status, and daily routines at a glance.",
    },
    gallinas: {
      title: "Flock Management",
      subtitle:
        "Organize your birds by breed, age, and coop. Add new hens effortlessly.",
    },
    produccion: {
      title: "Production Control",
      subtitle:
        "Log daily egg collection, egg sizes, and laying rate percentage.",
    },
    economia: {
      title: "Farm Economy",
      subtitle:
        "Track feed costs, egg sales, and calculate your real farm profitability.",
    },
    coleccion: {
      title: "Breed Collection",
      subtitle:
        "Explore and collect 50 chicken breeds with origin and traits.",
    },
    modulos: {
      title: "Coop Modules",
      subtitle:
        "Manage coops, health care, feed, reminders, and active farm tools.",
    },
  },
  fr: {
    inicio: {
      title: "Votre Ferme au Jour",
      subtitle:
        "Consultez la ponte du jour, l'état des poulaillers et vos tâches en un coup d'œil.",
    },
    gallinas: {
      title: "Gestion des Poules",
      subtitle:
        "Organisez vos volailles par race, âge et poulailler. Ajoutez des poules facilement.",
    },
    produccion: {
      title: "Suivi de Production",
      subtitle:
        "Notez la ponte quotidienne, le calibre des œufs et le taux de ponte.",
    },
    economia: {
      title: "Économie du Poulailler",
      subtitle:
        "Enregistrez les coûts d'aliments, les ventes d'œufs et calculez votre rentabilité.",
    },
    coleccion: {
      title: "Collection de Races",
      subtitle:
        "Explorez et collectionnez 50 races de poules avec origine et caractéristiques.",
    },
    modulos: {
      title: "Modules du Poulailler",
      subtitle:
        "Gérez poulaillers, santé, alimentation, rappels et outils actifs.",
    },
  },
  eu: {
    inicio: {
      title: "Zure Baserria Egunean",
      subtitle:
        "Ikusi gaurko arrautzak, oilategien egoera eta eguneroko zereginak begirada batean.",
    },
    gallinas: {
      title: "Oiloen Kudeaketa",
      subtitle:
        "Antolatu zure hegaztiak arraza, adin eta oilategiaren arabera erraz.",
    },
    produccion: {
      title: "Ekoizpenaren Kontrola",
      subtitle:
        "Idatzi eguneroko bilketa, arrautzen tamaina eta ekoizpen ehunekoa.",
    },
    economia: {
      title: "Oilategiko Ekonomia",
      subtitle:
        "Erregistratu pentsu gastuak, arrautza salmentak eta kalkulatu errentagarritasuna.",
    },
    coleccion: {
      title: "Arrazen Bilduma",
      subtitle:
        "Arakatu eta bildu 50 oilo arraza jatorri eta ezaugarriekin.",
    },
    modulos: {
      title: "Oilategiko Moduluak",
      subtitle:
        "Kudeatu oilategiak, osasuna, elikadura, zereginak eta tresna aktiboak.",
    },
  },
  pt: {
    inicio: {
      title: "A Sua Quinta Hoje",
      subtitle:
        "Consulte a recolha de hoje, o estado dos galinheiros e as tarefas diárias num relance.",
    },
    gallinas: {
      title: "Gestão de Galinhas",
      subtitle:
        "Organize as suas aves por raça, idade e galinheiro. Adicione novas aves facilmente.",
    },
    produccion: {
      title: "Controlo de Produção",
      subtitle:
        "Registe a postura diária, tamanho dos ovos e percentagem de produção.",
    },
    economia: {
      title: "Economia do Galinheiro",
      subtitle:
        "Registe custos de ração, vendas de ovos e calcule a sua rentabilidade.",
    },
    coleccion: {
      title: "Coleção de Raças",
      subtitle:
        "Explore e colecione 50 raças de galinhas com origem e características.",
    },
    modulos: {
      title: "Módulos do Galinheiro",
      subtitle:
        "Gerencie galinheiros, saúde, alimentação, tarefas e ferramentas ativas.",
    },
  },
};

export function getMenuBannerCopy(
  locale: SupportedLocale,
  variant: FlockMenuBannerVariant
): MenuBannerText {
  const pack = MENU_BANNER_COPY[locale] ?? MENU_BANNER_COPY.es;
  return pack[variant];
}
