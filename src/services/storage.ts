/**
 * Adaptador de armazenamento chave/valor. A implementação atual usa LocalStorage;
 * os repositórios dependem apenas desta interface (e são assíncronos), o que permite
 * trocar por Supabase/REST sem alterar o motor ou a interface.
 */
export interface KeyValueStore {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  keys(prefix: string): Promise<string[]>;
}

const NAMESPACE = 'flamma-conecta:';

export class LocalStorageStore implements KeyValueStore {
  private available(): Storage | null {
    try {
      return typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      return null;
    }
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = this.available()?.getItem(NAMESPACE + key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T): Promise<void> {
    try {
      this.available()?.setItem(NAMESPACE + key, JSON.stringify(value));
    } catch (e) {
      console.warn('[flamma-conecta] não foi possível salvar localmente', e);
    }
  }

  async remove(key: string): Promise<void> {
    try {
      this.available()?.removeItem(NAMESPACE + key);
    } catch {
      /* ignora */
    }
  }

  async keys(prefix: string): Promise<string[]> {
    const ls = this.available();
    if (!ls) return [];
    const out: string[] = [];
    for (let i = 0; i < ls.length; i += 1) {
      const k = ls.key(i);
      if (k?.startsWith(NAMESPACE + prefix)) out.push(k.slice(NAMESPACE.length));
    }
    return out;
  }
}

/** Armazenamento em memória (testes e ambientes sem LocalStorage). */
export class MemoryStore implements KeyValueStore {
  private data = new Map<string, string>();
  async get<T>(key: string): Promise<T | null> {
    const raw = this.data.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  }
  async set<T>(key: string, value: T): Promise<void> {
    this.data.set(key, JSON.stringify(value));
  }
  async remove(key: string): Promise<void> {
    this.data.delete(key);
  }
  async keys(prefix: string): Promise<string[]> {
    return [...this.data.keys()].filter((k) => k.startsWith(prefix));
  }
}
