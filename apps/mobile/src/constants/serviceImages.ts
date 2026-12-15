import type { ImageSourcePropType } from 'react-native';

/* Bundled illustrations, keyed by the catalogue slug (see api/prisma/seeds). */
export const categoryImages: Record<string, ImageSourcePropType> = {
  cleaning: require('../../assets/services/cleaning.webp'),
  plumbing: require('../../assets/services/plumbing.webp'),
  electrical: require('../../assets/services/electrical.webp'),
  'appliance-repair': require('../../assets/services/appliance-repair.webp'),
  carpentry: require('../../assets/services/carpentry.webp'),
  painting: require('../../assets/services/painting.webp'),
};

/* Per-service art; any service without its own falls back to its category image. */
export const serviceImages: Record<string, ImageSourcePropType> = {
  'bathroom-deep-clean': require('../../assets/services/bathroom-deep-clean.webp'),
  'ceiling-fan-fitting': require('../../assets/services/ceiling-fan-fitting.webp'),
  'drain-sink-unclogging': require('../../assets/services/drain-sink-unclogging.webp'),
  'flush-tank-repair': require('../../assets/services/flush-tank-repair.webp'),
  'full-home-deep-cleaning': require('../../assets/services/full-home-deep-cleaning.webp'),
  'general-rewiring': require('../../assets/services/general-rewiring.webp'),
  'hourly-housekeeper-assistant': require('../../assets/services/hourly-housekeeper-assistant.webp'),
  'kitchen-degreasing': require('../../assets/services/kitchen-degreasing.webp'),
  'mcb-fuse-diagnosis': require('../../assets/services/mcb-fuse-diagnosis.webp'),
  'plumbing-inspection': require('../../assets/services/plumbing-inspection.webp'),
  'split-ac-jet-service': require('../../assets/services/split-ac-jet-service.webp'),
  'switch-socket-replacement': require('../../assets/services/switch-socket-replacement.webp'),
  'tap-mixer-replacement': require('../../assets/services/tap-mixer-replacement.webp'),
  'door-lock-fitting': require('../../assets/services/door-lock-fitting.webp'),
  'hinge-drawer-repair': require('../../assets/services/hinge-drawer-repair.webp'),
  'furniture-assembly': require('../../assets/services/furniture-assembly.webp'),
  'single-room-accent-wall': require('../../assets/services/single-room-accent-wall.webp'),
  'water-seepage-inspection-patch': require('../../assets/services/water-seepage-inspection-patch.webp'),
  'washing-machine-diagnosis': require('../../assets/services/washing-machine-diagnosis.webp'),
  'refrigerator-inspection': require('../../assets/services/refrigerator-inspection.webp'),
};

export function getServiceImage(
  serviceSlug?: string,
  categorySlug?: string,
): ImageSourcePropType | undefined {
  return (
    (serviceSlug && serviceImages[serviceSlug]) ||
    (categorySlug && categoryImages[categorySlug]) ||
    undefined
  );
}
