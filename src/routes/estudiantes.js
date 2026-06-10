const express = require("express");
const router = express.Router();
const { v4: uuidv4 } = require("uuid");
const { readDB, writeDB } = require("../database/db");

// POST /api/estudiantes — Matricular nuevo estudiante
router.post("/", (req, res) => {
  const { identificacion, nombre, edad, instrumentoPrincipal, nivel, fechaIngreso } = req.body;

  if (!identificacion || !nombre || !edad || !instrumentoPrincipal || !nivel || !fechaIngreso) {
    return res.status(400).json({ error: "Todos los campos son obligatorios." });
  }

  const nivelesValidos = ["basico", "intermedio", "avanzado"];
  if (!nivelesValidos.includes(nivel.toLowerCase())) {
    return res.status(400).json({ error: "Nivel debe ser: basico, intermedio o avanzado." });
  }

  const db = readDB();
  const existe = db.estudiantes.find((e) => e.identificacion === identificacion);
  if (existe) {
    return res.status(409).json({ error: "Ya existe un estudiante con esa identificación." });
  }

  const nuevoEstudiante = {
    id: uuidv4(),
    identificacion,
    nombre,
    edad: Number(edad),
    instrumentoPrincipal,
    nivel: nivel.toLowerCase(),
    fechaIngreso,
  };

  db.estudiantes.push(nuevoEstudiante);
  writeDB(db);

  res.status(201).json({ mensaje: "Estudiante matriculado exitosamente.", estudiante: nuevoEstudiante });
});

// GET /api/estudiantes — Consultar todos o filtrar por instrumento, nivel o profesor
router.get("/", (req, res) => {
  const { instrumento, nivel, profesorId } = req.query;
  const db = readDB();
  let resultados = [...db.estudiantes];

  if (instrumento) {
    resultados = resultados.filter(
      (e) => e.instrumentoPrincipal.toLowerCase() === instrumento.toLowerCase()
    );
  }

  if (nivel) {
    resultados = resultados.filter((e) => e.nivel.toLowerCase() === nivel.toLowerCase());
  }

  if (profesorId) {
    // Buscar cursos del profesor y obtener estudiantes inscritos
    const cursosDelProfesor = db.cursos.filter((c) => c.profesorId === profesorId);
    const idsEstudiantes = new Set(cursosDelProfesor.flatMap((c) => c.estudiantesInscritos));
    resultados = resultados.filter((e) => idsEstudiantes.has(e.id));
  }

  res.json({ total: resultados.length, estudiantes: resultados });
});

// GET /api/estudiantes/:id — Consultar estudiante por ID interno
router.get("/:id", (req, res) => {
  const db = readDB();
  const estudiante = db.estudiantes.find((e) => e.id === req.params.id);
  if (!estudiante) return res.status(404).json({ error: "Estudiante no encontrado." });
  res.json(estudiante);
});

// PUT /api/estudiantes/:id — Actualizar datos (incluyendo nivel)
router.put("/:id", (req, res) => {
  const db = readDB();
  const idx = db.estudiantes.findIndex((e) => e.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Estudiante no encontrado." });

  const campos = req.body;

  if (campos.nivel) {
    const nivelesValidos = ["basico", "intermedio", "avanzado"];
    if (!nivelesValidos.includes(campos.nivel.toLowerCase())) {
      return res.status(400).json({ error: "Nivel debe ser: basico, intermedio o avanzado." });
    }
    campos.nivel = campos.nivel.toLowerCase();
  }

  db.estudiantes[idx] = { ...db.estudiantes[idx], ...campos };
  writeDB(db);

  res.json({ mensaje: "Estudiante actualizado.", estudiante: db.estudiantes[idx] });
});

// PATCH /api/estudiantes/:id/nivel — Actualizar nivel específicamente tras aprobar periodo
router.patch("/:id/nivel", (req, res) => {
  const { nivel } = req.body;
  const nivelesValidos = ["basico", "intermedio", "avanzado"];

  if (!nivel || !nivelesValidos.includes(nivel.toLowerCase())) {
    return res.status(400).json({ error: "Nivel debe ser: basico, intermedio o avanzado." });
  }

  const db = readDB();
  const idx = db.estudiantes.findIndex((e) => e.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Estudiante no encontrado." });

  const nivelAnterior = db.estudiantes[idx].nivel;
  db.estudiantes[idx].nivel = nivel.toLowerCase();
  writeDB(db);

  res.json({
    mensaje: `Nivel actualizado de '${nivelAnterior}' a '${nivel.toLowerCase()}'.`,
    estudiante: db.estudiantes[idx],
  });
});

// DELETE /api/estudiantes/:id — Retirar estudiante de la academia
router.delete("/:id", (req, res) => {
  const db = readDB();
  const idx = db.estudiantes.findIndex((e) => e.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Estudiante no encontrado." });

  const retirado = db.estudiantes.splice(idx, 1)[0];

  // Remover estudiante de cursos inscritos
  db.cursos = db.cursos.map((c) => ({
    ...c,
    estudiantesInscritos: c.estudiantesInscritos.filter((eid) => eid !== req.params.id),
  }));

  writeDB(db);
  res.json({ mensaje: "Estudiante retirado de la academia.", estudiante: retirado });
});

module.exports = router;