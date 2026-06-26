export const AMBIENT_SOUNDS = {
  rain: {
    label: "Lluvia",
    // Free rain ambience (royalty-free)
    src: "https://cdn.freesound.org/previews/531/531947_6480792-lq.mp3",
  },
  white_noise: {
    label: "Ruido Blanco",
    src: "https://cdn.freesound.org/previews/629/629242_13982817-lq.mp3",
  },
  brown_noise: {
    label: "Ruido Negro",
    src: "https://cdn.freesound.org/previews/612/612858_5674468-lq.mp3",
  },
  grey_noise: {
    label: "Ruido Gris",
    src: "https://cdn.freesound.org/previews/131/131032_2398403-lq.mp3",
  },
} as const;

// 24/7 lofi radio streams (YouTube-backed m3u8 are not directly playable,
// so we use a community lofi stream that exposes a direct audio URL)
export const LOFI_STREAMS = [
  {
    label: "Lofi Girl Radio",
    src: "https://play.streamafrica.net/lofiradio",
  },
  {
    label: "Chillhop Radio",
    src: "https://streams.fluxfm.de/Chillhop/mp3-128/streams.fluxfm.de/",
  },
  {
    label: "Box Lofi Radio",
    src: "https://boxradio-edge-00.streamafrica.net/lofi",
  },
] as const;

export const URGENCY_COLORS: Record<string, string> = {
  low: "bg-emerald-100 text-emerald-700 border-emerald-300",
  medium: "bg-amber-100 text-amber-700 border-amber-300",
  high: "bg-rose-100 text-rose-700 border-rose-300",
};

export const ENERGY_COLORS: Record<string, string> = {
  low: "bg-sky-100 text-sky-700",
  medium: "bg-violet-100 text-violet-700",
  high: "bg-orange-100 text-orange-700",
};

export const DEFAULT_CATEGORIES = [
  "Trabajo",
  "Estudio",
  "Personal",
  "Salud",
  "Creatividad",
];
