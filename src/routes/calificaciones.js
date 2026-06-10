const express = require("express");
const router = express.Router();
const { v4: uuidv4 } = require("uuid");
const { readDB, writeDB } = require("../database/db");

// Calcular nota final: 40% teórica + 60% práctica
function calcularNotaFinal(notaTeorica, notaPractica) {
  return Math.round((notaTeorica * 0.4 + notaPractica * 0.6) * 100) / 100;
}

// POST /api/calificaciones — Registrar calificación de un periodo
router.post("/", (req, res) => {
  const { estudianteId, cursoId, periodo, notaTeorica, notaPractica, observaciones } = req.body;

  if (!estudianteId || !cursoId || !periodo || notaTeorica === undefined || notaPractica === undefined) {
    return res.status(400).json({ error: "estudianteId, cursoId, periodo, notaTeorica y notaPractica son obligatorios." });
  }

  if (notaTeorica < 0 || notaTeorica > 5 || notaPractica < 0 || notaPractica > 5) {
    return res.status(400).json({ error: "Las notas deben estar entre 0 y 5." });
  }

  const db = readDB();

  const estudiante = db.estudiantes.find((e) => e.id === estudianteId);
  if (!estudiante) return res.status(404).json({ error: "Estudiante no encontrado." });

  const curso = db.cursos.find((c) => c.id === cursoId);
  if (!curso) return res.status(404).json({ error: "Curso no encontrado." });

  if (!curso.estudiantesInscritos.includes(estudianteId)) {
    return res.status(409).json({ error: "El estudiante no está inscrito en este curso." });
  }

  const yaExiste = db.calificaciones.find(
    (cal) => cal.estudianteId === estudianteId && cal.cursoId === cursoId && cal.periodo === periodo
  );
  if (yaExiste) {
    return res.status(409).json({ error: "Ya existe una calificación para este estudiante en este curso y periodo." });
  }

  const notaFinal = calcularNotaFinal(Number(notaTeorica), Number(notaPractica));
  const aprobado = notaFinal >= 3.0;

  const nuevaCalificacion = {
    id: uuidv4(),
    estudianteId,
    cursoId,
    periodo,
    notaTeorica: Number(notaTeorica),
    notaPractica: Number(notaPractica),
    notaFinal,
    aprobado,
    observaciones: observaciones || "",
    fechaRegistro: new Date().toISOString(),
  };

  db.calificaciones.push(nuevaCalificacion);
  writeDB(db);

  res.status(201).json({ mensaje: "Calificación registrada.", calificacion: nuevaCalificacion });
});

// GET /api/calificaciones — Listar calificaciones con filtros
router.get("/", (req, res) => {
  const { estudianteId, cursoId, periodo } = req.query;
  const db = readDB();
  let resultados = [...db.calificaciones];

  if (estudianteId) resultados = resultados.filter((c) => c.estudianteId === estudianteId);
  if (cursoId) resultados = resultados.filter((c) => c.cursoId === cursoId);
  if (periodo) resultados = resultados.filter((c) => c.periodo === periodo);

  // Expandir datos relacionados
  const expandidos = resultados.map((cal) => {
    const estudiante = db.estudiantes.find((e) => e.id === cal.estudianteId);
    const curso = db.cursos.find((c) => c.id === cal.cursoId);
    return {
      ...cal,
      estudiante: estudiante ? { nombre: estudiante.nombre, identificacion: estudiante.identificacion } : null,
      curso: curso ? { codigo: curso.codigo, nombre: curso.nombre } : null,
    };
  });

  res.json({ total: expandidos.length, calificaciones: expandidos });
});

// GET /api/calificaciones/:id — Obtener calificación por ID
router.get("/:id", (req, res) => {
  const db = readDB();
  const cal = db.calificaciones.find((c) => c.id === req.params.id);
  if (!cal) return res.status(404).json({ error: "Calificación no encontrada." });

  const estudiante = db.estudiantes.find((e) => e.id === cal.estudianteId);
  const curso = db.cursos.find((c) => c.id === cal.cursoId);

  res.json({ ...cal, estudiante: estudiante || null, curso: curso || null });
});

// PUT /api/calificaciones/:id — Actualizar calificación
router.put("/:id", (req, res) => {
  const db = readDB();
  const idx = db.calificaciones.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Calificación no encontrada." });

  const { notaTeorica, notaPractica, observaciones } = req.body;

  if (notaTeorica !== undefined && (notaTeorica < 0 || notaTeorica > 5)) {
    return res.status(400).json({ error: "notaTeorica debe estar entre 0 y 5." });
  }
  if (notaPractica !== undefined && (notaPractica < 0 || notaPractica > 5)) {
    return res.status(400).json({ error: "notaPractica debe estar entre 0 y 5." });
  }

  const actualNT = notaTeorica !== undefined ? Number(notaTeorica) : db.calificaciones[idx].notaTeorica;
  const actualNP = notaPractica !== undefined ? Number(notaPractica) : db.calificaciones[idx].notaPractica;
  const notaFinal = calcularNotaFinal(actualNT, actualNP);

  db.calificaciones[idx] = {
    ...db.calificaciones[idx],
    notaTeorica: actualNT,
    notaPractica: actualNP,
    notaFinal,
    aprobado: notaFinal >= 3.0,
    observaciones: observaciones !== undefined ? observaciones : db.calificaciones[idx].observaciones,
  };

  writeDB(db);
  res.json({ mensaje: "Calificación actualizada.", calificacion: db.calificaciones[idx] });
});

// DELETE /api/calificaciones/:id — Eliminar calificación
router.delete("/:id", (req, res) => {
  const db = readDB();
  const idx = db.calificaciones.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Calificación no encontrada." });

  const eliminada = db.calificaciones.splice(idx, 1)[0];
  writeDB(db);
  res.json({ mensaje: "Calificación eliminada.", calificacion: eliminada });
});

// GET /api/calificaciones/reporte/estudiante/:estudianteId — Reporte completo por estudiante
router.get("/reporte/estudiante/:estudianteId", (req, res) => {
  const db = readDB();
  const estudiante = db.estudiantes.find((e) => e.id === req.params.estudianteId);
  if (!estudiante) return res.status(404).json({ error: "Estudiante no encontrado." });

  const calificaciones = db.calificaciones
    .filter((c) => c.estudianteId === req.params.estudianteId)
    .map((cal) => {
      const curso = db.cursos.find((c) => c.id === cal.cursoId);
      return { ...cal, curso: curso ? { codigo: curso.codigo, nombre: curso.nombre } : null };
    });

  const promedio =
    calificaciones.length > 0
      ? Math.round((calificaciones.reduce((acc, c) => acc + c.notaFinal, 0) / calificaciones.length) * 100) / 100
      : null;

  res.json({ estudiante, totalCalificaciones: calificaciones.length, promedio, calificaciones });
});

module.exports = router;