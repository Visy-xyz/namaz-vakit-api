#!/usr/bin/env node
/**
 * fetch-yearly.mjs — ekzekutohet nga GitHub Actions çdo 1 Janar
 * Merr DIYANET_EMAIL dhe DIYANET_PASS nga environment secrets
 */

import fs   from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { BASE, DELAY, getToken, sleep } from "./_shared.mjs";
import { CORE_CITIES } from "./core-cities.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT      = path.join(__dirname, '..');

const EMAIL = process.env.DIYANET_EMAIL;
const PASS  = process.env.DIYANET_PASS;
const YEAR  = new Date().getFullYear();

// Të gjitha qytetet — 99 total
// Të gjitha qytetet — shih core-cities.mjs
const CITIES = CORE_CITIES;

async function fetchCity(token, cityId) {
  const res = await fetch(`${BASE}/api/PrayerTime/DateRange`, {
    method:  "POST",
    headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
    body:    JSON.stringify({ CityId: cityId, StartDate: `${YEAR}-01-01`, EndDate: `${YEAR}-12-31` })
  });
  if (!res.ok) throw new Error(`${res.status}: ${(await res.text()).slice(0, 100)}`);
  const data = await res.json();
  return data?.data || data?.Data || data;
}

function save(country, city, days) {
  const dir  = path.join(ROOT, "data", country);
  const file = path.join(dir, `${city}.json`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify({
    _meta: { country, city, year: YEAR, fetchedAt: new Date().toISOString(), totalDays: days.length },
    data: days
  }, null, 2));
}

async function main() {
  if (!EMAIL || !PASS) {
    console.error("❌ DIYANET_EMAIL ose DIYANET_PASS mungojnë!");
    console.error("   Shto secrets në: GitHub repo → Settings → Secrets → Actions");
    process.exit(1);
  }

  console.log(`\nNAMAZ VAKIT — RIFRESKIM VJETOR ${YEAR}`);
  console.log(`📋 ${CITIES.length} qytete\n`);

  const token = await getToken(EMAIL, PASS);
  console.log("✅ Login OK\n");

  let ok = 0, fail = 0, lastCountry = "";

  for (const c of CITIES) {
    if (c.country !== lastCountry) {
      const flags = { al:"🇦🇱", xk:"🇽🇰", mk:"🇲🇰", me:"🇲🇪", ba:"🇧🇦" };
      console.log(`\n${flags[c.country]} ${c.country.toUpperCase()}`);
      lastCountry = c.country;
    }

    process.stdout.write(`  ${c.city.padEnd(16)}... `);
    try {
      const days = await fetchCity(token, c.cityId);
      if (!Array.isArray(days) || days.length === 0) throw new Error("bosh");
      save(c.country, c.city, days);
      console.log(`✅ ${days.length} ditë`);
      ok++;
    } catch (err) {
      console.log(`❌ ${err.message}`);
      fail++;
    }
    await sleep(DELAY);
  }

  console.log(`\n${"═".repeat(40)}`);
  console.log(`✅ Sukses: ${ok}  |  ❌ Deshtuan: ${fail}`);

  if (fail > 0) process.exit(1); // Actions e shënon si failed
}

main().catch(err => { console.error(err); process.exit(1); });
