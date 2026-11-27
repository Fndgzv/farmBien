// backBien/controllers/recetas.controller.js
const mongoose = require("mongoose");
const { DateTime } = require("luxon");
const Receta = require("../models/Receta");
const Paciente = require("../models/Paciente");
const Usuario = require("../models/Usuario");
const Farmacia = require("../models/Farmacia");
const { filtrosTexto } = require("../utils/filtrosTexto");

const ZONA_REPORTE = "America/Mexico_City";
const COLUMNAS_REPORTE = new Set(["fecha", "farmacia", "medico", "paciente", "medicamentosTotal"]);

function diaReporte(valor) {
  return /^\d{4}-\d{2}-\d{2}$/.test(valor)
    ? DateTime.fromISO(valor, { zone: ZONA_REPORTE }).startOf("day")
    : DateTime.invalid("Formato de fecha inválido");
}

exports.listarReporte = async (req, res) => {
  const { query } = req;
  if (Object.values(query).some((valor) => typeof valor !== "string")) {
    return res.status(400).json({ msg: "Filtros inválidos." });
  }

  const {
    farmaciaId = "", fechaIni = "", fechaFin = "",
    sort = "fecha", dir = "desc",
  } = query;
  const medico = (query.medico || "").trim();
  const paciente = (query.paciente || "").trim();
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  const offset = (page - 1) * limit;

  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(offset) ||
    !Number.isInteger(limit) || limit < 1 || limit > 100 ||
    !COLUMNAS_REPORTE.has(sort) || !["asc", "desc"].includes(dir)) {
    return res.status(400).json({ msg: "Paginación u orden inválidos." });
  }
  if ((farmaciaId && !mongoose.isObjectIdOrHexString(farmaciaId)) ||
    [medico, paciente].some((valor) => valor.length > 100)) {
    return res.status(400).json({ msg: "Filtros inválidos." });
  }

  const inicio = fechaIni ? diaReporte(fechaIni) : null;
  const fin = fechaFin ? diaReporte(fechaFin) : null;
  if ((inicio && !inicio.isValid) || (fin && !fin.isValid) || (inicio && fin && inicio > fin)) {
    return res.status(400).json({ msg: "Rango de fechas inválido." });
  }

  const match = {};
  if (farmaciaId) match.farmaciaId = new mongoose.Types.ObjectId(farmaciaId);
  if (inicio || fin) {
    match.fecha = {
      ...(inicio && { $gte: inicio.toJSDate() }),
      ...(fin && { $lt: fin.plus({ days: 1 }).toJSDate() }),
    };
  }

  const filtros = [...filtrosTexto("medico", medico), ...filtrosTexto("paciente", paciente)];
  const direccion = dir === "asc" ? 1 : -1;
  const orden = { [sort]: direccion, _id: direccion };

  try {
    const [resultado] = await Receta.aggregate([
      { $match: match },
      {
        $project: {
          fecha: 1, farmaciaId: 1, medicoId: 1, pacienteId: 1,
          medicamentosTotal: { $cond: [{ $isArray: "$medicamentos" }, { $size: "$medicamentos" }, 0] },
        },
      },
      ...[
        [Farmacia, "farmaciaId", "datosFarmacia", { nombre: 1 }],
        [Usuario, "medicoId", "datosMedico", { nombre: 1 }],
        [Paciente, "pacienteId", "datosPaciente", { nombre: 1, apPaterno: 1, apMaterno: 1 }],
      ].map(([modelo, localField, as, campos]) => ({
        $lookup: {
          from: modelo.collection.name,
          localField,
          foreignField: "_id",
          pipeline: [{ $project: campos }],
          as,
        },
      })),
      {
        $project: {
          fecha: 1, medicamentosTotal: 1,
          farmacia: { $arrayElemAt: ["$datosFarmacia.nombre", 0] },
          medico: { $arrayElemAt: ["$datosMedico.nombre", 0] },
          paciente: {
            $reduce: {
              input: {
                $filter: {
                  input: ["nombre", "apPaterno", "apMaterno"].map((campo) =>
                    ({ $arrayElemAt: [`$datosPaciente.${campo}`, 0] })
                  ),
                  cond: { $ne: [{ $ifNull: ["$$this", ""] }, ""] },
                },
              },
              initialValue: "",
              in: { $trim: { input: { $concat: ["$$value", " ", "$$this"] } } },
            },
          },
        },
      },
      ...(filtros.length ? [{ $match: { $and: filtros } }] : []),
      { $sort: orden },
      {
        $facet: {
          rows: [{ $skip: offset }, { $limit: limit }],
          conteo: [{ $count: "total" }],
        },
      },
    ]).collation({ locale: "es", strength: 1, numericOrdering: true }).allowDiskUse(true);

    return res.set("Cache-Control", "no-store")
      .json({ ok: true, rows: resultado?.rows || [], total: resultado?.conteo?.[0]?.total || 0 });
  } catch (err) {
    console.error("listarReporte recetas:", err);
    return res.status(500).json({ msg: "Error al consultar el reporte de recetas." });
  }
};

function getFarmaciaActiva(req) {
  const fromUser = req.usuario?.farmacia;
  const fromHeader = req.headers["x-farmacia-id"];
  const farmaciaId = fromHeader || fromUser;
  return farmaciaId ? String(farmaciaId) : null;
}

const cleanStr = (value) => String(value || "").trim();

const cleanArr = (value) => {
  if (!Array.isArray(value)) return [];
  return value.map((item) => cleanStr(item)).filter(Boolean);
};

const toObjectIdOrNull = (value) => {
  const raw = cleanStr(value);
  if (!raw) return null;
  if (!mongoose.isValidObjectId(raw)) return "__INVALID__";
  return new mongoose.Types.ObjectId(raw);
};

async function upsertResumenRecetaPaciente({
  pacienteId,
  recetaId,
  fecha,
  medicoId,
  diagnosticoPrincipal,
  fichaConsultorioId,
}) {
  await Paciente.findByIdAndUpdate(pacienteId, {
    $addToSet: { recetas: recetaId },
  });

  const updateExisting = await Paciente.updateOne(
    { _id: pacienteId, "ultimasRecetas.recetaId": recetaId },
    {
      $set: {
        "ultimasRecetas.$.fecha": fecha,
        "ultimasRecetas.$.medicoId": medicoId,
        "ultimasRecetas.$.diagnosticoPrincipal": diagnosticoPrincipal,
        ...(fichaConsultorioId ? { "ultimasRecetas.$.fichaConsultorioId": fichaConsultorioId } : {}),
      },
    }
  );

  if (updateExisting?.matchedCount) return;

  await Paciente.findByIdAndUpdate(
    pacienteId,
    {
      $push: {
        ultimasRecetas: {
          $each: [{
            recetaId,
            fichaConsultorioId: fichaConsultorioId || undefined,
            fecha,
            medicoId,
            diagnosticoPrincipal,
          }],
          $position: 0,
          $slice: 10,
        },
      },
    }
  );
}

function buscarReceta(filtro, camposPaciente) {
  return Receta.findOne(filtro)
    .populate({ path: "pacienteId", select: camposPaciente })
    .populate({ path: "medicoId", select: "nombre cedulaProfesional titulo escuela logoescuela" })
    .populate({ path: "farmaciaId", select: "nombre titulo1 titulo2 direccion telefono imagen" })
    .populate({ path: "medicamentos.productoId", select: "nombre ingreActivo codigoBarras categoria" });
}

exports.obtenerDetalleReporte = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) return res.status(400).json({ msg: "Receta inválida." });

  try {
    const receta = await buscarReceta({ _id: id }, "nombre apPaterno apMaterno datosGenerales.fechaNacimiento")
      .populate({ path: "creadaPor", select: "nombre" })
      .populate({ path: "canceladaPor", select: "nombre" })
      .lean();
    if (!receta) return res.status(404).json({ msg: "Receta no encontrada." });

    let signosVitales = null;
    if (receta.fichaConsultorioId && receta.pacienteId?._id) {
      const paciente = await Paciente.findById(receta.pacienteId._id)
        .select("signosVitales")
        .lean();
      signosVitales = (paciente?.signosVitales || [])
        .filter((sv) => String(sv.fichaConsultorioId) === String(receta.fichaConsultorioId))
        .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))[0] || null;
    }
    return res.set("Cache-Control", "no-store").json({ ok: true, receta, signosVitales });
  } catch (err) {
    console.error("obtenerDetalleReporte recetas:", err);
    return res.status(500).json({ msg: "Error al consultar el detalle de la receta." });
  }
};

exports.obtenerPorId = async (req, res) => {
  try {
    const { id } = req.params;
    const farmaciaId = getFarmaciaActiva(req);
    if (!farmaciaId) return res.status(400).json({ msg: "Falta farmacia activa" });

    const receta = await buscarReceta({ _id: id, farmaciaId }, "nombre apPaterno apMaterno contacto datosGenerales")
      .lean();

    if (!receta) return res.status(404).json({ msg: "Receta no encontrada" });

    const pacienteId = receta?.pacienteId?._id || receta?.pacienteId;
    const fichaConsultorioId = cleanStr(receta?.fichaConsultorioId);

    let extraPaciente = { alergias: [], ultimoSV: null };

    if (pacienteId) {
      const p = await Paciente.findById(pacienteId)
        .select("antecedentes signosVitales")
        .lean();

      const alergiasReceta = cleanArr(receta?.alergias);
      const alergiasPaciente = cleanArr(p?.antecedentes?.alergias);
      extraPaciente.alergias = alergiasReceta.length ? alergiasReceta : alergiasPaciente;

      const signos = Array.isArray(p?.signosVitales) ? p.signosVitales : [];
      let signoFicha = null;

      if (fichaConsultorioId) {
        const candidatos = signos
          .filter((sv) => cleanStr(sv?.fichaConsultorioId) === fichaConsultorioId)
          .sort((a, b) => new Date(b?.fecha || 0).getTime() - new Date(a?.fecha || 0).getTime());
        signoFicha = candidatos[0] || null;
      }

      // compatibilidad con historico sin fichaConsultorioId
      extraPaciente.ultimoSV = signoFicha || (signos.length ? signos[0] : null);
    }

    return res.json({ ok: true, receta, extraPaciente });
  } catch (err) {
    console.error("obtenerPorId receta:", err);
    return res.status(500).json({ msg: "Error al obtener receta" });
  }
};

exports.listarPorPaciente = async (req, res) => {
  try {
    const { pacienteId } = req.params;
    if (!mongoose.isValidObjectId(pacienteId)) return res.status(400).json({ msg: "pacienteId invalido" });

    const recetas = await Receta.find({ pacienteId, estado: "activa" })
      .sort({ fecha: -1 })
      .limit(50)
      .lean();

    return res.json({ ok: true, recetas });
  } catch (err) {
    console.error("listarPorPaciente:", err);
    return res.status(500).json({ msg: "Error al listar recetas" });
  }
};

exports.crear = async (req, res) => {
  try {
    const farmaciaId = getFarmaciaActiva(req);
    if (!farmaciaId) return res.status(400).json({ msg: "Falta farmacia activa" });

    const medicoId = req.usuario?._id;
    if (!medicoId) return res.status(401).json({ msg: "Usuario no valido" });

    const {
      pacienteId,
      diagnosticos = [],
      observaciones,
      medicamentos = [],
      indicacionesGenerales,
      citaSeguimiento,
      alergias = [],
      fichaConsultorioId: fichaConsultorioIdRaw,
      recetaId: recetaIdRaw,
      // opcional
      ventaId,
    } = req.body || {};

    if (!pacienteId || !mongoose.isValidObjectId(pacienteId)) {
      return res.status(400).json({ msg: "pacienteId invalido" });
    }

    const paciente = await Paciente.findById(pacienteId).select("_id").lean();
    if (!paciente) return res.status(404).json({ msg: "Paciente no encontrado" });

    const fichaConsultorioId = toObjectIdOrNull(fichaConsultorioIdRaw);
    if (fichaConsultorioId === "__INVALID__") {
      return res.status(400).json({ msg: "fichaConsultorioId invalido" });
    }

    const recetaId = toObjectIdOrNull(recetaIdRaw);
    if (recetaId === "__INVALID__") {
      return res.status(400).json({ msg: "recetaId invalido" });
    }

    const diagnosticosNormalizados = cleanArr(diagnosticos);
    const recetaPayload = {
      fecha: new Date(),
      pacienteId,
      fichaConsultorioId: fichaConsultorioId || undefined,
      medicoId,
      farmaciaId,
      diagnosticos: diagnosticosNormalizados,
      alergias: cleanArr(alergias),
      observaciones: cleanStr(observaciones),
      medicamentos: Array.isArray(medicamentos) ? medicamentos : [],
      indicacionesGenerales: cleanStr(indicacionesGenerales),
      citaSeguimiento: citaSeguimiento || null,
      ...(Object.prototype.hasOwnProperty.call(req.body || {}, "ventaId")
        ? { ventaId: ventaId || null }
        : {}),
    };

    let recetaExistente = null;

    if (recetaId) {
      recetaExistente = await Receta.findOne({
        _id: recetaId,
        pacienteId,
        farmaciaId,
      }).lean();
    }

    if (!recetaExistente && fichaConsultorioId) {
      recetaExistente = await Receta.findOne({
        pacienteId,
        farmaciaId,
        fichaConsultorioId,
        estado: "activa",
      })
        .sort({ fecha: -1 })
        .lean();
    }

    let receta = null;
    let creado = false;

    if (recetaExistente?._id) {
      receta = await Receta.findByIdAndUpdate(
        recetaExistente._id,
        { $set: recetaPayload },
        { new: true, runValidators: true }
      ).lean();
    } else {
      receta = await Receta.create({
        ...recetaPayload,
        creadaPor: medicoId,
      });
      creado = true;
    }

    const diagnosticoPrincipal = diagnosticosNormalizados.length
      ? diagnosticosNormalizados[0]
      : "";

    await upsertResumenRecetaPaciente({
      pacienteId,
      recetaId: receta._id,
      fecha: receta.fecha,
      medicoId,
      diagnosticoPrincipal,
      fichaConsultorioId: fichaConsultorioId || undefined,
    });

    return res.status(creado ? 201 : 200).json({
      ok: true,
      receta,
      creado,
      actualizado: !creado,
    });
  } catch (err) {
    console.error("crear receta:", err);
    return res.status(500).json({ msg: "Error al crear receta" });
  }
};
