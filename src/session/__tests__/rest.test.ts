/**
 * Le décompte du repos hors de l'app : quand il part au volet, et quand il en
 * revient.
 *
 * Le module natif n'existe pas sous Jest ; c'est son enveloppe (`countdown.ts`)
 * qu'on remplace, pour vérifier ce que `rest.ts` lui demande. La règle gardée
 * ici : le décompte n'est montré **que** hors de l'app et **que** pendant un
 * repos qui court — jamais en même temps que la barre, jamais pour un repos
 * fini.
 *
 * Puis l'alerte de fin : une seule dans le volet, retirée dès qu'elle n'a plus
 * rien à annoncer (#15). `expo-notifications` est remplacé par un petit système
 * en mémoire, assez lent pour que deux demandes puissent se croiser.
 */

import * as Notifications from 'expo-notifications';
import { AppState, type AppStateStatus } from 'react-native';

import { getPreferences } from '@/db';
import { resetDatabase } from '@/test/database';

import { hideRestCountdown, showRestCountdown } from '../countdown';
import {
  adjustRest,
  getRest,
  initRestNotifications,
  setNotifications,
  setRestUpNext,
  startRest,
  stopRest,
} from '../rest';

jest.mock('../countdown', () => ({
  showRestCountdown: jest.fn(() => true),
  hideRestCountdown: jest.fn(),
}));

const show = jest.mocked(showRestCountdown);
const hide = jest.mocked(hideRestCountdown);

let listeners: ((next: AppStateStatus) => void)[] = [];

function moveTo(next: AppStateStatus): void {
  listeners.forEach((listener) => listener(next));
}

beforeEach(() => {
  jest.useFakeTimers();
  // Les notifications et leur canal dépendent des réglages, lus en base.
  resetDatabase();
  listeners = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    listeners.push(listener as (next: AppStateStatus) => void);

    return {
      remove: () => {
        listeners = listeners.filter((other) => other !== listener);
      },
    };
  });
});

afterEach(() => {
  stopRest();
  setRestUpNext(null);
  jest.clearAllMocks();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('le décompte hors de l’app', () => {
  it('part au volet quand l’app quitte l’écran pendant un repos', () => {
    jest.setSystemTime(new Date('2026-11-15T10:00:00Z'));
    setRestUpNext('Développé couché');
    startRest(90);

    moveTo('background');

    expect(show).toHaveBeenCalledWith({
      endsAt: new Date('2026-11-15T10:01:30Z').getTime(),
      title: 'Repos',
      body: 'À suivre : Développé couché',
      channelId: 'rest-countdown',
    });
  });

  it('dit qu’il n’y a plus rien à cocher quand la séance est au bout', () => {
    startRest(60);

    moveTo('background');

    expect(show).toHaveBeenCalledWith(expect.objectContaining({ body: 'Plus rien à cocher' }));
  });

  it('se retire au retour dans l’app, où la barre reprend la main', () => {
    startRest(60);
    moveTo('background');
    hide.mockClear();

    moveTo('active');

    expect(hide).toHaveBeenCalledTimes(1);
  });

  it('ne montre rien pour un repos déjà fini', () => {
    startRest(30);
    jest.setSystemTime(Date.now() + 31_000);

    moveTo('background');

    expect(show).not.toHaveBeenCalled();
  });

  it('ne montre rien sans repos, et se retire quand on le passe', () => {
    startRest(60);
    stopRest();

    moveTo('background');

    expect(show).not.toHaveBeenCalled();
    expect(hide).toHaveBeenCalled();
  });
});

describe('l’alerte de fin de repos', () => {
  /** Ce que le système tient à l'instant : identifiant → secondes avant de sonner. */
  let scheduled: Map<string, number>;
  let schedule: jest.SpyInstance;
  let dismiss: jest.SpyInstance;

  const bridge = () => new Promise<void>((resolve) => setTimeout(resolve, 50));

  beforeEach(() => {
    scheduled = new Map();
    schedule = jest
      .spyOn(Notifications, 'scheduleNotificationAsync')
      .mockImplementation(async ({ identifier = 'aléatoire', trigger }) => {
        await bridge();
        scheduled.set(identifier, (trigger as { seconds: number }).seconds);

        return identifier;
      });
    jest
      .spyOn(Notifications, 'cancelScheduledNotificationAsync')
      .mockImplementation(async (identifier) => {
        await bridge();
        scheduled.delete(identifier);
      });
    dismiss = jest.spyOn(Notifications, 'dismissNotificationAsync');
  });

  // La file vit dans le module : on la vide avant de rendre les vraies horloges,
  // sinon une annulation en attente bloquerait le test suivant.
  afterEach(async () => {
    stopRest();
    await jest.advanceTimersByTimeAsync(1_000);
    jest.mocked(Notifications.cancelScheduledNotificationAsync).mockResolvedValue();
  });

  it('porte le même identifiant d’un repos à l’autre, pour se remplacer', async () => {
    startRest(60);
    await jest.advanceTimersByTimeAsync(61_000);
    startRest(90);
    await jest.advanceTimersByTimeAsync(1_000);

    const identifiers = schedule.mock.calls.map(([request]) => request.identifier);

    expect(identifiers).toEqual(['rest-over', 'rest-over']);
  });

  it('se retire au retour dans l’app, même repos fini depuis longtemps', async () => {
    await initRestNotifications();
    startRest(30);
    moveTo('background');
    await jest.advanceTimersByTimeAsync(120_000);
    dismiss.mockClear();

    moveTo('active');

    expect(dismiss).toHaveBeenCalledWith('rest-over');
  });

  it('se retire quand le repos suivant démarre, et quand on arrête le repos', () => {
    startRest(60);
    expect(dismiss).toHaveBeenCalledTimes(1);

    stopRest();
    expect(dismiss).toHaveBeenCalledTimes(2);
  });

  it('balaie au lancement ce qui restait affiché', async () => {
    const dismissAll = jest.spyOn(Notifications, 'dismissAllNotificationsAsync');

    await initRestNotifications();

    expect(dismissAll).toHaveBeenCalledTimes(1);
  });

  it('garde la dernière échéance quand un ajustement croise une programmation', async () => {
    startRest(60);
    // 500 ms d'attente, 50 d'annulation : la programmation est en vol.
    await jest.advanceTimersByTimeAsync(570);
    adjustRest(60);
    await jest.advanceTimersByTimeAsync(2_000);

    expect(schedule).toHaveBeenCalledTimes(2);
    expect([...scheduled.keys()]).toEqual(['rest-over']);
    expect(scheduled.get('rest-over')).toBeGreaterThan(100);
  });

  it('ne laisse rien sonner quand on passe le repos pendant la programmation', async () => {
    startRest(60);
    await jest.advanceTimersByTimeAsync(570);
    stopRest();
    await jest.advanceTimersByTimeAsync(2_000);

    expect(schedule).toHaveBeenCalledTimes(1);
    expect(scheduled.size).toBe(0);
  });

  describe('notifications coupées dans les réglages', () => {
    it('ne programme rien, ne demande pas la permission, et garde le repos', async () => {
      const permission = jest.spyOn(Notifications, 'getPermissionsAsync');
      setNotifications(false);

      startRest(60);
      await jest.advanceTimersByTimeAsync(2_000);
      adjustRest(15);
      setRestUpNext('Squat');
      await jest.advanceTimersByTimeAsync(2_000);

      expect(schedule).not.toHaveBeenCalled();
      expect(permission).not.toHaveBeenCalled();
      expect(getRest()?.remaining).toBeGreaterThan(60);
    });

    it('ne pose pas le décompte au volet quand on quitte l’app', () => {
      setNotifications(false);
      startRest(60);

      moveTo('background');

      expect(show).not.toHaveBeenCalled();
    });

    it('annule l’alerte du repos qui court déjà', async () => {
      startRest(60);
      await jest.advanceTimersByTimeAsync(1_000);
      expect(scheduled.size).toBe(1);

      setNotifications(false);
      await jest.advanceTimersByTimeAsync(1_000);

      expect(scheduled.size).toBe(0);
    });

    it('la reprogramme sur ce qui reste quand on les rétablit', async () => {
      setNotifications(false);
      startRest(60);
      await jest.advanceTimersByTimeAsync(20_000);

      setNotifications(true);
      await jest.advanceTimersByTimeAsync(1_000);

      expect(getPreferences().notifications).toBe(true);
      expect(scheduled.get('rest-over')).toBeGreaterThan(35);
      expect(scheduled.get('rest-over')).toBeLessThanOrEqual(40);
    });
  });
});
