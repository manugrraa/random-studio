const N = () => globalThis.__NUBE;
export const MAIN_SYNC_CODE = "main", YT_BACKEND = "http://servidor";
export const cloudToken = async () => { if (N().sinRed) throw new Error("Sin conexión"); return "t"; };
export const cloudLoad = async () => N().load();
export const cloudFecha = async () => N().fecha();
export const cloudSave = async (c, d) => { await N().save(d); };
