import { systemClock } from '@/data/seed';
import { createCampusService } from '@/services/campusService';
import { createCampusStore } from '@/store/campusStore';
import { createPersonaStore } from '@/store/personaStore';

/** App-wide singletons. Tests create their own isolated instances instead. */
export const clock = systemClock;
export const campusStore = createCampusStore({ clock });
export const personaStore = createPersonaStore();
export const campusService = createCampusService({ campusStore, personaStore, clock });
