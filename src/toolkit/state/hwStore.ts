import { readRequesterAssets, readTicketFromPage, requesterIdOfLastTicket } from '../core/freshworks';
import { BRAND } from '../../shared/brand';
import { create } from 'zustand';
import { toIsoDate } from '../core/dates';
import { extractHardwareInfo, type DeviceOption, type HwExtract } from '../core/hardware/extract';
import { emptyForm, pickEmployeeId, suggestType, type HwField, type HwForm } from '../core/hardware/model';
import type { PastedData } from '../core/paste';
import { findLaptops, type LaptopList } from '../core/hardware/laptopList';
import { storage } from '../core/storage';
import { useStore } from './store';

/**
 * State of the Hardware Form Generator. The form in progress lives in
 * sessionStorage (gone when the browser closes); form preferences
 * (location, theme, custom logo) are remembered in localStorage.
 */
interface Prefs {
  location: string;
  theme: HwForm['theme'];
  logo: string | null;
  /** Laptop names start with these letters (used to spot devices in pasted text). */
  devicePrefixes: string[];
  /** Optional: address of the SharePoint laptop list (for the "Open list" button). */
  laptopListUrl: string;
}
export interface UserRef {
  host: string;
  sysId: string;
}

interface HwState {
  form: HwForm;
  devices: DeviceOption[];
  description: string;
  suggestedType: HwForm['type'];
  warnings: string[];
  importing: boolean;
  lastImport: number | null;
  prefs: Prefs;
  /** The company's laptop list (SharePoint export), kept in this browser only. */
  laptops: LaptopList | null;
  setLaptops(l: LaptopList | null): void;
  /** Fills the current device from the laptop list when it is still empty. */
  autoLaptop(): void;
  /** Standalone mode: the employee's ServiceNow record, for the devices download. */
  userRef: UserRef | null;
  setUserRef(r: UserRef | null): void;
  patch(p: Partial<HwForm>): void;
  setField(k: HwField, v: string): void;
  /**
   * Device list buttons: put a laptop in "current" or "new". Clicking the role it already has clears it again;
   * a laptop is never in both fields at once.
   */
  assignDevice(device: string, role: 'current' | 'new'): void;
  importFromServiceNow(): Promise<HwExtract | null>;
  /** Standalone mode: fills the form from pasted ServiceNow data. */
  importFromPaste(p: PastedData): void;
  manualEntry(): void;
  clear(): void;
  /** Takes over a form handed over from another window ("pop out"). */
  loadHandoff(form: HwForm, devices: DeviceOption[]): void;
  setPrefs(p: Partial<Prefs>): void;
}

const today = () => toIsoDate(new Date());
const repName = () => {
  const s = useStore.getState();
  return s.settings.technicianName || s.snapshot?.sessionUser || '';
};
/** The company's laptop list in SharePoint (opened by "Check in SharePoint"), from brand.ts. */
export const DEFAULT_LAPTOP_LIST_URL = BRAND.laptopListUrl;
const loadPrefs = (): Prefs => {
  const p: Prefs = { location: BRAND.defaultLocation, theme: 'light', logo: null, devicePrefixes: [...BRAND.devicePrefixes], laptopListUrl: '', ...storage.get<Partial<Prefs>>('hw.prefs', {}) };
  // "The Hague" was the default copied from the Odido version; Bluewater's default replaces it.
  if (!p.location || p.location === 'The Hague') p.location = BRAND.defaultLocation;
  return { ...p, laptopListUrl: p.laptopListUrl || DEFAULT_LAPTOP_LIST_URL };
};
const fresh = (prefs: Prefs): HwForm => ({ ...emptyForm(today(), repName()), location: prefs.location, theme: prefs.theme });

export const useHw = create<HwState>((set, get) => {
  const prefs = loadPrefs();
  const saved = storage.session.get<HwForm | null>('hw.form', null);
  const persist = (form: HwForm) => storage.session.set('hw.form', form);
  return {
    // The form follows the saved colour preference (light by default).
    form: saved ? { ...fresh(prefs), ...saved, theme: prefs.theme, ...(saved.location === 'The Hague' ? { location: prefs.location } : {}) } : fresh(prefs),
    devices: storage.session.get<DeviceOption[]>('hw.devices', []),
    description: '',
    suggestedType: '',
    warnings: [],
    importing: false,
    lastImport: null,
    prefs,
    laptops: storage.get<LaptopList | null>('hw.laptops', null),
    setLaptops(l) {
      if (l) storage.set('hw.laptops', l);
      else storage.remove('hw.laptops');
      set({ laptops: l });
      get().autoLaptop();
    },
    assignDevice(device, role) {
      const f = get().form;
      const key = role === 'current' ? 'currentDevice' : 'newDevice';
      const other = role === 'current' ? 'newDevice' : 'currentDevice';
      const form = { ...f, fromServiceNow: { ...f.fromServiceNow, [key]: false } };
      if (f[key] === device) form[key] = ''; // second click: undo
      else {
        form[key] = device;
        if (f[other] === device) form[other] = '';
      }
      persist(form);
      set({ form });
    },
    autoLaptop() {
      const f = get().form;
      if (f.currentDevice) return;
      const hit = findLaptops(get().laptops, { id: f.employeeId, email: f.email, name: f.name })[0];
      if (!hit) return;
      const form = { ...f, currentDevice: hit.device, fromServiceNow: { ...f.fromServiceNow, currentDevice: false } };
      // A missing employee ID is taken from the list only when the match was made by email (reliable).
      if (!f.employeeId && hit.id && f.email && hit.email.toLowerCase() === f.email.trim().toLowerCase()) form.employeeId = hit.id;
      persist(form);
      set({ form });
    },
    userRef: storage.session.get<UserRef | null>('hw.userRef', null),
    setUserRef(r) {
      storage.session.set('hw.userRef', r);
      set({ userRef: r });
    },

    patch(p) {
      const form = { ...get().form, ...p };
      persist(form);
      set({ form });
    },
    setField(k, v) {
      const form = { ...get().form, [k]: v, fromServiceNow: { ...get().form.fromServiceNow, [k]: false } };
      persist(form);
      set({ form });
    },

    async importFromServiceNow() {
      if (get().importing) return null;
      if (BRAND.ticketSystem !== 'ServiceNow') {
        // Bluewater: read the open Freshservice ticket (bookmarklet on the Freshservice page).
        set({ importing: true });
        try {
          const p = await readTicketFromPage();
          if (!p) {
            set({ warnings: ['No ticket was found on this page. Open a ticket in ServiceNow and try again — or fill in the form manually.'] });
            return null;
          }
          get().importFromPaste(p);
          set({ warnings: p.user?.name ? [] : ['The requester could not be read from this page. Please fill in the name and email.'] });
          // The requester's laptop(s) from Freshservice's assets.
          const assets = await readRequesterAssets(requesterIdOfLastTicket());
          if (assets.length) {
            const form = { ...get().form };
            const first = assets.find((d) => d.computer) || assets[0];
            if (!form.currentDevice && first) {
              form.currentDevice = first.name;
              form.fromServiceNow = { ...form.fromServiceNow, currentDevice: true };
            }
            persist(form);
            storage.session.set('hw.devices', assets);
            set({ form, devices: assets });
          }
          const label = p.fields.number || p.user?.name || '';
          return { isServiceNow: false, table: 'freshservice_ticket', sysId: label || null, recordLabel: label, values: { name: p.user?.name }, description: p.description, devices: [], suggestedType: '', warnings: get().warnings } as HwExtract;
        } finally {
          set({ importing: false });
        }
      }
      set({ importing: true });
      try {
        const s = useStore.getState().settings;
        const x = await extractHardwareInfo({ useRest: s.useRestApi, userFields: s.fieldMap.affected_user?.fields });
        const base = fresh(get().prefs);
        const keep = get().form;
        const fromServiceNow: HwForm['fromServiceNow'] = {};
        const form: HwForm = {
          ...base,
          // The technician always chooses the type; a type chosen for this same record is kept.
          type: keep.recordSysId && keep.recordSysId === x.sysId ? keep.type : '',
          items: keep.recordSysId && keep.recordSysId === x.sysId ? keep.items : base.items,
          location: keep.location || base.location,
          date: today(),
          representative: keep.representative || base.representative,
          recordSysId: x.sysId,
          recordLabel: x.recordLabel,
          fromServiceNow,
        };
        for (const [k, v] of Object.entries(x.values) as [HwField, string][]) {
          form[k] = v;
          fromServiceNow[k] = true;
        }
        persist(form);
        storage.session.set('hw.devices', x.devices);
        set({ form, devices: x.devices, description: x.description, suggestedType: x.suggestedType, warnings: x.warnings, lastImport: Date.now() });
        get().autoLaptop();
        return x;
      } catch {
        set({ warnings: ['The information could not be read from this page. Fill in the form manually.'] });
        return null;
      } finally {
        set({ importing: false });
      }
    },

    importFromPaste(p) {
      // A pasted list of computers only adds device choices.
      if (p.devices.length && !p.user && !Object.keys(p.fields).length) {
        const first = p.devices.find((d) => d.computer) || p.devices[0];
        const form = { ...get().form };
        if (!form.currentDevice && first) {
          form.currentDevice = first.name || first.serial;
          form.fromServiceNow = { ...form.fromServiceNow, currentDevice: true };
        }
        persist(form);
        storage.session.set('hw.devices', p.devices);
        set({ form, devices: p.devices });
        return;
      }
      const base = fresh(get().prefs);
      const keep = get().form;
      const values: Partial<Record<HwField, string>> = {
        name: p.user?.name,
        employeeId: pickEmployeeId(p.user?.employeeNumber, p.user?.userName),
        email: p.user?.email || p.fields.email,
        phone: p.user?.phone || p.fields.phone,
        reference: p.fields.number,
        currentDevice: p.currentDevice,
      };
      const fromServiceNow: HwForm['fromServiceNow'] = {};
      const label = p.fields.number || p.user?.name || '';
      const form: HwForm = {
        ...base,
        type: keep.recordLabel && keep.recordLabel === label ? keep.type : '',
        location: keep.location || base.location,
        representative: keep.representative || base.representative,
        recordSysId: null,
        recordLabel: label,
        fromServiceNow,
      };
      for (const [k, v] of Object.entries(values) as [HwField, string | undefined][]) {
        if (v && v.trim()) {
          form[k] = v.trim();
          fromServiceNow[k] = true;
        }
      }
      const warnings: string[] = [];
      if (!form.name) warnings.push('The employee could not be found in the pasted text. Fill in the name manually.');
      persist(form);
      storage.session.set('hw.devices', p.devices);
      set({ form, devices: p.devices, description: p.description, suggestedType: suggestType(`${p.description} ${p.fields.description || ''}`), warnings, lastImport: Date.now() });
      get().autoLaptop();
    },

    manualEntry() {
      const form = { ...fresh(get().prefs), type: get().form.type };
      persist(form);
      set({ form, devices: [], warnings: [], description: '', suggestedType: '', lastImport: null });
    },
    clear() {
      const form = fresh(get().prefs);
      persist(form);
      storage.session.remove('hw.devices');
      set({ form, devices: [], warnings: [], description: '', suggestedType: '', lastImport: null });
    },
    loadHandoff(form, devices) {
      const merged = { ...fresh(get().prefs), ...form, theme: get().prefs.theme };
      persist(merged);
      storage.session.set('hw.devices', devices);
      set({ form: merged, devices });
    },
    setPrefs(p) {
      const prefs = { ...get().prefs, ...p };
      storage.set('hw.prefs', prefs);
      set({ prefs });
      if (p.theme || p.location) get().patch({ ...(p.theme ? { theme: p.theme } : {}), ...(p.location ? { location: p.location } : {}) });
    },
  };
});
