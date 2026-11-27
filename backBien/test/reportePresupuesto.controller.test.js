const test = require('node:test');
const assert = require('node:assert/strict');

const Producto = require('../models/Producto');
const { reportePresupuesto } = require('../controllers/reportesPresupuestoController');

function crearRespuesta() {
  return {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test('presupuesto cuenta ventas hasta la última milésima de la fecha final en CDMX', async (t) => {
  let filtroFecha;
  t.mock.method(Producto, 'aggregate', (pipeline) => {
    const ventas = pipeline.find(stage => stage.$lookup?.from === 'ventas');
    filtroFecha = ventas.$lookup.pipeline[0].$match.fecha;
    return { allowDiskUse: async () => [] };
  });

  const req = { query: { fechaIni: '2026-08-30', fechaFin: '2026-08-31' } };
  const res = crearRespuesta();
  await reportePresupuesto(req, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(filtroFecha, {
    $gte: new Date('2026-08-30T06:00:00.000Z'),
    $lt: new Date('2026-09-01T06:00:00.000Z'),
  });
});

test('presupuesto aplica las dos medianoches de un día con cambio histórico de horario en CDMX', async (t) => {
  let filtroFecha;
  t.mock.method(Producto, 'aggregate', (pipeline) => {
    const ventas = pipeline.find(stage => stage.$lookup?.from === 'ventas');
    filtroFecha = ventas.$lookup.pipeline[0].$match.fecha;
    return { allowDiskUse: async () => [] };
  });

  const req = { query: { fechaIni: '2021-04-04', fechaFin: '2021-04-04' } };
  const res = crearRespuesta();
  await reportePresupuesto(req, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(filtroFecha, {
    $gte: new Date('2021-04-04T06:00:00.000Z'),
    $lt: new Date('2021-04-05T05:00:00.000Z'),
  });
});

test('presupuesto devuelve 400 antes de consultar ventas si el rango es inválido', async (t) => {
  const aggregate = t.mock.method(Producto, 'aggregate', () => ({ allowDiskUse: async () => [] }));
  t.mock.method(console, 'error', () => {});

  const rangos = [
    { fechaIni: '2026-08-31' },
    { fechaIni: '2026-08-31', fechaFin: '2026-08-31T00:00:00Z' },
    { fechaIni: '2026-02-30', fechaFin: '2026-03-01' },
    { fechaIni: '2026-08-31', fechaFin: '2026-08-30' },
  ];
  for (const query of rangos) {
    const res = crearRespuesta();
    await reportePresupuesto({ query }, res);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(aggregate.mock.callCount(), 0);
});
