const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parse } = require('../public/avinox-proto-parser.js');
const { buildProto } = require('./proto-fixture.js');

const BASE = {
    timestamp: 1_750_000_000, speed: 18.5, assist: 2, cadence: 75, riderPower: 150,
    motorPower: 220, distanceKm: 1.25, latitude: 46.1234567, longitude: 11.7654321,
    altitude: 512.34, temperature: 21.5, battery: 87
};

test('a sample is read back with its scaling', () => {
    const { metadata, samples } = parse(buildProto([BASE], { rideId: 42, ascent: 600 }), 'ride.proto');
    assert.equal(metadata.rideId, 42);
    assert.ok(Math.abs(metadata.ascent - 600) < 1e-3);
    const s = samples[0];
    assert.equal(s.speed, 18.5);
    assert.equal(s.cadence, 75);
    assert.equal(s.motorPower, 220);
    assert.equal(s.distanceKm, 1.25);
    assert.equal(s.latitude, 46.1234567);
    assert.equal(s.longitude, 11.7654321);
    assert.equal(s.altitude, 512.34);
    assert.equal(s.temperature, 21.5);
    assert.equal(s.battery, 87);
});

test('a missing altitude or temperature is null, not zero', () => {
    const { samples } = parse(buildProto([{ ...BASE, altitude: undefined, temperature: undefined }]));
    assert.equal(samples[0].altitude, null);
    assert.equal(samples[0].temperature, null);
});

test('an altitude below sea level stays negative', () => {
    const { samples } = parse(buildProto([{ ...BASE, altitude: -7.5 }]));
    assert.equal(samples[0].altitude, -7.5);
});

test('a missing GPS fix leaves the position null', () => {
    const { samples } = parse(buildProto([{ ...BASE, latitude: undefined, longitude: undefined }]));
    assert.equal(samples[0].latitude, null);
    assert.equal(samples[0].longitude, null);
});

test('an M1 recording keeps its serial and the Boost assist value', () => {
    const { metadata, samples } = parse(
        buildProto([{ ...BASE, assist: 5 }], { serial: '85FAN4E00510H3' }),
        'ride_rec_85FAN4E00510H3_1001.proto'
    );
    assert.equal(metadata.serial, '85FAN4E00510H3');
    assert.equal(samples[0].assist, 5);
});

test('a bad CRC skips one frame and preserves the following sample', () => {
    const file = buildProto([BASE, { ...BASE, speed: 20 }]);
    const view = new DataView(file);
    const firstFrame = 251;
    const footer = firstFrame + 4 + view.getUint16(firstFrame + 2, true);
    view.setUint16(footer, view.getUint16(footer, true) ^ 1, true);

    const { metadata, samples } = parse(file);
    assert.equal(metadata.invalidCrcCount, 1);
    assert.equal(metadata.validCrcCount, 1);
    assert.deepEqual(samples.map(({ speed }) => speed), [20]);
});

test('a truncated CRC footer preserves the preceding sample', () => {
    const file = buildProto([BASE, { ...BASE, speed: 20 }]);
    const { metadata, samples } = parse(file.slice(0, -1));
    assert.equal(metadata.invalidCrcCount, 0);
    assert.equal(metadata.validCrcCount, 1);
    assert.deepEqual(samples.map(({ speed }) => speed), [18.5]);
});

test('a file that is not a recording is refused', () => {
    assert.throws(() => parse(new ArrayBuffer(300)), /not an Avinox/);
});
