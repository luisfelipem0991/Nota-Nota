const express = require("express");
const router = express.Router();
const { v4: uuidv4 } = require("uuid");
const { readDB, writeDB } = require("../database/db");

// POST /api/cursos — Crear nuevo curso
router.post("/", (req, res) => {
  const { codigo, nombre, instrumento, nivel, profesorId, horario, cupoMaximo } = req.body;

  if (!codigo || !nombre || !instrumento || !nivel || !profesorId || !horario || !cupoMaximo) {
    return res.status(400).json({ error: "Todos los campos son obligatorios." });
  }

  const db = readDB();

  const codigoExiste = db.cursos.find((c) => c.codigo === codigo);
  if (codigoExiste) {
    return res.status(409).json({ error: "Ya existe un curso con ese código." });
  }

  const profesorExiste = db.profesores.find((p) => p.id === profesorId);
  if (!profesorExiste) {
    return res.status(404).json({ error: "El profesor asignado no existe." });
  }

  const nuevoCurso = {
    id: uuidv4(),
    codigo,
    nombre,
    instrumento,
    nivel: nivel.toLowerCase(),
    profesorId,
    horario,
    cupoMaximo: Number(cupoMaximo),
    estudiantesInscritos: [],
  };

  db.cursos.push(nuevoCurso);
  writeDB(db);

  res.status(201).json({ mensaje: "Curso creado exitosamente.", curso: nuevoCurso });
});

// GET /api/cursos — Listar cursos con datos del profesor expandidos
router.get("/", (req, res) => {
  const { instrumento, nivel, profesorId } = req.query;
  const db = readDB();
  let resultados = [...db.cursos];

  if (instrumento) {
    resultados = resultados.filter((c) => c.instrumento.toLowerCase() === instrumento.toLowerCase());
  }
  if (nivel) {
    resultados = resultados.filter((c) => c.nivel === nivel.toLowerCase());
  }
  if (profesorId) {
    resultados = resultados.filter((c) => c.profesorId === profesorId);
  }

  // Expandir datos del profesor en la respuesta
  const expandidos = resultados.map((c) => {
    const profesor = db.profesores.find((p) => p.id === c.profesorId);
    return { ...c, profesor: profesor || null, cupoDisponible: c.cupoMaximo - c.estudiantesInscritos.length };
  });

  res.json({ total: expandidos.length, cursos: expandidos });
});

// GET /api/cursos/:id — Obtener curso por ID
router.get("/:id", (req, res) => {
  const db = readDB();
  const curso = db.cursos.find((c) => c.id === req.params.id);
  if (!curso) return res.status(404).json({ error: "Curso no encontrado." });

  const profesor = db.profesores.find((p) => p.id === curso.profesorId);
  const estudiantesDetalle = curso.estudiantesInscritos.map((eid) =>
    db.estudiantes.find((e) => e.id === eid)
  ).filter(Boolean);

  res.json({ ...curso, profesor: profesor || null, estudiantesDetalle, cupoDisponible: curso.cupoMaximo - curso.estudiantesInscritos.length });
});

// PUT /api/cursos/:id — Actualizar curso
router.put("/:id", (req, res) => {
  const db = readDB();
  const idx = db.cursos.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Curso no encontrado." });

  if (req.body.profesorId) {
    const profesorExiste = db.profesores.find((p) => p.id === req.body.profesorId);
    if (!profesorExiste) return res.status(404).json({ error: "El profesor asignado no existe." });
  }

  db.cursos[idx] = { ...db.cursos[idx], ...req.body };
  writeDB(db);

  res.json({ mensaje: "Curso actualizado.", curso: db.cursos[idx] });
});

// POST /api/cursos/:id/inscribir — Inscribir estudiante en un curso
router.post("/:id/inscribir", (req, res) => {
  const { estudianteId } = req.body;
  if (!estudianteId) return res.status(400).json({ error: "estudianteId es obligatorio." });

  const db = readDB();
  const idxCurso = db.cursos.findIndex((c) => c.id === req.params.id);
  if (idxCurso === -1) return res.status(404).json({ error: "Curso no encontrado." });

  const estudiante = db.estudiantes.find((e) => e.id === estudianteId);
  if (!estudiante) return res.status(404).json({ error: "Estudiante no encontrado." });

  const curso = db.cursos[idxCurso];

  if (curso.estudiantesInscritos.includes(estudianteId)) {
    return res.status(409).json({ error: "El estudiante ya está inscrito en este curso." });
  }

  if (curso.estudiantesInscritos.length >= curso.cupoMaximo) {
    return res.status(409).json({ error: "El curso no tiene cupos disponibles." });
  }

  db.cursos[idxCurso].estudiantesInscritos.push(estudianteId);
  writeDB(db);

  res.json({ mensaje: "Estudiante inscrito en el curso.", cupoDisponible: curso.cupoMaximo - db.cursos[idxCurso].estudiantesInscritos.length });
});

// DELETE /api/cursos/:id/desinscribir/:estudianteId — Retirar estudiante de un curso
router.delete("/:id/desinscribir/:estudianteId", (req, res) => {
  const db = readDB();
  const idxCurso = db.cursos.findIndex((c) => c.id === req.params.id);
  if (idxCurso === -1) return res.status(404).json({ error: "Curso no encontrado." });

  const antes = db.cursos[idxCurso].estudiantesInscritos.length;
  db.cursos[idxCurso].estudiantesInscritos = db.cursos[idxCurso].estudiantesInscritos.filter(
    (eid) => eid !== req.params.estudianteId
  );

  if (db.cursos[idxCurso].estudiantesInscritos.length === antes) {
    return res.status(404).json({ error: "El estudiante no está inscrito en este curso." });
  }

  writeDB(db);
  res.json({ mensaje: "Estudiante retirado del curso." });
});

// DELETE /api/cursos/:id — Eliminar curso
router.delete("/:id", (req, res) => {
  const db = readDB();
  const idx = db.cursos.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Curso no encontrado." });

  const eliminado = db.cursos.splice(idx, 1)[0];
  writeDB(db);
  res.json({ mensaje: "Curso eliminado.", curso: eliminado });
});

module.exports = router;