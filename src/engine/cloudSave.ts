import { CloudAuthProviderId, SaveData } from '../config/types';
import { loadSaveData, persistSaveData } from './progression';

export type CloudConnectionStatus =
  | 'local_only'
  | 'connecting'
  | 'connected'
  | 'syncing'
  | 'error';

export interface CloudSyncResult {
  ok: boolean;
  provider: CloudAuthProviderId;
  status: CloudConnectionStatus;
  message: string;
  syncedAtIso?: string;
  save?: SaveData;
}

export interface CloudProviderMeta {
  id: CloudAuthProviderId;
  label: string;
  description: string;
  isAvailable: boolean;
  statusLabel: string;
}

/**
 * Clean pluggable provider interface ready for future Google & Apple/iCloud SDK integration.
 * Runs cleanly in Local Profile Mode today with zero dead errors.
 */
export interface CloudSaveProvider {
  readonly id: CloudAuthProviderId;
  readonly label: string;
  readonly description: string;
  readonly isAvailable: boolean;
  getStatus(): CloudConnectionStatus;
  signIn(): Promise<CloudSyncResult>;
  signOut(): Promise<CloudSyncResult>;
  uploadSave(save: SaveData): Promise<CloudSyncResult>;
  downloadSave(): Promise<CloudSyncResult>;
}

const NOT_CONNECTED_MSG =
  'Cloud Sync is ready to connect in a future update. Your profile stays safely saved on this device.';

export class LocalProfileCloudProvider implements CloudSaveProvider {
  readonly id: CloudAuthProviderId = 'local';
  readonly label = 'Local Profile Mode';
  readonly description =
    'All progress, XP, unlocks, username & cosmetics are stored safely on this device.';
  readonly isAvailable = true;

  getStatus(): CloudConnectionStatus {
    return 'local_only';
  }

  async signIn(): Promise<CloudSyncResult> {
    return {
      ok: true,
      provider: this.id,
      status: 'local_only',
      message: 'Local Profile Mode is active.',
      syncedAtIso: new Date().toISOString(),
    };
  }

  async signOut(): Promise<CloudSyncResult> {
    return {
      ok: true,
      provider: this.id,
      status: 'local_only',
      message: 'Remaining in Local Profile Mode.',
    };
  }

  async uploadSave(save: SaveData): Promise<CloudSyncResult> {
    const nowIso = new Date().toISOString();
    const stamped: SaveData = {
      ...save,
      account: save.account
        ? { ...save.account, lastLocalSaveIso: nowIso }
        : undefined,
    };
    persistSaveData(stamped);
    return {
      ok: true,
      provider: this.id,
      status: 'local_only',
      message: 'Local snapshot saved safely on this device.',
      syncedAtIso: nowIso,
      save: stamped,
    };
  }

  async downloadSave(): Promise<CloudSyncResult> {
    const loaded = loadSaveData();
    return {
      ok: true,
      provider: this.id,
      status: 'local_only',
      message: 'Loaded local profile from this device.',
      syncedAtIso: new Date().toISOString(),
      save: loaded,
    };
  }
}

export class PlaceholderOAuthCloudProvider implements CloudSaveProvider {
  readonly id: CloudAuthProviderId;
  readonly label: string;
  readonly description: string;
  readonly isAvailable = false;

  constructor(id: Exclude<CloudAuthProviderId, 'local'>, label: string, description: string) {
    this.id = id;
    this.label = label;
    this.description = description;
  }

  getStatus(): CloudConnectionStatus {
    return 'local_only';
  }

  async signIn(): Promise<CloudSyncResult> {
    return {
      ok: false,
      provider: this.id,
      status: 'local_only',
      message: `${this.label} — ${NOT_CONNECTED_MSG}`,
    };
  }

  async signOut(): Promise<CloudSyncResult> {
    return {
      ok: true,
      provider: this.id,
      status: 'local_only',
      message: 'Using Local Profile Mode.',
    };
  }

  async uploadSave(_save: SaveData): Promise<CloudSyncResult> {
    return {
      ok: false,
      provider: this.id,
      status: 'local_only',
      message: `${this.label} — ${NOT_CONNECTED_MSG}`,
    };
  }

  async downloadSave(): Promise<CloudSyncResult> {
    return {
      ok: false,
      provider: this.id,
      status: 'local_only',
      message: `${this.label} — ${NOT_CONNECTED_MSG}`,
    };
  }
}

export class CloudSaveManager {
  private readonly providers: Record<CloudAuthProviderId, CloudSaveProvider>;
  private activeProviderId: CloudAuthProviderId = 'local';

  constructor() {
    this.providers = {
      local: new LocalProfileCloudProvider(),
      google: new PlaceholderOAuthCloudProvider(
        'google',
        'Google Account',
        'Sync across Android, desktop & web via Google sign-in.'
      ),
      apple: new PlaceholderOAuthCloudProvider(
        'apple',
        'Apple / iCloud',
        'Sync seamlessly across iPhone, iPad & Mac via iCloud.'
      ),
    };
  }

  getActiveProvider(): CloudSaveProvider {
    return this.providers[this.activeProviderId];
  }

  getProvider(id: CloudAuthProviderId): CloudSaveProvider {
    return this.providers[id];
  }

  listProviderMeta(): CloudProviderMeta[] {
    return (['local', 'google', 'apple'] as const).map((id) => {
      const p = this.providers[id];
      return {
        id: p.id,
        label: p.label,
        description: p.description,
        isAvailable: p.isAvailable,
        statusLabel: p.isAvailable ? 'Active' : 'Cloud Sync — Connect Later',
      };
    });
  }

  async requestSignIn(id: CloudAuthProviderId): Promise<CloudSyncResult> {
    const provider = this.providers[id];
    const result = await provider.signIn();
    if (result.ok && provider.isAvailable) {
      this.activeProviderId = id;
    }
    return result;
  }

  async syncNow(save: SaveData): Promise<CloudSyncResult> {
    return this.getActiveProvider().uploadSave(save);
  }
}

let sharedCloudSaveManager: CloudSaveManager | null = null;

export function getCloudSaveManager(): CloudSaveManager {
  if (!sharedCloudSaveManager) {
    sharedCloudSaveManager = new CloudSaveManager();
  }
  return sharedCloudSaveManager;
}
