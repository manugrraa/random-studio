/* (29-12) El número del banner: altas − bajas desde el último exacto, sin salirse de la centena que da YouTube. */
import { calcularSubs } from "../src/banner_dibujo.js";
import assert from "node:assert";
const b = { fecha: "2026-12-29", subs: 34340 };
assert.equal(calcularSubs(b, [], 34300).subs, 34340);
assert.equal(calcularSubs(b, [["2026-12-28", 500, 0], ["2026-12-29", 9, 1]], 34300).subs, 34340);   // hasta el día del exacto ya está contado
assert.deepEqual(calcularSubs(b, [["2026-12-30", 30, 10], ["2026-12-31", 5, 2]], 34300), { subs: 34363, hasta: "2026-12-31" });
assert.equal(calcularSubs(b, [["2026-12-30", 30, 10]], 34500).subs, 34500);      // YouTube va por delante de sus estadísticas
assert.equal(calcularSubs(b, [["2026-12-30", 300, 0]], 34500).subs, 34599);
assert.equal(calcularSubs({ fecha: "2026-12-29", subs: 99990 }, [["2026-12-30", 50, 0]], 100000).subs, 100040);
console.log("banner: todo bien");
