import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { AddressInfo } from 'net';
import { Server } from 'http';
import { app } from './server';

let server: Server;
let baseUrl: string;

before(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
    server.close();
});

const RIDER = {
    bike: 'M2S', batteryWh: 800, riderWeight: 80, bikeWeight: 22, cadence: 80, riderPower: 150
};

async function post(path: string, body: object) {
    const res = await fetch(baseUrl + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body)
    });
    return { status: res.status, body: await res.json() as Record<string, any> };
}

test('a flat route (zero elevation gain) is analysed', async () => {
    const r = await post('/api/calculate-mission', { ...RIDER, targetKm: 40, targetH_m: 0 });
    assert.equal(r.status, 200);
    assert.equal(r.body.feasible, true);
});

test('a negative elevation gain is refused', async () => {
    const r = await post('/api/calculate-mission', { ...RIDER, targetKm: 40, targetH_m: -5 });
    assert.equal(r.status, 400);
});

test('the proposed modes and the feasibility verdict agree on a calibrated route', async () => {
    /* The case that used to disagree: FEASIBLE on one side, a RESERVE mode
       "the route exceeds the usable battery" on the other. */
    const route = {
        ...RIDER, targetKm: 70, targetH_m: 1500, surface: 'mixed',
        realWhPerKm: 6, realKm: 50, realHm: 800, realSurface: 'mixed', realEfficiency: 0.8
    };
    const mission = await post('/api/calculate-mission', route);
    const modes = await post('/api/route-modes', route);
    assert.equal(mission.status, 200);
    assert.equal(modes.status, 200);
    assert.equal(modes.body.energyEstimated, mission.body.energy.estimated);
    assert.equal(modes.body.tightOnBattery, !mission.body.feasible);
    assert.equal(modes.body.basedOnRealRides, mission.body.basedOnRealRides);
});

test('a recording replayed as a route projects its own measured pack energy', async () => {
    const r = await post('/api/calculate-mission', {
        ...RIDER, targetKm: 40, targetH_m: 1000, surface: 'technical', elevationQuality: 'good',
        realWhPerKm: 9, realKm: 40, realHm: 1000, realSurface: 'technical', realEfficiency: 0.9
    });
    const measuredPackWh = (9 / 0.9) * 40;
    assert.equal(r.status, 200);
    assert.equal(r.body.basedOnRealRides, true);
    assert.ok(Math.abs(r.body.energy.estimated - measuredPackWh) / measuredPackWh < 0.05);
    assert.equal(r.body.packEfficiency, 0.9);
    assert.equal(r.body.realPackWhPerKm, 10);
});

test('a calibration stored before surface and efficiency existed still applies', async () => {
    const r = await post('/api/calculate-mission', {
        ...RIDER, targetKm: 40, targetH_m: 1000, realWhPerKm: 9, realKm: 40, realHm: 1000
    });
    assert.equal(r.status, 200);
    assert.equal(r.body.basedOnRealRides, true);
    assert.equal(r.body.packEfficiency, 0.8);
});

test('a reserve of zero is honoured by both route endpoints', async () => {
    const route = { ...RIDER, targetKm: 40, targetH_m: 500, reservePercent: 0 };
    const mission = await post('/api/calculate-mission', route);
    const modes = await post('/api/route-modes', route);
    assert.equal(mission.body.usableWh, 800);
    assert.equal(modes.body.usableWh, 800);
});

test('a surface mix sets the dominant voice and the weighted factor on the mission', async () => {
    const r = await post('/api/calculate-mission', {
        ...RIDER, targetKm: 40, targetH_m: 0, surfaceMix: { rock: 70, tarmac: 30 }
    });
    assert.equal(r.status, 200);
    assert.equal(r.body.surface.id, 'rock');
    assert.ok(Math.abs(r.body.surfaceMix.factor - 1.245) < 1e-9);
    assert.ok(Math.abs(r.body.surfaceMix.torqueFactor - 0.94) < 1e-9);
    assert.equal(r.body.surfaceMix.softRamp, true);
    assert.equal(r.body.surfaceMix.rock, 70);
    assert.equal(r.body.surfaceMix.tarmac, 30);
    assert.equal(r.body.energy.base, 152);
    assert.equal(r.body.energy.estimated, Math.round(152 * r.body.surfaceMix.factor));
    assert.equal(r.body.energy.estimated, 189);

    const grip = await post('/api/calculate-mission', {
        ...RIDER, targetKm: 40, targetH_m: 0, surfaceMix: { tarmac: 70, rock: 30 }
    });
    assert.equal(grip.body.surface.id, 'tarmac');
    assert.ok(Math.abs(grip.body.surfaceMix.factor - 1.105) < 1e-9);
    assert.equal(grip.body.surfaceMix.softRamp, true);
});

test('a rock-heavy mix lowers the torque ceilings and the route modes say so', async () => {
    const rocky = await post('/api/route-modes', {
        ...RIDER, targetKm: 40, targetH_m: 500, surfaceMix: { rock: 70, tarmac: 30 }
    });
    assert.equal(rocky.status, 200);
    assert.equal(rocky.body.surface.id, 'rock');
    assert.ok(Math.abs(rocky.body.surfaceMix.factor - 1.245) < 1e-9);
    assert.ok(Math.abs(rocky.body.surfaceMix.torqueFactor - 0.94) < 1e-9);
    assert.ok(rocky.body.notes.some((n: string) => n.includes('torque ceilings were lowered for grip')));
    assert.ok(rocky.body.notes.some((n: string) => n.includes('60 RPM')));

    const grip = await post('/api/route-modes', {
        ...RIDER, targetKm: 40, targetH_m: 500, surfaceMix: { tarmac: 100 }
    });
    assert.ok(Math.abs(grip.body.surfaceMix.torqueFactor - 1.15) < 1e-9);
    assert.ok(!grip.body.notes.some((n: string) => n.includes('torque ceilings were lowered')));

    const torqueOf = (body: Record<string, any>) =>
        body.modes.find((m: { key: string }) => m.key === 'endurance').maxTorque;
    assert.ok(torqueOf(rocky.body) < torqueOf(grip.body),
        `rock ${torqueOf(rocky.body)} Nm vs tarmac ${torqueOf(grip.body)} Nm`);
});

test('a legacy surface id maps to the same normalised split as the explicit mix', async () => {
    const legacy = await post('/api/calculate-mission', {
        ...RIDER, targetKm: 40, targetH_m: 0, surface: 'mixed'
    });
    const explicit = await post('/api/calculate-mission', {
        ...RIDER, targetKm: 40, targetH_m: 0,
        surfaceMix: { compacted: 20, hardpack: 40, mixed: 40 }
    });
    assert.equal(legacy.status, 200);
    assert.equal(legacy.body.surface.id, 'hardpack');
    assert.ok(Math.abs(legacy.body.surfaceMix.factor - 1.184) < 1e-9);
    assert.ok(Math.abs(legacy.body.surfaceMix.torqueFactor - 0.97) < 1e-9);
    assert.equal(legacy.body.surfaceMix.compacted, 20);
    assert.equal(legacy.body.surfaceMix.hardpack, 40);
    assert.equal(legacy.body.surfaceMix.mixed, 40);
    assert.equal(legacy.body.surfaceMix.softRamp, false);
    assert.equal(legacy.body.surfaceMix.factor, explicit.body.surfaceMix.factor);
    assert.equal(legacy.body.energy.estimated, explicit.body.energy.estimated);
});

test('the Tuner and the Route quote the same consumption for the same ground', async () => {
    const tuner = await post('/api/calculate', RIDER);
    const route = await post('/api/calculate-mission', {
        ...RIDER, targetKm: 40, targetH_m: 40 * tuner.body.rangeModel.climbMPerKm,
        surface: tuner.body.rangeModel.surface
    });
    assert.equal(tuner.status, 200);
    assert.ok(Math.abs(route.body.energy.estimated / 40 - tuner.body.rangeModel.referenceWhPerKm) < 0.1);
});

test('the Tuner uses the calibration the client sends', async () => {
    const generic = await post('/api/calculate', RIDER);
    const calibrated = await post('/api/calculate', {
        ...RIDER, realWhPerKm: 9, realKm: 40, realHm: 1000, realEfficiency: 0.8, realSurface: 'mixed'
    });
    assert.equal(generic.body.basedOnRealRides, false);
    assert.equal(calibrated.body.basedOnRealRides, true);
    assert.equal(calibrated.body.eco.basedOnRealRides, true);
    assert.notEqual(calibrated.body.eco.range, generic.body.eco.range);
});

test('the Tuner accepts a calibration carrying its own surface mix', async () => {
    const rocky = await post('/api/calculate', {
        ...RIDER, realWhPerKm: 9, realKm: 40, realHm: 1000, realEfficiency: 0.8,
        realSurfaceMix: { rock: 100 }
    });
    assert.equal(rocky.status, 200);
    assert.equal(rocky.body.basedOnRealRides, true);
    assert.equal(rocky.body.rangeModel.basis, 'rides');
    assert.equal(rocky.body.rangeModel.surface, 'rock');

    const tarmac = await post('/api/calculate', {
        ...RIDER, realWhPerKm: 9, realKm: 40, realHm: 1000, realEfficiency: 0.8,
        realSurfaceMix: { tarmac: 60, rock: 40 }
    });
    assert.equal(tarmac.status, 200);
    assert.equal(tarmac.body.basedOnRealRides, true);
    assert.equal(tarmac.body.rangeModel.surface, 'tarmac');
});

test('the Tuner ranges stay plausible at the default setup', async () => {
    const r = await post('/api/calculate', RIDER);
    for (const k of ['eco', 'auto', 'trail', 'turbo']) {
        assert.ok(r.body[k].whPerKm > 2.5 && r.body[k].whPerKm < 50, `${k}: ${r.body[k].whPerKm} Wh/km`);
    }
    assert.equal(r.body.stock.length, 4);
});

test('Max Torque is sized for a 60 RPM climb', async () => {
    const r = await post('/api/calculate', RIDER);
    assert.deepEqual(
        ['eco', 'auto', 'trail', 'turbo'].map((k) => [r.body[k].maxPower, r.body[k].maxTorque]),
        [[150, 25], [300, 50], [550, 90], [800, 125]]
    );
    for (const k of ['eco', 'auto', 'trail', 'turbo']) assert.deepEqual(r.body[k].warnings, []);
});

test('the M1 profile uses the official limits and its own stock caps', async () => {
    const r = await post('/api/calculate', { ...RIDER, bike: 'M1' });
    assert.equal(r.status, 200);
    assert.equal(r.body.bike.id, 'M1');
    assert.equal(r.body.bike.maxTorque, 105);
    assert.equal(r.body.bike.maxPower, 1000);
    assert.equal(r.body.boost.torque, 120);
    assert.equal(r.body.boost.power, 1000);
    assert.equal(r.body.boost.fullPowerAvailable, true);
    assert.equal(r.body.boost.fullPowerRequires, null);
    assert.match(r.body.boost.note, /M1/);
    assert.match(r.body.boost.note, /800 Wh/);
    assert.equal(r.body.turbo.maxTorque, 105);
    assert.equal(r.body.stock.length, 4);
    for (const mode of r.body.stock) {
        assert.ok(mode.maxPower <= 1000, `${mode.key}: ${mode.maxPower} W`);
        assert.ok(mode.typicalPower <= 1000, `${mode.key}: ${mode.typicalPower} W`);
        assert.ok(mode.whPerKm > 0);
    }
});

test('the Tuner can be limited to the modes the rider actually uses', async () => {
    const all = await post('/api/calculate', RIDER);
    const limited = await post('/api/calculate', { ...RIDER, modes: ['eco', 'auto'] });
    assert.equal(limited.status, 200);
    assert.deepEqual(limited.body.selectedModes, ['eco', 'auto']);
    assert.deepEqual(limited.body.stock.map((s: { key: string }) => s.key), ['eco', 'auto']);
    assert.ok(limited.body.rangeBand);
    assert.ok(limited.body.rangeBand.rangeMin <= limited.body.rangeBand.rangeMax);
    assert.equal(limited.body.eco.range, all.body.eco.range);
    assert.equal(limited.body.auto.range, all.body.auto.range);
    assert.equal(limited.body.rangeBand.rangeMax, Math.max(limited.body.eco.range, limited.body.auto.range));
    assert.equal(limited.body.rangeBand.rangeMin, Math.min(limited.body.eco.range, limited.body.auto.range));
});

test('the route energy does not depend on the selected modes', async () => {
    const route = { ...RIDER, targetKm: 40, targetH_m: 800 };
    const all = await post('/api/calculate-mission', route);
    const limited = await post('/api/calculate-mission', { ...route, modes: ['eco', 'auto'] });
    assert.equal(limited.status, 200);
    assert.equal(limited.body.energy.estimated, all.body.energy.estimated);
    assert.deepEqual(limited.body.selectedModes, ['eco', 'auto']);
    assert.equal(limited.body.distribution.trail, 0);
    assert.equal(limited.body.distribution.turbo, 0);
    assert.equal(limited.body.distribution.eco + limited.body.distribution.auto, 100);
});

test('a steep route warns when the selected modes leave out TRAIL and TURBO', async () => {
    const steep = {
        ...RIDER, targetKm: 40, targetH_m: 1000,
        gradeDistribution: { descent: 5, flat: 30, rolling: 20, climb: 15, steep: 20, extreme: 10 }
    };
    const all = await post('/api/route-modes', steep);
    const limited = await post('/api/route-modes', { ...steep, modes: ['eco', 'auto'] });
    assert.equal(limited.status, 200);
    assert.ok(!all.body.notes.some((n: string) => n.includes('above the selected modes')));
    assert.ok(limited.body.notes.some((n: string) => n.includes('above the selected modes')));
    assert.deepEqual(limited.body.selectedModes, ['eco', 'auto']);
});

test('an empty mode selection is refused', async () => {
    const tuner = await post('/api/calculate', { ...RIDER, modes: [] });
    const mission = await post('/api/calculate-mission', {
        ...RIDER, targetKm: 40, targetH_m: 500, modes: []
    });
    assert.equal(tuner.status, 400);
    assert.equal(mission.status, 400);
});

test('below the climbing cadence the torque follows the rider cadence', async () => {
    const r = await post('/api/calculate', { ...RIDER, cadence: 50 });
    assert.equal(r.body.eco.maxTorque, 30);   // 150 W x 9.55 / 50 RPM = 28.7 Nm
});

test('a power the motor cannot reach at the rider cadence is still flagged', async () => {
    const r = await post('/api/calculate', { ...RIDER, turboWkg: 11 });   // 1122 W -> 1100 W
    assert.equal(r.body.turbo.maxTorque, 130);
    assert.equal(r.body.turbo.achievable, false);
    assert.equal(r.body.turbo.warnings.length, 1);
});

test('the full M2S Boost follows the pack, not the capacity', async () => {
    const boost = async (extra: object) => (await post('/api/calculate', { ...RIDER, ...extra })).body;
    assert.equal((await boost({ battery: 'FP700' })).boost.fullPowerAvailable, true);
    assert.equal((await boost({ battery: 'RS800' })).boost.fullPowerAvailable, true);
    assert.equal((await boost({ battery: 'FS800' })).boost.fullPowerAvailable, false);
    assert.equal((await boost({ battery: 'RS600' })).boost.fullPowerAvailable, false);
    const rs600 = await boost({ battery: 'RS600', batteryWh: 800 });
    assert.equal(rs600.batteryWh, 600);
    assert.equal(rs600.battery, 'RS600');
});

test('an older client that sends only the capacity keeps working', async () => {
    const legacy700 = (await post('/api/calculate', { ...RIDER, batteryWh: 700 })).body;
    const legacy800 = (await post('/api/calculate', { ...RIDER, batteryWh: 800 })).body;
    assert.equal(legacy700.boost.fullPowerAvailable, true);
    assert.equal(legacy800.boost.fullPowerAvailable, false);
    assert.equal(legacy800.battery, null);
});

test('the stock range modes no longer collapse onto TURBO', async () => {
    const r = await post('/api/calculate', { ...RIDER, riderPower: 121, cadence: 75 });
    const [eco, auto, trail, turbo] = r.body.stock.map((s: { whPerKm: number }) => s.whPerKm);
    assert.ok(eco < auto && auto < trail && trail < turbo, `${eco} ${auto} ${trail} ${turbo}`);
});

test('a calibration with a motor share puts the Tuner on the rides\' ground', async () => {
    const r = await post('/api/calculate', {
        ...RIDER, realWhPerKm: 10.6, realKm: 48.1, realHm: 1647, realEfficiency: 0.8,
        realSurface: 'mixed', realSteepShare: 10.7, realMotorShare: 0.65
    });
    assert.equal(r.body.rangeModel.basis, 'rides');
    assert.equal(r.body.rangeModel.climbMPerKm, 34);
    assert.equal(r.body.rangeModel.anchor, 'rides');
    assert.equal(r.body.rangeModel.referenceWhPerKm, Math.round(10.6 / 0.8 * 10) / 10);
});

test('the app reports the version from package.json', async () => {
    const res = await fetch(baseUrl + '/api/version');
    assert.equal(res.status, 200);
    const body = await res.json() as { version: string };
    const pkg = JSON.parse(readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')) as { version: string };
    assert.equal(body.version, pkg.version);
});

test('the landing page answers on /welcome', async () => {
    const res = await fetch(baseUrl + '/welcome');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/html/);
    assert.match(await res.text(), /Open the app/);
});

test('the app points newcomers to the tour, and both pages carry a share preview', async () => {
    const app = await (await fetch(baseUrl + '/')).text();
    assert.match(app, /id="welcomeCard"/);
    assert.match(app, /href="\/welcome#case-route"/);
    /* The .proto answer lives in the app's own guide: the button opens the
       Knowledge Base at the section that holds it, instead of leaving the
       app for the landing page. */
    assert.match(app, /data-open-kb data-kb-target="#kb-rides">Where are my \.proto files\?<\/button>/);
    assert.doesNotMatch(app, /href="\/welcome#faq-proto"/);
    const landing = await (await fetch(baseUrl + '/welcome')).text();
    for (const page of [app, landing]) assert.match(page, /property="og:image" content="https:\/\/avinox-calculator\.lucad\.cloud\/assets\/og-welcome\.png"/);
    assert.match(landing, /id="faq-proto"/);
    assert.match(landing, /id="case-route"/);
    const image = await fetch(baseUrl + '/assets/og-welcome.png');
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/png');
});
