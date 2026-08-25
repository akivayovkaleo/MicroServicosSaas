import 'server-only';

import { FieldValue, db } from './firebase-admin';
import {
  appointmentFromDoc,
  customerFromDoc,
  professionalFromDoc,
  serviceFromDoc,
  storeFromDoc,
} from './serialize';
import type {
  Appointment,
  AppointmentStatus,
  Customer,
  Professional,
  Service,
  Store,
} from '../types';
import { onlyDigits } from '../format';

/**
 * Every path in this file is rooted at stores/{storeId}, which is what keeps
 * tenants apart: there is no query in the product that can reach across
 * stores, because there is no collection here that is not a subcollection.
 */

export const storesRef = () => db().collection('stores');
export const storeRef = (storeId: string) => storesRef().doc(storeId);
export const servicesRef = (storeId: string) => storeRef(storeId).collection('services');
export const professionalsRef = (storeId: string) =>
  storeRef(storeId).collection('professionals');
export const customersRef = (storeId: string) => storeRef(storeId).collection('customers');
export const appointmentsRef = (storeId: string) =>
  storeRef(storeId).collection('appointments');

/** slug -> storeId. A document id gives us the uniqueness Firestore lacks. */
export const slugRef = (slug: string) => db().collection('slugs').doc(slug);

export async function getStoreById(storeId: string): Promise<Store | null> {
  const snapshot = await storeRef(storeId).get();
  return snapshot.exists ? storeFromDoc(snapshot.id, snapshot.data() ?? {}) : null;
}

export async function getStoreBySlug(slug: string): Promise<Store | null> {
  const pointer = await slugRef(slug).get();
  const storeId = pointer.exists ? (pointer.data()?.storeId as string | undefined) : undefined;
  if (!storeId) return null;
  return getStoreById(storeId);
}

export async function listStoresForOwner(ownerUid: string): Promise<Store[]> {
  const snapshot = await storesRef().where('ownerUid', '==', ownerUid).get();
  return snapshot.docs
    .map((doc) => storeFromDoc(doc.id, doc.data()))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function isSlugTaken(slug: string, exceptStoreId?: string): Promise<boolean> {
  const pointer = await slugRef(slug).get();
  if (!pointer.exists) return false;
  return pointer.data()?.storeId !== exceptStoreId;
}

export async function listServices(
  storeId: string,
  options: { onlyActive?: boolean } = {},
): Promise<Service[]> {
  const snapshot = await servicesRef(storeId).get();
  const services = snapshot.docs.map((doc) => serviceFromDoc(doc.id, doc.data()));

  return services
    .filter((service) => (options.onlyActive ? service.active : true))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'pt-BR'));
}

export async function listProfessionals(
  storeId: string,
  options: { onlyActive?: boolean } = {},
): Promise<Professional[]> {
  const snapshot = await professionalsRef(storeId).get();
  const professionals = snapshot.docs.map((doc) => professionalFromDoc(doc.id, doc.data()));

  return professionals
    .filter((pro) => (options.onlyActive ? pro.active : true))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'pt-BR'));
}

export async function listCustomers(storeId: string, limit = 500): Promise<Customer[]> {
  const snapshot = await customersRef(storeId).orderBy('name').limit(limit).get();
  return snapshot.docs.map((doc) => customerFromDoc(doc.id, doc.data()));
}

/** Appointments for a single day, ordered as they happen. */
export async function listAppointmentsByDate(
  storeId: string,
  date: string,
): Promise<Appointment[]> {
  const snapshot = await appointmentsRef(storeId).where('date', '==', date).get();
  return snapshot.docs
    .map((doc) => appointmentFromDoc(doc.id, doc.data()))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

/** Appointments in an inclusive date range. */
export async function listAppointmentsInRange(
  storeId: string,
  from: string,
  to: string,
): Promise<Appointment[]> {
  const snapshot = await appointmentsRef(storeId)
    .where('date', '>=', from)
    .where('date', '<=', to)
    .get();

  return snapshot.docs
    .map((doc) => appointmentFromDoc(doc.id, doc.data()))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
}

/**
 * Most recent appointments across the whole store, newest first.
 *
 * Used to build the per-customer counters on the customer list. Bounded on
 * purpose: a shop with years of history does not need every row read to show
 * how often someone comes in.
 */
export async function listRecentAppointments(
  storeId: string,
  limit = 3000,
): Promise<Appointment[]> {
  const snapshot = await appointmentsRef(storeId)
    .orderBy('startAt', 'desc')
    .limit(limit)
    .get();

  return snapshot.docs.map((doc) => appointmentFromDoc(doc.id, doc.data()));
}

export async function listAppointmentsForCustomer(
  storeId: string,
  customerId: string,
): Promise<Appointment[]> {
  const snapshot = await appointmentsRef(storeId)
    .where('customerId', '==', customerId)
    .get();

  return snapshot.docs
    .map((doc) => appointmentFromDoc(doc.id, doc.data()))
    .sort((a, b) => b.startAt.localeCompare(a.startAt));
}

/**
 * First upcoming appointment matching `match`, or null.
 *
 * Deliberately queried by date alone and filtered in memory. Combining an
 * equality filter (serviceId, professionalId) with a range filter on `date`
 * would require a composite index — something the caller would have to deploy
 * by hand, and which the emulator does not enforce, so it would break only
 * after going live. The set of future appointments is small by nature.
 */
export async function findFutureAppointment(
  storeId: string,
  fromDate: string,
  match: (appointment: Appointment) => boolean,
): Promise<Appointment | null> {
  const snapshot = await appointmentsRef(storeId).where('date', '>=', fromDate).get();

  for (const doc of snapshot.docs) {
    const appointment = appointmentFromDoc(doc.id, doc.data());
    if (appointment.status === 'cancelado') continue;
    if (match(appointment)) return appointment;
  }
  return null;
}

/**
 * Finds an existing customer by phone, or creates one.
 *
 * Phone is the identity a walk-in customer actually has, so the public page
 * reuses the record instead of piling up duplicates for a regular.
 */
export async function upsertCustomerByPhone(
  storeId: string,
  input: { name: string; phone: string; email?: string | null },
): Promise<Customer> {
  const digits = onlyDigits(input.phone);
  const existing = await customersRef(storeId).where('phoneDigits', '==', digits).limit(1).get();

  if (!existing.empty) {
    const doc = existing.docs[0];
    const update: Record<string, unknown> = {};
    // Keep the freshest spelling of the name and a newly supplied e-mail.
    if (input.name && input.name !== doc.data().name) update.name = input.name;
    if (input.email) update.email = input.email;
    if (Object.keys(update).length > 0) await doc.ref.update(update);

    return customerFromDoc(doc.id, { ...doc.data(), ...update });
  }

  const ref = customersRef(storeId).doc();
  const payload = {
    name: input.name,
    phone: input.phone,
    phoneDigits: digits,
    email: input.email ?? null,
    notes: '',
    createdAt: FieldValue.serverTimestamp(),
    lastVisit: null,
  };
  await ref.set(payload);

  return customerFromDoc(ref.id, { ...payload, createdAt: new Date() });
}

export async function setAppointmentStatus(
  storeId: string,
  appointmentId: string,
  status: AppointmentStatus,
): Promise<void> {
  const ref = appointmentsRef(storeId).doc(appointmentId);
  const snapshot = await ref.get();
  if (!snapshot.exists) return;

  await ref.update({ status, updatedAt: FieldValue.serverTimestamp() });

  // "Concluído" is the moment a visit actually happened — that is what the
  // customer list means by "última visita".
  if (status === 'concluido') {
    const customerId = snapshot.data()?.customerId as string | undefined;
    const startAt = snapshot.data()?.startAt;
    if (customerId) {
      await customersRef(storeId)
        .doc(customerId)
        .update({ lastVisit: startAt ?? FieldValue.serverTimestamp() })
        .catch(() => undefined); // A deleted customer must not fail the update.
    }
  }
}
