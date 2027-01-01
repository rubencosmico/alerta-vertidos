import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  Timestamp
} from 'firebase/firestore';
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';

const PROJECT_ID = 'demo-alerta-vertidos';
const FIRESTORE_HOST = '127.0.0.1';
const FIRESTORE_PORT = 8089;

const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');

let testEnv;

function makeReport(overrides = {}) {
  return {
    location: { lat: 38.2669, lng: -0.6983, acc: 5.2 },
    municipalityCode: '03065',
    municipalityName: 'Elche',
    province: 'Alicante',
    placeName: 'Partida de Altabix',
    cadastralRef: '03065A012000450000AB',
    cadastralPolygon: '012',
    cadastralParcel: '00045',
    inWatercourse: false,
    wasteTypes: ['escombros', 'plasticos'],
    isHazardous: false,
    volume: 'furgoneta',
    vehicleAccess: 'furgoneta_4x4',
    description: 'Acumulación de escombros junto al camino.',
    publicPhotos: ['https://example.com/photo1.jpg'],
    hasPrivateEvidence: false,
    status: 'open',
    confirmationsCount: 0,
    recurrenceCount: 0,
    lastNotifiedChannels: [],
    reporterId: 'anon-1',
    reporterPublicLabel: null,
    privacyMode: 'anonymous',
    syncStatus: 'synced',
    createdAt: Timestamp.fromMillis(1700000000000),
    updatedAt: null,
    lastConfirmedAt: null,
    cleanedAt: null,
    ...overrides
  };
}

function makeEvent(overrides = {}) {
  return {
    type: 'confirm_still_there',
    channel: null,
    notes: 'Sigue exactamente igual.',
    photoUrl: 'https://example.com/event.jpg',
    actorId: 'user-2',
    actorLabel: 'Voluntario',
    createdAt: Timestamp.fromMillis(1700000100000),
    ...overrides
  };
}

function makePrivateEvidence(overrides = {}) {
  return {
    reportId: 'rep-1',
    reporterId: 'user-1',
    notes: 'Matrícula observada 1234 ABC',
    photos: ['https://example.com/private1.jpg'],
    createdAt: Timestamp.fromMillis(1700000000000),
    ...overrides
  };
}

function makeDossier(overrides = {}) {
  return {
    orgId: 'org-elx',
    orgName: 'ARBA Elx',
    municipalityCode: '03065',
    title: 'Expediente escombreras camino norte',
    reportIds: ['rep-1', 'rep-2'],
    targetBodies: ['Ayto. Elche', 'SEPRONA'],
    registryNumber: null,
    status: 'draft',
    createdBy: 'user-1',
    createdAt: Timestamp.fromMillis(1700000000000),
    updatedAt: null,
    ...overrides
  };
}

function anonCtx(uid = 'anon-1') {
  return testEnv.authenticatedContext(uid, {
    firebase: { sign_in_provider: 'anonymous' }
  });
}

function namedCtx(uid = 'user-1', name = 'Lucía') {
  return testEnv.authenticatedContext(uid, { name });
}

function adminCtx(uid = 'admin-1') {
  return testEnv.authenticatedContext(uid, { name: 'Admin' });
}

async function seedAdmin(uid = 'admin-1') {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'admins', uid), { active: true });
  });
}

describe('Alerta Vertidos — Firestore Security Rules', () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
        host: FIRESTORE_HOST,
        port: FIRESTORE_PORT
      }
    });
  });

  afterAll(async () => {
    if (testEnv) await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
  });

  describe('Public reads (unauthenticated)', () => {
    it('allows unauthenticated read/list of reports, events, and municipalities', async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'reports', 'rep-1'), makeReport());
        await setDoc(doc(db, 'reports', 'rep-1', 'events', 'ev-1'), makeEvent());
        await setDoc(doc(db, 'municipalities', '03065'), {
          ineCode: '03065',
          name: 'Elche'
        });
      });

      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertSucceeds(getDoc(doc(unauthDb, 'reports', 'rep-1')));
      await assertSucceeds(getDocs(collection(unauthDb, 'reports')));
      await assertSucceeds(getDoc(doc(unauthDb, 'reports', 'rep-1', 'events', 'ev-1')));
      await assertSucceeds(getDocs(collection(unauthDb, 'reports', 'rep-1', 'events')));
      await assertSucceeds(getDoc(doc(unauthDb, 'municipalities', '03065')));
      await assertSucceeds(getDocs(collection(unauthDb, 'municipalities')));
    });

    it('denies unauthenticated read of dossiers, users, admins, and unmatched paths', async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'dossiers', 'dos-1'), makeDossier());
        await setDoc(doc(db, 'users', 'user-1'), { displayName: 'Lucía' });
        await setDoc(doc(db, 'admins', 'admin-1'), { active: true });
        await setDoc(doc(db, 'unknown', 'doc-1'), { secret: true });
      });

      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(getDoc(doc(unauthDb, 'dossiers', 'dos-1')));
      await assertFails(getDoc(doc(unauthDb, 'users', 'user-1')));
      await assertFails(getDoc(doc(unauthDb, 'admins', 'admin-1')));
      await assertFails(getDoc(doc(unauthDb, 'unknown', 'doc-1')));
    });
  });

  describe('reports creation & validation', () => {
    it('allows anonymous user to create an anonymous report and named user to create a named report', async () => {
      const anonDb = anonCtx('anon-1').firestore();
      await assertSucceeds(
        setDoc(doc(anonDb, 'reports', 'rep-anon'), makeReport({
          reporterId: 'anon-1',
          privacyMode: 'anonymous',
          reporterPublicLabel: null
        }))
      );

      const userDb = namedCtx('user-1').firestore();
      await assertSucceeds(
        setDoc(doc(userDb, 'reports', 'rep-named'), makeReport({
          reporterId: 'user-1',
          privacyMode: 'named',
          reporterPublicLabel: 'Lucía G.'
        }))
      );
    });

    it('denies unauthenticated report creation', async () => {
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(setDoc(doc(unauthDb, 'reports', 'rep-1'), makeReport()));
    });

    it('rejects report create with spoofed reporterId', async () => {
      const userDb = namedCtx('user-1').firestore();
      await assertFails(
        setDoc(doc(userDb, 'reports', 'rep-spoof'), makeReport({
          reporterId: 'other-user'
        }))
      );
    });

    it('rejects report create with invalid volume, > 3 photos, or extra fields', async () => {
      const userDb = namedCtx('user-1').firestore();

      await assertFails(
        setDoc(doc(userDb, 'reports', 'rep-vol'), makeReport({
          reporterId: 'user-1',
          volume: 'gigante_invalido'
        }))
      );

      await assertFails(
        setDoc(doc(userDb, 'reports', 'rep-photos'), makeReport({
          reporterId: 'user-1',
          publicPhotos: [
            'https://example.com/1.jpg',
            'https://example.com/2.jpg',
            'https://example.com/3.jpg',
            'https://example.com/4.jpg'
          ]
        }))
      );

      await assertFails(
        setDoc(doc(userDb, 'reports', 'rep-extra'), makeReport({
          reporterId: 'user-1',
          evilField: 'injected'
        }))
      );
    });

    it('rejects report create with invalid coordinates or oversized description', async () => {
      const userDb = namedCtx('user-1').firestore();

      await assertFails(
        setDoc(doc(userDb, 'reports', 'rep-lat'), makeReport({
          reporterId: 'user-1',
          location: { lat: 95, lng: -0.69 }
        }))
      );

      await assertFails(
        setDoc(doc(userDb, 'reports', 'rep-desc'), makeReport({
          reporterId: 'user-1',
          description: 'x'.repeat(1001)
        }))
      );
    });
  });

  describe('reports updates (owner, collaborative citizen, admin) & deletes', () => {
    beforeEach(async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(
          doc(ctx.firestore(), 'reports', 'rep-1'),
          makeReport({ reporterId: 'user-1', confirmationsCount: 2, status: 'open' })
        );
      });
    });

    it('allows another signed-in user to perform collaborative updates', async () => {
      const otherDb = anonCtx('citizen-2').firestore();
      await assertSucceeds(
        updateDoc(doc(otherDb, 'reports', 'rep-1'), {
          confirmationsCount: 3,
          status: 'cleaned_verified',
          lastNotifiedChannels: ['ute_whatsapp', 'omac'],
          cleanedAt: Timestamp.fromMillis(1700000900000),
          updatedAt: Timestamp.fromMillis(1700000900000)
        })
      );
    });

    it('blocks another signed-in user from modifying location, description, or reporterId', async () => {
      const otherDb = anonCtx('citizen-2').firestore();

      await assertFails(
        updateDoc(doc(otherDb, 'reports', 'rep-1'), {
          location: { lat: 40.0, lng: -3.0, acc: 1 }
        })
      );

      await assertFails(
        updateDoc(doc(otherDb, 'reports', 'rep-1'), {
          description: 'Modificado por otro usuario'
        })
      );

      await assertFails(
        updateDoc(doc(otherDb, 'reports', 'rep-1'), {
          reporterId: 'citizen-2'
        })
      );
    });

    it('blocks owner from modifying immutable location, createdAt, or reporterId', async () => {
      const ownerDb = namedCtx('user-1').firestore();

      await assertFails(
        updateDoc(doc(ownerDb, 'reports', 'rep-1'), {
          location: { lat: 40.0, lng: -3.0, acc: 1 }
        })
      );

      await assertFails(
        updateDoc(doc(ownerDb, 'reports', 'rep-1'), {
          createdAt: Timestamp.fromMillis(1700005000000)
        })
      );

      await assertFails(
        updateDoc(doc(ownerDb, 'reports', 'rep-1'), {
          reporterId: 'user-2'
        })
      );
    });

    it('allows owner to update mutable report fields and validates against update bypass', async () => {
      const ownerDb = namedCtx('user-1').firestore();

      await assertSucceeds(
        updateDoc(doc(ownerDb, 'reports', 'rep-1'), {
          description: 'Descripción corregida por el autor.'
        })
      );

      await assertFails(
        updateDoc(doc(ownerDb, 'reports', 'rep-1'), {
          description: 'a'.repeat(1001)
        })
      );
    });

    it('allows owner or admin to delete a report, denies other users', async () => {
      await seedAdmin('admin-1');
      const otherDb = namedCtx('user-2').firestore();
      const ownerDb = namedCtx('user-1').firestore();
      const admDb = adminCtx('admin-1').firestore();

      await assertFails(deleteDoc(doc(otherDb, 'reports', 'rep-1')));
      await assertSucceeds(deleteDoc(doc(ownerDb, 'reports', 'rep-1')));

      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'reports', 'rep-2'), makeReport({ reporterId: 'user-1' }));
      });
      await assertSucceeds(deleteDoc(doc(admDb, 'reports', 'rep-2')));
    });
  });

  describe('reports/{reportId}/events', () => {
    it('allows signed-in user to create valid event, denies spoofed actorId and invalid type/url', async () => {
      const userDb = anonCtx('user-2').firestore();

      await assertSucceeds(
        setDoc(doc(userDb, 'reports', 'rep-1', 'events', 'ev-1'), makeEvent({
          actorId: 'user-2'
        }))
      );

      await assertFails(
        setDoc(doc(userDb, 'reports', 'rep-1', 'events', 'ev-spoof'), makeEvent({
          actorId: 'someone-else'
        }))
      );

      await assertFails(
        setDoc(doc(userDb, 'reports', 'rep-1', 'events', 'ev-type'), makeEvent({
          actorId: 'user-2',
          type: 'invalid_event'
        }))
      );

      await assertFails(
        setDoc(doc(userDb, 'reports', 'rep-1', 'events', 'ev-url'), makeEvent({
          actorId: 'user-2',
          photoUrl: 'javascript:alert(1)'
        }))
      );
    });

    it('keeps events immutable for non-admins and allows admin update/delete', async () => {
      await seedAdmin('admin-1');
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(
          doc(ctx.firestore(), 'reports', 'rep-1', 'events', 'ev-1'),
          makeEvent({ actorId: 'user-2' })
        );
      });

      const actorDb = namedCtx('user-2').firestore();
      const admDb = adminCtx('admin-1').firestore();

      await assertFails(
        updateDoc(doc(actorDb, 'reports', 'rep-1', 'events', 'ev-1'), { notes: 'Editado' })
      );
      await assertFails(
        deleteDoc(doc(actorDb, 'reports', 'rep-1', 'events', 'ev-1'))
      );

      await assertSucceeds(
        updateDoc(doc(admDb, 'reports', 'rep-1', 'events', 'ev-1'), { notes: 'Moderado' })
      );
      await assertSucceeds(
        deleteDoc(doc(admDb, 'reports', 'rep-1', 'events', 'ev-1'))
      );
    });
  });

  describe('privateEvidence (RGPD lockdown)', () => {
    it('allows owner create/read/update/delete and admin read/delete; blocks unauth and other users', async () => {
      await seedAdmin('admin-1');

      const ownerDb = namedCtx('user-1').firestore();
      const otherDb = namedCtx('user-2').firestore();
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      const admDb = adminCtx('admin-1').firestore();

      await assertSucceeds(
        setDoc(doc(ownerDb, 'privateEvidence', 'rep-1'), makePrivateEvidence({
          reportId: 'rep-1',
          reporterId: 'user-1'
        }))
      );

      // Strictly blocked for unauthenticated and other users
      await assertFails(getDoc(doc(unauthDb, 'privateEvidence', 'rep-1')));
      await assertFails(getDoc(doc(otherDb, 'privateEvidence', 'rep-1')));
      await assertFails(
        updateDoc(doc(otherDb, 'privateEvidence', 'rep-1'), { notes: 'Spy edit' })
      );
      await assertFails(deleteDoc(doc(otherDb, 'privateEvidence', 'rep-1')));

      // Allowed for owner and admin
      await assertSucceeds(getDoc(doc(ownerDb, 'privateEvidence', 'rep-1')));
      await assertSucceeds(getDoc(doc(admDb, 'privateEvidence', 'rep-1')));
      await assertSucceeds(
        updateDoc(doc(ownerDb, 'privateEvidence', 'rep-1'), {
          notes: 'Nota ampliada',
          updatedAt: Timestamp.fromMillis(1700000500000)
        })
      );

      // Reject > 3 photos and immutable reporterId change
      await assertFails(
        updateDoc(doc(ownerDb, 'privateEvidence', 'rep-1'), {
          photos: ['1', '2', '3', '4']
        })
      );
      await assertFails(
        updateDoc(doc(ownerDb, 'privateEvidence', 'rep-1'), {
          reporterId: 'user-2'
        })
      );

      await assertSucceeds(deleteDoc(doc(ownerDb, 'privateEvidence', 'rep-1')));
    });
  });

  describe('dossiers', () => {
    it('allows signed-in read, owner create/update/delete, and rejects non-owner modifications', async () => {
      await seedAdmin('admin-1');
      const ownerDb = namedCtx('user-1').firestore();
      const otherDb = namedCtx('user-2').firestore();
      const admDb = adminCtx('admin-1').firestore();

      await assertSucceeds(
        setDoc(doc(ownerDb, 'dossiers', 'dos-1'), makeDossier({ createdBy: 'user-1' }))
      );
      await assertSucceeds(getDoc(doc(otherDb, 'dossiers', 'dos-1')));

      // Reject non-owner update/delete
      await assertFails(
        updateDoc(doc(otherDb, 'dossiers', 'dos-1'), { status: 'filed' })
      );
      await assertFails(deleteDoc(doc(otherDb, 'dossiers', 'dos-1')));

      // Reject immutable createdBy / createdAt change by owner
      await assertFails(
        updateDoc(doc(ownerDb, 'dossiers', 'dos-1'), { createdBy: 'user-2' })
      );
      await assertFails(
        updateDoc(doc(ownerDb, 'dossiers', 'dos-1'), {
          createdAt: Timestamp.fromMillis(1700009999000)
        })
      );

      // Allow owner update & invalid schema rejection
      await assertSucceeds(
        updateDoc(doc(ownerDb, 'dossiers', 'dos-1'), {
          status: 'filed',
          registryNumber: 'REG-2027-001',
          updatedAt: Timestamp.fromMillis(1700000500000)
        })
      );
      await assertFails(
        setDoc(doc(ownerDb, 'dossiers', 'dos-empty'), makeDossier({
          createdBy: 'user-1',
          reportIds: []
        }))
      );

      // Allow admin update and owner delete
      await assertSucceeds(
        updateDoc(doc(admDb, 'dossiers', 'dos-1'), { status: 'resolved' })
      );
      await assertSucceeds(deleteDoc(doc(ownerDb, 'dossiers', 'dos-1')));
    });
  });

  describe('municipalities, users, admins', () => {
    it('allows only admins to write municipalities', async () => {
      await seedAdmin('admin-1');
      const userDb = namedCtx('user-1').firestore();
      const admDb = adminCtx('admin-1').firestore();

      await assertFails(
        setDoc(doc(userDb, 'municipalities', '03065'), { name: 'Elche' })
      );
      await assertSucceeds(
        setDoc(doc(admDb, 'municipalities', '03065'), { name: 'Elche', ineCode: '03065' })
      );
    });

    it('locks users/{uid} to owner/admin and blocks self privilege escalation', async () => {
      await seedAdmin('admin-1');
      const userDb = namedCtx('user-1').firestore();
      const otherDb = namedCtx('user-2').firestore();
      const admDb = adminCtx('admin-1').firestore();

      await assertSucceeds(
        setDoc(doc(userDb, 'users', 'user-1'), {
          displayName: 'Lucía',
          role: 'citizen'
        })
      );
      await assertFails(getDoc(doc(otherDb, 'users', 'user-1')));
      await assertFails(
        setDoc(doc(userDb, 'users', 'user-1'), {
          displayName: 'Lucía',
          isAdmin: true
        })
      );
      await assertFails(
        updateDoc(doc(userDb, 'users', 'user-1'), { role: 'coordinator' })
      );
      await assertSucceeds(getDoc(doc(admDb, 'users', 'user-1')));
    });

    it('allows only owner/admin read on admins/{uid} and denies all client writes', async () => {
      await seedAdmin('admin-1');
      const userDb = namedCtx('user-1').firestore();
      const admDb = adminCtx('admin-1').firestore();

      await assertFails(setDoc(doc(userDb, 'admins', 'user-1'), { active: true }));
      await assertFails(setDoc(doc(admDb, 'admins', 'user-2'), { active: true }));
      await assertFails(getDoc(doc(userDb, 'admins', 'admin-1')));
      await assertSucceeds(getDoc(doc(admDb, 'admins', 'admin-1')));
    });
  });
});
