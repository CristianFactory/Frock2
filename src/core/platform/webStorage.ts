/**
 * Browser storage & platform compatibility layer replacing React Native
 * AsyncStorage and Platform APIs while preserving FLOCK's KeyValue repositories.
 */
export const Platform = {
  OS: "web" as const,
};

export const AsyncStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore quota or storage restrictions
    }
  },
  async removeItem(key: string): Promise<void> {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore
    }
  },
};
